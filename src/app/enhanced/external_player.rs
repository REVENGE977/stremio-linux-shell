use std::{
    fs,
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        Arc, Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::{Duration, SystemTime},
};

use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use serde::{Deserialize, Serialize};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::UnixStream,
};
use tracing::{error, info};

const MPV_SOCKET_PATH: &str = "/tmp/stremio-enhanced-mpvsocket";
const VLC_HTTP_PORT: u16 = 9090;
const VLC_HTTP_PASSWORD: &str = "stremio";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalPlayerPaths {
    pub vlc: Option<String>,
    pub mpv: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalSubtitleTrack {
    pub url: String,
    #[serde(default)]
    #[allow(dead_code)]
    pub lang: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ExternalPlayerEvent {
    Position {
        position: f64,
        duration: Option<f64>,
        state: String,
    },
    Closed {
        player: String,
        position: Option<f64>,
        duration: Option<f64>,
    },
}

#[derive(Debug, Clone)]
struct ActiveSessionState {
    id: u64,
    player: String,
    stream_url: String,
    launched_at: SystemTime,
    watch_later_dir: PathBuf,
    last_position: Option<f64>,
    last_duration: Option<f64>,
}

pub struct ExternalPlayerManager {
    active_child: Arc<Mutex<Option<Child>>>,
    session: Arc<Mutex<Option<ActiveSessionState>>>,
    next_id: AtomicU64,
    event_tx: flume::Sender<ExternalPlayerEvent>,
}

fn find_in_path(bin: &str) -> Option<String> {
    let candidates = [
        format!("/usr/bin/{bin}"),
        format!("/usr/local/bin/{bin}"),
        format!("/bin/{bin}"),
    ];
    for c in candidates {
        if Path::new(&c).is_file() {
            return Some(c);
        }
    }
    if let Ok(path_var) = std::env::var("PATH") {
        for dir in path_var.split(':') {
            let full = Path::new(dir).join(bin);
            if full.is_file() {
                return Some(full.to_string_lossy().to_string());
            }
        }
    }
    None
}

pub fn find_player_paths() -> ExternalPlayerPaths {
    ExternalPlayerPaths {
        vlc: find_in_path("vlc"),
        mpv: find_in_path("mpv"),
    }
}

fn watch_later_dir() -> PathBuf {
    let dir = dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("/tmp"))
        .join("stremio-enhanced")
        .join("mpv-watch-later");
    let _ = fs::create_dir_all(&dir);
    dir
}

/// Minimal RFC 1321 MD5 digest in uppercase hex (matches MPV watch-later filename convention).
pub fn md5_hex_upper(input: &[u8]) -> String {
    const S: [u32; 64] = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5,
        9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10,
        15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];
    const K: [u32; 64] = [
        0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613,
        0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193,
        0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d,
        0x02441453, 0xd8a1e681, 0xe7d3fbc8, 0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
        0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122,
        0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa,
        0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665, 0xf4292244,
        0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
        0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb,
        0xeb86d391,
    ];

    let mut msg = input.to_vec();
    let bit_len = (input.len() as u64).wrapping_mul(8);
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_le_bytes());

    let mut a0: u32 = 0x67452301;
    let mut b0: u32 = 0xefcdab89;
    let mut c0: u32 = 0x98badcfe;
    let mut d0: u32 = 0x10325476;

    for chunk in msg.as_chunks::<64>().0 {
        let mut m = [0u32; 16];
        for (i, word) in m.iter_mut().enumerate() {
            let off = i * 4;
            *word =
                u32::from_le_bytes([chunk[off], chunk[off + 1], chunk[off + 2], chunk[off + 3]]);
        }
        let (mut a, mut b, mut c, mut d) = (a0, b0, c0, d0);
        for i in 0..64 {
            let (f, g) = match i {
                0..=15 => ((b & c) | ((!b) & d), i),
                16..=31 => ((d & b) | ((!d) & c), (5 * i + 1) % 16),
                32..=47 => (b ^ c ^ d, (3 * i + 5) % 16),
                _ => (c ^ (b | (!d)), (7 * i) % 16),
            };
            let temp = d;
            d = c;
            c = b;
            let sum = a.wrapping_add(f).wrapping_add(K[i]).wrapping_add(m[g]);
            b = b.wrapping_add(sum.rotate_left(S[i]));
            a = temp;
        }
        a0 = a0.wrapping_add(a);
        b0 = b0.wrapping_add(b);
        c0 = c0.wrapping_add(c);
        d0 = d0.wrapping_add(d);
    }

    let mut out = String::with_capacity(32);
    for w in [a0, b0, c0, d0] {
        for byte in w.to_le_bytes() {
            out.push_str(&format!("{byte:02X}"));
        }
    }
    out
}

