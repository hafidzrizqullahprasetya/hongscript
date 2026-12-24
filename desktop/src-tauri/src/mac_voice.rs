use crate::{Value, json};
use std::{
    ffi::{CStr, c_char},
    sync::Mutex,
};
use tauri::ipc::Channel;

type Sink = extern "C" fn(u32, *const c_char, bool, bool);
unsafe extern "C" {
    fn hs_listen(id: u32, sink: Sink);
    fn hs_finish(id: u32, cancel: bool);
}

static ACTIVE: Mutex<Option<(u32, Channel<Value>)>> = Mutex::new(None);

extern "C" fn receive(id: u32, text: *const c_char, done: bool, error: bool) {
    let Ok(mut active) = ACTIVE.lock() else {
        return;
    };
    let Some((current, channel)) = active.as_ref() else {
        return;
    };
    if *current != id {
        return;
    }
    // The Apple callback supplies a non-null UTF-8 string valid until it returns.
    let text = unsafe { CStr::from_ptr(text) }.to_string_lossy();
    let lost = channel
        .send(json!({ "text": text, "done":done, "error":error }))
        .is_err();
    if done || lost {
        *active = None;
    }
    if lost && !done {
        unsafe { hs_finish(id, true) };
    }
}

#[tauri::command]
pub fn mac_listen(id: u32, events: Channel<Value>) -> crate::Result<()> {
    let mut active = ACTIVE.lock().map_err(crate::err)?;
    if active.is_some() {
        return Err("Mikrofon masih digunakan.".into());
    }
    *active = Some((id, events));
    // Both functions enqueue work on the main queue. No pointers to Rust state escape.
    unsafe { hs_listen(id, receive) };
    Ok(())
}

#[tauri::command]
pub fn mac_finish(id: u32, cancel: bool) {
    unsafe { hs_finish(id, cancel) };
}
