//! Headless click-through of the real UI with egui_kittest: every click goes through the
//! accessibility tree the way a pointer or screen reader would, and egui_kittest also fails
//! the test if an input widget has no accessible name.
use super::*;
use egui_kittest::Harness;
use egui_kittest::kittest::Queryable;

fn zona_file() -> PathBuf {
    // one file per test: tests run in parallel and must not read a file another test is writing
    static N: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = N.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("hongscript-ui-{}-{}", std::process::id(), n));
    std::fs::create_dir_all(&dir).unwrap();
    let p = dir.join("Zona Merah Season 2.json");
    std::fs::write(&p, serde_json::to_string_pretty(&sample::zona_merah()).unwrap()).unwrap();
    p
}

fn harness(open: Option<PathBuf>) -> Harness<'static, SchedulerApp> {
    let mut h = Harness::builder().with_size(Vec2::new(1400.0, 900.0)).build_eframe(move |cc| SchedulerApp::new(cc, None, open));
    h.run();
    h
}

/// Clicks the control with this name (a button, combo or menu item, not a plain heading with the same text).
fn click(h: &mut Harness<'static, SchedulerApp>, label: &str) {
    let by = || egui_kittest::kittest::by().label(label).predicate(|n| !matches!(n.role(), egui::accesskit::Role::Label | egui::accesskit::Role::TextRun));
    h.get(by()).scroll_to_me();
    h.run();
    h.get(by()).click();
    h.run();
}

/// Clicks and returns the text the click put on the clipboard (read from that same frame's output).
fn click_copy(h: &mut Harness<'static, SchedulerApp>, label: &str) -> Option<String> {
    let by = || egui_kittest::kittest::by().label(label).predicate(|n| !matches!(n.role(), egui::accesskit::Role::Label | egui::accesskit::Role::TextRun));
    h.get(by()).scroll_to_me();
    h.run();
    h.get(by()).click();
    for _ in 0..3 {
        h.step();
        if let Some(t) = copied(h) {
            return Some(t);
        }
    }
    None
}

fn copied(h: &Harness<'static, SchedulerApp>) -> Option<String> {
    h.output().platform_output.commands.iter().find_map(|c| match c {
        egui::OutputCommand::CopyText(t) => Some(t.clone()),
        _ => None,
    })
}

fn strips(h: &Harness<'static, SchedulerApp>) -> Vec<String> {
    h.state().cur_seg().unwrap().strips.iter().map(|s| format!("{}:{}:{}", s.kind, s.sheet, s.text)).collect()
}

#[test]
fn every_page_opens_from_the_sidebar() {
    let mut h = harness(Some(zona_file()));
    assert_eq!(h.state().s.name, "Zona Merah Season 2");
    for t in Tab::GROUPS.iter().flat_map(|g| g.1.iter().copied()) {
        click(&mut h, t.label());
        assert_eq!(h.state().tab, t, "sidebar {}", t.label());
    }
}

