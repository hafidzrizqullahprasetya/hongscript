//! HongScript desktop. Keep filesystem paths inside the app directory except explicit exports.
#[allow(dead_code)]
#[path = "../../../src/model.rs"]
mod model;
#[allow(dead_code, unused_imports)]
#[path = "../../../src/pdf.rs"]
mod pdf;
#[allow(dead_code)]
#[path = "../../../src/project.rs"]
mod project;
#[allow(dead_code)]
#[path = "../../../src/reports.rs"]
mod reports;
#[allow(dead_code)]
#[path = "../../../src/review.rs"]
mod review;
#[allow(dead_code)]
#[path = "../../../src/sample.rs"]
mod sample;
use model::*;
use review::Review;
use serde_json::{Value, json};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};
type Result<T> = std::result::Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

fn root(app: &AppHandle) -> Result<PathBuf> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(err)?
        .join("projects");
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}
fn path(app: &AppHandle, key: &str) -> Result<PathBuf> {
    let id = uuid::Uuid::parse_str(key).map_err(err)?;
    Ok(root(app)?.join(format!("{id}.json")))
}
fn board(s: &Schedule) -> Result<&Segment> {
    s.contents
        .stripboard
        .values()
        .flat_map(|b| &b.segments)
        .filter(|g| !g.is_boneyard())
        .max_by_key(|g| g.strips.iter().filter(|st| st.is_day()).count())
        .ok_or("Papan kosong".into())
}
fn snapshot(s: &Schedule) -> Result<Value> {
    let seg = board(s)?;
    let days = pdf::plan_days(s, seg, s.contents.meta.crew_call_minutes());
    let mut times = std::collections::HashMap::new();
    let mut calls = vec![];
    for day in &days {
        for row in &day.rows {
            if let pdf::CallRow::Scene {
                sheet_id,
                start,
                end,
                ..
            } = row
            {
                times.insert(sheet_id.clone(),json!({"day":day.shoot_day,"date":day.date.map(|d|d.to_string()),"start":start,"end":end}));
            }
        }
        calls.push(json!({"day":day.shoot_day,"note":s.contents.meta.day(day.shoot_day).note,"crew":day.crew_call,"wrap":day.wrap,
            "cast":day.cast.iter().map(|c|json!({"name":c.character,"actor":c.actor,"call":c.call,"on":c.on_set})).collect::<Vec<_>>()}));
    }
    let mut rows = vec![];
    let cats = s.sorted_categories();
    let mut order = seg
        .strips
        .iter()
        .filter(|st| st.is_breakdown())
        .map(|st| &st.sheet)
        .collect::<Vec<_>>();
    let mut seen = std::collections::HashSet::new();
    order.extend(
        s.breakdown()
            .into_iter()
            .flat_map(|b| b.sheets.iter().map(|sh| &sh.id)),
    );
    for id in order {
        if !seen.insert(id) {
            continue;
        }
        let sh = s.sheet(id).ok_or("ID scene tidak ditemukan")?;
        let groups: Vec<_> = cats
            .iter()
            .filter_map(|cat| {
                let names = s
                    .elements_of(&cat.id)
                    .into_iter()
                    .filter(|e| sh.elements.get(&e.id) == Some(&true))
                    .map(|e| &e.name)
                    .collect::<Vec<_>>();
                (!names.is_empty()).then(|| json!({"label":cat.name,"items":names}))
            })
            .collect();
        let (ink, bg) = s.strip_colors(sh);
        let reserve = !seg.strips.iter().any(|st| st.sheet == *id);
        rows.push(json!({"id":id,"no":sh.scenes,"ep":s.elem_name(&sh.sequence),"set":s.elem_name(&sh.set),"place":s.elem_name(&sh.location),
            "ie":s.elem_name(&sh.int_ext),"time":s.elem_name(&sh.day_night),"story":s.elem_name(&sh.script_day),"pages":fmt_eighths(sh.eighths),
            "minutes":sh.est_minutes_total(),"synopsis":sh.synopsis,"comments":sh.comments,"groups":groups,"slot":times.get(id),"reserve":reserve,"ink":ink,"bg":bg}));
    }
    let cast = s
        .elements_of_code("castMember")
        .iter()
        .map(|e| e.id.clone())
        .collect::<Vec<_>>();
    let dood = compute_dood(s, seg, &cast);
    let work=dood.rows.iter().map(|r|json!({"name":s.elem_name(&r.element_id),"work":r.work_days,"hold":r.held_days,"days":r.flags.iter().map(|f|dood_code(*f)).collect::<Vec<_>>()})).collect::<Vec<_>>();
    Ok(
        json!({"name":s.name,"scenes":rows,"calls":calls,"work":work,"labels":dood.day_labels,"report":s.import_report}),
    )
}

