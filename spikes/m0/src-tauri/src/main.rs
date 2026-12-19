//! M0-04: use the native demo and PDF renderer without a second domain implementation.
#[allow(dead_code)]
#[path = "../../../../src/model.rs"]
mod model;
#[allow(dead_code, unused_imports)]
#[path = "../../../../src/pdf.rs"]
mod pdf;
#[allow(dead_code)]
#[path = "../../../../src/reports.rs"]
mod reports;
#[allow(dead_code)]
#[path = "../../../../src/sample.rs"]
mod sample;

use std::fs;
use std::path::PathBuf;
use tauri::State;

struct Lab(PathBuf);

#[tauri::command]
fn load(lab: State<Lab>) -> Result<Vec<model::Sheet>, String> {
    let data = fs::read(lab.0.join("salinan.json")).map_err(|e| e.to_string())?;
    let s: model::Schedule = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    Ok(s.breakdown()
        .ok_or("Breakdown kosong")?
        .sheets
        .iter()
        .filter(|x| matches!(x.scenes.as_str(), "29A" | "29B" | "29C"))
        .cloned()
        .collect())
}

fn output(dir: &std::path::Path, s: &model::Schedule, revision: &str) -> std::io::Result<()> {
    let seg = s
        .contents
        .stripboard
        .values()
        .find(|b| b.name == "Papan Utama")
        .and_then(|b| b.segments.iter().find(|g| !g.is_boneyard()))
        .ok_or_else(|| std::io::Error::other("Papan Utama tidak ada"))?;
    fs::write(
        dir.join(format!("{revision}.pdf")),
        pdf::call_sheet(s, seg, Some(3)).finish(),
    )?;
    fs::write(
        dir.join(format!("{revision}.csv")),
        reports::breakdown_csv(s),
    )
}

#[tauri::command]
fn save(lab: State<Lab>, synopsis: String) -> Result<String, String> {
    if synopsis.trim().is_empty() || synopsis.len() > 4096 {
        return Err("Sinopsis kosong atau terlalu panjang.".into());
    }
    let data = fs::read(lab.0.join("salinan.json")).map_err(|e| e.to_string())?;
    let mut s: model::Schedule = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    let sh = s
        .breakdown_mut()
        .sheets
        .iter_mut()
        .find(|s| s.scenes == "29B")
        .ok_or("29B hilang")?;
    sh.synopsis = synopsis;
    let text = serde_json::to_vec_pretty(&s).map_err(|e| e.to_string())?;
    output(&lab.0, &s, "sesudah").map_err(|e| e.to_string())?;
    fs::write(lab.0.join("salinan.json"), text).map_err(|e| e.to_string())?;
    Ok(lab.0.join("sesudah.pdf").display().to_string())
}

#[tauri::command]
fn mode() -> String {
    std::env::args().nth(1).unwrap_or_default()
}

#[tauri::command]
fn local_token() -> Result<String, String> {
    if mode() != "--sync" {
        return Err("Uji sync tidak aktif.".into());
    }
    std::env::var("M0_DEV_TOKEN").map_err(|_| "Token lokal kosong".into())
}

#[tauri::command]
fn trace(app: tauri::AppHandle, message: String, code: Option<i32>) {
    println!("M0 {message}");
    if let Some(code) = code {
        app.exit(code);
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let dir = std::env::temp_dir().join(format!("hongscript-m0-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&dir)?;
    let demo = sample::zona_merah();
    let text = serde_json::to_vec_pretty(&demo)?;
    fs::write(dir.join("sumber.json"), &text)?;
    fs::write(dir.join("salinan.json"), &text)?;
    output(&dir, &demo, "sebelum")?;
    println!("M0_FOLDER={}", dir.display());
    tauri::Builder::default()
        .manage(Lab(dir))
        .invoke_handler(tauri::generate_handler![
            load,
            save,
            trace,
            mode,
            local_token
        ])
        .run(tauri::generate_context!())?;
    Ok(())
}