#[test]
fn stripboard_buttons() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Papan Jadwal");
    let before = h.state().cur_seg().unwrap().strips.len();
    let days_before = h.state().cur_seg().unwrap().strips.iter().filter(|s| s.is_day()).count();

    click(&mut h, "Banner Baru");
    assert!(h.state().banner_edit.is_some(), "Banner Baru opens the banner dialog");
    assert_eq!(h.state().cur_seg().unwrap().strips.len(), before + 1);
    h.state_mut().banner_edit = None;
    h.run();

    click(&mut h, "Tutup Hari");
    assert_eq!(h.state().cur_seg().unwrap().strips.iter().filter(|s| s.is_day()).count(), days_before + 1);

    // select the first scene strip, then move it down and back up
    let first_scene = h.state().cur_seg().unwrap().strips.iter().position(|s| s.is_breakdown()).unwrap();
    h.state_mut().selected = [first_scene].into();
    h.run();
    let order = strips(&h);
    click(&mut h, "Turun");
    assert_ne!(strips(&h), order, "Turun moves the strip");
    click(&mut h, "Naik");
    assert_eq!(strips(&h), order, "Naik moves it back");

    click(&mut h, "Pindah ke Cadangan");
    let reserve = h.state().cur_board().unwrap().segments.iter().find(|g| g.is_boneyard()).unwrap().strips.len();
    assert_eq!(reserve, 2, "the reserve now holds the cut scene and the moved one");

    // Bagi Hari: 8 pages per day rebuilds the day breaks
    click(&mut h, "Bagi Hari…");
    click(&mut h, "8 halaman per hari");
    assert!(h.state().cur_seg().unwrap().strips.iter().any(|s| s.is_day()));

    // Urutkan by scene number
    click(&mut h, "Urutkan…");
    click(&mut h, "Nomor scene");

    // delete one strip through the confirm dialog
    let n = h.state().cur_seg().unwrap().strips.len();
    let idx = h.state().cur_seg().unwrap().strips.iter().position(|s| s.is_breakdown()).unwrap();
    h.state_mut().selected = [idx].into();
    h.run();
    click(&mut h, "Hapus…");
    assert!(h.state().confirm_delete.is_some());
    click(&mut h, "Hapus");
    assert_eq!(h.state().cur_seg().unwrap().strips.len(), n - 1);

    // undo from the project menu brings it back
    click(&mut h, "Menu proyek");
    click(&mut h, &format!("Urungkan ({}+Z)", workspace::MOD));
    assert_eq!(h.state().cur_seg().unwrap().strips.len(), n);
}

#[test]
fn breakdown_add_and_duplicate() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Breakdown Naskah");
    let n = h.state().s.breakdown().unwrap().sheets.len();
    click(&mut h, "+ Scene Baru");
    assert_eq!(h.state().s.breakdown().unwrap().sheets.len(), n + 1);
    click(&mut h, "Gandakan");
    assert_eq!(h.state().s.breakdown().unwrap().sheets.len(), n + 2);
}

#[test]
fn call_sheet_days_and_whatsapp() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Call Sheet");
    click(&mut h, "Hari 3");
    assert_eq!(h.state().cs_day, 2);
    let text = click_copy(&mut h, "Salin teks WhatsApp").expect("WhatsApp text copied");
    assert!(text.contains("29C"), "day 3 includes scene 29C: {text}");
    assert!(text.contains("CREW CALL 15.00"), "day 3 uses its own crew call: {text}");
    assert!(text.contains("Hujan ringan sore 24°/19°C"), "day 3 weather: {text}");
}

#[test]
fn call_sheet_day_fields_edit_the_schedule() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Call Sheet");
    click(&mut h, "Hari 2");
    let field = || egui_kittest::kittest::by().label("Suhu maks °C").predicate(|n| !matches!(n.role(), egui::accesskit::Role::Label | egui::accesskit::Role::TextRun));
    h.get(field()).scroll_to_me();
    h.run();
    h.get(field()).click();
    h.run();
    h.key_press_modifiers(egui::Modifiers::COMMAND, egui::Key::A);
    h.run();
    h.get(field()).type_text("35");
    h.run();
    assert_eq!(h.state().s.contents.meta.days["2"].temp_high, "35");
    let pdf = crate::pdf::call_sheet(&h.state().s, &h.state().cur_seg().unwrap().clone(), Some(2));
    assert!(pdf.finish().starts_with(b"%PDF"));
}

#[test]
fn take_log_filters() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Log Take & DIT");
    assert_eq!(h.state().filtered_takes().len(), 17);
    click(&mut h, "Saring status take");
    click(&mut h, "NG");
    assert_eq!(h.state().filtered_takes().len(), 4);
    click(&mut h, "Saring status take");
    click(&mut h, "Semua status");
    click(&mut h, "Cari take");
    h.get_by_label("Cari take").type_text("GOPRO");
    h.run();
    assert_eq!(h.state().filtered_takes().len(), 1);
}

