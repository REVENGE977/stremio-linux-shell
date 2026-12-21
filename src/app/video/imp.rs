use gdk_wayland::{WaylandDisplay, wayland_client::Proxy};
use gtk::{
    gdk::GLContext,
    gio::Settings,
    glib::{self, Propagation, Properties, Variant, clone, subclass::Signal},
    prelude::*,
    subclass::prelude::*,
};
use libmpv2::{
    EndFileReason, Format, Mpv, SetData,
    events::mpv_event_id,
    mpv_end_file_reason,
    render::{OpenGLInitParams, RenderContext, RenderParam, RenderParamApiType},
};
use shellexpand::tilde;
use std::{
    cell::{Cell, RefCell},
    collections::HashMap,
    env,
    ffi::CStr,
    os::raw::{c_char, c_int, c_void},
    sync::OnceLock,
};
use tracing::{error, warn};

use crate::{app::config::APP_ID, spawn_local};

fn get_proc_address(_context: &GLContext, name: &str) -> *mut c_void {
    epoxy::get_proc_addr(name) as _
}

enum EventCallback {
    Render,
    Events,
}

struct PropertyObserverRegistry {
    observers: HashMap<String, u64>,
    next_id: u64,
}

impl Default for PropertyObserverRegistry {
    fn default() -> Self {
        Self {
            observers: HashMap::new(),
            next_id: 1,
        }
    }
}

impl PropertyObserverRegistry {
    fn observe(&mut self, mpv: &Mpv, name: &str, format: Format) {
        if let Some(&previous_id) = self.observers.get(name)
            && let Err(e) = mpv.unobserve_property(previous_id)
        {
            warn!("Failed to unobserve previous observer for {name}: {e}");
        }

        let id = self.next_id;
        self.next_id = id.saturating_add(1).max(1);

        match mpv.observe_property(name, format, id) {
            Ok(()) => {
                self.observers.insert(name.to_string(), id);
            }
            Err(e) => {
                self.observers.remove(name);
                error!("Failed to observe property {name}: {e}");
            }
        }
    }

    fn is_current(&self, name: &str, reply_userdata: u64) -> bool {
        self.observers
            .get(name)
            .is_some_and(|&id| id == reply_userdata)
    }

    fn is_observed(&self, name: &str) -> bool {
        self.observers.contains_key(name)
    }
}

enum MpvEvent {
    StartFile {
        playlist_entry_id: i64,
    },
    FileLoaded,
    PlaybackRestart,
    PropertyChange {
        name: String,
        value: Option<Variant>,
        reply_userdata: u64,
    },
    EndFile {
        reason: EndFileReason,
        error: i32,
        playlist_entry_id: i64,
    },
    Error(i32),
    Other,
}

fn poll_mpv_event(mpv: &Mpv, timeout: f64) -> Option<MpvEvent> {
    // SAFETY: `mpv.ctx` is a valid libmpv handle and the returned pointer remains valid
    // until the next `mpv_wait_event` call on this handle (enforced by the `&Mpv` borrow).
    let event = unsafe { *libmpv2_sys::mpv_wait_event(mpv.ctx.as_ptr(), timeout) };
    if event.event_id == mpv_event_id::None {
        return None;
    }

    match event.event_id {
        mpv_event_id::StartFile => {
            let start_file = unsafe { *(event.data as *const libmpv2_sys::mpv_event_start_file) };
            Some(MpvEvent::StartFile {
                playlist_entry_id: start_file.playlist_entry_id,
            })
        }
        mpv_event_id::FileLoaded => Some(MpvEvent::FileLoaded),
        mpv_event_id::PlaybackRestart => Some(MpvEvent::PlaybackRestart),
        mpv_event_id::PropertyChange => {
            if event.error < 0 {
                return Some(MpvEvent::Error(event.error));
            }
            let prop = unsafe { *(event.data as *const libmpv2_sys::mpv_event_property) };
            if prop.name.is_null() {
                return Some(MpvEvent::Other);
            }
            let Ok(name) = (unsafe { CStr::from_ptr(prop.name) }).to_str() else {
                return Some(MpvEvent::Other);
            };
            let name = name.to_owned();
            let value = if prop.data.is_null() {
                None
            } else {
                unsafe {
                    match prop.format {
                        libmpv2_sys::mpv_format_MPV_FORMAT_STRING => {
                            let ptr = *(prop.data as *const *const c_char);
                            if ptr.is_null() {
                                None
                            } else {
                                CStr::from_ptr(ptr).to_str().ok().map(ToVariant::to_variant)
                            }
                        }
                        libmpv2_sys::mpv_format_MPV_FORMAT_FLAG => {
                            Some((*(prop.data as *const c_int) != 0).to_variant())
                        }
                        libmpv2_sys::mpv_format_MPV_FORMAT_DOUBLE => {
                            Some((*(prop.data as *const f64)).to_variant())
                        }
                        _ => None,
                    }
                }
            };
            Some(MpvEvent::PropertyChange {
                name,
                value,
                reply_userdata: event.reply_userdata,
            })
        }
        mpv_event_id::EndFile => {
            let end_file = unsafe { *(event.data as *const libmpv2_sys::mpv_event_end_file) };
            Some(MpvEvent::EndFile {
                reason: end_file.reason as _,
                error: end_file.error,
                playlist_entry_id: end_file.playlist_entry_id,
            })
        }
        _ if event.error < 0 => Some(MpvEvent::Error(event.error)),
        _ => Some(MpvEvent::Other),
    }
}

