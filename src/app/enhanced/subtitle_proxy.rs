use std::{
    collections::{HashMap, VecDeque},
    sync::{
        Arc, Mutex, OnceLock,
        atomic::{AtomicU64, Ordering},
    },
    time::{SystemTime, UNIX_EPOCH},
};

use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::{TcpListener, TcpStream},
    process::Command,
};
use tracing::{info, warn};
use url::Url;

const SUBENCODING_SEGMENT: &str = "/subencoding-stremio-utf8/";
const MAX_SUBTITLE_BYTES: usize = 10 * 1024 * 1024;
const UTF8_CACHE_MAX_ENTRIES: usize = 200;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Subs5SubtitleInfo {
    pub is_local_vtt: bool,
    pub subs5_url: String,
    pub raw_subs5_url: String,
}

fn cp1252_char_to_byte(ch: char) -> Option<u8> {
    let code = ch as u32;
    if code <= 0x7f || (0xa0..=0xff).contains(&code) {
        return Some(code as u8);
    }
    match code {
        0x20ac => Some(0x80),
        0x0081 => Some(0x81),
        0x201a => Some(0x82),
        0x0192 => Some(0x83),
        0x201e => Some(0x84),
        0x2026 => Some(0x85),
        0x2020 => Some(0x86),
        0x2021 => Some(0x87),
        0x02c6 => Some(0x88),
        0x2030 => Some(0x89),
        0x0160 => Some(0x8a),
        0x2039 => Some(0x8b),
        0x0152 => Some(0x8c),
        0x008d => Some(0x8d),
        0x017d => Some(0x8e),
        0x008f => Some(0x8f),
        0x0090 => Some(0x90),
        0x2018 => Some(0x91),
        0x2019 => Some(0x92),
        0x201c => Some(0x93),
        0x201d => Some(0x94),
        0x2022 => Some(0x95),
        0x2013 => Some(0x96),
        0x2014 => Some(0x97),
        0x02dc => Some(0x98),
        0x2122 => Some(0x99),
        0x0161 => Some(0x9a),
        0x203a => Some(0x9b),
        0x0153 => Some(0x9c),
        0x009d => Some(0x9d),
        0x017e => Some(0x9e),
        0x0178 => Some(0x9f),
        _ => None,
    }
}

fn has_unexpected_control(s: &str) -> bool {
    s.chars().any(|c| {
        let cp = c as u32;
        matches!(cp, 0x00..=0x08 | 0x0b | 0x0c | 0x0e..=0x1f | 0x7f..=0x9f)
    })
}

/// Strict whole-file reversal of UTF-8-as-Windows-1252 double-encoding (mojibake).
pub fn repair_utf8_mojibake(text: &str) -> String {
    if text.is_empty() || text.is_ascii() {
        return text.to_string();
    }

    let mut bytes = Vec::with_capacity(text.len());
    for ch in text.chars() {
        let Some(b) = cp1252_char_to_byte(ch) else {
            return text.to_string();
        };
        bytes.push(b);
    }

    let Ok(decoded) = String::from_utf8(bytes) else {
        return text.to_string();
    };

    if decoded == text {
        return text.to_string();
    }

    if has_unexpected_control(&decoded) && !has_unexpected_control(text) {
        return text.to_string();
    }

    decoded
}

fn is_subs_stremio_host(host: &str) -> bool {
    let lower = host.to_ascii_lowercase();
    let Some(rest) = lower.strip_prefix("subs") else {
        return false;
    };
    let Some(digits) = rest.strip_suffix(".strem.io") else {
        return false;
    };
    digits.bytes().all(|b| b.is_ascii_digit())
}

fn is_local_subtitles_vtt_url(parsed: &Url) -> bool {
    let host_ok = parsed.host_str().is_some_and(|h| {
        h.eq_ignore_ascii_case("127.0.0.1") || h.eq_ignore_ascii_case("localhost")
    });
    host_ok && parsed.port() == Some(11470) && parsed.path() == "/subtitles.vtt"
}