#[tauri::command]
fn list(app: AppHandle) -> Result<Vec<Value>> {
    let mut files = vec![];
    for e in fs::read_dir(root(&app)?).map_err(err)?.flatten() {
        let p = e.path();
        if p.extension().is_none_or(|x| x != "json") {
            continue;
        }
        let key = p.file_stem().unwrap().to_string_lossy().to_string();
        let name = project::load_project(&p)
            .map(|s| s.name)
            .unwrap_or_else(|_| "Berkas rusak".into());
        files.push(json!({"key":key,"name":name,"backup":project::companion(&p,"bak").is_file(),"draft":project::companion(&p,"draft").is_file()}));
    }
    Ok(files)
}
fn review_source(text: Option<String>) -> Result<Review> {
    match text {
        Some(t) => Review::parse(t.into_bytes(), None),
        None => Review::read(None),
    }
}
#[tauri::command]
fn preview(text: String) -> Result<Value> {
    let r = review_source(Some(text))?;
    Ok(json!({"name":r.project.name,"summary":r.summary,"issues":r.issues}))
}
fn has_breakdown(project: &Schedule) -> bool {
    let preparing = project
        .contents
        .production
        .as_ref()
        .and_then(|value| value.get("preparing"))
        .and_then(Value::as_bool)
        == Some(true);
    project
        .breakdown()
        .is_some_and(|b| !b.sheets.is_empty() || preparing)
}