#[derive(Default)]
struct StreamTracker {
    /// Minimum `playlist_entry_id` belonging to the currently requested stream.
    /// mpv's playlist entry IDs are strictly monotonically increasing per handle,
    /// so any StartFile/EndFile with `playlist_entry_id < min_entry_id` belongs
    /// to an older, superseded stream and must be ignored.
    min_entry_id: i64,
    last_seen_entry_id: i64,
    next_load_id: u64,
    active_load_id: Option<u64>,
    stopping: bool,
    active_started: bool,
    file_loaded: bool,
    video_ready_emitted: bool,
}

impl StreamTracker {
    fn on_loadfile_replace(&mut self, entry_id: Option<i64>) -> u64 {
        let load_id = self.next_load_id.saturating_add(1).max(1);
        self.next_load_id = load_id;
        let floor = entry_id.unwrap_or_else(|| self.last_seen_entry_id.saturating_add(1));
        self.min_entry_id = self.min_entry_id.max(floor);
        self.active_load_id = Some(load_id);
        self.stopping = false;
        self.active_started = false;
        self.file_loaded = false;
        self.video_ready_emitted = false;
        load_id
    }

    fn on_stop(&mut self) {
        self.stopping = true;
        self.active_load_id = None;
        self.active_started = false;
        self.file_loaded = false;
        self.video_ready_emitted = false;
    }

    fn on_start_file(&mut self, playlist_entry_id: i64) -> bool {
        self.last_seen_entry_id = self.last_seen_entry_id.max(playlist_entry_id);
        if playlist_entry_id < self.min_entry_id || self.stopping {
            return false;
        }
        self.active_started = true;
        self.file_loaded = false;
        self.video_ready_emitted = false;
        true
    }

    fn on_file_loaded(&mut self) {
        if self.active_started && !self.stopping {
            self.file_loaded = true;
        }
    }

    fn on_playback_restart(&mut self) -> Option<u64> {
        if self.active_started && self.file_loaded && !self.stopping && !self.video_ready_emitted {
            self.video_ready_emitted = true;
            self.active_load_id
        } else {
            None
        }
    }

    fn on_end_file(
        &mut self,
        reason: EndFileReason,
        error: i32,
        playlist_entry_id: i64,
    ) -> Option<&'static str> {
        self.last_seen_entry_id = self.last_seen_entry_id.max(playlist_entry_id);
        if playlist_entry_id < self.min_entry_id {
            return None;
        }

        let was_stopping = self.stopping;
        self.active_started = false;
        self.file_loaded = false;
        self.video_ready_emitted = false;

        // Playlist/HLS/HTTP redirects emit EndFile(Redirect) right
        // before StartFile for the resolved media entry; playback
        // has not ended and `active_load_id` remains valid.
        if reason == mpv_end_file_reason::Redirect {
            return None;
        }

        self.stopping = false;
        self.active_load_id = None;

        // Aborting a connecting stream via `stop` can produce EndFile(Error);
        // report it as "stop" so a newly mounted ShellVideo never flashes a critical error.
        if was_stopping {
            return Some("stop");
        }

        if error < 0 || reason == mpv_end_file_reason::Error {
            return Some("error");
        }

        let reason = match reason {
            mpv_end_file_reason::Eof => "eof",
            mpv_end_file_reason::Stop => "stop",
            mpv_end_file_reason::Quit => "quit",
            _ => "other",
        };
        Some(reason)
    }
}

#[derive(Properties)]
#[properties(wrapper_type = super::Video)]
pub struct Video {
    mpv: RefCell<Mpv>,
    render_context: RefCell<Option<RenderContext>>,
    observed_properties: RefCell<PropertyObserverRegistry>,
    stream_tracker: RefCell<StreamTracker>,
    has_user_display_fps_override: Cell<bool>,
    display_refresh_rate: Cell<f64>,
    frame_interpolation: Cell<bool>,
    aspect_ratio: RefCell<String>,
    sub_scale_override: Cell<Option<f64>>,
    last_stremio_sub_scale: Cell<Option<f64>>,
}

