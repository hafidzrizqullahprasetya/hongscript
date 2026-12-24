// Linux WebKit has no SpeechRecognition. Keep recordings in a private temporary
// directory, limit capture time and return only the local transcript to React.
#[cfg(target_os = "linux")]
mod linux {
    use crate::{Result, err};
    use std::{
        fs::{self, DirBuilder},
        os::unix::fs::DirBuilderExt,
        path::PathBuf,
        process::{Command, Stdio},
        sync::atomic::{AtomicU8, Ordering},
        thread::sleep,
        time::{Duration, Instant},
    };
    static STATE: AtomicU8 = AtomicU8::new(0);
    const IDLE: u8 = 0;
    const RECORDING: u8 = 1;
    const STOP: u8 = 2;
    const CANCEL: u8 = 3;
    struct Session(PathBuf);
    impl Drop for Session {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
            STATE.store(IDLE, Ordering::SeqCst);
        }
    }
    pub fn stop(cancel: bool) {
        if cancel {
            let _ = STATE.fetch_update(Ordering::SeqCst, Ordering::SeqCst, |s| {
                (s != IDLE).then_some(CANCEL)
            });
        } else {
            let _ = STATE.compare_exchange(RECORDING, STOP, Ordering::SeqCst, Ordering::SeqCst);
        }
    }
    pub fn record() -> Result<String> {
        STATE
            .compare_exchange(IDLE, RECORDING, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| "Mikrofon masih digunakan.")?;
        let session = Session(std::env::temp_dir().join(format!("kila-{}", uuid::Uuid::new_v4())));
        DirBuilder::new()
            .mode(0o700)
            .create(&session.0)
            .map_err(err)?;
        let audio = session.0.join("voice.wav");
        let mut mic = Command::new("arecord")
            .args([
                "-q", "-f", "S16_LE", "-r", "16000", "-c", "1", "-d", "15", "-t", "wav",
            ])
            .arg(&audio)
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| "Pasang alsa-utils untuk menggunakan mikrofon.")?;
        let start = Instant::now();
        loop {
            if let Some(status) = mic.try_wait().map_err(err)? {
                if !status.success() {
                    return Err("Mikrofon tidak tersedia. Periksa pengaturan input suara.".into());
                }
                break;
            }
            if STATE.load(Ordering::SeqCst) != RECORDING
                || start.elapsed() > Duration::from_secs(16)
            {
                let _ = mic.kill();
                let _ = mic.wait();
                break;
            }
            sleep(Duration::from_millis(65));
        }
        if STATE.load(Ordering::SeqCst) == CANCEL {
            return Ok(String::new());
        }
        if fs::metadata(&audio).map_or(true, |f| f.len() < 6400) {
            return Err("Suara terlalu singkat. Coba lagi.".into());
        }
        let mut model = Command::new("whisper-ctranslate2")
            .arg(audio)
            .args([
                "--model",
                "small",
                "--local_files_only",
                "True",
                "--language",
                "id",
                "--device",
                "cpu",
                "--compute_type",
                "int8",
                "--vad_filter",
                "True",
                "--beam_size",
                "1",
                "--output_format",
                "txt",
                "--output_dir",
            ])
            .arg(&session.0)
            .env("HF_HUB_OFFLINE", "1")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| "Pasang whisper-ctranslate2 untuk pengenalan suara lokal.")?;
        let start = Instant::now();
        loop {
            if let Some(status) = model.try_wait().map_err(err)? {
                if !status.success() {
                    return Err("Periksa model Whisper small di perangkat ini.".into());
                }
                break;
            }
            if STATE.load(Ordering::SeqCst) == CANCEL || start.elapsed() > Duration::from_secs(45) {
                let _ = model.kill();
                let _ = model.wait();
                return Err("Pengenalan suara dihentikan.".into());
            }
            sleep(Duration::from_millis(90));
        }
        let text = fs::read_to_string(session.0.join("voice.txt")).unwrap_or_default();
        Ok(text.trim().to_owned())
    }
}

#[tauri::command]
pub async fn voice_input() -> crate::Result<String> {
    #[cfg(target_os = "linux")]
    {
        tauri::async_runtime::spawn_blocking(linux::record)
            .await
            .map_err(crate::err)?
    }
    #[cfg(not(target_os = "linux"))]
    Err("Pengenalan suara lokal hanya tersedia di Linux.".into())
}

#[tauri::command]
pub fn voice_stop(cancel: bool) {
    #[cfg(target_os = "linux")]
    linux::stop(cancel);
    #[cfg(not(target_os = "linux"))]
    let _ = cancel;
}
