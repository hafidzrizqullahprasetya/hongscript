mod project;
mod review;
mod app;
mod davinci;
mod model;
mod pdf;
mod reports;
mod sample;

use eframe::egui;

fn main() -> eframe::Result {
    let args: Vec<String> = std::env::args().collect();
    let mut screenshot: Option<std::path::PathBuf> = None;
    let mut open_file: Option<std::path::PathBuf> = None;
    if args.len() > 2 && args[1] == "--export-pdf" {
        // Headless check: writes the demo stripboard and every report as PDF into a folder.
        let dir = std::path::PathBuf::from(&args[2]);
        std::fs::create_dir_all(&dir).expect("Gagal membuat folder ekspor");
        let s = if std::env::var("HONGSCRIPT_DEMO").as_deref() == Ok("zona") { sample::zona_merah() } else { sample::hongfilms_demo() };
        let mut boards: Vec<&model::Stripboard> = s.contents.stripboard.values().collect();
        boards.sort_by_key(|b| !b.segments.iter().any(|g| g.strips.iter().any(|x| x.is_day())));
        if let Some(board) = boards.first() {
            if let Some(seg) = board.segments.iter().find(|g| !g.is_boneyard()) {
                std::fs::write(dir.join("Stripboard.pdf"), pdf::stripboard(&s, board, seg).finish()).expect("Gagal menulis hasil ekspor");
                std::fs::write(dir.join("Call Sheet.pdf"), pdf::call_sheet(&s, seg, None).finish()).expect("Gagal menulis hasil ekspor");
                std::fs::write(dir.join("DIT Log.pdf"), pdf::take_log(&s, &s.contents.takes).finish()).expect("Gagal menulis hasil ekspor");
                std::fs::write(dir.join("Rekap Breakdown.csv"), reports::breakdown_csv(&s)).expect("Gagal menulis rekap");
                std::fs::write(dir.join("DaVinci Takes.csv"), davinci::to_csv(&s.contents.takes)).expect("Gagal menulis hasil ekspor");
                if let Some(d) = pdf::plan_days(&s, seg, s.contents.meta.crew_call_minutes()).first() {
                    std::fs::write(dir.join("WhatsApp Hari 1.txt"), pdf::whatsapp_text(&s, d)).expect("Gagal menulis hasil ekspor");
                }
                let cat = s.category_by_code("castMember").map(|c| c.id.clone()).unwrap_or_default();
                for r in reports::Report::ALL {
                    std::fs::write(dir.join(format!("{}.pdf", r.title())), pdf::report(r, &s, board, seg, &cat).finish()).expect("Gagal menulis hasil ekspor");
                }
            }
        }
        return Ok(());
    }
    if args.len() > 2 && args[1] == "--write-demo" {
        // Writes the Zona Merah demo as a project file the app can open.
        let s = sample::zona_merah();
        match serde_json::to_string_pretty(&s) {
            Ok(text) => {
                if let Err(e) = std::fs::write(&args[2], text) {
                    eprintln!("gagal menulis {}: {e}", args[2]);
                }
            }
            Err(e) => eprintln!("{e}"),
        }
        return Ok(());
    }
    let mut i = 1;
    while i < args.len() {
        if args[i] == "--screenshot" && i + 1 < args.len() {
            screenshot = Some(args[i + 1].clone().into());
            i += 2;
            continue;
        }
        if !args[i].starts_with("--") {
            open_file = Some(args[i].clone().into());
        }
        i += 1;
    }

    let shot = screenshot.is_some();
    let mut viewport = egui::ViewportBuilder::default()
        .with_inner_size([1380.0, 860.0])
        .with_min_inner_size([960.0, 600.0])
        .with_title("HongScript");
    // the Dock and window icon come from here at run time (eframe otherwise shows its own default icon)
    if let Ok(img) = image::load_from_memory(include_bytes!("../assets/app-icon.png")) {
        let img = img.to_rgba8();
        let (width, height) = img.dimensions();
        viewport = viewport.with_icon(std::sync::Arc::new(egui::IconData { rgba: img.into_raw(), width, height }));
    }
    if shot {
        viewport = viewport.with_active(false);
        #[cfg(target_os = "windows")]
        {
            viewport = viewport.with_window_level(egui::WindowLevel::AlwaysOnBottom);
        }
    }
    #[allow(unused_mut)]
    let mut options = eframe::NativeOptions { viewport, renderer: eframe::Renderer::Glow, ..Default::default() };
    #[cfg(target_os = "macos")]
    if shot {
        options.event_loop_builder = Some(Box::new(|builder| {
            use winit::platform::macos::EventLoopBuilderExtMacOS;
            builder.with_activate_ignoring_other_apps(false);
        }));
    }
    eframe::run_native(
        "HongScript",
        options,
        Box::new(move |cc| Ok(Box::new(app::SchedulerApp::new(cc, screenshot, open_file)))),
    )
}
