// AVFoundation supplies mono PCM. Only text crosses the WebView boundary.
use crate::{Result, Value, json};
use std::{
    ffi::{CStr, c_char},
    path::PathBuf,
    sync::{Mutex, mpsc},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, ipc::Channel};
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters};

type Sink = extern "C" fn(u32, *const f32, u32, f64);
type Failure = extern "C" fn(u32, *const c_char);
unsafe extern "C" {
    fn hs_listen(id: u32, sink: Sink, fail: Failure);
    fn hs_finish(id: u32);
}
const RATE: usize = 16000;
const MODEL: &str = "models/ggml-small-id-q8_0.bin";
enum Input {
    Audio(Vec<f32>, f64),
    Stop,
    Failed(String),
}
static ACTIVE: Mutex<Option<(u32, mpsc::SyncSender<Input>)>> = Mutex::new(None);

extern "C" fn receive(id: u32, samples: *const f32, count: u32, rate: f64) {
    // Never block the real-time tap while inference is running.
    let Ok(active) = ACTIVE.try_lock() else {
        return;
    };
    if let Some((current, tx)) = active.as_ref() {
        if *current == id {
            // The audio buffer remains valid for this callback only.
            let pcm = unsafe { std::slice::from_raw_parts(samples, count as usize) };
            let _ = tx.try_send(Input::Audio(pcm.to_vec(), rate));
        }
    }
}
extern "C" fn fail(id: u32, error: *const c_char) {
    if let Ok(active) = ACTIVE.lock() {
        if let Some((current, tx)) = active.as_ref() {
            if *current == id {
                // Errors are constant UTF-8 strings in mac_voice.m.
                let error = unsafe { CStr::from_ptr(error) }
                    .to_string_lossy()
                    .into_owned();
                let _ = tx.try_send(Input::Failed(error));
            }
        }
    }
}

#[derive(Default)]
struct Audio {
    pcm: Vec<f32>,
    last_voice: usize,
    speech: usize,
}

impl Audio {
    fn push(&mut self, input: &[f32], rate: f64) {
        // Average each source interval, including the 48 kHz -> 16 kHz built-in mic.
        let step = rate / RATE as f64;
        let count = (input.len() as f64 / step) as usize;
        let before = self.pcm.len();
        for i in 0..count {
            let start = (i as f64 * step) as usize;
            let end = (((i + 1) as f64 * step) as usize)
                .max(start + 1)
                .min(input.len());
            let block = &input[start..end];
            self.pcm
                .push(block.iter().sum::<f32>() / block.len() as f32);
        }
        let power: f32 = self.pcm[before..].iter().map(|x| x * x).sum();
        if power > 0.004_f32.powi(2) * count as f32 {
            self.last_voice = self.pcm.len();
            self.speech += count;
        } else if !self.spoken() && self.pcm.len() - self.last_voice > RATE / 2 {
            // Keep a short lead-in, not minutes of silence before the next request.
            self.pcm.drain(..self.pcm.len() - RATE / 2);
            self.last_voice = 0;
            self.speech = 0;
        }
    }
    fn spoken(&self) -> bool {
        self.speech >= RATE / 8
    }
    fn paused(&self) -> bool {
        self.spoken() && self.pcm.len() - self.last_voice > RATE * 3 / 2
    }
}

fn recognize(ctx: &WhisperContext, pcm: &[f32]) -> Result<String> {
    let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
    params.set_language(Some("id"));
    params.set_n_threads(4);
    params.set_print_progress(false);
    params.set_print_realtime(false);
    params.set_print_special(false);
    params.set_print_timestamps(false);
    params.set_no_context(true);
    params.set_no_timestamps(true);
    params.set_single_segment(true);
    params.set_suppress_nst(true);
    params.set_temperature_inc(0.0);
    // Match the encoder window to the captured utterance for responsive CPU previews.
    params.set_audio_ctx(((pcm.len() / 320 + 100).next_multiple_of(32)).min(1500) as i32);
    let mut state = ctx.create_state().map_err(crate::err)?;
    state.full(params, pcm).map_err(crate::err)?;
    let mut text = String::new();
    for segment in state.as_iter() {
        if segment.no_speech_probability() < 0.65 {
            text.push_str(&segment.to_str_lossy().map_err(crate::err)?);
        }
    }
    // A noise-only hypothesis like "..." is not a command.
    Ok(if text.chars().any(char::is_alphanumeric) {
        text.trim().to_owned()
    } else {
        String::new()
    })
}

