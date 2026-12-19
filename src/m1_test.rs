use super::*;
use std::fs;

#[test]
fn m1_failed_write_draft_and_recovery() {
    let path = zona_file();
    let orig = fs::read(&path).unwrap();
    let backup = path.with_extension("json.bak");
    let draft = path.with_extension("json.draft");
    let mut h = harness(Some(path.clone()));
    h.state_mut().s.name = "Revisi".into();
    h.state_mut().mark();
    h.run();
    h.state_mut().draft_due = Some(std::time::Instant::now());
    h.run();
    assert_eq!(load_file(&draft).unwrap().name, "Revisi");
    let mut reopened = harness(Some(path.clone()));
    click(&mut reopened, "Buka pemulihan");
    assert!(reopened.state().path.is_none() && reopened.state().dirty);
    assert_eq!(reopened.state().s.name, "Revisi");
    fs::create_dir(&backup).unwrap();
    click(&mut h, "Simpan");
    assert!(h.state().dirty);
    assert_eq!(fs::read(&path).unwrap(), orig);
    fs::remove_dir(&backup).unwrap();
    click(&mut h, "Simpan");
    assert!(!draft.exists());
    assert_eq!(fs::read(&backup).unwrap(), orig);
    fs::write(&path, b"{").unwrap();
    let mut restored = harness(Some(path.clone()));
    click(&mut restored, "Buka pemulihan");
    assert!(restored.state().path.is_none());
    assert_eq!(restored.state().s.name, "Zona Merah Season 2");
    assert_eq!(fs::read(&path).unwrap(), b"{");
    fs::remove_dir_all(path.parent().unwrap()).unwrap();
}

#[test]
fn m1_cancel_or_corrupt_import_leaves_current_project_intact() {
    let path = zona_file();
    let mut h = harness(Some(path.clone()));
    let before = serde_json::to_value(&h.state().s).unwrap();
    click(&mut h, "Menu proyek");
    click(&mut h, "Salin Zona Merah…");
    assert!(h.state().review.is_some());
    click(&mut h, "Batal");
    assert!(h.state().review.is_none());
    let bad = path.with_file_name("rusak.json");
    fs::write(&bad, b"{").unwrap();
    h.state_mut().start_review(Some(bad.clone()));
    assert!(h.state().review.is_none());
    assert!(h.state().status.contains("rusak"));
    h.state_mut().open_path(bad);
    assert_eq!(h.state().path.as_ref(), Some(&path));
    assert_eq!(serde_json::to_value(&h.state().s).unwrap(), before);
    fs::remove_dir_all(path.parent().unwrap()).unwrap();
}

#[test]
fn m1_toggle_preserves_filter_selection_edits_and_undo() {
    let mut h = harness(Some(zona_file()));
    click(&mut h, "Breakdown Naskah");
    click(&mut h, "+ Scene Baru");
    h.state_mut().sheet_filter = "29".into();
    let id = h
        .state()
        .s
        .breakdown()
        .unwrap()
        .sheets
        .iter()
        .find(|s| s.scenes == "29B")
        .unwrap()
        .id
        .clone();
    h.state_mut().sheet = Some(id.clone());
    h.run();
    let before = serde_json::to_vec(&h.state().s).unwrap();
    let n = h.state().undo.len();
    for preset in ["Classic", "Modern"] {
        click(&mut h, preset);
        assert_eq!(h.state().modern, preset == "Modern");
        assert_eq!(h.state().sheet.as_ref(), Some(&id));
        assert_eq!(h.state().sheet_filter, "29");
        assert!(h.state().dirty);
        assert_eq!(h.state().undo.len(), n);
        assert_eq!(serde_json::to_vec(&h.state().s).unwrap(), before);
    }
    h.state_mut().undo();
    assert_eq!(h.state().s.breakdown().unwrap().sheets.len(), 16);
}

#[test]
fn m1_keyboard_workflow_never_modifies_schedule() {
    let mut h = harness(Some(zona_file()));
    let before = serde_json::to_vec(&h.state().s).unwrap();
    for preset in ["Classic", "Modern"] {
        click(&mut h, preset);
        for (term, tab) in [
            ("DOOD", Tab::Dood),
            ("Boneyard", Tab::Stripboard),
            ("Day Break", Tab::Stripboard),
            ("29B", Tab::Breakdown),
            ("Episode 4 Ning Narok 29B", Tab::Breakdown),
        ] {
            h.key_press_modifiers(egui::Modifiers::COMMAND, egui::Key::K);
            h.run();
            assert!(h.state().search.is_some());
            h.event(egui::Event::Text(term.into()));
            h.run();
            h.key_press(egui::Key::Enter);
            h.run();
            assert_eq!(h.state().tab, tab, "{term}");
            let app = h.state();
            assert!(app.search.is_none());
            if term == "Boneyard" {
                assert!(app.cur_seg().unwrap().is_boneyard());
            }
            if term == "Day Break" {
                assert!(app.cur_seg().unwrap().strips[*app.selected.first().unwrap()].is_day());
            }
            if tab == Tab::Breakdown {
                assert_eq!(
                    app.s.sheet(app.sheet.as_ref().unwrap()).unwrap().scenes,
                    "29B"
                );
            }
        }
    }
    assert_eq!(serde_json::to_vec(&h.state().s).unwrap(), before);
    assert!(!h.state().dirty);
}