fn create(app: &AppHandle, r: Review) -> Result<String> {
    if !has_breakdown(&r.project) {
        return Err("Pilih proyek dengan breakdown.".into());
    }
    let key = new_id();
    let p = path(app, &key)?;
    r.write(&p)?;
    Ok(key)
}
#[tauri::command]
fn duplicate(app: AppHandle, text: Option<String>) -> Result<String> {
    create(&app, review_source(text)?)
}
#[tauri::command]
fn open(app: AppHandle, key: String, recovery: Option<String>) -> Result<Value> {
    let p = path(&app, &key)?;
    if let Some(kind) = recovery {
        if !matches!(kind.as_str(), "draft" | "bak") {
            return Err("Pilihan tidak sesuai".into());
        }
        let bytes = fs::read(project::companion(&p, &kind)).map_err(err)?;
        let new_key = create(&app, Review::parse(bytes, None)?)?;
        return open(app, new_key, None);
    }
    let s = project::load_project(&p)?;
    let mut view = snapshot(&s)?;
    view["source"] = serde_json::to_value(&s).map_err(err)?;
    view["key"] = key.into();
    view["draft"] = project::companion(&p, "draft").is_file().into();
    view["backup"] = project::companion(&p, "bak").is_file().into();
    Ok(view)
}
fn validated(app: &AppHandle, key: &str, source: Value) -> Result<Schedule> {
    let current = project::load_project(&path(app, key)?)?;
    let r = Review::parse(serde_json::to_vec(&source).map_err(err)?, None)?;
    if current.id != r.project.id {
        return Err("Proyek berbeda. Buka ulang salinan.".into());
    }
    if !r.issues.is_empty() {
        return Err(r.issues.join(", "));
    }
    Ok(r.project)
}
#[tauri::command]
fn work(source: Schedule) -> Result<Value> {
    let seg = board(&source)?;
    let ids = source
        .elements_of_code("castMember")
        .iter()
        .map(|e| e.id.clone())
        .collect::<Vec<_>>();
    let dood = compute_dood(&source, seg, &ids);
    let work=dood.rows.iter().map(|r|json!({"name":source.elem_name(&r.element_id),"work":r.work_days,"hold":r.held_days,"days":r.flags.iter().map(|f|dood_code(*f)).collect::<Vec<_>>()})).collect::<Vec<_>>();
    Ok(json!({"work":work,"labels":dood.day_labels}))
}
#[tauri::command]
fn store(app: AppHandle, key: String, source: Value) -> Result<()> {
    let p = path(&app, &key)?;
    let s = validated(&app, &key, source)?;
    // Leave legacy .draft files intact when the user postpones recovery.
    project::save(&p, &s, false).map_err(err)
}
fn export_dir(app: &AppHandle) -> Result<PathBuf> {
    #[cfg(target_os = "ios")]
    let root = app.path().document_dir().map_err(err)?;
    #[cfg(not(target_os = "ios"))]
    let root = app.path().download_dir().map_err(err)?;
    fs::create_dir_all(&root).map_err(err)?;
    Ok(root)
}
// Preserve the in-memory document even if the strict project round trip rejected
// an unfamiliar field. This never replaces a project or relaxes import checks.
#[tauri::command]
fn recovery_json(app: AppHandle, source: Value) -> Result<String> {
    let dest = export_dir(&app)?.join(format!("HongScript-pemulihan-{}.json", new_id()));
    project::publish(&dest, &serde_json::to_vec_pretty(&source).map_err(err)?, true)
        .map_err(err)?;
    Ok(dest.display().to_string())
}
#[tauri::command]
fn export(
    app: AppHandle,
    key: String,
    source: Value,
    scene: String,
    format: String,
) -> Result<String> {
    let s = validated(&app, &key, source)?;
    let (bytes, ext) = match format.as_str() {
        "pdf" => (
            pdf::breakdown(
                &s,
                pdf::BreakdownOptions {
                    selected: Some(&scene),
                    ..Default::default()
                },
            )
            .finish(),
            "pdf",
        ),

        "csv" => (reports::breakdown_csv(&s).into_bytes(), "csv"),
        "json" => (project::encode(&s).map_err(err)?, "json"),
        _ => return Err("Format tidak tersedia".into()),
    };
    let dest = export_dir(&app)?.join(format!("HongScript-{format}-{}.{ext}", &new_id()[..8]));
    project::publish(&dest, &bytes, true).map_err(err)?;
    Ok(dest.display().to_string())
}
// The on-screen Call Sheet and the downloaded document share one PDF renderer.
// The WebView never chooses a path or overwrites an existing file.
#[tauri::command]
fn save_call_sheet(app: AppHandle, bytes: Vec<u8>) -> Result<String> {
    if bytes.len() > 32 * 1024 * 1024 || !bytes.starts_with(b"%PDF-") {
        return Err("Berkas Call Sheet tidak valid atau lebih dari 32 MB.".into());
    }
    let dest = export_dir(&app)?.join(format!("HongScript-Call-Sheet-{}.pdf", &new_id()[..8]));
    project::publish(&dest, &bytes, true).map_err(err)?;
    Ok(dest.display().to_string())
}