fn listen(
    id: u32,
    path: PathBuf,
    events: &Channel<Value>,
    rx: mpsc::Receiver<Input>,
) -> Result<String> {
    // Suppress native debug logs that would otherwise expose decoded words.
    whisper_rs::install_logging_hooks();
    let start = Instant::now();
    let mut last_buffer = start;
    let mut audio = Audio::default();
    let mut preview_at = RATE;
    let mut context = None;
    loop {
        let mut end = false;
        // Consume queued buffers before the next preview, even on slower CPUs.
        let mut next = rx.recv_timeout(Duration::from_millis(100));
        loop {
            match next {
                Ok(Input::Audio(pcm, rate)) => {
                    last_buffer = Instant::now();
                    audio.push(&pcm, rate);
                }
                Ok(Input::Failed(e)) => return Err(e),
                Ok(Input::Stop) => {
                    end = true;
                    break;
                }
                Err(mpsc::RecvTimeoutError::Timeout) => break,
                Err(_) => return Ok(String::new()),
            }
            if audio.paused() || audio.pcm.len() >= RATE * 15 {
                end = true;
                break;
            }
            next = rx.recv_timeout(Duration::ZERO);
        }
        if last_buffer.elapsed() > Duration::from_secs(15) {
            return Err("Mikrofon tidak merespons. Periksa perangkat input Mac.".into());
        }
        // Bound even an abandoned session. Never cut off speech at the idle rollover.
        end |= !audio.spoken() && start.elapsed() >= Duration::from_secs(60);
        if end {
            unsafe { hs_finish(id) };
            if audio.pcm.is_empty() {
                return Err("Mikrofon tidak menerima audio. Periksa perangkat input Mac.".into());
            }
            if !audio.spoken() {
                return Ok(String::new());
            }
        } else if !audio.spoken() || audio.pcm.len() < preview_at {
            continue;
        }
        if context.is_none() {
            context = Some(
                WhisperContext::new_with_params(&path, WhisperContextParameters::default())
                    .map_err(|_| "Model dikte tidak dapat dibuka. Pasang ulang HongScript.")?,
            );
        }
        let mut samples = audio.pcm.clone();
        samples.resize(samples.len().max(RATE + 1600), 0.);
        let text = recognize(context.as_ref().unwrap(), &samples)?;
        if end {
            return Ok(text);
        }
        if !text.is_empty() {
            events
                .send(json!({"text":text,"done":false}))
                .map_err(crate::err)?;
        }
        preview_at = audio.pcm.len() + RATE;
    }
}

#[tauri::command]
pub fn mac_listen(app: AppHandle, id: u32, events: Channel<Value>) -> Result<()> {
    let path = app.path().resource_dir().map_err(crate::err)?.join(MODEL);
    if !path.is_file() {
        return Err("Model dikte tidak ditemukan di HongScript.app.".into());
    }
    let mut active = ACTIVE.lock().map_err(crate::err)?;
    if active.is_some() {
        return Err("Mikrofon masih digunakan.".into());
    }
    let (tx, rx) = mpsc::sync_channel(512);
    *active = Some((id, tx));
    // Only the main queue touches AVAudioEngine. Transcription runs off the UI thread.
    unsafe { hs_listen(id, receive, fail) };
    tauri::async_runtime::spawn_blocking(move || {
        let result = listen(id, path, &events, rx);
        unsafe { hs_finish(id) };
        let Ok(mut active) = ACTIVE.lock() else {
            return;
        };
        if active.as_ref().is_some_and(|(current, _)| *current == id) {
            *active = None;
            let error = result.is_err();
            let text = result.unwrap_or_else(|e| e);
            let _ = events.send(json!({"text":text,"done":true,"error":error}));
        }
    });
    Ok(())
}

#[tauri::command]
pub fn mac_finish(id: u32, cancel: bool) {
    if let Ok(mut active) = ACTIVE.lock() {
        if let Some((current, tx)) = active.as_ref() {
            if *current == id {
                unsafe { hs_finish(id) };
                if cancel {
                    *active = None;
                } else {
                    let _ = tx.try_send(Input::Stop);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn silence_never_sends_and_a_pause_finishes_the_utterance() {
        let mut audio = Audio::default();
        audio.push(&[0.; 48000], 48000.);
        assert_eq!(audio.pcm.len(), RATE / 2);
        assert!(!audio.spoken());
        audio.push(&[0.035; 44100], 44100.);
        assert!(audio.spoken());
        assert!(!audio.paused());
        audio.push(&[0.; 32000], 16000.);
        assert!(audio.paused());
    }
    #[test]
    fn long_idle_keeps_only_lead_in_and_accepts_next_command() {
        let mut audio = Audio::default();
        for _ in 0..200 {
            audio.push(&[0.; 1600], 16000.);
        }
        assert!(!audio.spoken());
        assert!(audio.pcm.len() <= RATE / 2);
        audio.push(&[0.05; 3200], 16000.);
        assert!(audio.spoken());
        assert!(!audio.paused());
    }
    #[test]
    #[ignore = "requires the local model and WHISPER_TEST_PCM, 16kHz mono signed 16-bit little endian"]
    fn local_speech() {
        let raw = std::fs::read(std::env::var("WHISPER_TEST_PCM").unwrap()).unwrap();
        let pcm = raw
            .chunks_exact(2)
            .map(|v| i16::from_le_bytes([v[0], v[1]]) as f32 / 32768.)
            .collect::<Vec<_>>();
        let (tx, rx) = mpsc::sync_channel(32);
        let (preview, received) = mpsc::channel();
        let events = Channel::new(move |message| {
            preview.send(message).unwrap();
            Ok(())
        });
        let worker = std::thread::spawn(move || listen(1, MODEL.into(), &events, rx));
        for chunk in pcm.chunks(RATE / 10) {
            if tx.send(Input::Audio(chunk.to_vec(), RATE as f64)).is_err() {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let _ = tx.send(Input::Stop);
        let text = worker.join().unwrap().unwrap();
        assert!(received.try_iter().any(|msg| matches!(msg, tauri::ipc::InvokeResponseBody::Json(json) if json.contains("\"done\":false"))));
        assert!(
            text.to_lowercase()
                .contains(&std::env::var("WHISPER_EXPECT").unwrap())
        );
    }
}