fn extract_direct_subs5_info(raw_url: &str) -> Option<Subs5SubtitleInfo> {
    let parsed = Url::parse(raw_url).ok()?;
    let host = parsed.host_str()?;
    if !is_subs_stremio_host(host) {
        return None;
    }
    if !parsed.path().contains(SUBENCODING_SEGMENT) {
        return None;
    }

    let mut raw_parsed = parsed.clone();
    let new_path = parsed.path().replacen(SUBENCODING_SEGMENT, "/", 1);
    raw_parsed.set_path(&new_path);

    Some(Subs5SubtitleInfo {
        is_local_vtt: false,
        subs5_url: parsed.to_string(),
        raw_subs5_url: raw_parsed.to_string(),
    })
}

pub fn extract_subs5_info(raw_url: &str) -> Option<Subs5SubtitleInfo> {
    let parsed = Url::parse(raw_url).ok()?;
    if is_local_subtitles_vtt_url(&parsed) {
        let from_param = parsed
            .query_pairs()
            .find(|(k, _)| k == "from")
            .map(|(_, v)| v.into_owned())?;
        let inner = extract_direct_subs5_info(&from_param)?;
        return Some(Subs5SubtitleInfo {
            is_local_vtt: true,
            subs5_url: inner.subs5_url,
            raw_subs5_url: inner.raw_subs5_url,
        });
    }

    extract_direct_subs5_info(raw_url)
}

fn rewrite_local_vtt_from(local_vtt_url: &str, new_from_url: &str) -> Option<String> {
    let mut parsed = Url::parse(local_vtt_url).ok()?;
    let pairs: Vec<(String, String)> = parsed
        .query_pairs()
        .filter(|(k, _)| k != "from")
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();
    {
        let mut qp = parsed.query_pairs_mut();
        qp.clear();
        for (k, v) in pairs {
            qp.append_pair(&k, &v);
        }
        qp.append_pair("from", new_from_url);
    }
    Some(parsed.to_string())
}

struct Utf8Cache {
    map: HashMap<String, bool>,
    order: VecDeque<String>,
}

impl Utf8Cache {
    fn new() -> Self {
        Self {
            map: HashMap::new(),
            order: VecDeque::new(),
        }
    }

    fn get(&self, key: &str) -> Option<bool> {
        self.map.get(key).copied()
    }

    fn insert(&mut self, key: String, val: bool) {
        if let Some(existing) = self.map.get_mut(&key) {
            *existing = val;
            return;
        }
        if self.map.len() >= UTF8_CACHE_MAX_ENTRIES
            && let Some(oldest) = self.order.pop_front()
        {
            self.map.remove(&oldest);
        }
        self.order.push_back(key.clone());
        self.map.insert(key, val);
    }
}

struct ProxyState {
    port: OnceLock<u16>,
    token: String,
    utf8_cache: Mutex<Utf8Cache>,
}

#[derive(Clone)]
pub struct SubtitleProxy {
    state: Arc<ProxyState>,
}

fn generate_token() -> String {
    static COUNTER: AtomicU64 = AtomicU64::new(1);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let pid = std::process::id() as u128;
    let seq = COUNTER.fetch_add(1, Ordering::Relaxed) as u128;
    let mixed = nanos ^ (pid.rotate_left(33)) ^ (seq.rotate_left(71));
    format!("{mixed:032x}")
}

impl SubtitleProxy {
    pub fn start() -> Self {
        let state = Arc::new(ProxyState {
            port: OnceLock::new(),
            token: generate_token(),
            utf8_cache: Mutex::new(Utf8Cache::new()),
        });

        let state_bg = state.clone();
        tokio::spawn(async move {
            match TcpListener::bind("127.0.0.1:0").await {
                Ok(listener) => {
                    if let Ok(addr) = listener.local_addr() {
                        let _ = state_bg.port.set(addr.port());
                        info!(
                            "Subtitle encoding proxy listening on 127.0.0.1:{}",
                            addr.port()
                        );
                    }
                    loop {
                        match listener.accept().await {
                            Ok((stream, _)) => {
                                let st = state_bg.clone();
                                tokio::spawn(async move {
                                    handle_connection(stream, st).await;
                                });
                            }
                            Err(e) => {
                                warn!("Subtitle proxy accept error: {e}");
                            }
                        }
                    }
                }
                Err(e) => {
                    warn!("Failed to start subtitle encoding proxy: {e}");
                }
            }
        });

        Self { state }
    }