impl Default for Video {
    fn default() -> Self {
        let msg_level = match env::var("RUST_LOG").as_deref() {
            Ok("error") => "all=error",
            Ok("warn") => "all=warn",
            Ok("info") => "all=info",
            Ok("debug") => "all=debug",
            Ok("trace") => "all=trace",
            _ => "all=no",
        };

        // Required for libmpv to work alongside GTK
        gettextrs::setlocale(gettextrs::LocaleCategory::LcNumeric, "C")
            .expect("Failed to set LC_NUMERIC to C");

        let settings = Settings::new(APP_ID);
        let mpv_config_location = settings.string("mpv-config-location");
        let config_path = tilde(&mpv_config_location).to_string();

        let mpv = Mpv::with_initializer(|init| {
            if let Err(e) = init.set_property("include", config_path) {
                warn!("Failed to load config file: {e}");
            }

            init.set_property("vo", "libmpv")?;
            init.set_property("video-timing-offset", "0")?;
            init.set_property("video-sync", "audio")?;
            // Enable zero-copy hardware decoding by default. mpv otherwise
            // defaults to software decoding, and the web UI only ever asks for
            // the copy-back path (`hwdec=auto-copy`, remapped in mod.rs). Our GL
            // render context is created with the Wayland display, so mpv can use
            // the EGL/dmabuf interop (VAAPI on Mesa) and keep frames on the GPU.
            // `auto-safe` falls back to software when no safe interop exists.
            init.set_property("hwdec", "auto-safe")?;
            init.set_property("terminal", "yes")?;
            init.set_property("msg-level", msg_level)?;
            Ok(())
        })
        .expect("Failed to create mpv");

        let has_user_display_fps_override = mpv
            .get_property::<f64>("display-fps-override")
            .ok()
            .is_some_and(|v| v.is_finite() && v > 0.0);

        mpv.disable_deprecated_events().ok();

        Self {
            mpv: RefCell::new(mpv),
            render_context: Default::default(),
            observed_properties: RefCell::new(PropertyObserverRegistry::default()),
            stream_tracker: RefCell::new(StreamTracker::default()),
            has_user_display_fps_override: Cell::new(has_user_display_fps_override),
            display_refresh_rate: Cell::new(0.0),
            frame_interpolation: Cell::new(false),
            aspect_ratio: RefCell::new("default".to_string()),
            sub_scale_override: Cell::new(None),
            last_stremio_sub_scale: Cell::new(None),
        }
    }
}

impl Video {
    fn on_event<T: Fn(MpvEvent)>(&self, callback: T) {
        loop {
            let event = poll_mpv_event(&self.mpv.borrow(), 0.0);
            let Some(event) = event else {
                break;
            };
            callback(event);
        }
    }

    fn sync_buffering_properties(&self) {
        let updates = {
            let observed = self.observed_properties.borrow();
            let mpv = self.mpv.borrow();
            let mut vals = Vec::with_capacity(2);
            for name in ["seeking", "paused-for-cache"] {
                if observed.is_observed(name) {
                    let val = mpv.get_property::<bool>(name).unwrap_or(false);
                    vals.push((name, val));
                }
            }
            vals
        };

        // Emit `false` before `true` so Stremio Web's shared `s.buffering` flag
        // ends up `true` iff at least one property is actually `true`.
        for (name, val) in updates.iter().filter(|(_, v)| !*v) {
            self.obj()
                .emit_by_name::<()>("property-changed", &[name, &val.to_variant()]);
        }
        for (name, val) in updates.iter().filter(|(_, v)| *v) {
            self.obj()
                .emit_by_name::<()>("property-changed", &[name, &val.to_variant()]);
        }
    }

    pub fn send_command(&self, name: &str, args: &[&str]) {
        let mut emit_video_ready_false = None;
        let mut needs_queue_render = false;
        {
            let mpv = self.mpv.borrow();
            if let Err(e) = mpv.command(name, args) {
                error!("Failed to send command {name}: {e}");
                return;
            }

            let is_replace_load =
                name == "loadfile" && args.get(1).is_none_or(|mode| *mode == "replace");
            if name == "stop" {
                self.stream_tracker.borrow_mut().on_stop();
                needs_queue_render = true;
            } else if is_replace_load {
                let entry_id = mpv.get_property::<i64>("playlist/0/id").ok();
                let load_id = self
                    .stream_tracker
                    .borrow_mut()
                    .on_loadfile_replace(entry_id);
                emit_video_ready_false = Some(load_id);
            }
        }

        if needs_queue_render {
            self.obj().queue_render();
        }
        if let Some(load_id) = emit_video_ready_false {
            self.obj()
                .emit_by_name::<()>("video-ready", &[&load_id, &false]);
        }
    }

    pub fn observe_property(&self, name: &str, format: Format) {
        self.observed_properties
            .borrow_mut()
            .observe(&self.mpv.borrow(), name, format);
    }

    pub fn set_property<T: SetData>(&self, name: &str, value: T) {
        if let Err(e) = self.mpv.borrow().set_property(name, value) {
            error!("Failed to set property {name}: {e}");
        }
    }

    pub fn detect_display_refresh_rate(&self) -> f64 {
        let obj = self.obj();
        let monitor = obj
            .native()
            .and_then(|n| n.surface())
            .and_then(|s| s.display().monitor_at_surface(&s))
            .or_else(|| {
                obj.display()
                    .monitors()
                    .item(0)
                    .and_then(|item| item.downcast::<gtk::gdk::Monitor>().ok())
            });

        if let Some(monitor) = monitor {
            let mhz = monitor.refresh_rate();
            if mhz > 0 {
                let hz = f64::from(mhz) / 1000.0;
                if (10.0..=1000.0).contains(&hz) {
                    return hz;
                }
            }
        }
        60.0
    }