#[tauri::command]
fn download(
    app: AppHandle,
    format: String,
    report: pdf::daily::Document,
    letter: bool,
    content: String,
) -> Result<String> {
    let bytes = match format.as_str() {
        "pdf" => pdf::daily::daily(&report, letter).finish(),
        "csv" | "txt" => content.into_bytes(),
        _ => return Err("Format belum didukung.".into()),
    };
    let dest = export_dir(&app)?.join(format!("HongScript-{}.{format}", &new_id()[..8]));
    project::publish(&dest, &bytes, true).map_err(err)?;
    Ok(dest.display().to_string())
}
#[cfg(target_os = "linux")]
fn local_socket() -> Result<PathBuf> {
    let home = std::env::var_os("HOME").ok_or("Folder pengguna tidak tersedia.")?;
    Ok(PathBuf::from(home).join(".local/share/hongscript/runtime/ask.sock"))
}
#[tauri::command]
fn local_assistant() -> bool {
    #[cfg(target_os = "linux")]
    {
        local_socket().is_ok_and(|p| p.exists())
    }
    #[cfg(not(target_os = "linux"))]
    {
        false
    }
}
#[tauri::command]
async fn ask_local(payload: Value) -> Result<Value> {
    #[cfg(target_os = "linux")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            use std::{
                io::{Read, Write},
                net::Shutdown,
                os::unix::net::UnixStream,
                time::Duration,
            };
            if payload.get("consent").and_then(Value::as_bool) != Some(true) {
                return Err("Periksa izin sumber dahulu.".to_owned());
            }
            let mut stream = UnixStream::connect(local_socket()?).map_err(err)?;
            stream
                .set_read_timeout(Some(Duration::from_secs(70)))
                .map_err(err)?;
            stream
                .write_all(&serde_json::to_vec(&payload).map_err(err)?)
                .map_err(err)?;
            stream.shutdown(Shutdown::Write).map_err(err)?;
            let mut bytes = Vec::new();
            stream.take(64000).read_to_end(&mut bytes).map_err(err)?;
            serde_json::from_slice(&bytes).map_err(err)
        })
        .await
        .map_err(err)?
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = payload;
        Err("Layanan lokal tidak aktif.".into())
    }
}

// Cinnamon samples a 96px window icon even when the panel shows a smaller button.
// Scale from the original for each size so the shell can pick the closest match.
#[cfg(target_os = "linux")]
fn window_icons(icon: &tauri::image::Image<'_>) -> Vec<gtk::gdk_pixbuf::Pixbuf> {
    use gtk::gdk_pixbuf::{Colorspace, InterpType, Pixbuf};

    let width = icon.width() as i32;
    let source = Pixbuf::from_mut_slice(
        icon.rgba().to_vec(),
        Colorspace::Rgb,
        true,
        8,
        width,
        icon.height() as i32,
        width * 4,
    );
    let mut icons: Vec<_> = [16, 24, 32, 48, 64, 96, 128]
        .into_iter()
        .filter(|&size| size < width)
        .filter_map(|size| source.scale_simple(size, size, InterpType::Hyper))
        .collect();
    icons.push(source);
    icons
}

// Only launch the fixed local redirect. The WebView cannot supply a URL.
fn google_login_url(ticket: &str) -> Result<String> {
    let id = uuid::Uuid::parse_str(ticket).map_err(err)?;
    if id.to_string() != ticket || id.get_version_num() != 4 {
        return Err("Permintaan masuk tidak valid.".into());
    }
    Ok(format!("http://localhost:5174/api/desktop/open?ticket={id}"))
}

#[tauri::command]
async fn open_google_login(ticket: String) -> Result<()> {
    if !cfg!(all(target_os = "linux", debug_assertions)) {
        return Err("Login desktop tidak tersedia.".into());
    }
    let url = google_login_url(&ticket)?;
    let status = tauri::async_runtime::spawn_blocking(move || {
        std::process::Command::new("xdg-open").arg(url).status()
    })
    .await
    .map_err(err)?
    .map_err(err)?;
    if !status.success() {
        return Err("Browser tidak dapat dibuka.".into());
    }
    Ok(())
}

