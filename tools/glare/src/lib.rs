//! glare, for the browser.
//!
//! `eye.rs` and `noise.rs` are glare's own files, copied in unchanged by
//! build.sh. `brain.rs` is the `Brain` struct and its `impl`, cut out of
//! glare's `main.rs` (also unchanged). The only code written for the web is
//! this file: it stands in for the terminal half of `main.rs` (crossterm,
//! the ANSI frame, the event loop) and hands each frame to JavaScript as one
//! u32 per cell, which /glare/glare.js draws on a canvas.

mod eye;
mod noise;

use eye::{Cell, EyeState, PALETTES};
use noise::Rng;
use std::sync::Mutex;

include!("brain.rs");

struct App {
    brain: Brain,
    state: EyeState,
    cells: Vec<Cell>,
    out: Vec<u32>,
}

static APP: Mutex<Option<App>> = Mutex::new(None);

fn with<R>(f: impl FnOnce(&mut App) -> R) -> R {
    let mut guard = APP.lock().unwrap();
    let app = guard.get_or_insert_with(|| App {
        brain: Brain::new(42),
        state: EyeState::default(),
        cells: Vec::new(),
        out: Vec::new(),
    });
    f(app)
}

/// Start (or restart) with a seed for the behaviour RNG and a palette.
#[unsafe(no_mangle)]
pub extern "C" fn glare_init(seed_hi: u32, seed_lo: u32, palette: u32) {
    let seed = ((seed_hi as u64) << 32) | seed_lo as u64;
    *APP.lock().unwrap() = Some(App {
        brain: Brain::new(seed),
        state: EyeState { palette: palette as usize % PALETTES.len(), ..Default::default() },
        cells: Vec::new(),
        out: Vec::new(),
    });
}

/// One frame: update the behaviour, render, and return a pointer to w*h cells
/// packed as glyph | r << 8 | g << 16 | b << 24.
#[unsafe(no_mangle)]
pub extern "C" fn glare_frame(now: f32, dt: f32, w: u32, h: u32) -> *const u32 {
    with(|a| {
        let (w, h) = (w.clamp(1, 400) as u16, h.clamp(1, 200) as u16);
        a.state.t = now;
        a.brain.update(&mut a.state, dt.min(0.1), w, h);
        eye::render(&mut a.cells, w, h, &a.state);
        a.out.clear();
        a.out.extend(a.cells.iter().map(|c| {
            c.ch as u32 | (c.rgb[0] as u32) << 8 | (c.rgb[1] as u32) << 16 | (c.rgb[2] as u32) << 24
        }));
        a.out.as_ptr()
    })
}

// ---- input: the same things main.rs's event loop does on each event ----

#[unsafe(no_mangle)]
pub extern "C" fn glare_mouse(col: f32, row: f32, now: f32) {
    with(|a| {
        a.brain.mouse = Some((col, row));
        a.brain.last_mouse = now;
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_rage_held(on: u32) {
    with(|a| a.brain.rage_held = on != 0)
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_rage_toggle() {
    with(|a| a.brain.rage_toggle = !a.brain.rage_toggle)
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_blink(now: f32) {
    with(|a| a.brain.blink(now))
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_glitch() {
    with(|a| a.state.glitch = 1.0)
}
/// Scroll wheel (step 0.06) or the + / - keys (step 0.08).
#[unsafe(no_mangle)]
pub extern "C" fn glare_pupil(step: f32) {
    with(|a| a.brain.pupil_manual = (a.brain.pupil_manual + step).clamp(-0.6, 0.6))
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_next_palette() {
    with(|a| a.state.palette = (a.state.palette + 1) % PALETTES.len())
}

// ---- what the HUD line shows ----

#[unsafe(no_mangle)]
pub extern "C" fn glare_palette() -> u32 {
    with(|a| a.state.palette as u32)
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_palette_count() -> u32 {
    PALETTES.len() as u32
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_palette_name(i: u32) -> *const u8 {
    PALETTES[i as usize % PALETTES.len()].name.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_palette_name_len(i: u32) -> u32 {
    PALETTES[i as usize % PALETTES.len()].name.len() as u32
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_yaw() -> f32 {
    with(|a| a.state.yaw)
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_pitch() -> f32 {
    with(|a| a.state.pitch)
}
#[unsafe(no_mangle)]
pub extern "C" fn glare_pupil_size() -> f32 {
    with(|a| a.state.pupil)
}
/// 0 wandering, 1 tracking, 2 RAGE: the same test the HUD in main.rs makes.
#[unsafe(no_mangle)]
pub extern "C" fn glare_mode(now: f32) -> u32 {
    with(|a| {
        if a.state.rage > 0.5 {
            2
        } else if now - a.brain.last_mouse < 3.0 {
            1
        } else {
            0
        }
    })
}