    pub fn sync_display_refresh_rate(&self) {
        if self.has_user_display_fps_override.get() {
            return;
        }
        let next_rate = self.detect_display_refresh_rate();
        if (next_rate - self.display_refresh_rate.get()).abs() < 0.001 {
            return;
        }
        self.display_refresh_rate.set(next_rate);
        if let Err(e) = self
            .mpv
            .borrow()
            .set_property("display-fps-override", next_rate)
        {
            warn!("Failed to set display-fps-override={next_rate}: {e}");
        }
    }

    pub fn set_frame_interpolation(&self, enabled: bool) {
        self.frame_interpolation.set(enabled);
        if enabled {
            self.sync_display_refresh_rate();
            let mpv = self.mpv.borrow();
            if let Err(e) = mpv.set_property("video-sync", "display-resample") {
                warn!("Failed to set video-sync=display-resample: {e}");
            }
            if let Err(e) = mpv.set_property("interpolation", true) {
                warn!("Failed to set interpolation=yes: {e}");
            }
            if let Err(e) = mpv.set_property("tscale", "oversample") {
                warn!("Failed to set tscale=oversample: {e}");
            }
        } else {
            let mpv = self.mpv.borrow();
            if let Err(e) = mpv.set_property("interpolation", false) {
                warn!("Failed to set interpolation=no: {e}");
            }
            if let Err(e) = mpv.set_property("video-sync", "audio") {
                warn!("Failed to set video-sync=audio: {e}");
            }
        }
        self.obj().queue_render();
    }

    pub fn set_aspect_ratio(&self, ratio: &str) {
        let normalized = match ratio {
            "16:9" | "16:10" | "21:9" | "4:3" | "fill" => ratio,
            _ => "default",
        };
        *self.aspect_ratio.borrow_mut() = normalized.to_string();

        let mpv = self.mpv.borrow();
        match normalized {
            "fill" => {
                let _ = mpv.set_property("video-aspect-override", "no");
                let _ = mpv.set_property("video-aspect-mode", "container");
                let _ = mpv.set_property("panscan", 1.0_f64);
            }
            "default" => {
                let _ = mpv.set_property("panscan", 0.0_f64);
                let _ = mpv.set_property("video-aspect-override", "no");
                let _ = mpv.set_property("video-aspect-mode", "container");
            }
            custom => {
                let _ = mpv.set_property("panscan", 0.0_f64);
                let _ = mpv.set_property("video-aspect-override", custom);
            }
        }
        self.obj().queue_render();
    }

    pub fn set_sub_scale_override(&self, scale: Option<f64>, restore_default: bool) {
        let valid = scale.filter(|v| v.is_finite() && (0.05..=10.0).contains(v));
        self.sub_scale_override.set(valid);
        let mpv = self.mpv.borrow();
        if let Some(s) = valid {
            if let Err(e) = mpv.set_property("sub-scale", s) {
                warn!("Failed to set sub-scale={s}: {e}");
            }
        } else if restore_default {
            let fallback = self.last_stremio_sub_scale.get().unwrap_or(1.0);
            if let Err(e) = mpv.set_property("sub-scale", fallback) {
                warn!("Failed to restore sub-scale={fallback}: {e}");
            }
        }
    }

    pub fn handle_shell_sub_scale(&self, value: f64) {
        if value.is_finite() {
            self.last_stremio_sub_scale.set(Some(value));
        }
        let target = self.sub_scale_override.get().unwrap_or(value);
        self.set_property("sub-scale", target);
    }

    pub fn set_glsl_shaders(&self, paths: &[std::path::PathBuf]) {
        let mpv = self.mpv.borrow();
        if paths.is_empty() {
            if let Err(e) = mpv.command("change-list", &["glsl-shaders", "clr", ""])
                && let Err(e2) = mpv.set_property("glsl-shaders", String::new())
            {
                warn!("Failed to clear glsl-shaders: {e}; fallback error: {e2}");
            }
            self.obj().queue_render();
            return;
        }

        let joined = paths
            .iter()
            .map(|p| p.to_string_lossy().into_owned())
            .collect::<Vec<_>>()
            .join(":");

        if let Err(e) = mpv.command("change-list", &["glsl-shaders", "set", &joined])
            && let Err(e2) = mpv.set_property("glsl-shaders", joined)
        {
            warn!("Failed to set glsl-shaders: {e}; fallback error: {e2}");
        }
        self.obj().queue_render();
    }

