use super::*;
use crate::pdf::{self, BreakdownOptions, Layout, Paper, Pdf};

pub(super) struct Dialog {
    name: String,
    print: bool,
    fixed: Option<Pdf>,
    layout: Layout,
    only_selected: bool,
    empty: bool,
    notes: bool,
}

impl Dialog {
    fn new(name: String, print: bool, fixed: Option<Pdf>) -> Self {
        let layout = fixed.as_ref().map(Pdf::layout).unwrap_or_default();
        Self {
            name,
            print,
            fixed,
            layout,
            only_selected: false,
            empty: true,
            notes: true,
        }
    }

    fn render(&self, app: &SchedulerApp) -> Pdf {
        match &self.fixed {
            Some(p) => p.fit_to(self.layout),
            None => pdf::breakdown(
                &app.s,
                BreakdownOptions {
                    layout: self.layout,
                    selected: if self.only_selected {
                        app.sheet.as_deref()
                    } else {
                        None
                    },
                    empty: self.empty,
                    notes: self.notes,
                },
            ),
        }
    }
}

impl SchedulerApp {
    pub(super) fn deliver_pdf(&mut self, document: Pdf, name: &str, print: bool) {
        self.export = Some(Dialog::new(name.to_owned(), print, Some(document)));
    }

    pub(super) fn breakdown_export(&mut self, print: bool) {
        if self.s.breakdown().is_none_or(|b| b.sheets.is_empty()) {
            self.status = "Tambahkan scene sebelum mengekspor breakdown.".into();
            return;
        }
        self.export = Some(Dialog::new(
            format!("{} - Lembar Breakdown", self.s.name),
            print,
            None,
        ));
    }

    pub(super) fn export_dialog(&mut self, ctx: &egui::Context) {
        let Some(mut dlg) = self.export.take() else {
            return;
        };
        let mut preview = false;
        let mut save = false;
        let mut cancel = false;
        let response = egui::Modal::new(egui::Id::unique("pdf-layout")).show(ctx, |ui| {
            ui.set_width(414.);
            ui.heading("Tata letak PDF");
            ui.add(egui::Label::new(&dlg.name).truncate());
            ui.add_space(5.);
            ui.separator();
            egui::Grid::new("paper-options")
                .spacing([20., 10.])
                .show(ui, |ui| {
                    ui.label("Kertas");
                    ui.horizontal(|ui| {
                        ui.selectable_value(&mut dlg.layout.paper, Paper::A4, "A4");
                        ui.selectable_value(&mut dlg.layout.paper, Paper::Letter, "Letter");
                    });
                    ui.end_row();
                    ui.label("Orientasi");
                    ui.horizontal(|ui| {
                        ui.selectable_value(&mut dlg.layout.landscape, false, "Tegak");
                        ui.selectable_value(&mut dlg.layout.landscape, true, "Mendatar");
                    });
                    ui.end_row();
                    let range = if dlg.fixed.is_some() { 0..=35 } else { 5..=35 };
                    let label = ui.label(if dlg.fixed.is_some() {
                        "Margin tambahan"
                    } else {
                        "Margin"
                    });
                    ui.add(egui::Slider::new(&mut dlg.layout.margin_mm, range).suffix(" mm"))
                        .labelled_by(label.id);
                    ui.end_row();
                    if dlg.fixed.is_none() {
                        ui.label("Cakupan");
                        ui.horizontal(|ui| {
                            ui.selectable_value(&mut dlg.only_selected, false, "Semua scene");
                            ui.add_enabled_ui(
                                self.sheet
                                    .as_ref()
                                    .and_then(|id| self.s.sheet(id))
                                    .is_some(),
                                |ui| {
                                    ui.selectable_value(
                                        &mut dlg.only_selected,
                                        true,
                                        "Scene terpilih",
                                    );
                                },
                            );
                        });
                        ui.end_row();
                    }
                });
            ui.add_space(5.);
            if dlg.fixed.is_none() {
                ui.checkbox(
                    &mut dlg.empty,
                    "Sertakan kategori kosong untuk catatan tangan",
                );
                ui.checkbox(&mut dlg.notes, "Sertakan catatan continuity");
                let count = if dlg.only_selected {
                    1
                } else {
                    self.s.breakdown().map_or(0, |b| b.sheets.len())
                };
                ui.weak(format!(
                    "{count} scene. Setiap scene dimulai di halaman baru."
                ));
            } else {
                ui.weak("Tabel akan dipaskan ke halaman dengan proporsi tetap.");
            }
            ui.add_space(5.);
            ui.separator();
            ui.horizontal(|ui| {
                cancel = ui.button("Batal").clicked();
                if !dlg.print {
                    preview = ui.button("Pratinjau").clicked();
                }
                let label = if dlg.print {
                    "Buka untuk mencetak"
                } else {
                    "Simpan PDF…"
                };
                save = ui
                    .add(egui::Button::new(RichText::new(label).color(Color32::WHITE)).fill(ACCENT))
                    .clicked();
            });
        });
        if save || preview {
            let bytes = dlg.render(self).finish();
            self.write_pdf(bytes, &dlg.name, preview || dlg.print);
        }
        if !save && !cancel && !response.should_close() {
            self.export = Some(dlg);
        }
    }
}
