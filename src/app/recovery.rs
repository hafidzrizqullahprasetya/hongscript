use super::*;
use crate::project::{check_owner, companion, encode, recovery_file, sidecar};
use std::{fs, path::Path};
impl SchedulerApp {
    pub(super) fn check_recovery(&mut self, path: &Path, failed: bool) {
        if recovery_file(path)
            || path
                .extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("csv"))
        {
            return;
        }
        for suffix in if failed {
            &["draft", "bak"][..]
        } else {
            &["draft"][..]
        } {
            let file = companion(path, suffix);
            if let Ok(saved) = load_file(&file) {
                if failed || saved.id == self.s.id {
                    self.recovery = Some(file);
                    break;
                }
            }
        }
    }
    pub(super) fn recovery_dialog(&mut self, ctx: &egui::Context) {
        let Some(path) = self.recovery.clone() else {
            return;
        };
        let m = egui::Modal::new(egui::Id::unique("recover")).show(ctx, |ui| {
            ui.set_width(410.);
            ui.heading(if path.extension().is_some_and(|e| e == "draft") {
                "Draf lokal ditemukan"
            } else {
                "Cadangan tersedia"
            });
            ui.label(path.display().to_string());
            ui.label("Buka sebagai salinan terpisah. Berkas tersimpan tetap utuh.");
            ui.horizontal(|ui| {
                if ui.button("Nanti").clicked() {
                    self.recovery = None;
                }
                if ui.button("Buka pemulihan").clicked() {
                    self.recovery = None;
                    self.open_path(path.clone());
                }
            });
        });
        if m.should_close() {
            self.recovery = None;
        }
    }
    pub(super) fn clear_draft(&mut self) {
        self.draft_due = None;
        if let Some(path) = self.path.as_ref() {
            let draft = companion(path, "draft");
            if fs::read(&draft).is_ok_and(|d| check_owner(&d, &self.s.id).is_ok()) {
                let _ = fs::remove_file(draft);
            }
        }
    }
    pub(super) fn tick_draft(&mut self, ctx: &egui::Context) {
        let Some(path) = self.path.as_ref() else {
            return;
        };
        let Some(due) = self.draft_due else { return };
        if !self.dirty {
            return;
        }
        if let Some(left) = due.checked_duration_since(std::time::Instant::now()) {
            ctx.request_repaint_after(left);
            return;
        }
        self.draft_due = None;
        if let Err(e) = encode(&self.s).and_then(|b| sidecar(path, "draft", &b, &self.s.id)) {
            self.status = format!("Draf gagal disimpan. Simpan sebagai berkas baru. {e}");
        }
    }
}