    pub fn get_chapters(&self) -> Vec<super::ChapterInfo> {
        let mpv = self.mpv.borrow();
        let Ok(raw) = mpv.get_property::<String>("chapter-list") else {
            return Vec::new();
        };
        let Ok(serde_json::Value::Array(items)) = serde_json::from_str::<serde_json::Value>(&raw)
        else {
            return Vec::new();
        };

        let mut chapters = items
            .into_iter()
            .enumerate()
            .filter_map(|(idx, item)| {
                let time = item.get("time")?.as_f64()?;
                if !time.is_finite() || time < 0.0 {
                    return None;
                }
                let title = item
                    .get("title")
                    .and_then(|t| t.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
                    .unwrap_or_else(|| format!("Chapter {}", idx + 1));
                Some(super::ChapterInfo { title, time })
            })
            .collect::<Vec<_>>();

        chapters.sort_by(|a, b| a.time.total_cmp(&b.time));
        chapters
    }

    pub fn get_playback_stats(&self) -> super::PlaybackStats {
        let mpv = self.mpv.borrow();

        let get_str = |prop: &str| {
            mpv.get_property::<String>(prop)
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        };
        let get_i64 = |prop: &str| mpv.get_property::<i64>(prop).ok();
        let get_f64 = |prop: &str| mpv.get_property::<f64>(prop).ok().filter(|v| v.is_finite());
        let get_bool = |prop: &str| mpv.get_property::<bool>(prop).unwrap_or(false);

        let active_shaders = match mpv.get_property::<String>("glsl-shaders") {
            Ok(raw) => parse_shader_list(&raw),
            Err(_) => Vec::new(),
        };

        let obj = self.obj();
        let scale_factor = i64::from(obj.scale_factor().max(1));
        let widget_w = i64::from(obj.width()) * scale_factor;
        let widget_h = i64::from(obj.height()) * scale_factor;
        let output_width = (widget_w > 0)
            .then_some(widget_w)
            .or_else(|| get_i64("osd-width").filter(|&v| v > 0));
        let output_height = (widget_h > 0)
            .then_some(widget_h)
            .or_else(|| get_i64("osd-height").filter(|&v| v > 0));

        super::PlaybackStats {
            media_title: get_str("media-title"),
            path: get_str("path"),
            video_codec: get_str("video-codec"),
            video_format: get_str("video-format"),
            width: get_i64("width"),
            height: get_i64("height"),
            dwidth: get_i64("dwidth"),
            dheight: get_i64("dheight"),
            output_width,
            output_height,
            container_fps: get_f64("container-fps"),
            estimated_vf_fps: get_f64("estimated-vf-fps"),
            display_fps: get_f64("display-fps").filter(|&v| v > 0.0).or_else(|| {
                let cached = self.display_refresh_rate.get();
                (cached > 0.0).then_some(cached)
            }),
            hwdec_current: get_str("hwdec-current"),
            video_bitrate: get_f64("video-bitrate"),
            color_primaries: get_str("video-params/primaries"),
            color_gamma: get_str("video-params/gamma"),
            color_matrix: get_str("video-params/colormatrix"),
            sig_peak: get_f64("video-params/sig-peak"),
            pixel_format: get_str("video-params/pixelformat"),
            audio_codec: get_str("audio-codec-name"),
            audio_channels: get_str("audio-params/hr-channels")
                .or_else(|| get_str("audio-params/channels")),
            audio_sample_rate: get_i64("audio-params/samplerate"),
            audio_bitrate: get_f64("audio-bitrate"),
            dropped_frames: get_i64("frame-drop-count"),
            decoder_dropped_frames: get_i64("decoder-frame-drop-count"),
            mistimed_frames: get_i64("mistimed-frame-count"),
            avsync: get_f64("avsync"),
            cache_duration: get_f64("demuxer-cache-duration"),
            cache_speed: get_f64("cache-speed"),
            paused_for_cache: get_bool("paused-for-cache"),
            speed: get_f64("speed"),
            volume: get_f64("volume"),
            time_pos: get_f64("time-pos"),
            duration: get_f64("duration"),
            active_shaders,
        }
    }
}

fn parse_shader_list(raw: &str) -> Vec<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }

    let raw_paths: Vec<String> = if let Ok(serde_json::Value::Array(arr)) =
        serde_json::from_str::<serde_json::Value>(trimmed)
    {
        arr.into_iter()
            .filter_map(|v| v.as_str().map(str::to_string))
            .collect()
    } else {
        trimmed
            .split(':')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .collect()
    };

    raw_paths
        .into_iter()
        .filter_map(|p| {
            std::path::Path::new(&p)
                .file_name()
                .and_then(|n| n.to_str())
                .map(str::to_string)
                .or(Some(p))
        })
        .collect()
}

#[glib::object_subclass]
impl ObjectSubclass for Video {
    const NAME: &'static str = "Video";
    type Type = super::Video;
    type ParentType = gtk::GLArea;
}

#[glib::derived_properties]
impl ObjectImpl for Video {
    fn signals() -> &'static [Signal] {
        static SIGNALS: OnceLock<Vec<Signal>> = OnceLock::new();
        SIGNALS.get_or_init(|| {
            vec![
                Signal::builder("property-changed")
                    .param_types([str::static_type(), Variant::static_type()])
                    .build(),
                Signal::builder("playback-started").build(),
                Signal::builder("video-ready")
                    .param_types([u64::static_type(), bool::static_type()])
                    .build(),
                Signal::builder("playback-ended")
                    .param_types([str::static_type()])
                    .build(),
            ]
        })
    }
}