    pub fn base_url(&self) -> Option<String> {
        let port = *self.state.port.get()?;
        Some(format!("http://127.0.0.1:{port}/{}/sub", self.state.token))
    }

    fn is_proxy_url(&self, parsed: &Url) -> bool {
        let Some(&port) = self.state.port.get() else {
            return false;
        };
        let host_ok = parsed.host_str().is_some_and(|h| {
            h.eq_ignore_ascii_case("127.0.0.1") || h.eq_ignore_ascii_case("localhost")
        });
        host_ok
            && parsed.port() == Some(port)
            && parsed.path() == format!("/{}/sub", self.state.token)
    }

    pub fn wrap_url(&self, raw_url: &str) -> String {
        let Some(&port) = self.state.port.get() else {
            return raw_url.to_string();
        };
        let Ok(parsed) = Url::parse(raw_url) else {
            return raw_url.to_string();
        };
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return raw_url.to_string();
        }
        if self.is_proxy_url(&parsed) {
            return raw_url.to_string();
        }
        let Ok(mut wrapped) =
            Url::parse(&format!("http://127.0.0.1:{port}/{}/sub", self.state.token))
        else {
            return raw_url.to_string();
        };
        wrapped.query_pairs_mut().append_pair("url", raw_url);
        wrapped.to_string()
    }

    pub fn unwrap_url(&self, maybe_wrapped: &str) -> String {
        let Ok(parsed) = Url::parse(maybe_wrapped) else {
            return maybe_wrapped.to_string();
        };
        if !self.is_proxy_url(&parsed) {
            return maybe_wrapped.to_string();
        }
        parsed
            .query_pairs()
            .find(|(k, _)| k == "url")
            .map(|(_, v)| v.into_owned())
            .unwrap_or_else(|| maybe_wrapped.to_string())
    }
}

struct UpstreamResponse {
    status: u16,
    content_type: String,
    bytes: Vec<u8>,
}

async fn fetch_upstream(url: &str, max_time_secs: &str) -> Option<UpstreamResponse> {
    let sentinel = "__STREMIO_SUB_META__:";
    let write_out = format!("\n{sentinel}%{{http_code}}\t%{{content_type}}");
    let output = Command::new("curl")
        .args([
            "-sL",
            "--connect-timeout",
            "8",
            "--max-time",
            max_time_secs,
            "-w",
            &write_out,
            url,
        ])
        .output()
        .await
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let raw = output.stdout;
    let marker = format!("\n{sentinel}");
    let marker_bytes = marker.as_bytes();
    let pos = raw
        .windows(marker_bytes.len())
        .rposition(|w| w == marker_bytes)?;
    let body = &raw[..pos];
    if body.len() > MAX_SUBTITLE_BYTES {
        return None;
    }
    let meta = String::from_utf8_lossy(&raw[pos + marker_bytes.len()..]);
    let mut parts = meta.trim().splitn(2, '\t');
    let status = parts.next()?.trim().parse::<u16>().ok()?;
    let content_type = parts
        .next()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("text/plain; charset=utf-8")
        .to_string();

    Some(UpstreamResponse {
        status,
        content_type,
        bytes: body.to_vec(),
    })
}