#[tauri::command]
fn focus_desktop(window: tauri::WebviewWindow) -> Result<()> {
    window.unminimize().map_err(err)?;
    window.set_focus().map_err(err)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if std::env::args().nth(1).as_deref() == Some("--render-report") {
        let d: pdf::daily::Document = serde_json::from_reader(std::io::stdin()).expect("Laporan");
        let bytes =
            pdf::daily::daily(&d, std::env::args().nth(2).as_deref() == Some("Letter")).finish();
        std::io::Write::write_all(&mut std::io::stdout(), &bytes).unwrap();
        return;
    }
    if std::env::args().nth(1).as_deref() == Some("--demo-json") {
        println!("{}", snapshot(&sample::zona_merah()).unwrap());
        return;
    }
    let builder = tauri::Builder::default();
    #[cfg(target_os = "linux")]
    let builder = builder.setup(|app| {
        use gtk::prelude::GtkWindowExt;
        if let (Some(window), Some(icon)) =
            (app.get_webview_window("main"), app.default_window_icon())
        {
            window.gtk_window()?.set_icon_list(&window_icons(icon));
        }
        Ok(())
    });
    builder
        .invoke_handler(tauri::generate_handler![
            open_google_login,
            focus_desktop,
            list,
            preview,
            duplicate,
            open,
            store,
            recovery_json,
            export,
            work,
            download,
            save_call_sheet,
            local_assistant,
            ask_local
        ])
        .run(tauri::generate_context!())
        .expect("Gagal menjalankan desktop HongScript");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn login_opens_only_a_local_ticket() {
        let ticket = uuid::Uuid::new_v4().to_string();
        assert_eq!(
            google_login_url(&ticket).unwrap(),
            format!("http://localhost:5174/api/desktop/open?ticket={ticket}")
        );
        assert!(google_login_url("https://example.com").is_err());
        assert!(google_login_url(&format!("{ticket}&extra=1")).is_err());
        assert!(google_login_url(&uuid::Uuid::nil().to_string()).is_err());
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn linux_icon_set_includes_panel_and_high_resolution_sizes() {
        let context: tauri::Context<tauri::Wry> = tauri::generate_context!();
        let icons = window_icons(context.default_window_icon().unwrap());
        for icon in &icons {
            assert_eq!(icon.width(), icon.height());
            assert!(icon.has_alpha());
        }
        for size in [24, 96, 256] {
            assert!(icons.iter().any(|i| i.width() == size));
        }
    }

    #[test]
    fn project_in_preparation_requires_an_explicit_flag() {
        let mut s = sample::zona_merah();
        assert!(has_breakdown(&s));
        s.breakdown_mut().sheets.clear();
        assert!(!has_breakdown(&s));
        s.contents.production = Some(json!({"version":1,"preparing":true}));
        assert!(has_breakdown(&s));
        s.contents.breakdown.clear();
        assert!(!has_breakdown(&s));
    }

    #[test]
    fn m1_renumber_and_read_workspace() {
        let s = sample::zona_merah();
        let row = s
            .breakdown()
            .unwrap()
            .sheets
            .iter()
            .find(|sh| sh.scenes == "29B")
            .unwrap()
            .clone();
        let mut s = s;
        s.sheet_mut(&row.id).unwrap().scenes = "003".into();
        for t in &mut s.contents.takes {
            if t.scene == "29B" {
                t.scene = "003".into();
            }
        }
        let review = Review::parse(serde_json::to_vec(&s).unwrap(), None).unwrap();
        assert!(review.issues.is_empty());
        let revised = review.project;
        assert_eq!(revised.sheet(&row.id).unwrap().elements, row.elements);
        assert!(
            revised
                .contents
                .takes
                .iter()
                .any(|t| t.episode == "4" && t.scene == "003")
        );
        let view = snapshot(&revised).unwrap();
        let scene = view["scenes"]
            .as_array()
            .unwrap()
            .iter()
            .find(|r| r["id"] == row.id)
            .unwrap();
        assert_eq!(scene["slot"]["start"], 1035);
        assert_eq!(scene["no"], "003");
        assert_eq!(view["calls"].as_array().unwrap().len(), 5);
        assert_eq!(view["work"].as_array().unwrap().len(), 7);
    }
}