impl WidgetImpl for Video {
    fn realize(&self) {
        self.parent_realize();

        let object = self.obj();
        object.make_current();

        if object.error().is_some() {
            return;
        }

        if let Some(context) = object.context() {
            let mut mpv = self.mpv.borrow_mut();
            let (sender, receiver) = flume::unbounded::<EventCallback>();

            spawn_local!(clone!(
                #[weak(rename_to = video)]
                self,
                #[weak]
                object,
                async move {
                    while let Ok(event) = receiver.recv_async().await {
                        match event {
                            EventCallback::Render => {
                                object.queue_render();
                            }
                            EventCallback::Events => {
                                video.on_event(|event| match event {
                                    MpvEvent::StartFile { playlist_entry_id } => {
                                        if video
                                            .stream_tracker
                                            .borrow_mut()
                                            .on_start_file(playlist_entry_id)
                                        {
                                            object.emit_by_name::<()>("playback-started", &[]);
                                        }
                                    }
                                    MpvEvent::FileLoaded => {
                                        video.stream_tracker.borrow_mut().on_file_loaded();
                                    }
                                    MpvEvent::PlaybackRestart => {
                                        if let Some(load_id) =
                                            video.stream_tracker.borrow_mut().on_playback_restart()
                                        {
                                            video.sync_buffering_properties();
                                            object.emit_by_name::<()>(
                                                "video-ready",
                                                &[&load_id, &true],
                                            );
                                            object.queue_render();
                                        }
                                    }
                                    MpvEvent::PropertyChange {
                                        name,
                                        value,
                                        reply_userdata,
                                    } => {
                                        let is_current = video
                                            .observed_properties
                                            .borrow()
                                            .is_current(&name, reply_userdata);
                                        if !is_current {
                                            return;
                                        }

                                        if let Some(value) = value {
                                            object.emit_by_name::<()>(
                                                "property-changed",
                                                &[&name, &value],
                                            );
                                        }
                                    }
                                    MpvEvent::EndFile {
                                        reason,
                                        error,
                                        playlist_entry_id,
                                    } => {
                                        if error < 0 {
                                            error!("MPV ended file {playlist_entry_id} with error: {error}");
                                        }
                                        if let Some(reason) = video
                                            .stream_tracker
                                            .borrow_mut()
                                            .on_end_file(reason, error, playlist_entry_id)
                                        {
                                            object.queue_render();
                                            object.emit_by_name::<()>(
                                                "playback-ended",
                                                &[&reason.to_string()],
                                            );
                                        }
                                    }
                                    MpvEvent::Error(e) => {
                                        error!("MPV errored with: {e}");
                                    }
                                    MpvEvent::Other => {}
                                });
                            }
                        }
                    }
                }
            ));

            let wakeup_sender = sender.clone();
            mpv.set_wakeup_callback(move || {
                wakeup_sender.send(EventCallback::Events).ok();
            });
            // Drain any events queued before the wakeup callback was registered.
            sender.send(EventCallback::Events).ok();

            let mut render_params = vec![
                RenderParam::ApiType(RenderParamApiType::OpenGl),
                RenderParam::InitParams(OpenGLInitParams {
                    get_proc_address,
                    ctx: context,
                }),
            ];

            let display = object.display();
            if let Ok(display) = display.downcast::<WaylandDisplay>()
                && let Some(display) = display.wl_display()
            {
                render_params.push(RenderParam::WaylandDisplay(
                    display.id().as_ptr() as *const c_void
                ));
            }

            let mpv_handle = unsafe { mpv.ctx.as_mut() };
            let mut render_context = RenderContext::new(mpv_handle, render_params)
                .expect("Failed to create render context");

            let render_sender = sender.clone();
            render_context.set_update_callback(move || {
                render_sender.send(EventCallback::Render).ok();
            });

            *self.render_context.borrow_mut() = Some(render_context);
        }

        self.sync_display_refresh_rate();
        if let Some(surface) = object.native().and_then(|n| n.surface()) {
            surface.connect_enter_monitor(clone!(
                #[weak(rename_to = video)]
                self,
                move |_, _| {
                    video.sync_display_refresh_rate();
                }
            ));
        }
    }

    fn unrealize(&self) {
        self.obj().make_current();
        if let Some(render_context) = self.render_context.borrow_mut().take() {
            drop(render_context);
        }

        self.parent_unrealize();
    }
}