#[test]
fn availability_add_and_conflict() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Ketersediaan");
    let n = h.state().s.contents.redflag.len();
    let conflicts = |h: &Harness<'static, SchedulerApp>| crate::reports::conflicts(&h.state().s, h.state().cur_seg().unwrap()).len();
    assert_eq!(conflicts(&h), 1, "Adi clashes on 29 Oct");
    click(&mut h, "Elemen");
    click(&mut h, "MBAH SURIP");
    assert!(!h.state().rf_element.is_empty(), "elemen terpilih");
    h.state_mut().rf_from = "2026-10-29".into();
    h.run();
    click(&mut h, "Tambah");
    assert_eq!(h.state().s.contents.redflag.len(), n + 1);
    assert_eq!(conflicts(&h), 2, "Mbah Surip now clashes too");
}

#[test]
fn calendar_agenda_and_reports() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Kalender Syuting");
    let n = h.state().cur_seg().unwrap().calendar.events.len();
    h.state_mut().ev_from = "2026-11-03".into();
    h.state_mut().ev_note = "Syuting tambahan".into();
    h.run();
    click(&mut h, "Tambah agenda");
    assert_eq!(h.state().cur_seg().unwrap().calendar.events.len(), n + 1);

    click(&mut h, "Laporan");
    assert!(click_copy(&mut h, "Salin").is_some_and(|t| t.contains("Zona Merah")));
}

#[test]
fn project_menu_and_save() {
    let file = zona_file();
    let mut h = harness(Some(file.clone()));
    click(&mut h, "Breakdown Naskah");
    click(&mut h, "+ Scene Baru");
    assert!(h.state().dirty);
    click(&mut h, "Simpan");
    assert!(!h.state().dirty, "{}", h.state().status);
    let saved: Schedule = serde_json::from_str(&std::fs::read_to_string(&file).unwrap()).unwrap();
    assert_eq!(saved.breakdown().unwrap().sheets.len(), 17);

    click(&mut h, "Menu proyek");
    click(&mut h, "Info produksi…");
    assert!(h.state().show_info);
    h.state_mut().show_info = false;
    h.run();
    click(&mut h, "Menu proyek");
    click(&mut h, "Buka contoh: Senja di Kali Code");
    assert_eq!(h.state().s.name, "Senja di Kali Code");
}

#[test]
fn input_stays_with_scene_and_survives_save() {
    let path = zona_file();
    let mut h = harness(Some(path.clone()));
    click(&mut h, "Breakdown Naskah");
    click(&mut h, "+ Scene Baru");
    let id = h.state().sheet.clone().unwrap();
    let field = || egui_kittest::kittest::by().label("Sinopsis").predicate(|n| n.role() == egui::accesskit::Role::TextInput);
    h.get(field()).click();
    h.run();
    for part in ["Tari ", "membaca ", "surat."] {
        h.get(field()).type_text(part);
        h.run();
    }
    click(&mut h, "+ Scene Baru");
    assert_eq!(h.state().s.sheet(h.state().sheet.as_ref().unwrap()).unwrap().synopsis, "");
    click(&mut h, "Simpan");
    assert_eq!(load_file(&path).unwrap().sheet(&id).unwrap().synopsis, "Tari membaca surat.");
    assert!(!h.state().dirty);
}

#[test]
fn cancel_new_project_preserves_edits() {
    let mut h = harness(None);
    click(&mut h, "Breakdown Naskah");
    click(&mut h, "+ Scene Baru");
    let id = h.state().sheet.clone().unwrap();
    click(&mut h, "Menu proyek");
    click(&mut h, "Proyek baru");
    click(&mut h, "Batal");
    assert!(h.state().dirty && h.state().s.sheet(&id).is_some());
    click(&mut h, "Menu proyek");
    click(&mut h, "Proyek baru");
    click(&mut h, "Buang perubahan");
    assert!(!h.state().dirty && h.state().s.sheet(&id).is_none());
}

#[test]
fn breakdown_layout_dialog() {
    let mut h = harness(None);
    click(&mut h, "Breakdown Naskah");
    click(&mut h, "Ekspor breakdown…");
    for label in ["Scene terpilih", "Letter", "Mendatar", "Batal"] {
        click(&mut h, label);
    }
    assert!(!h.state().dirty);
}

#[path = "m0_test.rs"]
mod m0;

#[path = "m1_test.rs"]
mod m1;