async fn write_response(
    stream: &mut TcpStream,
    status: u16,
    content_type: &str,
    body: &[u8],
    is_head: bool,
) {
    let reason = match status {
        200 => "OK",
        204 => "No Content",
        400 => "Bad Request",
        404 => "Not Found",
        405 => "Method Not Allowed",
        502 => "Bad Gateway",
        _ => "OK",
    };
    let header = format!(
        "HTTP/1.1 {status} {reason}\r\n\
         Content-Type: {content_type}\r\n\
         Content-Length: {}\r\n\
         Access-Control-Allow-Origin: *\r\n\
         Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n\
         Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept\r\n\
         Cache-Control: no-store\r\n\
         Connection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes()).await;
    if !is_head && !body.is_empty() {
        let _ = stream.write_all(body).await;
    }
    let _ = stream.shutdown().await;
}

async fn handle_connection(mut stream: TcpStream, state: Arc<ProxyState>) {
    let mut request_line = String::new();
    {
        let mut reader = BufReader::new(&mut stream);
        if reader.read_line(&mut request_line).await.is_err() {
            return;
        }
        // Drain headers
        let mut header_line = String::new();
        for _ in 0..64 {
            header_line.clear();
            match reader.read_line(&mut header_line).await {
                Ok(0) | Err(_) => break,
                Ok(_) if header_line == "\r\n" || header_line == "\n" => break,
                Ok(_) => {}
            }
        }
    }

    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let raw_target = parts.next().unwrap_or("/");

    if method == "OPTIONS" {
        write_response(&mut stream, 204, "text/plain; charset=utf-8", b"", true).await;
        return;
    }
    if method != "GET" && method != "HEAD" {
        write_response(&mut stream, 405, "text/plain; charset=utf-8", b"", true).await;
        return;
    }
    let is_head = method == "HEAD";

    let Some(&port) = state.port.get() else {
        return;
    };
    let Ok(req_url) = Url::parse(&format!("http://127.0.0.1:{port}{raw_target}")) else {
        write_response(
            &mut stream,
            400,
            "text/plain; charset=utf-8",
            b"Invalid request",
            is_head,
        )
        .await;
        return;
    };

    let expected_path = format!("/{}/sub", state.token);
    if req_url.path() != expected_path {
        write_response(
            &mut stream,
            404,
            "text/plain; charset=utf-8",
            b"Not Found",
            is_head,
        )
        .await;
        return;
    }

    let Some(target_url) = req_url
        .query_pairs()
        .find(|(k, _)| k == "url")
        .map(|(_, v)| v.into_owned())
    else {
        write_response(
            &mut stream,
            400,
            "text/plain; charset=utf-8",
            b"Missing url parameter",
            is_head,
        )
        .await;
        return;
    };

    let Ok(parsed_target) = Url::parse(&target_url) else {
        write_response(
            &mut stream,
            400,
            "text/plain; charset=utf-8",
            b"Invalid url parameter",
            is_head,
        )
        .await;
        return;
    };

    let proxy = SubtitleProxy {
        state: state.clone(),
    };
    if (parsed_target.scheme() != "http" && parsed_target.scheme() != "https")
        || proxy.is_proxy_url(&parsed_target)
    {
        write_response(
            &mut stream,
            400,
            "text/plain; charset=utf-8",
            b"Disallowed url",
            is_head,
        )
        .await;
        return;
    }

    let mut effective_url = target_url.clone();
    let mut prefetched_raw: Option<UpstreamResponse> = None;

    if let Some(subs5_info) = extract_subs5_info(&target_url) {
        let cached = state
            .utf8_cache
            .lock()
            .ok()
            .and_then(|c| c.get(&subs5_info.raw_subs5_url));

        if cached == Some(true) {
            if subs5_info.is_local_vtt {
                if let Some(rewritten) =
                    rewrite_local_vtt_from(&target_url, &subs5_info.raw_subs5_url)
                {
                    effective_url = rewritten;
                }
            } else {
                effective_url = subs5_info.raw_subs5_url;
            }
        } else if cached.is_none()
            && let Some(probe) = fetch_upstream(&subs5_info.raw_subs5_url, "5").await
            && (200..300).contains(&probe.status)
        {
            let raw_is_utf8 = std::str::from_utf8(&probe.bytes).is_ok();
            if let Ok(mut cache) = state.utf8_cache.lock() {
                cache.insert(subs5_info.raw_subs5_url.clone(), raw_is_utf8);
            }
            if raw_is_utf8 {
                if subs5_info.is_local_vtt {
                    if let Some(rewritten) =
                        rewrite_local_vtt_from(&target_url, &subs5_info.raw_subs5_url)
                    {
                        effective_url = rewritten;
                    }
                } else {
                    effective_url = subs5_info.raw_subs5_url;
                    prefetched_raw = Some(probe);
                }
            }
        }
    }

    let mut upstream = match prefetched_raw {
        Some(res) => Some(res),
        None => fetch_upstream(&effective_url, "10").await,
    };

    if upstream
        .as_ref()
        .is_none_or(|u| !(200..300).contains(&u.status))
        && effective_url != target_url
    {
        upstream = fetch_upstream(&target_url, "10").await;
    }

    let Some(mut upstream) = upstream else {
        write_response(
            &mut stream,
            502,
            "text/plain; charset=utf-8",
            b"Failed to fetch subtitle",
            is_head,
        )
        .await;
        return;
    };

    if (200..300).contains(&upstream.status)
        && let Ok(text) = std::str::from_utf8(&upstream.bytes)
    {
        let repaired = repair_utf8_mojibake(text);
        if repaired != text {
            info!("Repaired UTF-8 mojibake in subtitle: {target_url}");
            upstream.bytes = repaired.into_bytes();
            if !upstream
                .content_type
                .to_ascii_lowercase()
                .contains("charset=")
                && upstream
                    .content_type
                    .to_ascii_lowercase()
                    .starts_with("text/")
            {
                upstream.content_type = format!("{}; charset=utf-8", upstream.content_type);
            }
        }
    }

    write_response(
        &mut stream,
        upstream.status,
        &upstream.content_type,
        &upstream.bytes,
        is_head,
    )
    .await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repairs_utf8_as_cp1252_mojibake() {
        // "café — ¡Hola!" double-encoded as CP1252 -> UTF-8
        let corrupted = "cafÃ© â€” Â¡Hola!";
        assert_eq!(repair_utf8_mojibake(corrupted), "café — ¡Hola!");

        // Clean accented text must NOT be modified
        assert_eq!(repair_utf8_mojibake("café — ¡Hola!"), "café — ¡Hola!");
        assert_eq!(repair_utf8_mojibake("Plain ASCII"), "Plain ASCII");
    }

    #[test]
    fn extracts_subs5_info_direct_and_local_vtt() {
        let direct = "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/123";
        let info = extract_subs5_info(direct).expect("direct subs5 match");
        assert!(!info.is_local_vtt);
        assert_eq!(
            info.raw_subs5_url,
            "https://subs5.strem.io/en/download/src-api/file/123"
        );

        let wrapped = format!(
            "http://127.0.0.1:11470/subtitles.vtt?from={}",
            url::form_urlencoded::byte_serialize(direct.as_bytes()).collect::<String>()
        );
        let local_info = extract_subs5_info(&wrapped).expect("local vtt match");
        assert!(local_info.is_local_vtt);
        assert_eq!(
            local_info.raw_subs5_url,
            "https://subs5.strem.io/en/download/src-api/file/123"
        );
    }

    #[test]
    fn wraps_and_unwraps_proxy_urls() {
        let state = Arc::new(ProxyState {
            port: OnceLock::new(),
            token: "testtoken".to_string(),
            utf8_cache: Mutex::new(Utf8Cache::new()),
        });
        let _ = state.port.set(43210);
        let proxy = SubtitleProxy { state };

        let original = "https://subs5.strem.io/en/download/subencoding-stremio-utf8/file/1.srt";
        let wrapped = proxy.wrap_url(original);
        assert!(wrapped.starts_with("http://127.0.0.1:43210/testtoken/sub?url="));
        assert_eq!(proxy.wrap_url(&wrapped), wrapped);
        assert_eq!(proxy.unwrap_url(&wrapped), original);
        assert_eq!(proxy.unwrap_url(original), original);
    }
}