pub fn parse_watch_later_start(content: &str) -> Option<f64> {
    for raw_line in content.lines() {
        let line = raw_line.trim();
        if let Some(rest) = line.strip_prefix("start=")
            && let Ok(val) = rest.trim().parse::<f64>()
            && val.is_finite()
            && val >= 0.0
        {
            return Some(val);
        }
    }
    None
}

fn read_mpv_watch_later_position(
    dir: &Path,
    stream_url: &str,
    launched_at: SystemTime,
) -> Option<f64> {
    if !dir.is_dir() {
        return None;
    }

    let try_read = |path: &Path| -> Option<f64> {
        let content = fs::read_to_string(path).ok()?;
        let pos = parse_watch_later_start(&content);
        let _ = fs::remove_file(path);
        pos
    };

    let md5_name = md5_hex_upper(stream_url.as_bytes());
    let direct = dir.join(&md5_name);
    if direct.is_file()
        && let Some(pos) = try_read(&direct)
    {
        info!("Read MPV watch-later position from {md5_name}: {pos:.1}s");
        return Some(pos);
    }

    let cutoff = launched_at
        .checked_sub(Duration::from_secs(2))
        .unwrap_or(SystemTime::UNIX_EPOCH);
    let mut entries: Vec<(PathBuf, SystemTime)> = fs::read_dir(dir)
        .ok()?
        .flatten()
        .filter_map(|e| {
            let path = e.path();
            let meta = fs::metadata(&path).ok()?;
            if !meta.is_file() {
                return None;
            }
            let modified = meta.modified().ok()?;
            (modified >= cutoff).then_some((path, modified))
        })
        .collect();
    entries.sort_by_key(|a| std::cmp::Reverse(a.1));

    for (path, _) in entries {
        if let Some(pos) = try_read(&path) {
            info!("Read MPV watch-later position from fallback file: {pos:.1}s");
            return Some(pos);
        }
    }

    None
}

async fn poll_mpv_status() -> Option<(f64, Option<f64>, String)> {
    let mut stream = tokio::time::timeout(
        Duration::from_millis(800),
        UnixStream::connect(MPV_SOCKET_PATH),
    )
    .await
    .ok()?
    .ok()?;

    let payload = concat!(
        r#"{"command":["get_property","time-pos"],"request_id":1}"#,
        "\n",
        r#"{"command":["get_property","pause"],"request_id":2}"#,
        "\n",
        r#"{"command":["get_property","duration"],"request_id":3}"#,
        "\n"
    );
    stream.write_all(payload.as_bytes()).await.ok()?;

    let mut reader = BufReader::new(stream);
    let mut pos: Option<f64> = None;
    let mut paused: Option<bool> = None;
    let mut duration: Option<f64> = None;
    let mut got_duration = false;

    let _ = tokio::time::timeout(Duration::from_millis(900), async {
        let mut line = String::new();
        while !(pos.is_some() && paused.is_some() && got_duration) {
            line.clear();
            match reader.read_line(&mut line).await {
                Ok(0) | Err(_) => break,
                Ok(_) => {
                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(line.trim()) {
                        match val.get("request_id").and_then(|v| v.as_i64()) {
                            Some(1) => {
                                if let Some(p) = val.get("data").and_then(|v| v.as_f64())
                                    && p.is_finite()
                                {
                                    pos = Some(p);
                                }
                            }
                            Some(2) => {
                                if let Some(b) = val.get("data").and_then(|v| v.as_bool()) {
                                    paused = Some(b);
                                }
                            }
                            Some(3) => {
                                got_duration = true;
                                if let Some(d) = val.get("data").and_then(|v| v.as_f64())
                                    && d.is_finite()
                                    && d > 0.0
                                {
                                    duration = Some(d);
                                }
                            }
                            _ => {}
                        }
                    }
                }
            }
        }
    })
    .await;

    let position = pos?;
    let state = if paused? { "paused" } else { "playing" }.to_string();
    Some((position, duration, state))
}