impl GLAreaImpl for Video {
    fn render(&self, _context: &GLContext) -> Propagation {
        let object = self.obj();

        let mut fbo = 0;
        unsafe {
            epoxy::GetIntegerv(epoxy::FRAMEBUFFER_BINDING, &mut fbo);
        }

        let scale_factor = object.scale_factor();
        let width = object.width() * scale_factor;
        let height = object.height() * scale_factor;

        if let Some(ref render_context) = *self.render_context.borrow() {
            render_context
                .render::<GLContext>(fbo, width, height, true)
                .expect("Failed to render");
        }

        Propagation::Stop
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use libmpv2::events::{Event, PropertyData};

    fn test_mpv() -> Mpv {
        gettextrs::setlocale(gettextrs::LocaleCategory::LcNumeric, "C")
            .expect("Failed to set LC_NUMERIC to C");
        Mpv::with_initializer(|init| {
            init.set_property("vo", "null")?;
            init.set_property("ao", "null")?;
            init.set_property("terminal", "no")?;
            init.set_property("msg-level", "all=no")?;
            Ok(())
        })
        .expect("Failed to create test mpv")
    }

    #[test]
    fn observer_registry_deduplicates_and_reemits_initial_value() {
        let mpv = test_mpv();
        let mut registry = PropertyObserverRegistry::default();

        registry.observe(&mpv, "pause", Format::Flag);
        let first_id = *registry.observers.get("pause").unwrap();
        assert_eq!(first_id, 1);
        assert!(registry.is_current("pause", first_id));

        // Drain initial event from first observation.
        while mpv.wait_event(0.0).is_some() {}

        // Re-observing the same property replaces the old observer without leaking duplicates
        // and triggers a fresh initial PropertyChange event with the new observer ID.
        registry.observe(&mpv, "pause", Format::Flag);
        let second_id = *registry.observers.get("pause").unwrap();
        assert_eq!(second_id, 2);
        assert!(!registry.is_current("pause", first_id));
        assert!(registry.is_current("pause", second_id));

        let mut received_new_initial = 0;
        let mut received_stale = 0;
        while let Some(Ok(event)) = mpv.wait_event(0.05) {
            if let Event::PropertyChange {
                name: "pause",
                reply_userdata,
                ..
            } = event
            {
                if registry.is_current("pause", reply_userdata) {
                    received_new_initial += 1;
                } else {
                    received_stale += 1;
                }
            }
        }
        assert_eq!(received_new_initial, 1);
        assert_eq!(received_stale, 0);

        // Changing the property should now produce exactly one PropertyChange event (no duplicate).
        mpv.set_property("pause", true).unwrap();
        let mut received_on_change = 0;
        while let Some(Ok(event)) = mpv.wait_event(0.05) {
            if let Event::PropertyChange {
                name: "pause",
                change: PropertyData::Flag(true),
                reply_userdata,
            } = event
                && registry.is_current("pause", reply_userdata)
            {
                received_on_change += 1;
            }
        }
        assert_eq!(received_on_change, 1);
    }

    #[test]
    fn observers_survive_end_file_and_keep_reporting_for_next_property_change() {
        let mpv = test_mpv();
        let mut registry = PropertyObserverRegistry::default();

        registry.observe(&mpv, "pause", Format::Flag);
        registry.observe(&mpv, "volume", Format::Double);
        assert_ne!(
            registry.observers.get("pause"),
            registry.observers.get("volume")
        );

        // Drain initial events.
        while mpv.wait_event(0.0).is_some() {}

        // Simulate a property update after a stop command (without unobserving all properties).
        mpv.command("stop", &[]).unwrap();
        mpv.set_property("volume", 75.0).unwrap();

        let mut saw_volume = false;
        while let Some(Ok(event)) = mpv.wait_event(0.05) {
            if let Event::PropertyChange {
                name: "volume",
                change: PropertyData::Double(v),
                reply_userdata,
            } = event
                && registry.is_current("volume", reply_userdata)
                && (v - 75.0).abs() < 0.01
            {
                saw_volume = true;
            }
        }
        assert!(saw_volume);
    }

    fn loadfile_replace(mpv: &Mpv, tracker: &mut StreamTracker, target: &str) -> (i64, u64) {
        mpv.command("loadfile", &[target]).unwrap();
        let entry_id = mpv.get_property::<i64>("playlist/0/id").unwrap();
        let load_id = tracker.on_loadfile_replace(Some(entry_id));
        (entry_id, load_id)
    }

    fn drain_tracked_events(mpv: &Mpv, tracker: &mut StreamTracker) -> Vec<String> {
        let mut emitted = Vec::new();
        while let Some(event) = poll_mpv_event(mpv, 0.2) {
            match event {
                MpvEvent::StartFile { playlist_entry_id } => {
                    if tracker.on_start_file(playlist_entry_id) {
                        emitted.push(format!("start:{playlist_entry_id}"));
                    }
                }
                MpvEvent::FileLoaded => {
                    tracker.on_file_loaded();
                }
                MpvEvent::PlaybackRestart => {
                    if let Some(load_id) = tracker.on_playback_restart() {
                        emitted.push(format!("ready:{load_id}"));
                    }
                }
                MpvEvent::EndFile {
                    reason,
                    error,
                    playlist_entry_id,
                } => {
                    if let Some(reason) = tracker.on_end_file(reason, error, playlist_entry_id) {
                        emitted.push(format!("end:{playlist_entry_id}:{reason}"));
                    }
                }
                _ => {}
            }
        }
        emitted
    }

    #[test]
    fn rapid_loadfile_replace_ignores_superseded_and_reports_final_end() {
        let mpv = test_mpv();
        let mut tracker = StreamTracker::default();

        // Rapidly switch between three streams without draining events in between.
        let (id1, _) = loadfile_replace(&mpv, &mut tracker, "/nonexistent/stream_1.mkv");
        let (id2, _) = loadfile_replace(&mpv, &mut tracker, "/nonexistent/stream_2.mkv");
        let (id3, _) = loadfile_replace(&mpv, &mut tracker, "/nonexistent/stream_3.mkv");
        assert!(id1 < id2 && id2 < id3);

        let emitted = drain_tracked_events(&mpv, &mut tracker);
        assert_eq!(
            emitted,
            vec![format!("start:{id3}"), format!("end:{id3}:error")]
        );
    }

    #[test]
    fn stop_then_loadfile_suppresses_stale_start_and_stop_events() {
        let mpv = test_mpv();
        let mut tracker = StreamTracker::default();

        // Start a synthetic long-running stream (lavfi color source) so mpv queues StartFile(id1).
        let (id1, _) = loadfile_replace(&mpv, &mut tracker, "av://lavfi:color=c=black:s=64x64:d=5");
        // Give mpv's core a moment to start entry 1 and queue StartFile(id1) without draining it.
        std::thread::sleep(std::time::Duration::from_millis(100));

        // Simulate rapid stream switch: stop + loadfile(new stream) before events are drained.
        mpv.command("stop", &[]).unwrap();
        tracker.on_stop();
        let (id2, _) = loadfile_replace(&mpv, &mut tracker, "/nonexistent/stream_next.mkv");
        assert!(id2 > id1);

        let emitted = drain_tracked_events(&mpv, &mut tracker);
        assert_eq!(
            emitted,
            vec![format!("start:{id2}"), format!("end:{id2}:error")]
        );
    }

    #[test]
    fn normal_stop_without_replacement_still_emits_stop() {
        let mpv = test_mpv();
        let mut tracker = StreamTracker::default();

        let (id1, _) = loadfile_replace(&mpv, &mut tracker, "av://lavfi:color=c=black:s=64x64:d=5");
        // Wait until entry 1 has started.
        let mut started = false;
        while let Some(event) = poll_mpv_event(&mpv, 0.2) {
            if let MpvEvent::StartFile { playlist_entry_id } = event
                && tracker.on_start_file(playlist_entry_id)
            {
                assert_eq!(playlist_entry_id, id1);
                started = true;
                break;
            }
        }
        assert!(started);

        mpv.command("stop", &[]).unwrap();
        tracker.on_stop();
        let emitted = drain_tracked_events(&mpv, &mut tracker);
        assert_eq!(emitted, vec![format!("end:{id1}:stop")]);
    }

    #[test]
    fn instant_stream_emits_video_ready_with_matching_load_id() {
        let mpv = test_mpv();
        let mut tracker = StreamTracker::default();

        let (id1, load_id_1) =
            loadfile_replace(&mpv, &mut tracker, "av://lavfi:color=c=black:s=64x64:d=5");
        let emitted_first = drain_tracked_events(&mpv, &mut tracker);
        assert_eq!(
            emitted_first,
            vec![format!("start:{id1}"), format!("ready:{load_id_1}")]
        );

        let (id2, load_id_2) =
            loadfile_replace(&mpv, &mut tracker, "av://lavfi:color=c=blue:s=64x64:d=5");
        let (id3, load_id_3) =
            loadfile_replace(&mpv, &mut tracker, "av://lavfi:color=c=green:s=64x64:d=5");
        assert!(id1 < id2 && id2 < id3);
        assert!(load_id_1 < load_id_2 && load_id_2 < load_id_3);

        let emitted_switch = drain_tracked_events(&mpv, &mut tracker);
        assert_eq!(
            emitted_switch,
            vec![format!("start:{id3}"), format!("ready:{load_id_3}")]
        );
    }

    #[test]
    fn stop_suppresses_stale_ready_and_maps_aborted_error_to_stop() {
        let mut tracker = StreamTracker::default();

        let _load_id = tracker.on_loadfile_replace(Some(10));
        tracker.on_stop();

        assert!(!tracker.on_start_file(10));
        tracker.on_file_loaded();
        assert_eq!(tracker.on_playback_restart(), None);
        assert_eq!(
            tracker.on_end_file(mpv_end_file_reason::Error, -1, 10),
            Some("stop")
        );
    }

    #[test]
    fn redirect_preserves_active_load_id_until_target_is_ready() {
        let mut tracker = StreamTracker::default();

        let load_id = tracker.on_loadfile_replace(Some(1));
        assert!(tracker.on_start_file(1));
        assert_eq!(
            tracker.on_end_file(mpv_end_file_reason::Redirect, 0, 1),
            None
        );
        assert!(tracker.on_start_file(2));
        tracker.on_file_loaded();
        assert_eq!(tracker.on_playback_restart(), Some(load_id));
    }
}
