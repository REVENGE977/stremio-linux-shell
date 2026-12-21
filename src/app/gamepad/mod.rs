use std::{
    collections::{HashMap, HashSet},
    env,
    ffi::CString,
    fs, mem,
    os::unix::io::RawFd,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};

use serde::Serialize;
use tracing::{info, warn};

// Linux evdev constants
const EV_SYN: u16 = 0x00;
const EV_KEY: u16 = 0x01;
const EV_ABS: u16 = 0x03;

const SYN_DROPPED: u16 = 0x03;

const BTN_TRIGGER: u16 = 0x120;
const BTN_THUMB: u16 = 0x121;
const BTN_THUMB2: u16 = 0x122;
const BTN_TOP: u16 = 0x123;
const BTN_TOP2: u16 = 0x124;
const BTN_PINKIE: u16 = 0x125;
const BTN_BASE: u16 = 0x126;
const BTN_BASE2: u16 = 0x127;
const BTN_BASE3: u16 = 0x128;
const BTN_BASE4: u16 = 0x129;
const BTN_BASE5: u16 = 0x12a;
const BTN_BASE6: u16 = 0x12b;

const BTN_SOUTH: u16 = 0x130; // A / Cross / Switch B
const BTN_EAST: u16 = 0x131; // B / Circle / Switch A
const BTN_NORTH: u16 = 0x133; // Kernel BTN_X / physical North (Triangle on PS, X on Switch, X on xpad)
const BTN_WEST: u16 = 0x134; // Kernel BTN_Y / physical West (Square on PS, Y on Switch, Y on xpad)
const BTN_TL: u16 = 0x136; // LB / L1
const BTN_TR: u16 = 0x137; // RB / R1
const BTN_TL2: u16 = 0x138; // LT / L2
const BTN_TR2: u16 = 0x139; // RT / R2
const BTN_SELECT: u16 = 0x13a;
const BTN_START: u16 = 0x13b;
const BTN_THUMBL: u16 = 0x13d;
const BTN_THUMBR: u16 = 0x13e;

const BTN_DPAD_UP: u16 = 0x220;
const BTN_DPAD_DOWN: u16 = 0x221;
const BTN_DPAD_LEFT: u16 = 0x222;
const BTN_DPAD_RIGHT: u16 = 0x223;

const ABS_X: u16 = 0x00;
const ABS_Y: u16 = 0x01;
const ABS_Z: u16 = 0x02;
const ABS_RX: u16 = 0x03;
const ABS_RY: u16 = 0x04;
const ABS_RZ: u16 = 0x05;
const ABS_GAS: u16 = 0x09;
const ABS_BRAKE: u16 = 0x0a;
const ABS_HAT0X: u16 = 0x10;
const ABS_HAT0Y: u16 = 0x11;

const KEY_MAX: usize = 0x2ff;
const ABS_MAX: usize = 0x3f;