async fn poll_vlc_status() -> Option<(f64, Option<f64>, String)> {
    let auth = BASE64.encode(format!(":{VLC_HTTP_PASSWORD}"));
    let url = format!("http://127.0.0.1:{VLC_HTTP_PORT}/requests/status.json");
    let output = tokio::process::Command::new("curl")
        .args([
            "-fsS",
            "--connect-timeout",
            "1",
            "--max-time",
            "2",
            "-H",
            &format!("Authorization: Basic {auth}"),
            &url,
        ])
        .output()
        .await
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let json: serde_json::Value = serde_json::from_slice(&output.stdout).ok()?;
    let position = json.get("time").and_then(|v| v.as_f64())?;
    let state = json.get("state").and_then(|v| v.as_str())?.to_string();
    let duration = json
        .get("length")
        .and_then(|v| v.as_f64())
        .filter(|&d| d.is_finite() && d > 0.0);
    Some((position, duration, state))
}

impl ExternalPlayerManager {
    pub fn new(event_tx: flume::Sender<ExternalPlayerEvent>) -> Self {
        Self {
            active_child: Arc::new(Mutex::new(None)),
            session: Arc::new(Mutex::new(None)),
            next_id: AtomicU64::new(1),
            event_tx,
        }
    }

    pub fn kill_active(&self) {
        if let Ok(mut guard) = self.active_child.lock()
            && let Some(mut child) = guard.take()
        {
            let _ = child.kill();
            let _ = child.wait();
        }
        if let Ok(mut sess) = self.session.lock() {
            *sess = None;
        }
    }

    pub fn launch(
        &self,
        player: &str,
        stream_url: &str,
        custom_path: Option<&str>,
        subtitles: &[ExternalSubtitleTrack],
        start_time: Option<f64>,
    ) -> Result<(), String> {
        let player_lower = player.to_ascii_lowercase();
        if player_lower != "vlc" && player_lower != "mpv" {
            return Err(format!("Unsupported external player on Linux: {player}"));
        }

        let resolved_path = custom_path
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| shellexpand::tilde(s).to_string())
            .or_else(|| find_in_path(&player_lower))
            .ok_or_else(|| {
                format!(
                    "{} was not found on your system. Install it or set a custom path in settings.",
                    player_lower.to_uppercase()
                )
            })?;

        self.kill_active();

        let wl_dir = watch_later_dir();
        let resume_sec = start_time
            .filter(|t| t.is_finite() && *t > 5.0)
            .map(|t| t.floor() as u64)
            .unwrap_or(0);

        let mut args: Vec<String> = Vec::new();
        if player_lower == "mpv" {
            let _ = fs::remove_file(MPV_SOCKET_PATH);
            args.push(stream_url.to_string());
            args.push(format!("--input-ipc-server={MPV_SOCKET_PATH}"));
            args.push("--save-position-on-quit=yes".to_string());
            args.push(format!("--watch-later-directory={}", wl_dir.display()));
            args.push("--write-filename-in-watch-later-config".to_string());
            if resume_sec > 0 {
                args.push(format!("--start={resume_sec}"));
            }
            for sub in subtitles {
                if !sub.url.is_empty() {
                    args.push(format!("--sub-file={}", sub.url));
                }
            }
        } else {
            args.push(stream_url.to_string());
            args.push("--extraintf=http".to_string());
            args.push(format!("--http-password={VLC_HTTP_PASSWORD}"));
            args.push(format!("--http-port={VLC_HTTP_PORT}"));
            if resume_sec > 0 {
                args.push(format!("--start-time={resume_sec}"));
            }
            for sub in subtitles {
                if !sub.url.is_empty() {
                    args.push(format!("--sub-file={}", sub.url));
                }
            }
        }

        info!("Launching external {player_lower} at {resolved_path}");

