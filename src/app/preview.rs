use super::*;
use crate::review::Review;
impl SchedulerApp {
    pub(super) fn start_review(&mut self, path: Option<PathBuf>) {
        self.review_error = None;
        match Review::read(path) {
            Ok(r) => self.review = Some(r),
            Err(e) => self.status = e,
        }
    }
    pub(super) fn review_dialog(&mut self, ctx: &egui::Context) {
        let Some(r) = self.review.as_mut() else {
            return;
        };
        let mut cancel = false;
        let mut destination = None;
        let modal = egui::Modal::new(egui::Id::unique("review")).show(ctx, |ui| {
            ui.set_width(550.);
            ui.heading("Periksa salinan proyek");
            ui.label(RichText::new(&r.project.name).size(17.).strong());
            let file = r
                .source
                .as_ref()
                .map(|(p, _)| p.display().to_string())
                .unwrap_or_else(|| "Contoh bawaan Zona Merah".into());
            ui.small(format!("{file}   ·   JSON HongScript"));
            ui.separator();
            for line in &r.summary {
                ui.label(line);
            }
            ui.add_space(4.);
            egui::ScrollArea::vertical()
                .max_height(225.)
                .show(ui, |ui| {
                    if r.issues.is_empty() {
                        ui.colored_label(
                            OK_GREEN,
                            "Tidak ada selisih. ID dan urutan dipertahankan.",
                        );
                    } else {
                        ui.colored_label(
                            TEXT_RED,
                            format!("{} selisih perlu diperiksa", r.issues.len()),
                        );
                        for msg in &r.issues {
                            ui.label(msg);
                        }
                    }
                    ui.separator();
                    ui.strong("Pemetaan otomatis");
                    for line in [
                        "sequence + scenes   ›   episode dan nomor scene",
                        "eigths   ›   panjang dalam 1/8 halaman",
                        "elements   ›   kebutuhan tiap scene",
                        "strips[].sheet   ›   ID scene pada papan",
                    ] {
                        ui.label(line);
                    }
                    if let Some(b) = r.project.breakdown() {
                        ui.separator();
                        for sh in &b.sheets {
                            ui.label(format!(
                                "{}    /    {}    ·    {}",
                                r.project.elem_name(&sh.sequence),
                                sh.scenes,
                                r.project.elem_name(&sh.set)
                            ));
                        }
                    }
                });
            ui.separator();
            ui.label("Simpan dengan nama baru. Sumber dan proyek aktif tetap terpisah.");
            if let Some(e) = &self.review_error {
                ui.colored_label(TEXT_RED, e);
            }
            ui.horizontal(|ui| {
                cancel = ui.button("Batal").clicked();
                let create =
                    egui::Button::new(RichText::new("Buat salinan…").color(Color32::WHITE))
                        .fill(ACCENT);
                if ui.add_enabled(r.issues.is_empty(), create).clicked() {
                    let suggested = format!(
                        "{} - Salinan.json",
                        r.project.name.replace(['/', '\\'], "-")
                    );
                    if let Some(p) = rfd::FileDialog::new()
                        .add_filter("JSON HongScript", &["json"])
                        .set_file_name(suggested)
                        .save_file()
                    {
                        match r.write(&p) {
                            Ok(()) => destination = Some(p),
                            Err(e) => self.review_error = Some(e),
                        }
                    }
                }
            });
        });
        if cancel || modal.should_close() || destination.is_some() {
            self.review = None;
        }
        if let Some(path) = destination {
            self.open_path(path);
            self.tab = Tab::Breakdown;
        }
    }
}