const VENDOR_MICROSOFT: u16 = 0x045e;
const VENDOR_SONY: u16 = 0x054c;
const VENDOR_NINTENDO: u16 = 0x057e;
const VENDOR_TWIN_USB: u16 = 0x0810;
const VENDOR_VALVE: u16 = 0x28de;
const PRODUCT_VALVE_STEAM_DECK_NEPTUNE: u16 = 0x1205;
const PRODUCT_VALVE_STEAM_VIRTUAL_GAMEPAD: u16 = 0x11ff;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct InputId {
    bustype: u16,
    vendor: u16,
    product: u16,
    version: u16,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct InputAbsInfo {
    value: i32,
    minimum: i32,
    maximum: i32,
    fuzz: i32,
    flat: i32,
    resolution: i32,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct InputEvent {
    tv_sec: libc::time_t,
    tv_usec: libc::suseconds_t,
    type_: u16,
    code: u16,
    value: i32,
}

const IOC_NRBITS: u32 = 8;
const IOC_TYPEBITS: u32 = 8;
const IOC_SIZEBITS: u32 = 14;
const IOC_NRSHIFT: u32 = 0;
const IOC_TYPESHIFT: u32 = IOC_NRSHIFT + IOC_NRBITS;
const IOC_SIZESHIFT: u32 = IOC_TYPESHIFT + IOC_TYPEBITS;
const IOC_DIRSHIFT: u32 = IOC_SIZESHIFT + IOC_SIZEBITS;
const IOC_READ: u32 = 2;

const fn ior(ty: u8, nr: u8, size: usize) -> libc::c_ulong {
    ((IOC_READ << IOC_DIRSHIFT)
        | ((ty as u32) << IOC_TYPESHIFT)
        | ((nr as u32) << IOC_NRSHIFT)
        | ((size as u32) << IOC_SIZESHIFT)) as libc::c_ulong
}

const EVIOCGID: libc::c_ulong = ior(b'E', 0x02, mem::size_of::<InputId>());

const fn eviocgname(len: usize) -> libc::c_ulong {
    ior(b'E', 0x06, len)
}

const fn eviocgkey(len: usize) -> libc::c_ulong {
    ior(b'E', 0x18, len)
}

const fn eviocgbit(ev: u8, len: usize) -> libc::c_ulong {
    ior(b'E', 0x20 + ev, len)
}

const fn eviocgabs(abs: u8) -> libc::c_ulong {
    ior(b'E', 0x40 + abs, mem::size_of::<InputAbsInfo>())
}

fn bit_is_set(bits: &[u8], bit: usize) -> bool {
    let idx = bit / 8;
    idx < bits.len() && (bits[idx] & (1 << (bit % 8))) != 0
}

pub fn is_gamescope_session() -> bool {
    env::var_os("GAMESCOPE_WAYLAND_DISPLAY").is_some() || env::var_os("SteamGamepadUI").is_some()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct VidPidFilter {
    vendor: Option<u16>,
    product: Option<u16>,
}

impl VidPidFilter {
    fn matches(&self, vendor: u16, product: u16) -> bool {
        self.vendor.is_none_or(|v| v == vendor) && self.product.is_none_or(|p| p == product)
    }
}

#[derive(Debug, Clone, Default)]
struct SdlIgnoreRules {
    ignore: Vec<VidPidFilter>,
    except: Vec<VidPidFilter>,
    allow_steam_virtual: bool,
}

fn parse_hex_id(token: &str) -> Option<Option<u16>> {
    let trimmed = token.trim();
    if trimmed.is_empty() || trimmed == "*" {
        return Some(None);
    }
    let hex = trimmed
        .strip_prefix("0x")
        .or_else(|| trimmed.strip_prefix("0X"))
        .unwrap_or(trimmed);
    let val = u16::from_str_radix(hex, 16).ok()?;
    if val == 0 {
        Some(None)
    } else {
        Some(Some(val))
    }
}

fn parse_vid_pid_list(raw: &str) -> Vec<VidPidFilter> {
    raw.split(',')
        .filter_map(|entry| {
            let trimmed = entry.trim();
            if trimmed.is_empty() {
                return None;
            }
            let (v_str, p_str) = match trimmed.split_once('/') {
                Some((v, p)) => (v, p),
                None => (trimmed, "*"),
            };
            let vendor = parse_hex_id(v_str)?;
            let product = parse_hex_id(p_str)?;
            if vendor.is_none() && product.is_none() {
                return None;
            }
            Some(VidPidFilter { vendor, product })
        })
        .collect()
}

impl SdlIgnoreRules {
    fn from_env() -> Self {
        let ignore_raw = env::var("SDL_GAMECONTROLLER_IGNORE_DEVICES").unwrap_or_default();
        let except_raw = env::var("SDL_GAMECONTROLLER_IGNORE_DEVICES_EXCEPT").unwrap_or_default();
        let allow_steam_virtual = env::var("SDL_GAMECONTROLLER_ALLOW_STEAM_VIRTUAL_GAMEPAD")
            .map(|v| v.trim() != "0")
            .unwrap_or(true);
        Self::parse(&ignore_raw, &except_raw, allow_steam_virtual)
    }

    fn parse(ignore_raw: &str, except_raw: &str, allow_steam_virtual: bool) -> Self {
        Self {
            ignore: parse_vid_pid_list(ignore_raw),
            except: parse_vid_pid_list(except_raw),
            allow_steam_virtual,
        }
    }

    /// Matches SDL2's `SDL_ShouldIgnoreJoystick` semantics used by Steam Input / SteamOS.
    fn should_ignore(&self, vendor: u16, product: u16, name: &str) -> bool {
        let is_steam_virtual = is_steam_virtual_gamepad(vendor, product, name);
        if is_steam_virtual && !self.allow_steam_virtual {
            return true;
        }
        if !self.except.is_empty() {
            return !self.except.iter().any(|f| f.matches(vendor, product));
        }
        self.ignore.iter().any(|f| f.matches(vendor, product))
    }
}

fn is_steam_virtual_gamepad(vendor: u16, product: u16, name: &str) -> bool {
    (vendor == VENDOR_VALVE && product == PRODUCT_VALVE_STEAM_VIRTUAL_GAMEPAD)
        || name.to_ascii_lowercase().contains("steam virtual gamepad")
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectedControllerInfo {
    pub id: String,
    pub name: String,
    pub glyph_style: String,
    pub is_standard_mapped: bool,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct ControllerButtonsState {
    pub a: f32,
    pub b: f32,
    pub x: f32,
    pub y: f32,
    pub lb: f32,
    pub rb: f32,
    pub lt: f32,
    pub rt: f32,
    pub select: f32,
    pub start: f32,
    pub l3: f32,
    pub r3: f32,
    pub dpup: f32,
    pub dpdown: f32,
    pub dpleft: f32,
    pub dpright: f32,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct ControllerAxesState {
    pub lx: f32,
    pub ly: f32,
    pub rx: f32,
    pub ry: f32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum HostControllerEvent {
    Connected {
        controller: ConnectedControllerInfo,
    },
    Disconnected {
        id: String,
    },
    State {
        id: String,
        buttons: ControllerButtonsState,
        axes: ControllerAxesState,
        focused: bool,
    },
}

pub fn infer_glyph_style(name: &str, vendor: u16) -> &'static str {
    let lower = name.to_ascii_lowercase();
    if vendor == VENDOR_SONY
        || vendor == VENDOR_TWIN_USB
        || lower.contains("dualshock")
        || lower.contains("dualsense")
        || lower.contains("playstation")
        || lower.contains("ps2")
        || lower.contains("ps3")
        || lower.contains("ps4")
        || lower.contains("ps5")
        || lower.contains("ps(r)")
        || lower.contains("twin usb")
    {
        return "playstation";
    }
    if vendor == VENDOR_NINTENDO
        || lower.contains("nintendo")
        || lower.contains("switch")
        || lower.contains("joy-con")
        || lower.contains("pro controller")
    {
        return "nintendo";
    }
    if vendor == VENDOR_MICROSOFT
        || vendor == VENDOR_VALVE
        || lower.contains("xbox")
        || lower.contains("x-box")
        || lower.contains("xinput")
        || lower.contains("steam")
    {
        return "xbox";
    }
    "generic"
}

/// Returns true for Linux kernel drivers (`hid-playstation`, `hid-sony`, `hid-nintendo`)
/// that follow the physical compass spec (`BTN_WEST=0x134` = West/Square/Switch-Y,
/// `BTN_NORTH=0x133` = North/Triangle/Switch-X), as opposed to `xpad` / Steam Virtual
/// Gamepad which map `0x133` -> X (West) and `0x134` -> Y (North).
pub fn uses_physical_compass_face_buttons(vendor: u16, glyph_style: &str) -> bool {
    vendor == VENDOR_SONY
        || vendor == VENDOR_NINTENDO
        || glyph_style == "playstation"
        || glyph_style == "nintendo"
}

pub fn normalize_stick_axis(raw: i32, min: i32, max: i32) -> f32 {
    if max <= min {
        return 0.0;
    }
    let span = (max - min) as f32;
    let norm = ((raw - min) as f32 / span) * 2.0 - 1.0;
    norm.clamp(-1.0, 1.0)
}

pub fn normalize_trigger_axis(raw: i32, min: i32, max: i32) -> f32 {
    if max <= min {
        return 0.0;
    }
    let norm = (raw - min) as f32 / (max - min) as f32;
    norm.clamp(0.0, 1.0)
}

pub fn normalize_trigger_with_baseline(raw_norm: f32, baseline: &mut f32) -> f32 {
    let clamped = raw_norm.clamp(0.0, 1.0);
    if clamped < *baseline {
        *baseline = if clamped < 0.02 { 0.0 } else { clamped };
    }
    let span = 1.0 - *baseline;
    if span <= 0.05 {
        return 0.0;
    }
    ((clamped - *baseline) / span).clamp(0.0, 1.0)
}

struct OpenedEvdev {
    fd: RawFd,
    input_id: InputId,
    info: ConnectedControllerInfo,
    is_gamepad_buttons: bool,
    physical_compass_face: bool,
    has_analog_right_stick_rx_ry: bool,
    has_analog_triggers: bool,
    abs_info: HashMap<u16, InputAbsInfo>,
    stuck_initial_buttons: HashSet<u16>,
    saturated_initial_axes: HashSet<u16>,
    lt_baseline: f32,
    rt_baseline: f32,
    buttons: ControllerButtonsState,
    axes: ControllerAxesState,
    dirty: bool,
    last_emit: Instant,
}

impl Drop for OpenedEvdev {
    fn drop(&mut self) {
        unsafe {
            libc::close(self.fd);
        }
    }
}

fn try_open_evdev(path: &str, ignore_rules: &SdlIgnoreRules) -> Option<OpenedEvdev> {
    let c_path = CString::new(path).ok()?;
    let fd = unsafe {
        libc::open(
            c_path.as_ptr(),
            libc::O_RDONLY | libc::O_NONBLOCK | libc::O_CLOEXEC,
        )
    };
    if fd < 0 {
        return None;
    }

    let mut ev_bits = [0u8; 4];
    let mut key_bits = [0u8; (KEY_MAX / 8) + 1];
    let mut abs_bits = [0u8; (ABS_MAX / 8) + 1];

    unsafe {
        if libc::ioctl(fd, eviocgbit(0, ev_bits.len()), ev_bits.as_mut_ptr()) < 0 {
            libc::close(fd);
            return None;
        }
        let has_key = bit_is_set(&ev_bits, EV_KEY as usize);
        let has_abs = bit_is_set(&ev_bits, EV_ABS as usize);
        if !has_key || !has_abs {
            libc::close(fd);
            return None;
        }
        if libc::ioctl(
            fd,
            eviocgbit(EV_KEY as u8, key_bits.len()),
            key_bits.as_mut_ptr(),
        ) < 0
            || libc::ioctl(
                fd,
                eviocgbit(EV_ABS as u8, abs_bits.len()),
                abs_bits.as_mut_ptr(),
            ) < 0
        {
            libc::close(fd);
            return None;
        }
    }

    let has_gamepad_btn = bit_is_set(&key_bits, BTN_SOUTH as usize)
        || bit_is_set(&key_bits, BTN_EAST as usize)
        || bit_is_set(&key_bits, BTN_START as usize);
    let has_joystick_btn =
        bit_is_set(&key_bits, BTN_TRIGGER as usize) && bit_is_set(&key_bits, BTN_THUMB as usize);
    let has_sticks = bit_is_set(&abs_bits, ABS_X as usize) && bit_is_set(&abs_bits, ABS_Y as usize);

    if !(has_gamepad_btn || has_joystick_btn) || !has_sticks {
        unsafe { libc::close(fd) };
        return None;
    }

    let mut name_buf = [0u8; 256];
    let name = unsafe {
        let len = libc::ioctl(fd, eviocgname(name_buf.len()), name_buf.as_mut_ptr());
        if len > 0 {
            let slice = &name_buf[..(len as usize).min(name_buf.len())];
            let nul = slice.iter().position(|&b| b == 0).unwrap_or(slice.len());
            String::from_utf8_lossy(&slice[..nul]).trim().to_string()
        } else {
            "Game Controller".to_string()
        }
    };

    // Skip motion/touchpad sub-devices (e.g. DualSense Motion Sensors / Touchpad)
    let lower_name = name.to_ascii_lowercase();
    if lower_name.contains("motion sensor")
        || lower_name.contains("touchpad")
        || lower_name.contains("accelerometer")
        || lower_name.contains("gyro")
    {
        unsafe { libc::close(fd) };
        return None;
    }

    let mut input_id = InputId::default();
    unsafe {
        let _ = libc::ioctl(fd, EVIOCGID, &mut input_id as *mut InputId);
    }

    if ignore_rules.should_ignore(input_id.vendor, input_id.product, &name) {
        unsafe { libc::close(fd) };
        return None;
    }

    let mut abs_info = HashMap::new();
    for &code in &[
        ABS_X, ABS_Y, ABS_Z, ABS_RX, ABS_RY, ABS_RZ, ABS_GAS, ABS_BRAKE, ABS_HAT0X, ABS_HAT0Y,
    ] {
        if bit_is_set(&abs_bits, code as usize) {
            let mut info = InputAbsInfo::default();
            if unsafe { libc::ioctl(fd, eviocgabs(code as u8), &mut info as *mut InputAbsInfo) }
                >= 0
            {
                abs_info.insert(code, info);
            }
        }
    }

    // Snapshot initially pressed keys so stuck adapter buttons are ignored until released.
    let mut stuck_initial_buttons = HashSet::new();
    let mut key_state = [0u8; (KEY_MAX / 8) + 1];
    if unsafe { libc::ioctl(fd, eviocgkey(key_state.len()), key_state.as_mut_ptr()) } >= 0 {
        for &code in &[
            BTN_SOUTH,
            BTN_EAST,
            BTN_NORTH,
            BTN_WEST,
            BTN_TL,
            BTN_TR,
            BTN_TL2,
            BTN_TR2,
            BTN_SELECT,
            BTN_START,
            BTN_THUMBL,
            BTN_THUMBR,
            BTN_DPAD_UP,
            BTN_DPAD_DOWN,
            BTN_DPAD_LEFT,
            BTN_DPAD_RIGHT,
            BTN_TRIGGER,
            BTN_THUMB,
            BTN_THUMB2,
            BTN_TOP,
            BTN_TOP2,
            BTN_PINKIE,
            BTN_BASE,
            BTN_BASE2,
            BTN_BASE3,
            BTN_BASE4,
            BTN_BASE5,
            BTN_BASE6,
        ] {
            if bit_is_set(&key_state, code as usize) {
                stuck_initial_buttons.insert(code);
            }
        }
    }

    let has_analog_right_stick_rx_ry =
        abs_info.contains_key(&ABS_RX) && abs_info.contains_key(&ABS_RY);
    let has_analog_triggers = if has_analog_right_stick_rx_ry {
        abs_info.contains_key(&ABS_Z)
            || abs_info.contains_key(&ABS_RZ)
            || abs_info.contains_key(&ABS_BRAKE)
            || abs_info.contains_key(&ABS_GAS)
    } else {
        abs_info.contains_key(&ABS_BRAKE) || abs_info.contains_key(&ABS_GAS)
    };

    // Detect saturated initial stick axes (e.g. uncentered DirectInput adapters).
    let mut saturated_initial_axes = HashSet::new();
    let stick_codes: &[u16] = if has_analog_right_stick_rx_ry {
        &[ABS_X, ABS_Y, ABS_RX, ABS_RY]
    } else {
        &[ABS_X, ABS_Y, ABS_Z, ABS_RZ]
    };
    for &code in stick_codes {
        if let Some(info) = abs_info.get(&code) {
            let norm = normalize_stick_axis(info.value, info.minimum, info.maximum);
            if norm.abs() > 0.45 {
                saturated_initial_axes.insert(code);
            }
        }
    }

    // Record initial trigger resting baselines (guards against drivers that report centered 0.5 at rest).
    let read_trigger_baseline = |codes: &[u16]| -> f32 {
        for &code in codes {
            if let Some(info) = abs_info.get(&code) {
                let raw = normalize_trigger_axis(info.value, info.minimum, info.maximum);
                return if raw >= 0.02 { raw } else { 0.0 };
            }
        }
        0.0
    };
    let lt_baseline = if has_analog_right_stick_rx_ry {
        read_trigger_baseline(&[ABS_Z, ABS_BRAKE])
    } else {
        read_trigger_baseline(&[ABS_BRAKE])
    };
    let rt_baseline = if has_analog_right_stick_rx_ry {
        read_trigger_baseline(&[ABS_RZ, ABS_GAS])
    } else {
        read_trigger_baseline(&[ABS_GAS])
    };

    let glyph_style = infer_glyph_style(&name, input_id.vendor).to_string();
    let physical_compass_face =
        has_gamepad_btn && uses_physical_compass_face_buttons(input_id.vendor, &glyph_style);

    let info = ConnectedControllerInfo {
        id: format!("evdev:{path}"),
        name,
        glyph_style,
        is_standard_mapped: has_gamepad_btn,
    };

    Some(OpenedEvdev {
        fd,
        input_id,
        info,
        is_gamepad_buttons: has_gamepad_btn,
        physical_compass_face,
        has_analog_right_stick_rx_ry,
        has_analog_triggers,
        abs_info,
        stuck_initial_buttons,
        saturated_initial_axes,
        lt_baseline,
        rt_baseline,
        buttons: ControllerButtonsState::default(),
        axes: ControllerAxesState::default(),
        dirty: false,
        last_emit: Instant::now(),
    })
}

impl OpenedEvdev {
    fn is_steam_virtual(&self) -> bool {
        is_steam_virtual_gamepad(self.input_id.vendor, self.input_id.product, &self.info.name)
    }

    fn is_raw_steam_deck_neptune(&self) -> bool {
        self.input_id.vendor == VENDOR_VALVE
            && self.input_id.product == PRODUCT_VALVE_STEAM_DECK_NEPTUNE
    }

    fn apply_key_code(&mut self, code: u16, pressed: bool) {
        if self.stuck_initial_buttons.contains(&code) {
            if !pressed {
                self.stuck_initial_buttons.remove(&code);
            }
            return;
        }
        let val = if pressed { 1.0 } else { 0.0 };
        if self.is_gamepad_buttons {
            match code {
                BTN_SOUTH => self.buttons.a = val,
                BTN_EAST => self.buttons.b = val,
                BTN_NORTH => {
                    if self.physical_compass_face {
                        self.buttons.y = val;
                    } else {
                        self.buttons.x = val;
                    }
                }
                BTN_WEST => {
                    if self.physical_compass_face {
                        self.buttons.x = val;
                    } else {
                        self.buttons.y = val;
                    }
                }
                BTN_TL => self.buttons.lb = val,
                BTN_TR => self.buttons.rb = val,
                BTN_TL2 if !self.has_analog_triggers => self.buttons.lt = val,
                BTN_TR2 if !self.has_analog_triggers => self.buttons.rt = val,
                BTN_SELECT => self.buttons.select = val,
                BTN_START => self.buttons.start = val,
                BTN_THUMBL => self.buttons.l3 = val,
                BTN_THUMBR => self.buttons.r3 = val,
                BTN_DPAD_UP => self.buttons.dpup = val,
                BTN_DPAD_DOWN => self.buttons.dpdown = val,
                BTN_DPAD_LEFT => self.buttons.dpleft = val,
                BTN_DPAD_RIGHT => self.buttons.dpright = val,
                _ => return,
            }
        } else if self.info.glyph_style == "playstation" {
            match code {
                BTN_TRIGGER => self.buttons.y = val,
                BTN_THUMB => self.buttons.b = val,
                BTN_THUMB2 => self.buttons.a = val,
                BTN_TOP => self.buttons.x = val,
                BTN_TOP2 => self.buttons.lt = val,
                BTN_PINKIE => self.buttons.rt = val,
                BTN_BASE => self.buttons.lb = val,
                BTN_BASE2 => self.buttons.rb = val,
                BTN_BASE3 => self.buttons.select = val,
                BTN_BASE4 => self.buttons.start = val,
                BTN_BASE5 => self.buttons.l3 = val,
                BTN_BASE6 => self.buttons.r3 = val,
                _ => return,
            }
        } else {
            match code {
                BTN_TRIGGER => self.buttons.a = val,
                BTN_THUMB => self.buttons.b = val,
                BTN_THUMB2 => self.buttons.x = val,
                BTN_TOP => self.buttons.y = val,
                BTN_TOP2 => self.buttons.lb = val,
                BTN_PINKIE => self.buttons.rb = val,
                BTN_BASE => self.buttons.lt = val,
                BTN_BASE2 => self.buttons.rt = val,
                BTN_BASE3 => self.buttons.select = val,
                BTN_BASE4 => self.buttons.start = val,
                BTN_BASE5 => self.buttons.l3 = val,
                BTN_BASE6 => self.buttons.r3 = val,
                _ => return,
            }
        }
        self.dirty = true;
    }

    fn clean_stick_value(&mut self, code: u16, raw: i32, min: i32, max: i32) -> f32 {
        let norm = normalize_stick_axis(raw, min, max);
        if self.saturated_initial_axes.contains(&code) {
            if norm.abs() < 0.45 {
                self.saturated_initial_axes.remove(&code);
            } else {
                return 0.0;
            }
        }
        norm
    }

    fn apply_abs_code(&mut self, code: u16, value: i32) {
        let Some(info) = self.abs_info.get(&code).copied() else {
            return;
        };
        match code {
            ABS_X => self.axes.lx = self.clean_stick_value(code, value, info.minimum, info.maximum),
            ABS_Y => self.axes.ly = self.clean_stick_value(code, value, info.minimum, info.maximum),
            ABS_RX => {
                self.axes.rx = self.clean_stick_value(code, value, info.minimum, info.maximum)
            }
            ABS_RY => {
                self.axes.ry = self.clean_stick_value(code, value, info.minimum, info.maximum)
            }
            ABS_Z => {
                if self.has_analog_right_stick_rx_ry {
                    let raw = normalize_trigger_axis(value, info.minimum, info.maximum);
                    self.buttons.lt = normalize_trigger_with_baseline(raw, &mut self.lt_baseline);
                } else {
                    self.axes.rx = self.clean_stick_value(code, value, info.minimum, info.maximum);
                }
            }
            ABS_RZ => {
                if self.has_analog_right_stick_rx_ry {
                    let raw = normalize_trigger_axis(value, info.minimum, info.maximum);
                    self.buttons.rt = normalize_trigger_with_baseline(raw, &mut self.rt_baseline);
                } else {
                    self.axes.ry = self.clean_stick_value(code, value, info.minimum, info.maximum);
                }
            }
            ABS_BRAKE => {
                let raw = normalize_trigger_axis(value, info.minimum, info.maximum);
                self.buttons.lt = normalize_trigger_with_baseline(raw, &mut self.lt_baseline);
            }
            ABS_GAS => {
                let raw = normalize_trigger_axis(value, info.minimum, info.maximum);
                self.buttons.rt = normalize_trigger_with_baseline(raw, &mut self.rt_baseline);
            }
            ABS_HAT0X => {
                self.buttons.dpleft = if value < 0 { 1.0 } else { 0.0 };
                self.buttons.dpright = if value > 0 { 1.0 } else { 0.0 };
            }
            ABS_HAT0Y => {
                self.buttons.dpup = if value < 0 { 1.0 } else { 0.0 };
                self.buttons.dpdown = if value > 0 { 1.0 } else { 0.0 };
            }
            _ => return,
        }
        self.dirty = true;
    }

    /// Re-syncs full button and axis state from the kernel after `SYN_DROPPED`
    /// so no button or stick can ever stay stuck under heavy CPU load.
    fn resync_after_drop(&mut self) {
        let mut key_state = [0u8; (KEY_MAX / 8) + 1];
        if unsafe { libc::ioctl(self.fd, eviocgkey(key_state.len()), key_state.as_mut_ptr()) } >= 0
        {
            for &code in &[
                BTN_SOUTH,
                BTN_EAST,
                BTN_NORTH,
                BTN_WEST,
                BTN_TL,
                BTN_TR,
                BTN_TL2,
                BTN_TR2,
                BTN_SELECT,
                BTN_START,
                BTN_THUMBL,
                BTN_THUMBR,
                BTN_DPAD_UP,
                BTN_DPAD_DOWN,
                BTN_DPAD_LEFT,
                BTN_DPAD_RIGHT,
                BTN_TRIGGER,
                BTN_THUMB,
                BTN_THUMB2,
                BTN_TOP,
                BTN_TOP2,
                BTN_PINKIE,
                BTN_BASE,
                BTN_BASE2,
                BTN_BASE3,
                BTN_BASE4,
                BTN_BASE5,
                BTN_BASE6,
            ] {
                self.apply_key_code(code, bit_is_set(&key_state, code as usize));
            }
        }

        let codes: Vec<u16> = self.abs_info.keys().copied().collect();
        for code in codes {
            let mut info = InputAbsInfo::default();
            if unsafe {
                libc::ioctl(
                    self.fd,
                    eviocgabs(code as u8),
                    &mut info as *mut InputAbsInfo,
                )
            } >= 0
            {
                self.abs_info.insert(code, info);
                self.apply_abs_code(code, info.value);
            }
        }
        self.dirty = true;
    }

    fn apply_event(&mut self, ev: &InputEvent) {
        match ev.type_ {
            EV_KEY => self.apply_key_code(ev.code, ev.value != 0),
            EV_ABS => self.apply_abs_code(ev.code, ev.value),
            EV_SYN if ev.code == SYN_DROPPED => self.resync_after_drop(),
            _ => {}
        }
    }
}

pub struct GamepadManager {
    running: Arc<AtomicBool>,
    connected: Arc<Mutex<Vec<ConnectedControllerInfo>>>,
    worker: Mutex<Option<JoinHandle<()>>>,
    event_tx: flume::Sender<HostControllerEvent>,
}

impl GamepadManager {
    pub fn new(event_tx: flume::Sender<HostControllerEvent>) -> Self {
        Self {
            running: Arc::new(AtomicBool::new(false)),
            connected: Arc::new(Mutex::new(Vec::new())),
            worker: Mutex::new(None),
            event_tx,
        }
    }

    pub fn get_connected(&self) -> Vec<ConnectedControllerInfo> {
        self.connected.lock().map(|c| c.clone()).unwrap_or_default()
    }

    pub fn set_enabled(&self, enabled: bool) {
        if enabled {
            if self.running.swap(true, Ordering::SeqCst) {
                for info in self.get_connected() {
                    let _ = self
                        .event_tx
                        .send(HostControllerEvent::Connected { controller: info });
                }
                return;
            }

            let running = self.running.clone();
            let connected = self.connected.clone();
            let tx = self.event_tx.clone();

            let handle = thread::Builder::new()
                .name("evdev-gamepad".to_string())
                .spawn(move || {
                    run_evdev_loop(running, connected, tx);
                })
                .ok();

            if let Ok(mut guard) = self.worker.lock() {
                *guard = handle;
            }
            info!("Enhanced Controller Support enabled (Linux evdev backend active)");
        } else {
            if !self.running.swap(false, Ordering::SeqCst) {
                return;
            }
            if let Ok(mut guard) = self.worker.lock()
                && let Some(handle) = guard.take()
            {
                let _ = handle.join();
            }
            if let Ok(mut list) = self.connected.lock() {
                for info in list.drain(..) {
                    let _ = self
                        .event_tx
                        .send(HostControllerEvent::Disconnected { id: info.id });
                }
            }
            info!("Enhanced Controller Support disabled");
        }
    }
}

impl Drop for GamepadManager {
    fn drop(&mut self) {
        self.set_enabled(false);
    }
}

fn scan_evdev_paths() -> Vec<String> {
    let Ok(entries) = fs::read_dir("/dev/input") else {
        return Vec::new();
    };
    let mut paths: Vec<String> = entries
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with("event") {
                Some(format!("/dev/input/{name}"))
            } else {
                None
            }
        })
        .collect();
    paths.sort();
    paths
}

fn run_evdev_loop(
    running: Arc<AtomicBool>,
    connected: Arc<Mutex<Vec<ConnectedControllerInfo>>>,
    tx: flume::Sender<HostControllerEvent>,
) {
    let ignore_rules = SdlIgnoreRules::from_env();
    let mut devices: HashMap<String, OpenedEvdev> = HashMap::new();
    let mut last_scan = Instant::now() - Duration::from_secs(10);
    let ev_size = mem::size_of::<InputEvent>();

    while running.load(Ordering::Relaxed) {
        let now = Instant::now();
        if now.duration_since(last_scan) >= Duration::from_millis(750) {
            last_scan = now;
            let paths = scan_evdev_paths();
            let path_set: HashSet<&str> = paths.iter().map(String::as_str).collect();

            let stale: Vec<String> = devices
                .keys()
                .filter(|p| !path_set.contains(p.as_str()))
                .cloned()
                .collect();
            let mut changed = false;
            for p in stale {
                if let Some(dev) = devices.remove(&p) {
                    info!(
                        "Disconnected controller: \"{}\" ({})",
                        dev.info.name, dev.info.id
                    );
                    let _ = tx.send(HostControllerEvent::Disconnected {
                        id: dev.info.id.clone(),
                    });
                    changed = true;
                }
            }

            let mut newly_opened = Vec::new();
            for path in paths {
                if devices.contains_key(&path) {
                    continue;
                }
                if let Some(dev) = try_open_evdev(&path, &ignore_rules) {
                    newly_opened.push((path, dev));
                }
            }

            // SteamOS / Steam Deck deduplication: if a Steam Virtual Gamepad (0x28de:0x11ff)
            // is present, suppress any raw Valve Steam Deck Neptune HID (0x28de:0x1205) so
            // Steam Input never double-fires even if SDL_GAMECONTROLLER_IGNORE_DEVICES wasn't
            // propagated through a Flatpak/sandbox wrapper.
            let has_steam_virtual = devices.values().any(OpenedEvdev::is_steam_virtual)
                || newly_opened.iter().any(|(_, d)| d.is_steam_virtual());

            if has_steam_virtual {
                let raw_deck_paths: Vec<String> = devices
                    .iter()
                    .filter(|(_, d)| d.is_raw_steam_deck_neptune())
                    .map(|(p, _)| p.clone())
                    .collect();
                for p in raw_deck_paths {
                    if let Some(dev) = devices.remove(&p) {
                        info!(
                            "Suppressing raw Steam Deck HID \"{}\" while Steam Virtual Gamepad is active",
                            dev.info.name
                        );
                        let _ = tx.send(HostControllerEvent::Disconnected {
                            id: dev.info.id.clone(),
                        });
                        changed = true;
                    }
                }
            }

            for (path, dev) in newly_opened {
                if has_steam_virtual && dev.is_raw_steam_deck_neptune() {
                    continue;
                }
                info!(
                    "Connected controller: \"{}\" ({}, vid=0x{:04x}, pid=0x{:04x}, glyphs={})",
                    dev.info.name,
                    dev.info.id,
                    dev.input_id.vendor,
                    dev.input_id.product,
                    dev.info.glyph_style
                );
                let _ = tx.send(HostControllerEvent::Connected {
                    controller: dev.info.clone(),
                });
                let _ = tx.send(HostControllerEvent::State {
                    id: dev.info.id.clone(),
                    buttons: dev.buttons,
                    axes: dev.axes,
                    focused: true,
                });
                devices.insert(path, dev);
                changed = true;
            }

            if changed && let Ok(mut list) = connected.lock() {
                *list = devices.values().map(|d| d.info.clone()).collect();
            }
        }

        let mut disconnected_paths = Vec::new();
        for (path, dev) in devices.iter_mut() {
            let mut buf = [mem::MaybeUninit::<InputEvent>::uninit(); 32];
            loop {
                let n = unsafe {
                    libc::read(
                        dev.fd,
                        buf.as_mut_ptr() as *mut libc::c_void,
                        ev_size * buf.len(),
                    )
                };
                if n < 0 {
                    let err = std::io::Error::last_os_error();
                    let raw = err.raw_os_error().unwrap_or(0);
                    if raw == libc::EAGAIN || raw == libc::EWOULDBLOCK || raw == libc::EINTR {
                        break;
                    }
                    warn!(
                        "Controller \"{}\" read error ({err}), disconnecting",
                        dev.info.name
                    );
                    disconnected_paths.push(path.clone());
                    break;
                }
                if n == 0 {
                    break;
                }
                let count = (n as usize) / ev_size;
                for item in buf.iter().take(count) {
                    let ev = unsafe { item.assume_init() };
                    dev.apply_event(&ev);
                }
            }

            if dev.dirty && now.duration_since(dev.last_emit) >= Duration::from_millis(12) {
                dev.dirty = false;
                dev.last_emit = now;
                let _ = tx.send(HostControllerEvent::State {
                    id: dev.info.id.clone(),
                    buttons: dev.buttons,
                    axes: dev.axes,
                    focused: true,
                });
            }
        }

        if !disconnected_paths.is_empty() {
            for p in disconnected_paths {
                if let Some(dev) = devices.remove(&p) {
                    let _ = tx.send(HostControllerEvent::Disconnected {
                        id: dev.info.id.clone(),
                    });
                }
            }
            if let Ok(mut list) = connected.lock() {
                *list = devices.values().map(|d| d.info.clone()).collect();
            }
        }

        thread::sleep(Duration::from_millis(8));
    }

    for (_, dev) in devices.drain() {
        let _ = tx.send(HostControllerEvent::Disconnected {
            id: dev.info.id.clone(),
        });
    }
    if let Ok(mut list) = connected.lock() {
        list.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn infers_controller_glyph_styles() {
        assert_eq!(
            infer_glyph_style("Sony DualSense Wireless Controller", VENDOR_SONY),
            "playstation"
        );
        assert_eq!(
            infer_glyph_style("Nintendo Switch Pro Controller", VENDOR_NINTENDO),
            "nintendo"
        );
        assert_eq!(
            infer_glyph_style("Microsoft Xbox One Pad", VENDOR_MICROSOFT),
            "xbox"
        );
        assert_eq!(
            infer_glyph_style("Steam Virtual Gamepad", VENDOR_VALVE),
            "xbox"
        );
        assert_eq!(infer_glyph_style("Generic USB Pad", 0x1234), "generic");
    }

    #[test]
    fn normalizes_evdev_axes_and_triggers() {
        assert!((normalize_stick_axis(0, -32768, 32767) - 0.0).abs() < 0.01);
        assert!((normalize_stick_axis(-32768, -32768, 32767) - (-1.0)).abs() < 0.01);
        assert!((normalize_stick_axis(32767, -32768, 32767) - 1.0).abs() < 0.01);
        assert!((normalize_trigger_axis(0, 0, 255) - 0.0).abs() < 0.001);
        assert!((normalize_trigger_axis(255, 0, 255) - 1.0).abs() < 0.001);
        assert!((normalize_trigger_axis(-32768, -32768, 32767) - 0.0).abs() < 0.001);
        assert!((normalize_trigger_axis(32767, -32768, 32767) - 1.0).abs() < 0.001);

        // Centered 0.5 resting trigger rescales cleanly to [0..1]
        let mut baseline = 0.5;
        assert!((normalize_trigger_with_baseline(0.5, &mut baseline) - 0.0).abs() < 0.001);
        assert!((normalize_trigger_with_baseline(1.0, &mut baseline) - 1.0).abs() < 0.001);
        assert!((normalize_trigger_with_baseline(0.75, &mut baseline) - 0.5).abs() < 0.001);
    }

    #[test]
    fn honors_sdl_ignore_devices_and_except_rules() {
        let rules = SdlIgnoreRules::parse("0x28DE/0x1205,0x054C/0x0CE6", "", true);
        assert!(rules.should_ignore(VENDOR_VALVE, PRODUCT_VALVE_STEAM_DECK_NEPTUNE, "Steam Deck"));
        assert!(rules.should_ignore(VENDOR_SONY, 0x0ce6, "DualSense"));
        assert!(!rules.should_ignore(
            VENDOR_VALVE,
            PRODUCT_VALVE_STEAM_VIRTUAL_GAMEPAD,
            "Steam Virtual Gamepad"
        ));

        let except_rules = SdlIgnoreRules::parse("", "0x28DE/0x11FF", true);
        assert!(!except_rules.should_ignore(
            VENDOR_VALVE,
            PRODUCT_VALVE_STEAM_VIRTUAL_GAMEPAD,
            "Steam Virtual Gamepad"
        ));
        assert!(except_rules.should_ignore(VENDOR_SONY, 0x0ce6, "DualSense"));

        let no_virtual = SdlIgnoreRules::parse("", "", false);
        assert!(no_virtual.should_ignore(
            VENDOR_VALVE,
            PRODUCT_VALVE_STEAM_VIRTUAL_GAMEPAD,
            "Steam Virtual Gamepad"
        ));
    }

    #[test]
    fn distinguishes_physical_compass_vs_xpad_face_buttons() {
        assert!(uses_physical_compass_face_buttons(
            VENDOR_SONY,
            "playstation"
        ));
        assert!(uses_physical_compass_face_buttons(
            VENDOR_NINTENDO,
            "nintendo"
        ));
        assert!(!uses_physical_compass_face_buttons(
            VENDOR_MICROSOFT,
            "xbox"
        ));
        assert!(!uses_physical_compass_face_buttons(VENDOR_VALVE, "xbox"));
    }
}