        let child = Command::new(&resolved_path)
            .args(&args)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| format!("Failed to launch {resolved_path}: {e}"))?;

        let session_id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let initial_state = ActiveSessionState {
            id: session_id,
            player: player_lower.clone(),
            stream_url: stream_url.to_string(),
            launched_at: SystemTime::now(),
            watch_later_dir: wl_dir,
            last_position: (resume_sec > 0).then_some(resume_sec as f64),
            last_duration: None,
        };

        if let Ok(mut guard) = self.active_child.lock() {
            *guard = Some(child);
        }
        if let Ok(mut sess) = self.session.lock() {
            *sess = Some(initial_state);
        }

        let child_arc = self.active_child.clone();
        let session_arc = self.session.clone();
        let tx = self.event_tx.clone();

        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_secs(2)).await;
            let mut interval = tokio::time::interval(Duration::from_secs(3));
            loop {
                interval.tick().await;

                // Check if our session is still active and whether child exited
                let mut exited = false;
                let still_current = session_arc
                    .lock()
                    .ok()
                    .and_then(|s| s.as_ref().map(|st| st.id == session_id))
                    .unwrap_or(false);
                if !still_current {
                    break;
                }

                if let Ok(mut guard) = child_arc.lock() {
                    match guard.as_mut() {
                        Some(child) => match child.try_wait() {
                            Ok(Some(_)) => {
                                *guard = None;
                                exited = true;
                            }
                            Ok(None) => {}
                            Err(e) => {
                                error!("Failed checking external player exit: {e}");
                                *guard = None;
                                exited = true;
                            }
                        },
                        None => {
                            exited = true;
                        }
                    }
                }

                if exited {
                    let finished = session_arc.lock().ok().and_then(|mut s| {
                        if s.as_ref().is_some_and(|st| st.id == session_id) {
                            s.take()
                        } else {
                            None
                        }
                    });

                    if let Some(sess) = finished {
                        let mut final_pos = sess.last_position;
                        if sess.player == "mpv"
                            && let Some(wl_pos) = read_mpv_watch_later_position(
                                &sess.watch_later_dir,
                                &sess.stream_url,
                                sess.launched_at,
                            )
                        {
                            final_pos = Some(wl_pos);
                        }
                        info!(
                            "External player ({}) closed. final_pos={:?}, duration={:?}",
                            sess.player, final_pos, sess.last_duration
                        );
                        let _ = tx.send(ExternalPlayerEvent::Closed {
                            player: sess.player,
                            position: final_pos,
                            duration: sess.last_duration,
                        });
                    }
                    break;
                }

                let polled = if player_lower == "mpv" {
                    poll_mpv_status().await
                } else {
                    poll_vlc_status().await
                };

                if let Some((position, duration, state)) = polled {
                    if let Ok(mut s) = session_arc.lock()
                        && let Some(st) = s.as_mut()
                        && st.id == session_id
                    {
                        if position.is_finite() && position >= 0.0 {
                            st.last_position = Some(position);
                        }
                        if let Some(d) = duration
                            && d.is_finite()
                            && d > 0.0
                        {
                            st.last_duration = Some(d);
                        }
                    }
                    let _ = tx.send(ExternalPlayerEvent::Position {
                        position,
                        duration,
                        state,
                    });
                }
            }
        });

        Ok(())
    }
}

impl Drop for ExternalPlayerManager {
    fn drop(&mut self) {
        self.kill_active();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn md5_matches_rfc1321_uppercase() {
        assert_eq!(md5_hex_upper(b""), "D41D8CD98F00B204E9800998ECF8427E");
        assert_eq!(md5_hex_upper(b"abc"), "900150983CD24FB0D6963F7D28E17F72");
        assert_eq!(
            md5_hex_upper(b"http://127.0.0.1:11470/abc/0"),
            "6D92EE97194891808939BB46C0B63068"
        );
    }

    #[test]
    fn parses_mpv_watch_later_start() {
        let sample = "# redirect entry\nstart=142.750000\nvolume=100\n";
        assert_eq!(parse_watch_later_start(sample), Some(142.75));
        assert_eq!(parse_watch_later_start("volume=80\n"), None);
    }
}
