//! The HongScript window: a sidebar with the production flow (call sheet, continuity) and the scheduling tools
//! (breakdown, stripboard, calendar, DOOD, elements, red flags, reports).

use crate::model::*;
use crate::{project,review};
mod recovery;
mod preview;
mod workspace;
use crate::reports::{self, Report};
use crate::sample;
use chrono::{Datelike, Duration, NaiveDate};
use eframe::egui::{self, Align2, Color32, CornerRadius, FontId, Pos2, Rect, RichText, Sense, Stroke, StrokeKind, Vec2};
use std::collections::{BTreeSet, HashMap};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

pub fn hex(h: &str) -> Color32 {
    let [r, g, b] = parse_hex(h);
    Color32::from_rgb(r, g, b)
}

// HongFilms palette
const HEADER_BG: Color32 = Color32::from_rgb(0x14, 0x15, 0x1B);
const SIDEBAR_BG: Color32 = Color32::from_rgb(0x0E, 0x0E, 0x12);
const RAISED: Color32 = Color32::from_rgb(0x1C, 0x1D, 0x24);
const ACCENT: Color32 = Color32::from_rgb(0xD3, 0x2F, 0x2F);
const PANEL_BG: Color32 = Color32::from_rgb(0xF5, 0xF6, 0xF9);
const INK: Color32 = Color32::from_rgb(0x1A, 0x1B, 0x22);
const MUTED: Color32 = Color32::from_rgb(0x6B, 0x6E, 0x7A);
const OK_GREEN: Color32 = Color32::from_rgb(0x2E, 0x7D, 0x32);
const HOLD_AMBER: Color32 = Color32::from_rgb(0x8A, 0x53, 0x00);
/// Red for text on a red tint (ACCENT alone is under 4.5:1 there).
const TEXT_RED: Color32 = Color32::from_rgb(0xB7, 0x1C, 0x1C);
const DAY_BG: Color32 = Color32::from_rgb(0x23, 0x24, 0x2C);
const BANNER_BG: Color32 = Color32::from_rgb(0x66, 0x33, 0x01);
const ROW_H: f32 = 24.0;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Tab {
    CallSheet,
    Continuity,
    Breakdown,
    Stripboard,
    Calendar,
    Dood,
    Elements,
    RedFlags,
    Reports,
}

impl Tab {
    const GROUPS: [(&'static str, &'static [Tab]); 4] = [
        ("PERSIAPAN", &[Tab::Breakdown, Tab::Stripboard, Tab::Calendar]),
        ("PEMAIN & ELEMEN", &[Tab::Elements, Tab::Dood, Tab::RedFlags]),
        ("HARI SYUTING", &[Tab::CallSheet, Tab::Continuity]),
        ("OUTPUT", &[Tab::Reports]),
    ];
    fn label(self) -> &'static str {
        match self {
            Tab::Breakdown => "Breakdown Naskah",
            Tab::Stripboard => "Papan Jadwal",
            Tab::Calendar => "Kalender Syuting",
            Tab::Elements => "Bank Elemen",
            Tab::Dood => "Rekap Hari Kerja",
            Tab::RedFlags => "Ketersediaan",
            Tab::CallSheet => "Call Sheet",
            Tab::Continuity => "Log Take & DIT",
            Tab::Reports => "Laporan",
        }
    }
    fn about(self) -> &'static str {
        match self {
            Tab::Breakdown => "Bedah tiap scene: set, waktu, pemain, properti, dan catatan continuity.",
            Tab::Stripboard => "Seret strip untuk menyusun urutan syuting. Tutup Hari menandai akhir tiap hari.",
            Tab::Calendar => "Tanggal mulai, hari libur mingguan, dan agenda seperti fitting atau latihan.",
            Tab::Elements => "Pemain, properti, kostum, dan elemen lain beserta scene yang memakainya.",
            Tab::Dood => "Hari kerja, hold, dan libur tiap pemain atau elemen sepanjang jadwal.",
            Tab::RedFlags => "Hari ketika pemain atau elemen tidak bisa, dan bentroknya dengan jadwal.",
            Tab::CallSheet => "Call sheet per hari syuting, dihitung dari Papan Jadwal dan jam crew call.",
            Tab::Continuity => "Log take dari Media Pool DaVinci Resolve: impor CSV, saring, lalu cetak.",
            Tab::Reports => "Jadwal, rekap, dan lembar breakdown untuk dibagikan ke kru.",
        }
    }
}

struct Drag {
    hover: usize,
}

struct AutoBreakDialog {
    mode: AutoBreak,
    pages: String,
    eighths: String,
    hours: String,
    minutes: String,
}

mod export;
#[derive(Clone, Copy)]
enum ProjectAction {
    New, Open, Import, ZonaCopy, Demo(fn() -> Schedule), Quit,
}

pub struct SchedulerApp {
    pending: Option<ProjectAction>,
    review: Option<review::Review>,
    review_error: Option<String>,
    recovery: Option<PathBuf>,
    draft_due: Option<std::time::Instant>,
    allow_close: bool,
    export: Option<export::Dialog>,
    s: Schedule,
    path: Option<PathBuf>,
    dirty: bool,
    tab: Tab,
    board: String,
    seg: usize,
    sheet: Option<String>,
    selected: BTreeSet<usize>,
    anchor: Option<usize>,
    drag: Option<Drag>,
    auto: Option<AutoBreakDialog>,
    banner_edit: Option<(String, String, String, String)>,
    confirm_delete: Option<Vec<String>>,
    sheet_filter: String,
    modern: bool,
    search: Option<workspace::Search>,
    reveal_scene: bool,
    reveal_break: Option<usize>,
    new_names: HashMap<String, String>,
    add_cat: String,
    add_name: String,
    el_cat: String,
    el_sel: Option<String>,
    new_cat: String,
    cal_month: NaiveDate,
    cal_start_text: String,
    ev_kind: String,
    ev_from: String,
    ev_to: String,
    ev_note: String,
    ev_elements: BTreeSet<String>,
    dood_cat: String,
    report: Report,
    rf_element: String,
    rf_kind: String,
    rf_from: String,
    rf_to: String,
    rf_note: String,
    show_info: bool,
    status: String,
    undo: Vec<Schedule>,
    redo: Vec<Schedule>,
    snapshot: Schedule,
    changed: bool,
    shot_path: Option<PathBuf>,
    frame: u32,
    shot_requested: bool,
    shot_done: Arc<AtomicBool>,
    logo: Option<egui::TextureHandle>,
    cs_day: usize,
    take_scene: String,
    take_status: String,
    take_search: String,
    last_title: String,
}

impl SchedulerApp {
    pub fn new(cc: &eframe::CreationContext<'_>, shot_path: Option<PathBuf>, open: Option<PathBuf>) -> Self {
        let mut visuals = egui::Visuals::light();
        visuals.selection.bg_fill = ACCENT;
        visuals.selection.stroke = Stroke::new(1.0, Color32::WHITE);
        visuals.hyperlink_color = ACCENT;
        visuals.panel_fill = PANEL_BG;
        visuals.window_fill = Color32::WHITE;
        visuals.window_corner_radius = CornerRadius::same(10);
        visuals.widgets.noninteractive.bg_stroke = Stroke::new(1.0, Color32::from_rgb(0xE2, 0xE4, 0xEA));
        visuals.widgets.inactive.corner_radius = CornerRadius::same(6);
        visuals.widgets.hovered.corner_radius = CornerRadius::same(6);
        visuals.widgets.active.corner_radius = CornerRadius::same(6);
        visuals.widgets.inactive.weak_bg_fill = Color32::WHITE;
        visuals.widgets.inactive.bg_stroke = Stroke::new(1.0, Color32::from_rgb(0xDA, 0xDC, 0xE3));
        visuals.widgets.hovered.weak_bg_fill = Color32::from_rgb(0xFD, 0xEE, 0xEE);
        visuals.widgets.hovered.bg_stroke = Stroke::new(1.0, ACCENT);
        cc.egui_ctx.set_visuals(visuals);
        let mut style = (*cc.egui_ctx.global_style()).clone();
        style.spacing.item_spacing = Vec2::new(8.0, 6.0);
        style.spacing.button_padding = Vec2::new(10.0, 4.0);
        cc.egui_ctx.set_global_style(style);
        let logo = image::load_from_memory(include_bytes!("../assets/app-icon.png")).ok().map(|img| {
            let rgba = img.to_rgba8();
            let size = [rgba.width() as usize, rgba.height() as usize];
            cc.egui_ctx.load_texture("logo", egui::ColorImage::from_rgba_unmultiplied(size, rgba.as_raw()), egui::TextureOptions::LINEAR)
        });

        let s = sample::hongfilms_demo();
        let path = None;
        let status = "Proyek contoh dimuat. Menu proyek › Proyek baru untuk memulai proyek sendiri.".to_string();
        let mut app = SchedulerApp {
            pending: None,
            review: None,
            review_error: None,
            recovery: None,
            draft_due: None,
            allow_close: false,
            export: None,
            snapshot: s.clone(),
            s,
            path,
            dirty: false,
            tab: Tab::Stripboard,
            board: String::new(),
            seg: 0,
            sheet: None,
            selected: BTreeSet::new(),
            anchor: None,
            drag: None,
            auto: None,
            banner_edit: None,
            confirm_delete: None,
            sheet_filter: String::new(),
            modern: workspace::modern_default(),
            search: None,
            reveal_scene: false,
            reveal_break: None,
            new_names: HashMap::new(),
            add_cat: String::new(),
            add_name: String::new(),
            el_cat: String::new(),
            el_sel: None,
            new_cat: String::new(),
            cal_month: NaiveDate::from_ymd_opt(2027, 3, 1).unwrap(),
            cal_start_text: String::new(),
            ev_kind: "fitting".into(),
            ev_from: String::new(),
            ev_to: String::new(),
            ev_note: String::new(),
            ev_elements: BTreeSet::new(),
            dood_cat: String::new(),
            report: Report::OneLine,
            rf_element: String::new(),
            rf_kind: "unavailable".into(),
            rf_from: String::new(),
            rf_to: String::new(),
            rf_note: String::new(),
            show_info: false,
            status,
            undo: vec![],
            redo: vec![],
            changed: false,
            shot_path,
            frame: 0,
            shot_requested: false,
            shot_done: Arc::new(AtomicBool::new(false)),
            logo,
            cs_day: 0,
            take_scene: String::new(),
            take_status: String::new(),
            take_search: String::new(),
            last_title: String::new(),
        };
        app.reset_view();
        if let Some(p) = open { app.open_path(p); }
        // screenshot runs can open on a given tab
        app.tab = match std::env::var("HONGSCRIPT_TAB").as_deref() {
            Ok("callsheet") => Tab::CallSheet,
            Ok("continuity") => Tab::Continuity,
            Ok("breakdown") => Tab::Breakdown,
            Ok("calendar") => Tab::Calendar,
            Ok("dood") => Tab::Dood,
            Ok("elements") => Tab::Elements,
            Ok("redflags") => Tab::RedFlags,
            Ok("reports") => Tab::Reports,
            _ if app.path.is_none() && !app.s.contents.takes.is_empty() && app.s.breakdown().is_some_and(|b| b.sheets.iter().all(|sh| sh.set.is_empty())) => Tab::Continuity,
            _ => app.tab,
        };
        app
    }

    fn reset_view(&mut self) {
        self.draft_due = None;
        self.recovery = None;
        self.search = None;
        self.reveal_scene = false;
        self.reveal_break = None;
        self.s.normalize();
        self.changed = false;
        self.anchor = None;
        self.drag = None;
        self.auto = None;
        self.confirm_delete = None;
        self.banner_edit = None;
        self.show_info = false;
        self.sheet_filter.clear();
        self.add_name.clear();
        self.new_names.clear();
        self.new_cat.clear();
        self.add_cat.clear();
        self.cs_day = 0;
        self.take_scene.clear();
        self.take_status.clear();
        self.take_search.clear();
        self.ev_elements.clear();
        self.ev_note.clear();
        self.rf_element.clear();
        self.rf_note.clear();
        // prefer a board with day breaks so the first look shows a schedule
        let mut boards: Vec<&Stripboard> = self.s.contents.stripboard.values().collect();
        boards.sort_by_key(|b| !b.segments.iter().any(|s| s.strips.iter().any(|x| x.is_day())));
        self.board = boards.first().map(|b| b.id.clone()).unwrap_or_default();
        self.seg = 0;
        self.selected.clear();
        self.sheet = self.s.breakdown().and_then(|b| b.sheets.first()).map(|s| s.id.clone());
        self.el_cat = self.s.category_by_code("castMember").map(|c| c.id.clone()).unwrap_or_default();
        self.dood_cat = self.el_cat.clone();
        self.el_sel = None;
        if let Some(start) = self.cur_seg().map(|seg| seg.calendar.prod_start.clone()) {
            self.cal_start_text = parse_ymd(&start).map(|d| d.format("%Y-%m-%d").to_string()).unwrap_or_default();
            if let Some(d) = parse_ymd(&start) {
                self.cal_month = NaiveDate::from_ymd_opt(d.year(), d.month(), 1).unwrap();
            }
        }
        self.snapshot = self.s.clone();
        self.undo.clear();
        self.redo.clear();
    }

    fn cur_board(&self) -> Option<&Stripboard> {
        self.s.contents.stripboard.get(&self.board)
    }
    fn cur_seg(&self) -> Option<&Segment> {
        self.cur_board().and_then(|b| b.segments.get(self.seg))
    }
    fn cur_seg_mut(&mut self) -> Option<&mut Segment> {
        let seg = self.seg;
        self.s.contents.stripboard.get_mut(&self.board).and_then(|b| b.segments.get_mut(seg))
    }
    /// The board's main (non-boneyard) segment, used for calendar and DOOD.
    fn main_seg_index(&self) -> usize {
        self.cur_board().and_then(|b| b.segments.iter().position(|s| !s.is_boneyard())).unwrap_or(0)
    }

    /// Saves a PDF (Export) or writes it to a temp file (Print), then opens it in the system viewer.
    fn write_pdf(&mut self, bytes: Vec<u8>, name: &str, print: bool) {
        let safe: String = name.chars().map(|c| if c.is_alphanumeric() || c == ' ' || c == '-' || c == '_' { c } else { '_' }).collect();
        let path = if print {
            Some(std::env::temp_dir().join(format!("HongScript-{}.pdf", new_id())))
        } else {
            rfd::FileDialog::new().add_filter("PDF", &["pdf"]).set_file_name(format!("{safe}.pdf")).save_file()
        };
        let Some(path) = path else { return };
        self.status = match std::fs::write(&path, &bytes) {
            Ok(_) => {
                crate::pdf::open_in_viewer(&path);
                if print { "PDF terbuka di Preview. Tekan Cmd+P untuk mencetak.".to_string() } else { format!("Diekspor: {}", path.display()) }
            }
            Err(e) => format!("Gagal menulis PDF: {e}"),
        };
    }

    fn queue_draft(&mut self) {
        self.draft_due = Some(std::time::Instant::now() + std::time::Duration::from_millis(750));
    }

    fn mark(&mut self) {
        self.changed = true;
        self.dirty = true;
    }

    // ---------------- files ----------------

    fn request_project(&mut self, action: ProjectAction) {
        if self.dirty { self.pending = Some(action); } else { self.execute_project(action); }
    }

    fn execute_project(&mut self, action: ProjectAction) {
        match action {
            ProjectAction::New => self.new_schedule(),
            ProjectAction::Open => self.open(),
            ProjectAction::Import => {
                if let Some(p) = rfd::FileDialog::new().add_filter("Ekspor JSON HongScript", &["json"]).pick_file() {
                    self.start_review(Some(p));
                }
            }
            ProjectAction::ZonaCopy => self.start_review(None),
            ProjectAction::Demo(make) => {
                self.s = make();
                self.path = None;
                self.dirty = false;
                self.reset_view();
                self.status = format!("Contoh dimuat: {}", self.s.name);
            }
            ProjectAction::Quit => self.allow_close = true,
        }
    }

    fn project_dialog(&mut self, ctx: &egui::Context) {
        if ctx.input(|i| i.viewport().close_requested()) && self.dirty && !self.allow_close {
            ctx.send_viewport_cmd(egui::ViewportCommand::CancelClose);
            self.export = None;
            self.review = None;
            self.search = None;
            self.recovery = None;
            self.pending = Some(ProjectAction::Quit);
        }
        let Some(action) = self.pending else { return };
        let response = egui::Modal::new(egui::Id::unique("unsaved")).show(ctx, |ui| {
            ui.heading("Simpan perubahan?");
            ui.label(format!("Perubahan di {} belum disimpan.", self.s.name));
            ui.add_space(8.);
            ui.horizontal(|ui| {
                if ui.button("Batal").clicked() { self.pending = None; }
                let discard = ui.button("Buang perubahan").clicked();
                let save = ui.button("Simpan perubahan").clicked();
                if save { self.save(false); }
                if discard && matches!(action, ProjectAction::Quit | ProjectAction::New | ProjectAction::Demo(_)) { self.clear_draft(); }
                if discard || (save && !self.dirty) {
                    self.pending = None;
                    self.execute_project(action);
                    if self.allow_close { ctx.send_viewport_cmd(egui::ViewportCommand::Close); }
                }
            });
        });
        if response.should_close() { self.pending = None; }
    }

    fn new_schedule(&mut self) {
        self.s = sample::empty_schedule("Proyek Baru");
        self.path = None;
        self.dirty = false;
        self.reset_view();
        self.tab = Tab::Breakdown;
        self.status = "Proyek baru. Mulai dengan + Scene Baru di Breakdown Naskah.".into();
    }

    fn open(&mut self) {
        if let Some(p) = rfd::FileDialog::new().add_filter("Proyek, cadangan atau CSV DaVinci", &["json", "mmsj", "csv", "bak", "draft"]).pick_file() {
            self.open_path(p);
        }
    }

    fn open_path(&mut self, p: PathBuf) {
        match load_file(&p) {
            Ok(s) => {
                let csv = p.extension().is_some_and(|e| e.eq_ignore_ascii_case("csv"));
                self.s = s;
                self.dirty = project::recovery_file(&p);
                self.path = (!csv && !self.dirty).then(|| p.clone());
                self.reset_view();
                if csv { self.tab = Tab::Continuity; }
                self.status = if self.dirty { "Pemulihan dibuka. Simpan dengan nama baru.".into() }
                    else { format!("Dibuka: {}", p.display()) };
                self.check_recovery(&p, false);
            }
            Err(e) => { self.status = e; self.check_recovery(&p, true); }
        }
    }

    fn save(&mut self, save_as: bool) {
        let path = if save_as || self.path.is_none() {
            rfd::FileDialog::new().add_filter("Proyek HongScript", &["json"]).set_file_name(format!("{}.json", self.s.name)).save_file()
        } else {
            self.path.clone()
        };
        if let Some(p) = path {
            let fresh = save_as || self.path.is_none();
            match project::save(&p, &self.s, fresh) {
                Ok(()) => {
                    self.clear_draft();
                    self.path = Some(p.clone());
                    self.dirty = false;
                    self.status = format!("Tersimpan: {}", p.display());
                }
                Err(e) => self.status = format!("Gagal menyimpan: {e}"),
            }
        }
    }

    fn undo(&mut self) {
        if let Some(prev) = self.undo.pop() {
            self.redo.push(std::mem::replace(&mut self.s, prev));
            self.snapshot = self.s.clone();
            self.selected.clear();
            self.queue_draft();
            self.dirty = true;
        }
    }
    fn redo(&mut self) {
        if let Some(next) = self.redo.pop() {
            self.undo.push(std::mem::replace(&mut self.s, next));
            self.snapshot = self.s.clone();
            self.selected.clear();
            self.queue_draft();
            self.dirty = true;
        }
    }

    // ---------------- top bar ----------------

    fn top_bar(&mut self, ui: &mut egui::Ui) {
        let sheets = self.s.breakdown().map(|b| b.sheets.len()).unwrap_or(0);
        let pages: i64 = self.s.breakdown().map(|b| b.sheets.iter().map(|s| s.eighths).sum()).unwrap_or(0);
        let cast = self.s.elements_of_code("castMember").len();
        let days = self.cur_board().map(|b| b.segments.iter().filter(|s| !s.is_boneyard()).map(|s| s.strips.iter().filter(|x| x.is_day()).count()).sum::<usize>()).unwrap_or(0);
        let takes = self.s.contents.takes.len();

        egui::Panel::left("nav")
            .resizable(false)
            .exact_size(236.0)
            .frame(egui::Frame::new().fill(SIDEBAR_BG).inner_margin(egui::Margin { left: 14, right: 14, top: 14, bottom: 12 }))
            .show(ui, |ui| {
                ui.visuals_mut().override_text_color = Some(Color32::from_gray(215));
                {
                    let w = &mut ui.visuals_mut().widgets;
                    w.inactive.weak_bg_fill = Color32::from_rgb(0x2A, 0x2B, 0x33);
                    w.inactive.bg_stroke = Stroke::NONE;
                    w.hovered.weak_bg_fill = Color32::from_rgb(0x35, 0x36, 0x40);
                    w.hovered.bg_stroke = Stroke::NONE;
                    w.open.weak_bg_fill = Color32::from_rgb(0x35, 0x36, 0x40);
                }
                ui.horizontal(|ui| {
                    if let Some(tex) = &self.logo {
                        let (r, _) = ui.allocate_exact_size(Vec2::splat(26.0), Sense::hover());
                        ui.painter().image(tex.id(), r, Rect::from_min_max(Pos2::ZERO, Pos2::new(1.0, 1.0)), Color32::WHITE);
                    }
                    ui.spacing_mut().item_spacing.x = 0.0;
                    ui.label(RichText::new("Hong").strong().color(Color32::WHITE).size(17.0));
                    ui.label(RichText::new("Script").strong().color(Color32::from_rgb(0xEF, 0x53, 0x50)).size(17.0));
                });
                ui.add_space(14.0);

                // project card with the file actions
                egui::Frame::new().fill(RAISED).corner_radius(CornerRadius::same(8)).inner_margin(egui::Margin::symmetric(10, 8)).show(ui, |ui| {
                    ui.set_width(ui.available_width());
                    ui.label(RichText::new("PROYEK").size(10.0).color(Color32::from_gray(150)));
                    ui.add(egui::Label::new(RichText::new(&self.s.name).strong().size(14.0).color(Color32::WHITE)).truncate());
                    let sub = if self.dirty { "Ada perubahan belum disimpan".to_string() } else if let Some(p) = &self.path { p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default() } else { "Belum disimpan ke file".to_string() };
                    ui.label(RichText::new(sub).size(11.0).color(if self.dirty { Color32::from_rgb(0xF2, 0xB8, 0x6B) } else { Color32::from_gray(150) }));
                    ui.add_space(4.0);
                    ui.horizontal(|ui| {
                        if ui.add(egui::Button::new(RichText::new("Simpan").color(Color32::WHITE)).fill(ACCENT)).on_hover_text(format!("{}+S", workspace::MOD)).clicked() {
                            self.save(false);
                        }
                        ui.menu_button(RichText::new("Menu proyek").color(Color32::from_gray(230)), |ui| {
                            ui.visuals_mut().override_text_color = Some(INK);
                            ui.visuals_mut().widgets = egui::Visuals::light().widgets;
                            if ui.button("Proyek baru").clicked() {
                                self.request_project(ProjectAction::New);
                                ui.close();
                            }
                            if ui.button("Buka salinan proyek…").clicked() {
                                self.request_project(ProjectAction::Import);
                                ui.close();
                            }
                            if ui.button("Salin Zona Merah…").clicked() {
                                self.request_project(ProjectAction::ZonaCopy);
                                ui.close();
                            }
                            if ui.button("Buka proyek atau CSV DaVinci…").clicked() {
                                self.request_project(ProjectAction::Open);
                                ui.close();
                            }
                            for (label, make) in [("Buka contoh: Senja di Kali Code", sample::hongfilms_demo as fn() -> Schedule), ("Buka contoh: Zona Merah Season 2", sample::zona_merah)] {
                                if ui.button(label).clicked() {
                                    self.request_project(ProjectAction::Demo(make));
                                    ui.close();
                                }
                            }
                            ui.separator();
                            if ui.button("Simpan sebagai…").clicked() {
                                self.save(true);
                                ui.close();
                            }
                            if ui.button("Info produksi…").clicked() {
                                self.show_info = true;
                                ui.close();
                            }
                            ui.separator();
                            if ui.add_enabled(!self.undo.is_empty(), egui::Button::new(format!("Urungkan ({}+Z)", workspace::MOD))).clicked() {
                                self.undo();
                                ui.close();
                            }
                            if ui.add_enabled(!self.redo.is_empty(), egui::Button::new(format!("Ulangi ({}+Shift+Z)", workspace::MOD))).clicked() {
                                self.redo();
                                ui.close();
                            }
                        });
                    });
                });
                ui.add_space(12.0);

                let badge = |t: Tab| -> Option<String> {
                    match t {
                        Tab::Breakdown => Some(sheets.to_string()),
                        Tab::Elements => Some(cast.to_string()),
                        Tab::CallSheet => Some(days.to_string()),
                        Tab::Continuity => Some(takes.to_string()),
                        _ => None,
                    }
                };
                let compact = ui.available_height() < 470.;
                if compact { ui.spacing_mut().item_spacing.y = 2.; }
                for (group, tabs) in Tab::GROUPS {
                    ui.add_space(if compact { 3. } else { 8. });
                    ui.label(RichText::new(group).size(10.5).color(Color32::from_gray(140)));
                    ui.add_space(2.0);
                    for t in tabs.iter().copied() {
                        let active = self.tab == t;
                        let (rect, resp) = ui.allocate_exact_size(Vec2::new(ui.available_width(), if compact { 26. } else { 32. }), Sense::click());
                        // custom-painted, so name it for screen readers and keyboard users
                        resp.widget_info(|| egui::WidgetInfo::selected(egui::Role::Button, true, active, t.label()));
                        let p = ui.painter();
                        if active {
                            p.rect_filled(rect, CornerRadius::same(7), Color32::from_rgb(0x2B, 0x1A, 0x1D));
                        } else if resp.hovered() {
                            p.rect_filled(rect, CornerRadius::same(7), RAISED);
                        }
                        if resp.has_focus() {
                            p.rect_stroke(rect, CornerRadius::same(7), Stroke::new(1.5, Color32::from_rgb(0xEF, 0x53, 0x50)), StrokeKind::Inside);
                        }
                        p.text(
                            Pos2::new(rect.left() + 10.0, rect.center().y),
                            Align2::LEFT_CENTER,
                            t.label(),
                            FontId::proportional(13.5),
                            if active { Color32::WHITE } else { Color32::from_gray(200) },
                        );
                        if let Some(b) = badge(t) {
                            let g = p.layout_no_wrap(b, FontId::proportional(11.0), Color32::from_gray(170));
                            let pill = Rect::from_center_size(Pos2::new(rect.right() - 10.0 - g.size().x / 2.0 - 6.0, rect.center().y), Vec2::new(g.size().x + 12.0, 18.0));
                            p.rect_filled(pill, CornerRadius::same(9), if active { ACCENT } else { RAISED });
                            p.galley(Pos2::new(pill.center().x - g.size().x / 2.0, pill.center().y - g.size().y / 2.0), g, if active { Color32::WHITE } else { Color32::from_gray(170) });
                        }
                        if resp.clicked() {
                            self.tab = t;
                        }
                        resp.on_hover_cursor(egui::CursorIcon::PointingHand);
                    }
                }
            });

        egui::Panel::top("page_head")
            .frame(egui::Frame::new().fill(Color32::WHITE).inner_margin(egui::Margin { left: 20, right: 16, top: 12, bottom: 12 }).stroke(Stroke::new(1.0, Color32::from_rgb(0xE6, 0xE8, 0xEE))))
            .show(ui, |ui| {
                ui.horizontal(|ui| {
                    let title_width = (ui.available_width() - 295.).max(120.);
                    ui.vertical(|ui| {
                        ui.set_max_width(title_width);
                        ui.spacing_mut().item_spacing.y = 2.0;
                        ui.label(RichText::new(self.tab.label()).size(19.0).strong().color(INK));
                        ui.add(egui::Label::new(RichText::new(self.tab.about()).size(12.5).color(MUTED)).truncate()).on_hover_text(self.tab.about());
                    });
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        self.preset(ui);
                        if ui.button(format!("Cari   {}+K", workspace::MOD)).clicked() {
                            self.search = Some(workspace::Search::default());
                        }
                        if ui.available_width() < 390. { return; }
                        let chips: Vec<std::sync::Arc<egui::Galley>> = [("SCENE", sheets.to_string()), ("HALAMAN", fmt_eighths(pages)), ("CAST", cast.to_string()), ("HARI", days.to_string())]
                            .into_iter()
                            .map(|(k, v)| {
                                let mut job = egui::text::LayoutJob::default();
                                job.append(k, 0.0, egui::TextFormat { font_id: FontId::proportional(10.5), color: MUTED, valign: egui::Align::Center, ..Default::default() });
                                job.append(&v, 6.0, egui::TextFormat { font_id: FontId::proportional(14.0), color: INK, valign: egui::Align::Center, ..Default::default() });
                                ui.painter().layout_job(job)
                            })
                            .collect();
                        let (pad, gap) = (10.0, 6.0);
                        let total: f32 = chips.iter().map(|g| g.size().x + 2.0 * pad).sum::<f32>() + gap * (chips.len() as f32 - 1.0);
                        let (row, _) = ui.allocate_exact_size(Vec2::new(total, 28.0), Sense::hover());
                        let mut x = row.left();
                        for g in chips {
                            let r = Rect::from_min_size(Pos2::new(x, row.top()), Vec2::new(g.size().x + 2.0 * pad, 28.0));
                            ui.painter().rect_filled(r, CornerRadius::same(7), PANEL_BG);
                            ui.painter().galley(Pos2::new(r.left() + pad, r.center().y - g.size().y / 2.0), g.clone(), INK);
                            x = r.right() + gap;
                        }
                    });
                });
            });
    }

    // ---------------- HongScript add-on: call sheet ----------------

    fn call_sheet_days(&self) -> Option<(Segment, Vec<crate::pdf::DayCall>)> {
        let mi = self.main_seg_index();
        let seg = self.cur_board()?.segments.get(mi)?.clone();
        let days = crate::pdf::plan_days(&self.s, &seg, self.s.contents.meta.crew_call_minutes());
        Some((seg, days))
    }

    fn call_sheet(&mut self, ui: &mut egui::Ui) {
        let Some((seg, days)) = self.call_sheet_days() else {
            ui.label("Belum ada papan jadwal.");
            return;
        };
        if days.is_empty() {
            egui::CentralPanel::default().frame(egui::Frame::new().fill(PANEL_BG).inner_margin(24)).show(ui, |ui| {
                ui.label(RichText::new("Belum ada hari syuting").size(18.0).strong().color(INK));
                ui.label(RichText::new("Call sheet dibuat per hari syuting. Susun scene di Papan Jadwal, lalu tekan Tutup Hari di akhir tiap hari syuting.").color(MUTED));
                ui.add_space(8.0);
                if ui.button("Buka Papan Jadwal").clicked() {
                    self.tab = Tab::Stripboard;
                }
            });
            return;
        }
        if self.cs_day >= days.len() {
            self.cs_day = 0;
        }
        egui::Panel::left("cs_days").default_size(250.0).frame(egui::Frame::new().fill(Color32::WHITE).inner_margin(12).stroke(Stroke::new(1.0, Color32::from_rgb(0xE2, 0xE4, 0xEA)))).show(ui, |ui| {
            egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| {
            ui.label(RichText::new("HARI SYUTING").size(11.0).strong().color(MUTED));
            ui.add_space(2.0);
            for (i, d) in days.iter().enumerate() {
                let active = i == self.cs_day;
                let scenes = d.rows.iter().filter(|r| matches!(r, crate::pdf::CallRow::Scene { .. })).count();
                let fill = if active { Color32::from_rgb(0xFD, 0xEE, 0xEE) } else { PANEL_BG };
                let resp = egui::Frame::new().fill(fill).corner_radius(CornerRadius::same(8)).inner_margin(egui::Margin::symmetric(10, 7)).stroke(Stroke::new(1.0, if active { ACCENT } else { Color32::TRANSPARENT })).show(ui, |ui| {
                    ui.set_width(ui.available_width());
                    ui.label(RichText::new(format!("Hari {}  ·  {}", d.shoot_day, d.date.map(|x| tgl(x, Tgl::Pendek)).unwrap_or_default())).strong().color(INK));
                    ui.label(RichText::new(format!("{} scene  ·  {} pg  ·  wrap {}", scenes, fmt_total_pages(d.eighths).trim(), crate::pdf::hm_dot(d.wrap))).size(11.5).color(MUTED));
                }).response.interact(Sense::click());
                let day_name = format!("Hari {}", d.shoot_day);
                resp.widget_info(|| egui::WidgetInfo::selected(egui::Role::Button, true, active, day_name.clone()));
                if resp.clicked() {
                    self.cs_day = i;
                }
            }
            ui.add_space(10.0);
            ui.separator();
            ui.label(RichText::new("JAM & LOKASI").size(11.0).strong().color(MUTED));
            ui.horizontal(|ui| {
                ui.label("Crew call");
                if ui.add(egui::TextEdit::singleline(&mut self.s.contents.meta.crew_call).desired_width(60.0).hint_text("06:00")).changed() {
                    self.mark();
                }
            });
            if parse_hm(&self.s.contents.meta.crew_call).is_none() && !self.s.contents.meta.crew_call.trim().is_empty() {
                ui.colored_label(TEXT_RED, "Jam tidak valid. Jadwal memakai 06:00.");
            }
            if ui.button("Atur info produksi…").clicked() {
                self.show_info = true;
            }
            if let Some(d) = days.get(self.cs_day) {
                ui.add_space(10.0);
                ui.separator();
                ui.label(RichText::new(format!("KHUSUS HARI {}", d.shoot_day)).size(11.0).strong().color(MUTED));
                let key = d.shoot_day.to_string();
                let mut dm = self.s.contents.meta.days.get(&key).cloned().unwrap_or_default();
                let mut changed = false;
                egui::Grid::new(("cs_day_meta", &key)).num_columns(2).spacing([8.0, 4.0]).show(ui, |ui| {
                    for (label, field, hint) in [
                        ("Crew call", &mut dm.crew_call, "ikut crew call umum"),
                        ("Cuaca", &mut dm.weather, "Cerah berawan"),
                        ("Suhu maks °C", &mut dm.temp_high, "30"),
                        ("Suhu min °C", &mut dm.temp_low, "22"),
                        ("Peluang hujan", &mut dm.rain, "20%"),
                        ("Angin", &mut dm.wind, "10 km/j"),
                        ("Matahari terbit", &mut dm.sunrise, "05:40"),
                        ("Matahari terbenam", &mut dm.sunset, "17:50"),
                    ] {
                        let l = ui.label(RichText::new(label).size(12.0));
                        changed |= ui.add(egui::TextEdit::singleline(field).desired_width(110.0).hint_text(hint)).labelled_by(l.id).changed();
                        ui.end_row();
                    }
                });
                let l = ui.label(RichText::new("Catatan hari ini").size(12.0));
                changed |= ui.add(egui::TextEdit::multiline(&mut dm.note).id_salt(("notes", &key)).desired_width(f32::INFINITY).desired_rows(3).hint_text("Tampil di kotak Perhatian pada call sheet")).labelled_by(l.id).changed();
                if !dm.crew_call.trim().is_empty() && parse_hm(&dm.crew_call).is_none() {
                    ui.colored_label(TEXT_RED, "Jam tidak valid. Jadwal memakai crew call umum.");
                }
                if changed {
                    if dm == crate::model::DayMeta::default() {
                        self.s.contents.meta.days.remove(&key);
                    } else {
                        self.s.contents.meta.days.insert(key, dm);
                    }
                    self.mark();
                }
            }
            ui.add_space(10.0);
            ui.separator();
            if let Some(d) = days.get(self.cs_day) {
                if ui.add_sized([ui.available_width(), 30.0], egui::Button::new(RichText::new("Download PDF hari ini").color(Color32::WHITE).strong()).fill(ACCENT)).clicked() {
                    let bytes = crate::pdf::call_sheet(&self.s, &seg, Some(d.shoot_day));
                    self.deliver_pdf(bytes, &format!("{} - Call Sheet Hari {}", self.s.name, d.shoot_day), false);
                }
                if ui.add_sized([ui.available_width(), 26.0], egui::Button::new("Salin teks WhatsApp")).clicked() {
                    ui.copy_text(crate::pdf::whatsapp_text(&self.s, d));
                    self.status = format!("Teks call sheet hari {} disalin. Tempel di grup WhatsApp.", d.shoot_day);
                }
                if ui.add_sized([ui.available_width(), 26.0], egui::Button::new("Cetak")).clicked() {
                    let bytes = crate::pdf::call_sheet(&self.s, &seg, Some(d.shoot_day));
                    self.deliver_pdf(bytes, &format!("{} - Call Sheet Hari {}", self.s.name, d.shoot_day), true);
                }
            }
            if ui.add_sized([ui.available_width(), 26.0], egui::Button::new("PDF semua hari…")).clicked() {
                let bytes = crate::pdf::call_sheet(&self.s, &seg, None);
                self.deliver_pdf(bytes, &format!("{} - Call Sheet", self.s.name), false);
            }
            });
        });
        egui::CentralPanel::default().frame(egui::Frame::new().fill(PANEL_BG).inner_margin(16)).show(ui, |ui| {
            let Some(d) = days.get(self.cs_day) else {
                ui.label("Belum ada hari syuting. Tekan Tutup Hari di Papan Jadwal.");
                return;
            };
            let m = self.s.contents.meta.clone();
            egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| {
                let w = ui.available_width().min(900.0);
                egui::Frame::new().fill(Color32::WHITE).corner_radius(CornerRadius::same(10)).inner_margin(20).stroke(Stroke::new(1.0, Color32::from_rgb(0xE2, 0xE4, 0xEA))).show(ui, |ui| {
                    ui.set_width(w - 40.0);
                    ui.horizontal(|ui| {
                        ui.vertical(|ui| {
                            ui.label(RichText::new("CALL SHEET").size(11.0).strong().color(ACCENT));
                            ui.label(RichText::new(&self.s.name).size(22.0).strong().color(INK));
                            let sub = [m.company.as_str(), m.prod_number.as_str()].into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join("  ·  ");
                            if !sub.is_empty() {
                                ui.label(RichText::new(sub).color(MUTED));
                            }
                        });
                        ui.with_layout(egui::Layout::right_to_left(egui::Align::TOP), |ui| {
                            ui.vertical(|ui| {
                                ui.label(RichText::new("CREW CALL").size(11.0).strong().color(MUTED));
                                ui.label(RichText::new(crate::pdf::hm_dot(d.crew_call)).size(30.0).strong().color(INK));
                                ui.label(RichText::new(format!("Hari {} dari {}  ·  {}", d.shoot_day, d.total_days, d.date.map(|x| tgl(x, Tgl::Panjang)).unwrap_or_default())).color(MUTED));
                            });
                        });
                    });
                    ui.add_space(8.0);
                    ui.horizontal_wrapped(|ui| {
                        let chip = |ui: &mut egui::Ui, k: &str, v: String| {
                            egui::Frame::new().fill(PANEL_BG).corner_radius(CornerRadius::same(6)).inner_margin(egui::Margin::symmetric(10, 5)).show(ui, |ui| {
                                ui.label(RichText::new(k).size(10.0).color(MUTED));
                                ui.label(RichText::new(v).strong().color(INK));
                            });
                        };
                        chip(ui, "ROLL CAM", crate::pdf::hm_dot(d.roll));
                        chip(ui, "ISHOMA", d.lunch.map(crate::pdf::hm_dot).unwrap_or_else(|| "-".into()));
                        chip(ui, "DINNER", d.dinner.map(crate::pdf::hm_dot).unwrap_or_else(|| "-".into()));
                        chip(ui, "EST. WRAP", crate::pdf::hm_dot(d.wrap));
                        chip(ui, "TOTAL PAGE", fmt_total_pages(d.eighths).trim().to_string());
                    });
                    ui.add_space(8.0);
                    egui::Grid::new("cs_info").num_columns(2).spacing([16.0, 4.0]).show(ui, |ui| {
                        for (k, v) in [
                            ("Producer", m.producer.clone()),
                            ("Director", m.director.clone()),
                            ("Asst. Director", m.first_ad.clone()),
                            ("DOP", m.dop.clone()),
                            ("Lokasi", d.locations.join(", ")),
                            ("Basecamp", m.basecamp.clone()),
                            ("Parkir kru", m.crew_parking.clone()),
                            ("RS terdekat", m.hospital.clone()),
                            ("Darurat", m.emergency.clone()),
                            ("Cuaca", {
                                let dm = m.day(d.shoot_day);
                                let temp = match (dm.temp_high.is_empty(), dm.temp_low.is_empty()) {
                                    (false, false) => format!("  {}° / {}°", dm.temp_high, dm.temp_low),
                                    (false, true) => format!("  {}°", dm.temp_high),
                                    _ => String::new(),
                                };
                                format!("{}{}", dm.weather, temp)
                            }),
                        ] {
                            if v.is_empty() {
                                continue;
                            }
                            ui.label(RichText::new(k).color(MUTED));
                            ui.label(RichText::new(v).color(INK));
                            ui.end_row();
                        }
                    });
                    let day_note = m.day(d.shoot_day).note;
                    for note in [day_note.as_str(), m.note.as_str()] {
                        if note.trim().is_empty() {
                            continue;
                        }
                        ui.add_space(6.0);
                        egui::Frame::new().fill(Color32::from_rgb(0xFD, 0xEE, 0xEE)).corner_radius(CornerRadius::same(6)).inner_margin(egui::Margin::symmetric(10, 6)).show(ui, |ui| {
                            ui.set_width(ui.available_width());
                            ui.label(RichText::new(note).color(TEXT_RED));
                        });
                    }
                    ui.add_space(12.0);
                    ui.label(RichText::new("JADWAL HARI INI").size(11.0).strong().color(MUTED));
                    let desc_w = (ui.available_width() - 620.0).clamp(180.0, 380.0);
                    egui::Grid::new("cs_rows").striped(true).num_columns(6).spacing([12.0, 6.0]).show(ui, |ui| {
                        for h in ["JAM", "SCENE", "DESKRIPSI", "CAST", "SET", "PG"] {
                            ui.label(RichText::new(h).size(11.0).strong().color(MUTED));
                        }
                        ui.end_row();
                        for r in &d.rows {
                            match r {
                                crate::pdf::CallRow::Note { start, end, text } => {
                                    ui.label(RichText::new(format!("{}–{}", crate::pdf::hm_dot(*start), crate::pdf::hm_dot(*end))).monospace().color(MUTED));
                                    ui.label("");
                                    ui.allocate_ui_with_layout(Vec2::new(desc_w, 18.0), egui::Layout::top_down(egui::Align::Min), |ui| {
                                        ui.set_width(desc_w);
                                        ui.add(egui::Label::new(RichText::new(text).italics().color(MUTED)).wrap());
                                    });
                                    ui.label("");
                                    ui.label("");
                                    ui.label("");
                                }
                                crate::pdf::CallRow::Scene { start, end, scene, synopsis, cast, set, dn, pages, .. } => {
                                    ui.label(RichText::new(format!("{}–{}", crate::pdf::hm_dot(*start), crate::pdf::hm_dot(*end))).monospace().color(INK));
                                    ui.label(RichText::new(scene).strong().color(INK));
                                    ui.allocate_ui_with_layout(Vec2::new(desc_w, 18.0), egui::Layout::top_down(egui::Align::Min), |ui| {
                                        ui.set_width(desc_w);
                                        ui.add(egui::Label::new(RichText::new(synopsis).color(INK)).wrap());
                                    });
                                    ui.label(cast);
                                    let set_text = match (set.is_empty(), dn.is_empty()) {
                                        (true, _) => "-".to_string(),
                                        (false, true) => set.clone(),
                                        (false, false) => format!("{set} ({dn})"),
                                    };
                                    ui.allocate_ui_with_layout(Vec2::new(170.0, 18.0), egui::Layout::top_down(egui::Align::Min), |ui| {
                                        ui.set_width(170.0);
                                        ui.add(egui::Label::new(set_text).wrap());
                                    });
                                    ui.label(pages);
                                }
                            }
                            ui.end_row();
                        }
                    });
                    ui.add_space(12.0);
                    ui.label(RichText::new("CAST CALL").size(11.0).strong().color(MUTED));
                    egui::Grid::new("cs_cast").striped(true).num_columns(6).spacing([14.0, 6.0]).show(ui, |ui| {
                        for h in ["ID", "PEMAIN", "KARAKTER", "STATUS", "CALL", "ON SET"] {
                            ui.label(RichText::new(h).size(11.0).strong().color(MUTED));
                        }
                        ui.end_row();
                        for c in &d.cast {
                            ui.label(&c.id);
                            ui.label(RichText::new(&c.actor).strong().color(INK));
                            ui.label(&c.character);
                            ui.label(c.stats);
                            ui.label(RichText::new(crate::pdf::hm_dot(c.call)).monospace());
                            ui.label(RichText::new(crate::pdf::hm_dot(c.on_set)).monospace());
                            ui.end_row();
                        }
                    });
                });
            });
        });
    }

    // ---------------- HongScript add-on: continuity & DIT log ----------------

    fn import_davinci(&mut self) {
        let Some(p) = rfd::FileDialog::new().add_filter("DaVinci CSV", &["csv"]).pick_file() else { return };
        match std::fs::read_to_string(&p) {
            Ok(text) => {
                let found = crate::davinci::parse(&text);
                if found.is_empty() {
                    self.status = "CSV tidak berisi take. Pastikan file diekspor dari DaVinci Resolve (Media Pool › Export Metadata).".into();
                    return;
                }
                let mut added = 0;
                for t in found {
                    if !self.s.contents.takes.contains(&t) {
                        self.s.contents.takes.push(t);
                        added += 1;
                    }
                }
                self.mark();
                self.tab = Tab::Continuity;
                self.status = format!("{added} take diimpor dari {}", p.display());
            }
            Err(e) => self.status = format!("Gagal membaca CSV: {e}"),
        }
    }

    fn export_davinci(&mut self) {
        let name = format!("DaVinci_Resolve_{}_Takes.csv", self.s.name.replace(' ', "_"));
        let Some(p) = rfd::FileDialog::new().add_filter("DaVinci CSV", &["csv"]).set_file_name(name).save_file() else { return };
        self.status = match std::fs::write(&p, crate::davinci::to_csv(&self.s.contents.takes)) {
            Ok(_) => format!("CSV DaVinci disimpan: {} (Media Pool › Import Metadata From › CSV)", p.display()),
            Err(e) => format!("Gagal menyimpan CSV: {e}"),
        };
    }

    fn continuity(&mut self, ui: &mut egui::Ui) {
        egui::CentralPanel::default().frame(egui::Frame::new().fill(PANEL_BG).inner_margin(16)).show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if ui.button("Cetak log").clicked() {
                        let bytes = crate::pdf::take_log(&self.s, &self.filtered_takes().into_iter().map(|(_, t)| t).collect::<Vec<_>>());
                        self.deliver_pdf(bytes, &format!("{} - DIT Log", self.s.name), true);
                    }
                    if ui.button("Export DaVinci CSV").clicked() {
                        self.export_davinci();
                    }
                    if ui.button("Import DaVinci CSV").clicked() {
                        self.import_davinci();
                    }
                });
            });
            ui.add_space(8.0);
            let takes = &self.s.contents.takes;
            let yes = takes.iter().filter(|t| t.good == "YES").count();
            let ng = takes.iter().filter(|t| t.good == "NG").count();
            let last = takes.last().map(|t| format!("{} · Cam {}", t.reel, t.camera)).unwrap_or_else(|| "-".into());
            ui.horizontal(|ui| {
                for (k, v, c) in [("TOTAL TAKE", takes.len().to_string(), INK), ("GOOD (YES)", yes.to_string(), OK_GREEN), ("NG", ng.to_string(), TEXT_RED), ("HOLD / CHOOSE", (takes.len() - yes - ng).to_string(), HOLD_AMBER), ("REEL & CAM TERAKHIR", last, INK)] {
                    egui::Frame::new().fill(Color32::WHITE).corner_radius(CornerRadius::same(8)).inner_margin(egui::Margin::symmetric(14, 8)).stroke(Stroke::new(1.0, Color32::from_rgb(0xE2, 0xE4, 0xEA))).show(ui, |ui| {
                        ui.set_min_width(120.0);
                        ui.label(RichText::new(k).size(10.5).strong().color(MUTED));
                        ui.label(RichText::new(v).size(20.0).strong().color(c));
                    });
                }
            });
            ui.add_space(8.0);
            ui.horizontal(|ui| {
                let mut scenes: Vec<String> = self.s.contents.takes.iter().map(|t| t.scene.clone()).collect();
                scenes.sort();
                scenes.dedup();
                let _ = egui::ComboBox::from_id_salt("tk_scene").selected_text(if self.take_scene.is_empty() { "Semua scene".to_string() } else { format!("Scene {}", self.take_scene) }).show_ui(ui, |ui| {
                    ui.selectable_value(&mut self.take_scene, String::new(), "Semua scene");
                    for sc in scenes {
                        let label = format!("Scene {sc}");
                        ui.selectable_value(&mut self.take_scene, sc, label);
                    }
                }).response.on_hover_text("Saring scene");
                let _ = egui::ComboBox::from_id_salt("tk_status").selected_text(if self.take_status.is_empty() { "Semua status" } else { self.take_status.as_str() }.to_string()).show_ui(ui, |ui| {
                    ui.selectable_value(&mut self.take_status, String::new(), "Semua status");
                    for st in ["YES", "NG", "CHOOSE"] {
                        ui.selectable_value(&mut self.take_status, st.to_string(), st);
                    }
                }).response.on_hover_text("Saring status take");
                ui.add(egui::TextEdit::singleline(&mut self.take_search).hint_text("Cari slate, take, file…").desired_width(220.0)).on_hover_text("Cari take");
            });
            ui.add_space(6.0);
            let rows = self.filtered_takes();
            egui::Frame::new().fill(Color32::WHITE).corner_radius(CornerRadius::same(8)).inner_margin(10).stroke(Stroke::new(1.0, Color32::from_rgb(0xE2, 0xE4, 0xEA))).show(ui, |ui| {
                // description and notes share whatever width the fixed columns leave
                let flex = (ui.available_width() - 690.0).max(300.0);
                let desc_w = (flex * 0.56).floor();
                let note_w = (flex - desc_w - 16.0).floor();
                egui::ScrollArea::both().auto_shrink([false, false]).show(ui, |ui| {
                    egui::Grid::new("takes").striped(true).num_columns(12).spacing([14.0, 7.0]).show(ui, |ui| {
                        for h in ["SLATE", "SCENE", "SHOT", "TAKE", "STATUS", "CAM", "LENSA", "REEL", "FILE NAME", "TYPE", "DESKRIPSI", "CATATAN"] {
                            ui.label(RichText::new(h).size(11.0).strong().color(MUTED));
                        }
                        ui.end_row();
                        for (_, t) in &rows {
                            ui.label(RichText::new(&t.slate).strong());
                            ui.label(&t.scene);
                            ui.label(&t.shot);
                            ui.label(&t.take);
                            let c = match t.good.as_str() {
                                "YES" => OK_GREEN,
                                "NG" => TEXT_RED,
                                _ => HOLD_AMBER,
                            };
                            egui::Frame::new().fill(c.gamma_multiply(0.12)).corner_radius(CornerRadius::same(9)).inner_margin(egui::Margin::symmetric(8, 1)).show(ui, |ui| {
                                ui.label(RichText::new(&t.good).size(11.5).strong().color(c));
                            });
                            ui.label(&t.camera);
                            ui.label(&t.lens);
                            ui.label(&t.reel);
                            ui.label(RichText::new(&t.file_name).monospace());
                            ui.label(&t.shot_type);
                            for (text, w, color) in [(&t.description, desc_w, INK), (&t.comments, note_w, MUTED)] {
                                ui.allocate_ui_with_layout(Vec2::new(w, 18.0), egui::Layout::left_to_right(egui::Align::Center), |ui| {
                                    ui.set_width(w);
                                    ui.add(egui::Label::new(RichText::new(text).color(color)).truncate()).on_hover_text(text.as_str());
                                });
                            }
                            ui.end_row();
                        }
                    });
                    if self.s.contents.takes.is_empty() {
                        ui.label(RichText::new("Belum ada take. Di DaVinci Resolve, pilih klip di Media Pool, lalu File › Export Metadata From › Media Pool, dan impor CSV-nya di sini.").color(MUTED));
                    } else if rows.is_empty() {
                        ui.label(RichText::new("Tidak ada take yang cocok dengan filter ini. Ubah scene, status, atau kata pencarian.").color(MUTED));
                    }
                });
            });
        });
    }

    fn filtered_takes(&self) -> Vec<(usize, Take)> {
        let q = self.take_search.to_lowercase();
        self.s
            .contents
            .takes
            .iter()
            .enumerate()
            .filter(|(_, t)| self.take_scene.is_empty() || t.scene == self.take_scene)
            .filter(|(_, t)| self.take_status.is_empty() || t.good == self.take_status)
            .filter(|(_, t)| q.is_empty() || [&t.slate, &t.take, &t.file_name, &t.description, &t.comments, &t.reel].iter().any(|v| v.to_lowercase().contains(&q)))
            .map(|(i, t)| (i, t.clone()))
            .collect()
    }

    fn status_bar(&mut self, ui: &mut egui::Ui) {
        egui::Panel::bottom("status")
            .frame(egui::Frame::new().fill(Color32::from_gray(232)).inner_margin(egui::Margin::symmetric(10, 4)))
            .show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.label(RichText::new(&self.status).color(MUTED));
                });
            });
    }

    // ---------------- stripboard ----------------

    fn stripboard(&mut self, ui: &mut egui::Ui) {
        // toolbar
        ui.horizontal_wrapped(|ui| {
            ui.label("Papan:");
            let mut boards: Vec<(String, String)> = self.s.contents.stripboard.values().map(|b| (b.id.clone(), b.name.clone())).collect();
            boards.sort_by(|a, b| a.1.cmp(&b.1));
            let cur_name = self.cur_board().map(|b| b.name.clone()).unwrap_or_default();
            let _ = egui::ComboBox::from_id_salt("board").selected_text(cur_name).width(170.0).show_ui(ui, |ui| {
                for (id, name) in &boards {
                    if ui.selectable_label(*id == self.board, name).clicked() {
                        self.board = id.clone();
                        self.seg = 0;
                        self.selected.clear();
                    }
                }
            }).response.on_hover_text("Pilih papan jadwal");
            if ui.button("Salin Papan").on_hover_text("Salin papan ini untuk mencoba urutan lain").clicked() {
                if let Some(b) = self.cur_board().cloned() {
                    let mut nb = b;
                    nb.id = new_id();
                    nb.name = format!("{} (salinan)", nb.name);
                    for seg in &mut nb.segments {
                        seg.id = new_id();
                    }
                    self.board = nb.id.clone();
                    self.s.contents.stripboard.insert(nb.id.clone(), nb);
                    self.mark();
                }
            }
            if let Some(b) = self.s.contents.stripboard.get_mut(&self.board) {
                let r = ui.add(egui::TextEdit::singleline(&mut b.name).desired_width(140.0).hint_text("nama papan")).on_hover_text("Nama papan");
                if r.changed() {
                    self.changed = true;
                    self.dirty = true;
                }
            }
            ui.separator();
            let segs: Vec<(usize, String, bool)> =
                self.cur_board().map(|b| b.segments.iter().enumerate().map(|(i, s)| (i, s.name.clone(), s.is_boneyard())).collect()).unwrap_or_default();
            for (i, name, bone) in segs {
                let label = if bone { "Cadangan".to_string() } else { name };
                if ui.selectable_label(self.seg == i, label).clicked() {
                    self.seg = i;
                    self.selected.clear();
                }
            }
        });
        ui.horizontal_wrapped(|ui| {
            let has_sel = !self.selected.is_empty();
            let export = ui.button("Ekspor PDF…").on_hover_text("Papan jadwal berwarna sebagai PDF").clicked();
            let print = ui.button("Cetak…").on_hover_text("Buka PDF papan jadwal untuk dicetak").clicked();
            if export || print {
                if let Some(board) = self.cur_board().cloned() {
                    if let Some(seg) = board.segments.get(self.seg).cloned() {
                        let bytes = crate::pdf::stripboard(&self.s, &board, &seg);
                        let name = format!("{} - {} - Stripboard", self.s.name, board.name);
                        self.deliver_pdf(bytes, &name, print);
                    }
                }
            }
            ui.separator();
            if ui.button("Banner Baru").clicked() {
                let at = self.selected.iter().next_back().map(|i| i + 1).unwrap_or(0);
                if let Some(seg) = self.cur_seg_mut() {
                    let at = at.min(seg.strips.len());
                    seg.strips.insert(at, Strip::banner("BANNER BARU"));
                    let id = seg.strips[at].id.clone();
                    self.selected = [at].into();
                    self.banner_edit = Some((id, "BANNER BARU".into(), "0".into(), "0".into()));
                    self.mark();
                }
            }
            if ui.button("Tutup Hari").on_hover_text("Sisipkan batas akhir hari setelah strip terpilih").clicked() {
                let at = self.selected.iter().next_back().map(|i| i + 1);
                if let Some(seg) = self.cur_seg_mut() {
                    let at = at.unwrap_or(seg.strips.len()).min(seg.strips.len());
                    seg.strips.insert(at, Strip::day());
                    self.selected = [at].into();
                    self.mark();
                }
            }
            ui.menu_button("Bagi Hari…", |ui| {
                ui.label(RichText::new("BAGI HARI OTOMATIS").strong().size(11.0));
                if ui.button("Per jumlah halaman…").clicked() {
                    self.auto = Some(AutoBreakDialog { mode: AutoBreak::Pages, pages: "5".into(), eighths: "0".into(), hours: "10".into(), minutes: "0".into() });
                    ui.close();
                }
                if ui.button("8 halaman per hari").clicked() {
                    self.apply_auto(AutoBreak::Pages, 8 * 8);
                    ui.close();
                }
                if ui.button("Per durasi syuting…").clicked() {
                    self.auto = Some(AutoBreakDialog { mode: AutoBreak::ShootTime, pages: "5".into(), eighths: "0".into(), hours: "10".into(), minutes: "0".into() });
                    ui.close();
                }
                if ui.button("Per durasi layar…").clicked() {
                    self.auto = Some(AutoBreakDialog { mode: AutoBreak::ScreenTime, pages: "5".into(), eighths: "0".into(), hours: "4".into(), minutes: "0".into() });
                    ui.close();
                }
                ui.separator();
                if ui.button("Hapus semua batas hari").clicked() {
                    if let Some(seg) = self.cur_seg_mut() {
                        seg.strips.retain(|s| !s.is_day());
                    }
                    self.selected.clear();
                    self.mark();
                    ui.close();
                }
            });
            ui.menu_button("Urutkan…", |ui| {
                ui.label(RichText::new(if self.selected.len() > 1 { "Urutkan strip terpilih" } else { "Urutkan seluruh papan" }).size(11.0));
                for (label, key) in [("Nomor scene", 0), ("Set", 1), ("Int/Ext, lalu Day/Night", 2), ("Lokasi", 3), ("Halaman terbanyak dulu", 4), ("Jumlah cast", 5)] {
                    if ui.button(label).clicked() {
                        self.sort_strips(key);
                        ui.close();
                    }
                }
            });
            ui.separator();
            if ui.add_enabled(has_sel, egui::Button::new("Naik")).on_hover_text("Naik").clicked() {
                self.nudge(-1);
            }
            if ui.add_enabled(has_sel, egui::Button::new("Turun")).on_hover_text("Turun").clicked() {
                self.nudge(1);
            }
            let in_bone = self.cur_seg().map(|s| s.is_boneyard()).unwrap_or(false);
            let move_label = if in_bone { "Kembalikan ke Papan" } else { "Pindah ke Cadangan" };
            if ui.add_enabled(has_sel, egui::Button::new(move_label)).clicked() {
                self.move_to_other_segment();
            }
            if ui.add_enabled(has_sel, egui::Button::new("Hapus…")).clicked() {
                self.ask_delete_selected();
            }
        });
        ui.add_space(4.0);

        let Some(seg) = self.cur_seg().cloned() else {
            ui.label("Belum ada papan.");
            return;
        };
        let sheets_owned: Vec<Sheet> = self.s.breakdown().map(|b| b.sheets.clone()).unwrap_or_default();
        let sheets: HashMap<&str, &Sheet> = sheets_owned.iter().map(|s| (s.id.as_str(), s)).collect();
        let info = compute_segment(&seg, &sheets);

        // column header
        let cols = strip_columns(ui.available_width());
        let (hrect, _) = ui.allocate_exact_size(Vec2::new(ui.available_width(), 22.0), Sense::hover());
        let p = ui.painter();
        p.rect_filled(hrect, 0.0, Color32::from_gray(225));
        for (name, x, _) in &cols {
            p.text(Pos2::new(hrect.left() + x + 4.0, hrect.center().y), Align2::LEFT_CENTER, *name, FontId::proportional(11.5), Color32::from_gray(60));
        }

        let n = seg.strips.len();
        let mut clicked: Option<(usize, egui::Modifiers)> = None;
        let mut double: Option<usize> = None;
        let mut drop_at: Option<usize> = None;
        let mut ctx_action: Option<(&'static str, usize)> = None;
        egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| {
            let width = ui.available_width();
            let (rect, resp) = ui.allocate_exact_size(Vec2::new(width, (n as f32 * ROW_H).max(ROW_H * 3.0)), Sense::click_and_drag());
            let clip = ui.clip_rect();
            let painter = ui.painter_at(rect);
            let row_at = |y: f32| -> Option<usize> {
                let i = ((y - rect.top()) / ROW_H).floor();
                if i >= 0.0 && (i as usize) < n { Some(i as usize) } else { None }
            };
            if n == 0 {
                painter.text(rect.center(), Align2::CENTER_CENTER, "Belum ada strip. Tambah scene di Breakdown Naskah, atau kembalikan strip dari Cadangan.", FontId::proportional(14.0), MUTED);
            }
            for (i, strip) in seg.strips.iter().enumerate() {
                let r = Rect::from_min_size(Pos2::new(rect.left(), rect.top() + i as f32 * ROW_H), Vec2::new(width, ROW_H));
                if self.reveal_break == Some(i) {
                    ui.scroll_to_rect(r, Some(egui::Align::Center));
                    self.reveal_break = None;
                }
                if !r.intersects(clip) {
                    continue;
                }
                draw_strip(&painter, r, strip, &info[i], &sheets, &self.s, &cols, seg.is_boneyard());
                if self.selected.contains(&i) {
                    painter.rect_stroke(r.shrink(1.0), 0.0, Stroke::new(2.5, ACCENT), StrokeKind::Inside);
                    painter.rect_filled(r, 0.0, Color32::from_rgba_unmultiplied(0, 84, 168, 28));
                }
            }
            if let Some(pos) = resp.interact_pointer_pos() {
                if resp.clicked() {
                    if let Some(i) = row_at(pos.y) {
                        clicked = Some((i, ui.input(|inp| inp.modifiers)));
                    } else {
                        self.selected.clear();
                    }
                }
                if resp.double_clicked() {
                    double = row_at(pos.y);
                }
            }
            if resp.drag_started() {
                if let Some(origin) = ui.input(|i| i.pointer.press_origin()) {
                    if let Some(i) = row_at(origin.y) {
                        if !self.selected.contains(&i) {
                            self.selected = [i].into();
                            self.anchor = Some(i);
                        }
                        self.drag = Some(Drag { hover: i });
                    }
                }
            }
            if let (Some(d), Some(pos)) = (self.drag.as_mut(), ui.input(|i| i.pointer.interact_pos())) {
                let h = ((pos.y - rect.top()) / ROW_H).round().clamp(0.0, n as f32) as usize;
                d.hover = h;
                let y = rect.top() + h as f32 * ROW_H;
                painter.line_segment([Pos2::new(rect.left(), y), Pos2::new(rect.right(), y)], Stroke::new(3.0, Color32::from_rgb(0xFA, 0x00, 0x3F)));
                // auto-scroll near edges
                if pos.y < clip.top() + 20.0 {
                    ui.scroll_with_delta(Vec2::new(0.0, 8.0));
                } else if pos.y > clip.bottom() - 20.0 {
                    ui.scroll_with_delta(Vec2::new(0.0, -8.0));
                }
            }
            if resp.drag_stopped() {
                if let Some(d) = self.drag.take() {
                    drop_at = Some(d.hover);
                }
            }
            resp.context_menu(|ui| {
                let target = self.selected.iter().next_back().copied().unwrap_or(0);
                if ui.button("Tutup hari setelah strip ini").clicked() {
                    ctx_action = Some(("day", target));
                    ui.close();
                }
                if ui.button("Sisipkan banner setelah strip ini").clicked() {
                    ctx_action = Some(("banner", target));
                    ui.close();
                }
                if ui.button("Buka di Breakdown Naskah").clicked() {
                    ctx_action = Some(("open", target));
                    ui.close();
                }
                if ui.button(if seg.is_boneyard() { "Kembalikan ke papan" } else { "Pindah ke cadangan" }).clicked() {
                    ctx_action = Some(("move", target));
                    ui.close();
                }
                if ui.button("Hapus…").clicked() {
                    ctx_action = Some(("delete", target));
                    ui.close();
                }
            });
        });

        if let Some((i, m)) = clicked {
            if m.shift {
                let a = self.anchor.unwrap_or(i);
                self.selected = (a.min(i)..=a.max(i)).collect();
            } else if m.command {
                if !self.selected.remove(&i) {
                    self.selected.insert(i);
                }
                self.anchor = Some(i);
            } else {
                self.selected = [i].into();
                self.anchor = Some(i);
            }
            if let Some(st) = seg.strips.get(i) {
                if st.is_breakdown() {
                    self.sheet = Some(st.sheet.clone());
                }
            }
        }
        if let Some(i) = double {
            if let Some(st) = seg.strips.get(i) {
                if st.is_breakdown() {
                    self.sheet = Some(st.sheet.clone());
                    self.tab = Tab::Breakdown;
                } else if st.is_banner() {
                    self.banner_edit = Some((st.id.clone(), st.text.clone(), st.est_hours.to_string(), st.est_minutes.to_string()));
                }
            }
        }
        if let Some(to) = drop_at {
            self.move_selected_to(to);
        }
        if let Some((what, at)) = ctx_action {
            match what {
                "day" => {
                    if let Some(seg) = self.cur_seg_mut() {
                        let at = (at + 1).min(seg.strips.len());
                        seg.strips.insert(at, Strip::day());
                    }
                    self.mark();
                }
                "banner" => {
                    if let Some(seg) = self.cur_seg_mut() {
                        let at = (at + 1).min(seg.strips.len());
                        seg.strips.insert(at, Strip::banner("BANNER BARU"));
                        let id = seg.strips[at].id.clone();
                        self.banner_edit = Some((id, "BANNER BARU".into(), "0".into(), "0".into()));
                    }
                    self.mark();
                }
                "open" => {
                    if let Some(st) = seg.strips.get(at) {
                        if st.is_breakdown() {
                            self.sheet = Some(st.sheet.clone());
                            self.tab = Tab::Breakdown;
                        }
                    }
                }
                "move" => self.move_to_other_segment(),
                "delete" => self.ask_delete_selected(),
                _ => {}
            }
        }
    }

    fn apply_auto(&mut self, mode: AutoBreak, limit: i64) {
        let sheets_owned: Vec<Sheet> = self.s.breakdown().map(|b| b.sheets.clone()).unwrap_or_default();
        let sheets: HashMap<&str, &Sheet> = sheets_owned.iter().map(|s| (s.id.as_str(), s)).collect();
        let seg_idx = self.seg;
        if let Some(seg) = self.s.contents.stripboard.get_mut(&self.board).and_then(|b| b.segments.get_mut(seg_idx)) {
            auto_day_breaks(seg, &sheets, mode, limit);
            let days = seg.strips.iter().filter(|s| s.is_day()).count();
            self.status = format!("{days} batas hari disisipkan.");
        }
        self.selected.clear();
        self.mark();
    }

    fn sort_strips(&mut self, key: u8) {
        let sheets_owned: Vec<Sheet> = self.s.breakdown().map(|b| b.sheets.clone()).unwrap_or_default();
        let sheets: HashMap<String, Sheet> = sheets_owned.into_iter().map(|s| (s.id.clone(), s)).collect();
        let names: HashMap<String, String> = self.s.contents.element.iter().map(|(k, v)| (k.clone(), v.name.clone())).collect();
        let sel: Vec<usize> = if self.selected.len() > 1 { self.selected.iter().copied().collect() } else { vec![] };
        let Some(seg) = self.cur_seg_mut() else { return };
        let slots: Vec<usize> = if sel.is_empty() {
            (0..seg.strips.len()).filter(|i| seg.strips[*i].is_breakdown()).collect()
        } else {
            sel.into_iter().filter(|i| seg.strips.get(*i).map(|s| s.is_breakdown()).unwrap_or(false)).collect()
        };
        let mut items: Vec<Strip> = slots.iter().map(|i| seg.strips[*i].clone()).collect();
        let nm = |id: &str| names.get(id).cloned().unwrap_or_default();
        items.sort_by(|a, b| {
            let (Some(x), Some(y)) = (sheets.get(&a.sheet), sheets.get(&b.sheet)) else { return std::cmp::Ordering::Equal };
            match key {
                1 => nm(&x.set).cmp(&nm(&y.set)).then(natural_key(&x.scenes).cmp(&natural_key(&y.scenes))),
                2 => nm(&x.int_ext).cmp(&nm(&y.int_ext)).then(nm(&x.day_night).cmp(&nm(&y.day_night))).then(natural_key(&x.scenes).cmp(&natural_key(&y.scenes))),
                3 => nm(&x.location).cmp(&nm(&y.location)).then(nm(&x.set).cmp(&nm(&y.set))),
                4 => y.eighths.cmp(&x.eighths),
                5 => y.elements.len().cmp(&x.elements.len()),
                _ => natural_key(&x.scenes).cmp(&natural_key(&y.scenes)),
            }
        });
        for (slot, item) in slots.iter().zip(items) {
            seg.strips[*slot] = item;
        }
        self.mark();
    }

    fn nudge(&mut self, dir: i32) {
        let sel: Vec<usize> = self.selected.iter().copied().collect();
        if sel.is_empty() {
            return;
        }
        let n = self.cur_seg().map(|s| s.strips.len()).unwrap_or(0);
        let target = if dir < 0 { sel[0].saturating_sub(1) } else { (sel[sel.len() - 1] + 2).min(n) };
        self.move_selected_to(target);
    }

    fn move_selected_to(&mut self, to: usize) {
        let sel: Vec<usize> = self.selected.iter().copied().collect();
        let Some(seg) = self.cur_seg_mut() else { return };
        if sel.is_empty() {
            return;
        }
        let moving: Vec<Strip> = sel.iter().filter_map(|i| seg.strips.get(*i).cloned()).collect();
        let before = sel.iter().filter(|i| **i < to).count();
        let mut rest: Vec<Strip> = seg.strips.iter().enumerate().filter(|(i, _)| !sel.contains(i)).map(|(_, s)| s.clone()).collect();
        let at = (to - before).min(rest.len());
        let count = moving.len();
        for (k, m) in moving.into_iter().enumerate() {
            rest.insert(at + k, m);
        }
        if rest != seg.strips {
            seg.strips = rest;
            self.selected = (at..at + count).collect();
            self.mark();
        }
    }

    fn move_to_other_segment(&mut self) {
        let sel: Vec<usize> = self.selected.iter().copied().collect();
        let seg_idx = self.seg;
        let Some(board) = self.s.contents.stripboard.get_mut(&self.board) else { return };
        let from_bone = board.segments.get(seg_idx).map(|s| s.is_boneyard()).unwrap_or(false);
        let Some(target) = board.segments.iter().position(|s| s.is_boneyard() != from_bone) else { return };
        let moving: Vec<Strip> = sel.iter().filter_map(|i| board.segments[seg_idx].strips.get(*i).cloned()).filter(|s| !s.is_day()).collect();
        let mut i = 0;
        board.segments[seg_idx].strips.retain(|s| {
            let keep = !(sel.contains(&i) && !s.is_day());
            i += 1;
            keep
        });
        let count = moving.len();
        board.segments[target].strips.extend(moving);
        self.selected.clear();
        self.status = format!("{count} strip dipindah ke {}.", if from_bone { "board" } else { "boneyard" });
        self.mark();
    }

    fn ask_delete_selected(&mut self) {
        let Some(seg) = self.cur_seg() else { return };
        let ids: Vec<String> = self.selected.iter().filter_map(|i| seg.strips.get(*i)).map(|s| s.id.clone()).collect();
        let has_sheets = self.selected.iter().filter_map(|i| seg.strips.get(*i)).any(|s| s.is_breakdown());
        if has_sheets {
            self.confirm_delete = Some(ids);
        } else {
            self.delete_strips(&ids);
        }
    }

    fn delete_strips(&mut self, ids: &[String]) {
        let seg_strips = self.cur_seg().map(|s| s.strips.clone()).unwrap_or_default();
        let sheets: Vec<String> = seg_strips.iter().filter(|s| ids.contains(&s.id) && s.is_breakdown()).map(|s| s.sheet.clone()).collect();
        if let Some(seg) = self.cur_seg_mut() {
            seg.strips.retain(|s| !ids.contains(&s.id));
        }
        for sh in sheets {
            self.s.delete_sheet(&sh);
        }
        self.selected.clear();
        self.mark();
    }

    // ---------------- breakdown ----------------

    fn breakdown(&mut self, ui: &mut egui::Ui) {
        let max_panel = (ui.available_width() - 410.).max(225.);
        egui::Panel::left("sheets").resizable(true).min_size(225.).max_size(max_panel).default_size(330.0_f32.min(max_panel)).show(ui, |ui| {
            ui.add_space(4.0);
            ui.horizontal_wrapped(|ui| {
                if ui.button("+ Scene Baru").clicked() {
                    let next = self.s.breakdown().map(|b| b.sheets.iter().filter_map(|s| s.scenes.parse::<i64>().ok()).max().unwrap_or(0) + 1).unwrap_or(1);
                    let id = self.s.add_sheet(Sheet { id: new_id(), scenes: next.to_string(), eighths: 8, est_hours: 1, ..Default::default() });
                    self.sheet_filter.clear();
                    self.sheet = Some(id);
                    self.mark();
                }
                if ui.add_enabled(self.sheet.is_some(), egui::Button::new("Gandakan")).clicked() {
                    if let Some(src) = self.sheet.as_ref().and_then(|id| self.s.sheet(id)).cloned() {
                        let mut copy = src;
                        copy.id = new_id();
                        copy.scenes = format!("{}A", copy.scenes);
                        let id = self.s.add_sheet(copy);
                        self.sheet = Some(id);
                        self.mark();
                    }
                }
                if ui.add_enabled(self.sheet.is_some(), egui::Button::new("Hapus")).clicked() {
                    if let Some(id) = self.sheet.clone() {
                        self.s.delete_sheet(&id);
                        self.sheet = self.s.breakdown().and_then(|b| b.sheets.first()).map(|s| s.id.clone());
                        self.selected.clear();
                        self.mark();
                    }
                }
            });
            ui.add_enabled_ui(self.s.breakdown().is_some_and(|b| !b.sheets.is_empty()), |ui| {
                ui.horizontal_wrapped(|ui| {
                    if ui.button("Ekspor breakdown…").clicked() { self.breakdown_export(false); }
                    if ui.button("Rekap CSV…").clicked() {
                        if let Some(p) = rfd::FileDialog::new().add_filter("CSV", &["csv"]).set_file_name("Rekap Breakdown.csv").save_file() {
                            self.status = match std::fs::write(&p, reports::breakdown_csv(&self.s)) {
                                Ok(()) => format!("Diekspor: {}", p.display()),
                                Err(e) => format!("Gagal mengekspor: {e}"),
                            };
                        }
                    }
                });
            });
            ui.menu_button("Legenda strip", |ui| {
                let mut seen = BTreeSet::new();
                for sh in self.s.breakdown().into_iter().flat_map(|b| &b.sheets) {
                    let text = format!("{} · {}", self.s.elem_name(&sh.int_ext), self.s.elem_name(&sh.day_night));
                    if seen.insert(text.clone()) {
                        let (fg, bg) = self.s.strip_colors(sh);
                        ui.label(RichText::new(text).color(hex(&fg)).background_color(hex(&bg)));
                    }
                }
                ui.label("1/8 = seperdelapan halaman naskah");
                ui.label("Estimasi = waktu syuting, jam dan menit");
            });
            ui.add(egui::TextEdit::singleline(&mut self.sheet_filter).hint_text("Cari scene, episode, set, pemain…").desired_width(f32::INFINITY));
            ui.add_space(2.0);
            // board order first, then any left over
            let mut order: Vec<String> = vec![];
            let mut seen = std::collections::HashSet::new();
            if let Some(b) = self.cur_board() {
                for seg in &b.segments {
                    for st in &seg.strips {
                        if st.is_breakdown() && seen.insert(st.sheet.as_str()) {
                            order.push(st.sheet.clone());
                        }
                    }
                }
            }
            for s in self.s.breakdown().into_iter().flat_map(|b| &b.sheets) {
                if seen.insert(s.id.as_str()) {
                    order.push(s.id.clone());
                }
            }
            let sheets = self.s.sheet_map();
            let filter = self.sheet_filter.to_lowercase();
            egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| {
                for id in order {
                    let Some(&sh) = sheets.get(id.as_str()) else { continue };
                    let set = self.s.elem_name(&sh.set);
                    if !workspace::scene_match(&self.s, sh, &filter) {
                        continue;
                    }
                    let (rect, resp) = ui.allocate_exact_size(Vec2::new(ui.available_width(), 38.0), Sense::click());
                    if self.reveal_scene && self.sheet.as_ref() == Some(&id) {
                        resp.scroll_to_me(Some(egui::Align::Center));
                        self.reveal_scene = false;
                    }
                    if !ui.is_rect_visible(rect) { continue; }
                    let (fg, bg) = self.s.strip_colors(sh);
                    let p = ui.painter();
                    let active = self.sheet.as_deref() == Some(&id);
                    let episode = self.s.elem_name(&sh.sequence);
                    resp.widget_info(|| egui::WidgetInfo::selected(egui::Role::Button, true, active, format!("{episode} / {} · {set}", sh.scenes)));
                    let fgc = if self.modern {
                        let fill = if active { hex("#FCE8E8") } else if resp.hovered() { hex("#ECEEF3") } else { Color32::WHITE };
                        p.rect_filled(rect, 5., fill);
                        p.rect_filled(Rect::from_min_size(rect.min, Vec2::new(4., rect.height())), 2., hex(&bg));
                        if active { TEXT_RED } else { INK }
                    } else {
                        p.rect_filled(rect, 2., hex(&bg));
                        p.rect_stroke(rect, 2., Stroke::new(1., Color32::from_gray(190)), StrokeKind::Inside);
                        hex(&fg)
                    };
                    if active || resp.has_focus() {
                        p.rect_stroke(rect, 4., Stroke::new(if self.modern { 1.3 } else { 2.5 }, ACCENT), StrokeKind::Inside);
                    }
                    p.text(Pos2::new(rect.left() + 10.0, rect.top() + 11.0), Align2::LEFT_CENTER, format!("Sc. {}", sh.scenes), FontId::proportional(13.0), fgc);
                    paint_line(p, Pos2::new(rect.left()+10.,rect.top()+27.), &episode, 10.5, fgc, 51.);
                    let pages = p.layout_no_wrap(fmt_eighths(sh.eighths), FontId::proportional(12.0), fgc);
                    let head_w = rect.width() - 64.0 - pages.size().x - 16.0;
                    let ie = self.s.elem_name(&sh.int_ext).to_uppercase();
                    let dn = self.s.elem_name(&sh.day_night).to_uppercase();
                    let head = if self.modern { set.clone() } else { [ie.clone(), set.clone(), dn.clone()].into_iter().filter(|x| !x.is_empty() && x != "-").collect::<Vec<_>>().join(" · ") };
                    paint_line(p, Pos2::new(rect.left() + 64.0, rect.top() + 11.0), &head, 12.5, fgc, head_w);
                    p.galley(Pos2::new(rect.right() - 8.0 - pages.size().x, rect.top() + 11.0 - pages.size().y / 2.0), pages, fgc);
                    let detail = if self.modern { format!("{ie} · {dn}    {}", sh.synopsis) } else { sh.synopsis.clone() };
                    paint_line(p, Pos2::new(rect.left() + 64.0, rect.top() + 27.0), &detail, 11.0, if self.modern { hex("#555966") } else { fgc }, rect.width() - 72.0);
                    if resp.clicked() {
                        self.sheet = Some(id.clone());
                    }
                }
            });
        });
        egui::CentralPanel::default().show(ui, |ui| {
            let Some(id) = self.sheet.clone() else {
                ui.centered_and_justified(|ui| ui.label("Belum ada scene terpilih. Tekan + Scene Baru."));
                return;
            };
            if self.s.sheet(&id).is_none() {
                self.sheet = None;
                return;
            }
            ui.push_id(&id, |ui| egui::ScrollArea::both().auto_shrink([false, false]).show(ui, |ui| self.sheet_editor(ui, &id)));
        });
    }

    fn sheet_editor(&mut self, ui: &mut egui::Ui, id: &str) {
        let sh = self.s.sheet(id).cloned().unwrap();
        self.scene_banner(ui, &sh);
        ui.add_space(8.0);

        let mut edited = sh.clone();
        let narrow = ui.available_width() < 700.;
        egui::Grid::new(("sheet_fields", narrow)).num_columns(if narrow { 2 } else { 4 }).spacing([14.0, if self.modern { 9.0 } else { 4.0 }]).min_col_width(90.0).show(ui, |ui| {
            let l = ui.label("Scene(s)");
            ui.add(egui::TextEdit::singleline(&mut edited.scenes).desired_width(160.0)).labelled_by(l.id);
            if narrow { ui.end_row(); }
            ui.label("Int/Ext");
            self.element_picker(ui, "intExt", &mut edited.int_ext);
            ui.end_row();
            ui.label("Set");
            self.element_picker(ui, "set", &mut edited.set);
            if narrow { ui.end_row(); }
            ui.label("Day/Night");
            self.element_picker(ui, "dayNight", &mut edited.day_night);
            ui.end_row();
            ui.label("Panjang halaman");
            ui.horizontal(|ui| {
                let mut whole = edited.eighths / 8;
                let mut part = edited.eighths % 8;
                ui.add(egui::DragValue::new(&mut whole).range(0..=99).suffix(" pg")).on_hover_text("Halaman penuh");
                let _ = egui::ComboBox::from_id_salt("eighths").width(56.0).selected_text(format!("{part}/8")).show_ui(ui, |ui| {
                    for k in 0..8 {
                        ui.selectable_value(&mut part, k, format!("{k}/8"));
                    }
                }).response.on_hover_text("Panjang halaman (per 1/8)");
                edited.eighths = whole * 8 + part;
            });
            if narrow { ui.end_row(); }
            ui.label("Script Day");
            self.element_picker(ui, "scriptDay", &mut edited.script_day);
            ui.end_row();
            let l = ui.label("Halaman naskah");
            ui.add(egui::TextEdit::singleline(&mut edited.script_pages).desired_width(160.0)).labelled_by(l.id);
            if narrow { ui.end_row(); }
            ui.label("Unit");
            self.element_picker(ui, "unit", &mut edited.unit);
            ui.end_row();
            ui.label("Estimasi syuting");
            ui.horizontal(|ui| {
                ui.add(egui::DragValue::new(&mut edited.est_hours).range(0..=48).suffix(" h")).on_hover_text("Estimasi jam");
                ui.add(egui::DragValue::new(&mut edited.est_minutes).range(0..=59).suffix(" m")).on_hover_text("Estimasi menit");
            });
            if narrow { ui.end_row(); }
            ui.label("Lokasi");
            self.element_picker(ui, "location", &mut edited.location);
            ui.end_row();
            ui.label("Durasi layar");
            ui.horizontal(|ui| {
                ui.add(egui::DragValue::new(&mut edited.screen_mins).range(0..=600).suffix(" m")).on_hover_text("Durasi layar menit");
                ui.add(egui::DragValue::new(&mut edited.screen_secs).range(0..=59).suffix(" s")).on_hover_text("Durasi layar detik");
            });
            if narrow { ui.end_row(); }
            ui.label("Sequence");
            self.element_picker(ui, "sequence", &mut edited.sequence);
            ui.end_row();
        });
        ui.add_space(6.0);
        let l = ui.label("Sinopsis");
        ui.add(egui::TextEdit::singleline(&mut edited.synopsis).desired_width(f32::INFINITY)).labelled_by(l.id);
        let l = ui.label("Catatan continuity");
        ui.add(egui::TextEdit::multiline(&mut edited.comments).desired_rows(2).desired_width(f32::INFINITY)).labelled_by(l.id);
        ui.add_space(8.0);

        // add element bar
        ui.horizontal_wrapped(|ui| {
            ui.label(RichText::new("Tambah elemen").strong());
            let cats: Vec<(String, String)> = self.s.sorted_categories().into_iter().filter(|c| c.code.is_none() || c.code.as_deref() == Some("castMember")).map(|c| (c.id.clone(), c.name.clone())).collect();
            if self.add_cat.is_empty() || !cats.iter().any(|c| c.0 == self.add_cat) {
                self.add_cat = cats.first().map(|c| c.0.clone()).unwrap_or_default();
            }
            let cur = cats.iter().find(|c| c.0 == self.add_cat).map(|c| c.1.clone()).unwrap_or_default();
            let _ = egui::ComboBox::from_id_salt("add_cat").selected_text(cur).width(170.0).show_ui(ui, |ui| {
                for (cid, name) in &cats {
                    ui.selectable_value(&mut self.add_cat, cid.clone(), name);
                }
            }).response.on_hover_text("Kategori elemen");
            let r = ui.add(egui::TextEdit::singleline(&mut self.add_name).hint_text("nama (baru atau yang sudah ada)").desired_width(220.0));
            let enter = r.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
            if (ui.button("Tambah").clicked() || enter) && !self.add_name.trim().is_empty() {
                let cat = self.add_cat.clone();
                let name = self.add_name.clone();
                let eid = self.s.ensure_element(&cat, &name);
                edited.elements.insert(eid, true);
                self.add_name.clear();
            }
        });
        // quick suggestions for the chosen category
        let suggestions: Vec<(String, String)> = self
            .s
            .elements_of(&self.add_cat)
            .into_iter()
            .filter(|e| !edited.elements.contains_key(&e.id))
            .filter(|e| self.add_name.is_empty() || e.name.to_lowercase().contains(&self.add_name.to_lowercase()))
            .take(12)
            .map(|e| (e.id.clone(), e.name.clone()))
            .collect();
        if !suggestions.is_empty() {
            ui.horizontal_wrapped(|ui| {
                ui.label(RichText::new("Sudah ada:").small().color(MUTED));
                for (eid, name) in suggestions {
                    if ui.small_button(format!("+ {name}")).clicked() {
                        edited.elements.insert(eid, true);
                    }
                }
            });
        }
        ui.add_space(6.0);

        // category boxes
        let cats: Vec<Category> = self.s.sorted_categories().into_iter().filter(|c| c.code.is_none() || c.code.as_deref() == Some("castMember")).cloned().collect();
        let cols = ((ui.available_width() / 250.0).floor() as usize).clamp(1, 5);
        let box_w = (ui.available_width() - (cols as f32 - 1.0) * 8.0) / cols as f32;
        let mut remove: Option<String> = None;
        let with_elements: Vec<&Category> = cats.iter().filter(|c| edited.elements.keys().any(|e| self.s.contents.element.get(e).map(|x| x.category_id == c.id).unwrap_or(false))).collect();
        let shown: Vec<&Category> = if with_elements.is_empty() { cats.iter().take(cols).collect() } else { with_elements };
        for chunk in shown.chunks(cols) {
            ui.horizontal_top(|ui| {
                for cat in chunk {
                    ui.allocate_ui_with_layout(Vec2::new(box_w, 10.0), egui::Layout::top_down(egui::Align::Min), |ui| {
                        ui.set_width(box_w);
                        egui::Frame::new().fill(Color32::WHITE).stroke(Stroke::new(1.0, if self.modern { hex("#DFE1E7") } else { hex(&cat.color) })).corner_radius(5).show(ui, |ui| {
                            ui.set_width(box_w - 2.0);
                            let (r, _) = ui.allocate_exact_size(Vec2::new(box_w - 2.0, 20.0), Sense::hover());
                            if self.modern {
                                ui.painter().rect_filled(Rect::from_min_size(r.min, Vec2::new(3.,r.height())), 1., hex(&cat.color));
                            } else {
                                ui.painter().rect_filled(r, CornerRadius { nw: 3, ne: 3, sw: 0, se: 0 }, hex(&cat.color));
                            }
                            let c = hex(&cat.color);
                            let txt = if self.modern { INK } else if (c.r() as u32 + c.g() as u32 + c.b() as u32) > 420 { Color32::BLACK } else { Color32::WHITE };
                            ui.painter().text(Pos2::new(r.left() + 6.0, r.center().y), Align2::LEFT_CENTER, cat.name.to_uppercase(), FontId::proportional(11.5), txt);
                            let mut els: Vec<Element> = edited.elements.keys().filter_map(|e| self.s.contents.element.get(e)).filter(|e| e.category_id == cat.id).cloned().collect();
                            els.sort_by_key(|e| natural_key(&e.board_id));
                            ui.add_space(2.0);
                            for e in els {
                                ui.horizontal(|ui| {
                                    ui.add_space(4.0);
                                    let label = if e.board_id.is_empty() { e.name.clone() } else { format!("{}. {}", e.board_id, e.name) };
                                    ui.allocate_ui_with_layout(Vec2::new(box_w - 44.0, 18.0), egui::Layout::left_to_right(egui::Align::Center), |ui| {
                                        ui.set_width(box_w - 44.0);
                                        ui.add(egui::Label::new(label).truncate()).on_hover_text(&e.name);
                                    });
                                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                        if ui.small_button("×").on_hover_text("Lepas dari scene ini").clicked() {
                                            remove = Some(e.id.clone());
                                        }
                                    });
                                });
                            }
                            ui.add_space(3.0);
                        });
                    });
                }
            });
            ui.add_space(6.0);
        }
        if let Some(r) = remove {
            edited.elements.remove(&r);
        }

        // navigation
        ui.add_space(6.0);
        ui.horizontal_wrapped(|ui| {
            let order: Vec<String> = self.s.breakdown().map(|b| b.sheets.iter().map(|s| s.id.clone()).collect()).unwrap_or_default();
            let pos = order.iter().position(|x| x == id).unwrap_or(0);
            if ui.add_enabled(pos > 0, egui::Button::new("‹ Scene sebelumnya")).clicked() {
                self.sheet = order.get(pos - 1).cloned();
                self.reveal_scene = true;
            }
            ui.label(format!("Scene {} dari {}", pos + 1, order.len()));
            if ui.add_enabled(pos + 1 < order.len(), egui::Button::new("Scene berikutnya ›")).clicked() {
                self.sheet = order.get(pos + 1).cloned();
                self.reveal_scene = true;
            }
        });

        if edited != sh {
            if let Some(t) = self.s.sheet_mut(id) {
                *t = edited;
            }
            self.mark();
        }
    }

    /// Combo listing a header category's elements, with a field to add a new one.
    fn element_picker(&mut self, ui: &mut egui::Ui, code: &str, field: &mut String) {
        let Some(cat) = self.s.category_by_code(code).cloned() else {
            ui.label("-");
            return;
        };
        let els: Vec<(String, String)> = self.s.elements_of_code(code).into_iter().map(|e| (e.id.clone(), e.name.clone())).collect();
        let current = self.s.elem_name(field);
        let mut add: Option<String> = None;
        let _ = egui::ComboBox::from_id_salt(format!("pick_{code}")).width(220.0).selected_text(if current.is_empty() { "-".to_string() } else { current }).show_ui(ui, |ui| {
            if ui.selectable_label(field.is_empty(), "-").clicked() {
                field.clear();
            }
            for (eid, name) in &els {
                if ui.selectable_label(field == eid, name).clicked() {
                    *field = eid.clone();
                }
            }
            ui.separator();
            let buf = self.new_names.entry(code.to_string()).or_default();
            ui.horizontal(|ui| {
                let input = ui.add(egui::TextEdit::singleline(buf).hint_text(format!("{} baru", cat.name.to_lowercase())).desired_width(150.0));
                let enter = input.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                if (ui.button("Tambah").clicked() || enter) && !buf.trim().is_empty() {
                    add = Some(std::mem::take(buf));
                    ui.close();
                }
            });
        }).response.on_hover_text(format!("Pilih {}", cat.name));
        if let Some(name) = add {
            let id = self.s.ensure_element(&cat.id, &name);
            *field = id;
            self.mark();
        }
    }

    // ---------------- elements ----------------

    fn elements(&mut self, ui: &mut egui::Ui) {
        egui::Panel::left("cats").resizable(true).default_size(260.0).show(ui, |ui| {
            ui.add_space(4.0);
            ui.label(RichText::new("KATEGORI").strong().size(12.0));
            egui::ScrollArea::vertical().auto_shrink([false, false]).max_height(ui.available_height() - 40.0).show(ui, |ui| {
                let cats: Vec<Category> = self.s.sorted_categories().into_iter().cloned().collect();
                for c in cats {
                    let count = self.s.contents.element.values().filter(|e| e.category_id == c.id).count();
                    let (rect, resp) = ui.allocate_exact_size(Vec2::new(ui.available_width(), 24.0), Sense::click());
                    let p = ui.painter();
                    if self.el_cat == c.id {
                        p.rect_filled(rect, 2.0, Color32::from_rgb(0xDD, 0xE8, 0xF5));
                    } else if resp.hovered() {
                        p.rect_filled(rect, 2.0, Color32::from_gray(238));
                    }
                    p.rect_filled(Rect::from_min_size(rect.min + Vec2::new(6.0, 6.0), Vec2::splat(12.0)), 2.0, hex(&c.color));
                    p.text(Pos2::new(rect.left() + 26.0, rect.center().y), Align2::LEFT_CENTER, &c.name, FontId::proportional(13.0), Color32::from_gray(40));
                    p.text(Pos2::new(rect.right() - 6.0, rect.center().y), Align2::RIGHT_CENTER, count.to_string(), FontId::proportional(12.0), Color32::GRAY);
                    if resp.clicked() {
                        self.el_cat = c.id.clone();
                        self.el_sel = None;
                    }
                }
            });
            ui.horizontal(|ui| {
                ui.add(egui::TextEdit::singleline(&mut self.new_cat).hint_text("kategori baru").desired_width(150.0));
                if ui.button("Tambah").clicked() && !self.new_cat.trim().is_empty() {
                    let id = new_id();
                    let n = self.s.contents.category.len();
                    self.s.contents.category.insert(
                        id.clone(),
                        Category {
                            id: id.clone(),
                            name: std::mem::take(&mut self.new_cat).trim().to_string(),
                            color: CATEGORY_COLORS[n % CATEGORY_COLORS.len()].into(),
                            sort_order: n as i64 + 1,
                            min_drop_days: 1,
                            ..Default::default()
                        },
                    );
                    self.el_cat = id;
                    self.mark();
                }
            });
        });
        egui::CentralPanel::default().show(ui, |ui| {
            let Some(cat) = self.s.contents.category.get(&self.el_cat).cloned() else {
                ui.label("Pilih kategori.");
                return;
            };
            let mut c2 = cat.clone();
            ui.horizontal(|ui| {
                ui.add(egui::TextEdit::singleline(&mut c2.name).font(egui::TextStyle::Heading).desired_width(260.0)).on_hover_text("Nama kategori");
                ui.menu_button(RichText::new("Warna").color(hex(&c2.color)), |ui| {
                    ui.horizontal_wrapped(|ui| {
                        ui.set_max_width(240.0);
                        for col in CATEGORY_COLORS {
                            let (r, resp) = ui.allocate_exact_size(Vec2::splat(20.0), Sense::click());
                            ui.painter().rect_filled(r, 2.0, hex(col));
                            if resp.clicked() {
                                c2.color = col.to_string();
                                ui.close();
                            }
                        }
                    });
                });
                if cat.code.is_none() && ui.button("Hapus kategori").clicked() {
                    let ids: Vec<String> = self.s.contents.element.values().filter(|e| e.category_id == cat.id).map(|e| e.id.clone()).collect();
                    for id in ids {
                        self.s.delete_element(&id);
                    }
                    self.s.contents.category.remove(&cat.id);
                    self.el_cat = self.s.sorted_categories().first().map(|c| c.id.clone()).unwrap_or_default();
                    self.mark();
                    return;
                }
            });
            ui.horizontal(|ui| {
                ui.label(RichText::new("Aturan rekap:").strong());
                ui.checkbox(&mut c2.allow_hold_days, "Boleh hold");
                ui.add_enabled(c2.allow_hold_days, egui::Checkbox::new(&mut c2.allow_drop, "Boleh drop/pickup"));
                ui.label("Jeda minimal drop/pickup");
                ui.add_enabled(c2.allow_drop, egui::DragValue::new(&mut c2.min_drop_days).range(1..=99)).on_hover_text("Minimal hari drop");
            });
            if c2 != cat {
                self.s.contents.category.insert(cat.id.clone(), c2);
                self.mark();
            }
            ui.separator();
            let new_key = format!("el_{}", cat.id);
            ui.horizontal(|ui| {
                let buf = self.new_names.entry(new_key.clone()).or_default();
                let r = ui.add(egui::TextEdit::singleline(buf).hint_text("nama elemen baru").desired_width(240.0));
                let enter = r.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                if (ui.button("Tambah elemen").clicked() || enter) && !buf.trim().is_empty() {
                    let name = std::mem::take(buf);
                    let id = self.s.ensure_element(&cat.id, &name);
                    self.el_sel = Some(id);
                    self.mark();
                }
            });
            ui.add_space(4.0);

            let board_seg = self.cur_board().and_then(|b| b.segments.get(self.main_seg_index())).cloned();
            let totals = board_seg.as_ref().map(|seg| element_totals(&self.s, seg)).unwrap_or_default();
            let els: Vec<Element> = self.s.elements_of(&cat.id).into_iter().cloned().collect();
            let dood = board_seg.as_ref().map(|seg| compute_dood(&self.s, seg, &els.iter().map(|e| e.id.clone()).collect::<Vec<_>>()));
            let detail_h = if self.el_sel.is_some() { 190.0 } else { 0.0 };
            egui::ScrollArea::vertical().auto_shrink([false, false]).max_height(ui.available_height() - detail_h).show(ui, |ui| {
                egui::Grid::new("elements_grid").striped(true).num_columns(8).spacing([18.0, 5.0]).show(ui, |ui| {
                    for h in ["ID", "Nama", "Scene", "Hal", "Hari", "Mulai", "Selesai", "Kerja/Hold"] {
                        ui.label(RichText::new(h).strong());
                    }
                    ui.end_row();
                    for (k, e) in els.iter().enumerate() {
                        let t = totals.get(&e.id).cloned().unwrap_or_default();
                        let sel = self.el_sel.as_deref() == Some(&e.id);
                        ui.label(&e.board_id);
                        if ui.selectable_label(sel, &e.name).clicked() {
                            self.el_sel = Some(e.id.clone());
                        }
                        ui.label(t.occurrences.to_string());
                        ui.label(fmt_eighths(t.eighths));
                        ui.label(t.days.to_string());
                        let (mut sd, mut fd, mut wh) = (String::new(), String::new(), String::new());
                        if let Some(d) = &dood {
                            if let (Some(start), Some(row)) = (d.start, d.rows.get(k)) {
                                sd = row.start_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m/%y").to_string()).unwrap_or_default();
                                fd = row.end_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m/%y").to_string()).unwrap_or_default();
                                if row.start_index.is_some() {
                                    wh = format!("{} / {}", row.work_days, row.held_days);
                                }
                            }
                        }
                        ui.label(sd);
                        ui.label(fd);
                        ui.label(wh);
                        ui.end_row();
                    }
                });
            });
            if let Some(sel) = self.el_sel.clone() {
                if let Some(e) = self.s.contents.element.get(&sel).cloned() {
                    ui.separator();
                    let mut e2 = e.clone();
                    ui.horizontal(|ui| {
                        ui.label("Nama");
                        ui.add(egui::TextEdit::singleline(&mut e2.name).desired_width(220.0)).on_hover_text("Nama elemen");
                        ui.label("ID");
                        ui.add(egui::TextEdit::singleline(&mut e2.board_id).desired_width(50.0)).on_hover_text("ID di papan");
                        ui.checkbox(&mut e2.allow_hold_days, "Hari hold");
                        ui.checkbox(&mut e2.allow_drop, "Drop/pickup");
                        if ui.button(RichText::new("Hapus elemen").color(Color32::from_rgb(0xB6, 0x27, 0x14))).clicked() {
                            self.s.delete_element(&sel);
                            self.el_sel = None;
                            self.mark();
                            return;
                        }
                    });
                    let scenes: Vec<(String, String)> = self
                        .s
                        .breakdown()
                        .map(|b| {
                            b.sheets
                                .iter()
                                .filter(|s| Schedule::sheet_element_ids(s).contains(&sel))
                                .map(|s| (s.id.clone(), format!("Sc. {} · {}", s.scenes, s.synopsis)))
                                .collect()
                        })
                        .unwrap_or_default();
                    ui.label(RichText::new(format!("Scene terkait ({})", scenes.len())).strong());
                    egui::ScrollArea::vertical().id_salt("linked").max_height(110.0).show(ui, |ui| {
                        for (sid, label) in scenes {
                            if ui.link(label).clicked() {
                                self.sheet = Some(sid);
                                self.tab = Tab::Breakdown;
                            }
                        }
                    });
                    if e2 != e {
                        self.s.contents.element.insert(sel, e2);
                        self.mark();
                    }
                }
            }
        });
    }

    // ---------------- calendar ----------------

    fn calendar(&mut self, ui: &mut egui::Ui) {
        let mi = self.main_seg_index();
        let board_id = self.board.clone();
        egui::Panel::right("cal_side").resizable(true).default_size(330.0).show(ui, |ui| {
            egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| self.calendar_side(ui, mi));
        });
        egui::CentralPanel::default().show(ui, |ui| {
            let Some(seg) = self.s.contents.stripboard.get(&board_id).and_then(|b| b.segments.get(mi)).cloned() else { return };
            let sheets = self.s.sheet_map();
            let info = compute_segment(&seg, &sheets);
            // per-date shoot day and scene count
            let mut by_date: HashMap<NaiveDate, (i64, usize, i64)> = HashMap::new();
            for (st, inf) in seg.strips.iter().zip(&info) {
                if let (Some(d), Some(n)) = (inf.date, inf.shoot_day) {
                    let e = by_date.entry(d).or_insert((n, 0, 0));
                    if st.is_breakdown() {
                        e.1 += 1;
                        e.2 += sheets.get(st.sheet.as_str()).map(|s| s.eighths).unwrap_or(0);
                    }
                }
            }
            ui.horizontal(|ui| {
                if ui.button("<").clicked() {
                    self.cal_month = (self.cal_month - Duration::days(1)).with_day(1).unwrap();
                }
                ui.label(RichText::new(tgl(self.cal_month, Tgl::Bulan)).heading());
                if ui.button(">").clicked() {
                    self.cal_month = (self.cal_month + Duration::days(32)).with_day(1).unwrap();
                }
                ui.label(RichText::new("Klik tanggal untuk mengganti: libur, off, hari kerja, normal.").small().color(MUTED));
            });
            let avail = ui.available_size();
            let cw = (avail.x / 7.0).floor();
            let first = self.cal_month;
            let grid_start = first - Duration::days(first.weekday().num_days_from_sunday() as i64);
            let ch = ((avail.y - 24.0) / 6.0).clamp(54.0, 130.0);
            let (rect, _) = ui.allocate_exact_size(Vec2::new(cw * 7.0, 24.0 + ch * 6.0), Sense::hover());
            let p = ui.painter().clone();
            for (i, dname) in ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].iter().enumerate() {
                let r = Rect::from_min_size(Pos2::new(rect.left() + i as f32 * cw, rect.top()), Vec2::new(cw, 24.0));
                p.rect_filled(r, 0.0, HEADER_BG);
                p.text(r.center(), Align2::CENTER_CENTER, *dname, FontId::proportional(13.0), Color32::WHITE);
            }
            let mut toggle: Option<NaiveDate> = None;
            for w in 0..6 {
                for d in 0..7 {
                    let date = grid_start + Duration::days((w * 7 + d) as i64);
                    let r = Rect::from_min_size(Pos2::new(rect.left() + d as f32 * cw, rect.top() + 24.0 + w as f32 * ch), Vec2::new(cw, ch));
                    let status = day_status(&seg.calendar, date);
                    let special = seg.calendar.special_days.get(&fmt_ymd(date)).cloned();
                    let in_month = date.month() == first.month();
                    let bg = match status.as_deref() {
                        Some("holiday") => Color32::from_rgb(0xFA, 0xD4, 0xD4),
                        Some("offday") => Color32::from_gray(222),
                        Some("travel") => Color32::from_rgb(0xD8, 0xE6, 0xCF),
                        _ => Color32::WHITE,
                    };
                    p.rect_filled(r, 0.0, if in_month { bg } else { bg.gamma_multiply(0.6) });
                    p.rect_stroke(r, 0.0, Stroke::new(1.0, Color32::from_gray(205)), StrokeKind::Inside);
                    let tc = if in_month { Color32::from_gray(30) } else { Color32::from_gray(150) };
                    p.text(r.left_top() + Vec2::new(6.0, 4.0), Align2::LEFT_TOP, date.day().to_string(), FontId::proportional(13.0), tc);
                    let note_c = Color32::from_gray(80);
                    let mut y = r.top() + 26.0;
                    match status.as_deref() {
                        Some("offday") => {
                            p.text(r.right_top() + Vec2::new(-6.0, 4.0), Align2::RIGHT_TOP, "Off", FontId::proportional(11.0), note_c);
                        }
                        Some(st @ ("holiday" | "travel")) => {
                            paint_line(&p, Pos2::new(r.left() + 6.0, r.top() + 32.0), if st == "holiday" { "Libur" } else { "Pindah" }, 11.0, note_c, cw - 12.0);
                            y = r.top() + 44.0;
                        }
                        _ if special.as_deref() == Some("workday") => {
                            paint_line(&p, Pos2::new(r.left() + 6.0, r.top() + 32.0), "Hari kerja", 11.0, note_c, cw - 12.0);
                            y = r.top() + 44.0;
                        }
                        _ => {}
                    }
                    if let Some((n, scenes, eighths)) = by_date.get(&date) {
                        let band = Rect::from_min_size(r.left_top() + Vec2::new(4.0, 22.0), Vec2::new(cw - 8.0, 20.0));
                        p.rect_filled(band, 3.0, ACCENT);
                        p.text(band.center(), Align2::CENTER_CENTER, format!("Hari {n}"), FontId::proportional(12.5), Color32::WHITE);
                        y = r.top() + 46.0;
                        if ch > 80.0 {
                            paint_line(&p, Pos2::new(r.left() + 6.0, y + 7.0), &format!("{scenes} scene"), 11.0, tc, cw - 12.0);
                            paint_line(&p, Pos2::new(r.left() + 6.0, y + 21.0), &format!("{} hal", fmt_total_pages(*eighths)), 11.0, tc, cw - 12.0);
                            y += 30.0;
                        }
                    }
                    for ev in &seg.calendar.events {
                        let (Some(a), Some(b)) = (parse_ymd(&ev.start_date), parse_ymd(&ev.end_date)) else { continue };
                        if date >= a && date <= b && y + 14.0 < r.bottom() {
                            let er = Rect::from_min_size(Pos2::new(r.left() + 4.0, y), Vec2::new(cw - 8.0, 14.0));
                            p.rect_filled(er, 2.0, if ev.color.is_empty() { Color32::from_rgb(0x10, 0x45, 0x7A) } else { hex(&ev.color) });
                            let names: Vec<String> = ev.elements.iter().map(|e| self.s.elem_name(e)).collect();
                            paint_line(&p, er.left_center() + Vec2::new(3.0, 0.0), &format!("{}: {}", event_label(&ev.kind), names.join(", ")), 10.0, Color32::WHITE, cw - 14.0);
                            y += 16.0;
                        }
                    }
                    let resp = ui.interact(r, ui.scope_id().with(("calday", w, d)), Sense::click());
                    if resp.clicked() {
                        toggle = Some(date);
                    }
                }
            }
            if let Some(date) = toggle {
                let key = fmt_ymd(date);
                if let Some(b) = self.s.contents.stripboard.get_mut(&board_id) {
                    for seg in &mut b.segments {
                        let next = match seg.calendar.special_days.get(&key).map(|s| s.as_str()) {
                            None => Some("holiday"),
                            Some("holiday") => Some("offday"),
                            Some("offday") => Some("workday"),
                            _ => None,
                        };
                        match next {
                            Some(v) => {
                                seg.calendar.special_days.insert(key.clone(), v.to_string());
                            }
                            None => {
                                seg.calendar.special_days.remove(&key);
                            }
                        }
                    }
                }
                self.mark();
            }
        });
    }

    fn calendar_side(&mut self, ui: &mut egui::Ui, mi: usize) {
        let board_id = self.board.clone();
        let Some(cal) = self.s.contents.stripboard.get(&board_id).and_then(|b| b.segments.get(mi)).map(|s| s.calendar.clone()) else { return };
        let mut cal2 = cal.clone();
        ui.add_space(4.0);
        ui.label(RichText::new("MULAI SYUTING").strong().size(12.0));
        ui.horizontal(|ui| {
            ui.add(egui::TextEdit::singleline(&mut self.cal_start_text).hint_text("YYYY-MM-DD").desired_width(110.0));
            if ui.button("Tetapkan").clicked() {
                match parse_ymd(&self.cal_start_text) {
                    Some(d) => {
                        cal2.prod_start = fmt_ymd(d);
                        self.cal_month = d.with_day(1).unwrap();
                    }
                    None => self.status = "Format tanggal: 2027-03-08.".into(),
                }
            }
        });
        if let Some(d) = parse_ymd(&cal.prod_start) {
            ui.label(RichText::new(format!("Syuting mulai {}", tgl(d, Tgl::Panjang))).color(Color32::from_gray(90)));
        }
        ui.add_space(6.0);
        ui.label(RichText::new("LIBUR MINGGUAN").strong().size(12.0));
        ui.horizontal_wrapped(|ui| {
            for (i, name) in ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].iter().enumerate() {
                let bit = 1u32 << i;
                let mut on = cal2.days_off & bit != 0;
                if ui.checkbox(&mut on, *name).changed() {
                    if on {
                        cal2.days_off |= bit;
                    } else {
                        cal2.days_off &= !bit;
                    }
                }
            }
        });
        ui.add_space(6.0);
        ui.separator();
        ui.label(RichText::new("AGENDA").strong().size(12.0));
        let mut del: Option<String> = None;
        for ev in &cal.events {
            ui.horizontal(|ui| {
                let names: Vec<String> = ev.elements.iter().map(|e| self.s.elem_name(e)).collect();
                let dates = match (parse_ymd(&ev.start_date), parse_ymd(&ev.end_date)) {
                    (Some(a), Some(b)) if a != b => format!("{}–{}", a.format("%d/%m"), b.format("%d/%m")),
                    (Some(a), _) => a.format("%d/%m").to_string(),
                    _ => String::new(),
                };
                ui.label(RichText::new(format!("{dates} {}", event_label(&ev.kind))).strong());
                ui.label(format!("{} {}", names.join(", "), ev.note));
                if ui.small_button("×").clicked() {
                    del = Some(ev.id.clone());
                }
            });
        }
        if let Some(id) = del {
            cal2.events.retain(|e| e.id != id);
        }
        ui.add_space(4.0);
        egui::Frame::group(ui.style()).show(ui, |ui| {
            ui.label(RichText::new("+ Agenda").strong());
            let _ = egui::ComboBox::from_id_salt("ev_kind").selected_text(event_label(&self.ev_kind)).show_ui(ui, |ui| {
                for k in ["travel", "fitting", "rehearsal", "unavailable", "cameratest", "none"] {
                    ui.selectable_value(&mut self.ev_kind, k.to_string(), event_label(k));
                }
            }).response.on_hover_text("Jenis agenda");
            ui.horizontal(|ui| {
                ui.label("Dari");
                ui.add(egui::TextEdit::singleline(&mut self.ev_from).hint_text("YYYY-MM-DD").desired_width(95.0));
                ui.label("Sampai");
                ui.add(egui::TextEdit::singleline(&mut self.ev_to).hint_text("sama").desired_width(95.0));
            });
            ui.add(egui::TextEdit::singleline(&mut self.ev_note).hint_text("catatan").desired_width(f32::INFINITY));
            ui.label("Elemen:");
            egui::ScrollArea::vertical().id_salt("ev_els").max_height(120.0).show(ui, |ui| {
                let cast: Vec<(String, String)> = self.s.elements_of_code("castMember").into_iter().map(|e| (e.id.clone(), format!("{}. {}", e.board_id, e.name))).collect();
                for (id, name) in cast {
                    let mut on = self.ev_elements.contains(&id);
                    if ui.checkbox(&mut on, name).changed() {
                        if on {
                            self.ev_elements.insert(id);
                        } else {
                            self.ev_elements.remove(&id);
                        }
                    }
                }
            });
            if ui.button("Tambah agenda").clicked() {
                match parse_ymd(&self.ev_from) {
                    Some(a) => {
                        let b = parse_ymd(&self.ev_to).unwrap_or(a).max(a);
                        cal2.events.push(Event {
                            id: new_id(),
                            start_date: fmt_ymd(a),
                            end_date: fmt_ymd(b),
                            note: std::mem::take(&mut self.ev_note),
                            kind: self.ev_kind.clone(),
                            color: "#10457A".into(),
                            elements: self.ev_elements.iter().cloned().collect(),
                            ..Default::default()
                        });
                        self.ev_elements.clear();
                    }
                    None => self.status = "Format tanggal agenda: 2027-03-08.".into(),
                }
            }
        });
        ui.add_space(6.0);
        ui.label(RichText::new("Berlaku untuk seluruh papan ini.").small().color(MUTED));
        if format!("{cal2:?}") != format!("{cal:?}") {
            if let Some(b) = self.s.contents.stripboard.get_mut(&board_id) {
                for seg in &mut b.segments {
                    seg.calendar = cal2.clone();
                }
            }
            self.mark();
        }
    }

    // ---------------- DOOD ----------------

    fn dood(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            ui.label("Kategori:");
            let cats: Vec<(String, String)> = self.s.sorted_categories().into_iter().map(|c| (c.id.clone(), c.name.clone())).collect();
            let cur = cats.iter().find(|c| c.0 == self.dood_cat).map(|c| c.1.clone()).unwrap_or_default();
            let _ = egui::ComboBox::from_id_salt("dood_cat").selected_text(cur).width(180.0).show_ui(ui, |ui| {
                for (id, name) in &cats {
                    ui.selectable_value(&mut self.dood_cat, id.clone(), name);
                }
            }).response.on_hover_text("Kategori rekap");
            ui.label(format!("Papan: {}", self.cur_board().map(|b| b.name.clone()).unwrap_or_default()));
            ui.separator();
            ui.label(RichText::new("S mulai · W kerja · F selesai · H hold · D drop · P pickup · / libur · TR perjalanan · R latihan · FT fitting").small().color(Color32::from_gray(90)));
        });
        ui.add_space(4.0);
        let mi = self.main_seg_index();
        let Some(seg) = self.cur_board().and_then(|b| b.segments.get(mi)).cloned() else { return };
        let els: Vec<Element> = self.s.elements_of(&self.dood_cat).into_iter().cloned().collect();
        let ids: Vec<String> = els.iter().map(|e| e.id.clone()).collect();
        let d = compute_dood(&self.s, &seg, &ids);
        let Some(start) = d.start else {
            ui.label("Isi tanggal mulai syuting di Kalender Syuting.");
            return;
        };
        let name_w = 190.0;
        let cell = 36.0;
        let tot_w = 52.0;
        let totals = ["Kerja", "Hold", "Libur", "Mulai", "Selesai", "Total"];
        let width = name_w + d.days as f32 * cell + totals.len() as f32 * tot_w + 10.0;
        let rows = d.rows.len();
        let header_h = 60.0;
        let rh = 24.0;
        egui::ScrollArea::both().auto_shrink([false, false]).show(ui, |ui| {
            let (rect, _) = ui.allocate_exact_size(Vec2::new(width, header_h + rows.max(1) as f32 * rh + 4.0), Sense::hover());
            let p = ui.painter_at(rect);
            let x0 = rect.left();
            let y0 = rect.top();
            p.rect_filled(Rect::from_min_size(rect.min, Vec2::new(width, header_h)), 0.0, HEADER_BG);
            p.text(Pos2::new(x0 + 8.0, y0 + header_h / 2.0), Align2::LEFT_CENTER, "Elemen", FontId::proportional(13.0), Color32::WHITE);
            for n in 0..d.days {
                let date = start + Duration::days(n as i64);
                let x = x0 + name_w + n as f32 * cell;
                let off = d.day_labels[n] == "OFF";
                if off {
                    p.rect_filled(Rect::from_min_size(Pos2::new(x, y0), Vec2::new(cell, header_h + rows as f32 * rh)), 0.0, Color32::from_rgba_unmultiplied(120, 120, 120, 40));
                }
                p.text(Pos2::new(x + cell / 2.0, y0 + 10.0), Align2::CENTER_CENTER, date.format("%d/%m").to_string(), FontId::proportional(10.5), Color32::from_gray(220));
                p.text(Pos2::new(x + cell / 2.0, y0 + 26.0), Align2::CENTER_CENTER, tgl(date, Tgl::Hari), FontId::proportional(10.5), Color32::from_gray(180));
                let lab = &d.day_labels[n];
                p.text(Pos2::new(x + cell / 2.0, y0 + 45.0), Align2::CENTER_CENTER, lab, FontId::proportional(12.0), if off { Color32::from_gray(160) } else { Color32::from_rgb(0xEF, 0x9A, 0x9A) });
                p.line_segment([Pos2::new(x, y0), Pos2::new(x, y0 + header_h + rows as f32 * rh)], Stroke::new(1.0, Color32::from_gray(if date.weekday().num_days_from_sunday() == 0 { 150 } else { 215 })));
            }
            let tx = x0 + name_w + d.days as f32 * cell;
            for (k, t) in totals.iter().enumerate() {
                p.text(Pos2::new(tx + k as f32 * tot_w + tot_w / 2.0, y0 + header_h / 2.0), Align2::CENTER_CENTER, *t, FontId::proportional(12.0), Color32::WHITE);
            }
            if rows == 0 {
                p.text(Pos2::new(x0 + 8.0, y0 + header_h + 14.0), Align2::LEFT_CENTER, "Belum ada elemen di kategori ini.", FontId::proportional(13.0), MUTED);
            }
            for (ri, row) in d.rows.iter().enumerate() {
                let y = y0 + header_h + ri as f32 * rh;
                if ri % 2 == 1 {
                    p.rect_filled(Rect::from_min_size(Pos2::new(x0, y), Vec2::new(width, rh)), 0.0, Color32::from_rgba_unmultiplied(0, 0, 0, 10));
                }
                let e = &els[ri];
                let label = if e.board_id.is_empty() { e.name.clone() } else { format!("{}. {}", e.board_id, e.name) };
                p.text(Pos2::new(x0 + 8.0, y + rh / 2.0), Align2::LEFT_CENTER, label, FontId::proportional(13.0), Color32::from_gray(30));
                for (n, f) in row.flags.iter().enumerate() {
                    let code = dood_code(*f);
                    if code.is_empty() {
                        continue;
                    }
                    let x = x0 + name_w + n as f32 * cell;
                    let cr = Rect::from_min_size(Pos2::new(x + 2.0, y + 2.0), Vec2::new(cell - 4.0, rh - 4.0));
                    let bg = if f & F_WORK != 0 {
                        Color32::from_rgb(0xB4, 0xCF, 0xA1)
                    } else if f & F_HOLD != 0 {
                        Color32::from_rgb(0xFB, 0xE1, 0x95)
                    } else if f & (F_TRAVEL | F_FITTING | F_REHEARSAL) != 0 {
                        Color32::from_rgb(0xB4, 0xE4, 0xF6)
                    } else if f & F_HOLIDAY != 0 {
                        Color32::from_rgb(0xF6, 0xCD, 0xC8)
                    } else {
                        Color32::from_gray(235)
                    };
                    p.rect_filled(cr, 2.0, bg);
                    p.text(cr.center(), Align2::CENTER_CENTER, code, FontId::proportional(11.5), Color32::from_gray(20));
                }
                let vals = [
                    row.work_days.to_string(),
                    row.held_days.to_string(),
                    row.holiday_days.to_string(),
                    row.start_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m").to_string()).unwrap_or_default(),
                    row.end_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m").to_string()).unwrap_or_default(),
                    (row.work_days + row.held_days + row.holiday_days).to_string(),
                ];
                for (k, v) in vals.iter().enumerate() {
                    p.text(Pos2::new(tx + k as f32 * tot_w + tot_w / 2.0, y + rh / 2.0), Align2::CENTER_CENTER, v, FontId::proportional(12.0), Color32::from_gray(30));
                }
                p.line_segment([Pos2::new(x0, y + rh), Pos2::new(x0 + width, y + rh)], Stroke::new(1.0, Color32::from_gray(225)));
            }
        });
    }

    // ---------------- red flags ----------------

    fn red_flags(&mut self, ui: &mut egui::Ui) {
        let mi = self.main_seg_index();
        let seg = self.cur_board().and_then(|b| b.segments.get(mi)).cloned();
        let conflicts = seg.as_ref().map(|s| reports::conflicts(&self.s, s)).unwrap_or_default();
        let mut flags: Vec<RedFlag> = self.s.contents.redflag.values().cloned().collect();
        flags.sort_by(|a, b| a.start_date.cmp(&b.start_date));
        let mut del: Option<String> = None;
        if flags.is_empty() {
            ui.label(RichText::new("Belum ada tanda ketersediaan. Isi form di bawah saat pemain atau elemen tidak bisa hadir, atau ada hari perjalanan, fitting, dan latihan.").color(MUTED));
            ui.add_space(8.0);
        }
        if !flags.is_empty() { egui::Grid::new("rf").striped(true).num_columns(6).spacing([18.0, 6.0]).show(ui, |ui| {
            for h in ["Elemen", "Jenis", "Dari", "Sampai", "Catatan", ""] {
                ui.label(RichText::new(h).strong());
            }
            ui.end_row();
            for f in &flags {
                let name = self.s.elem_name(&f.element_id);
                let conflict = f.flag_type == "unavailable" && conflicts.iter().any(|c| c.0 == name && c.2 == f.note);
                ui.label(if conflict { RichText::new(format!("! {name}")).color(Color32::from_rgb(0xB6, 0x27, 0x14)).strong() } else { RichText::new(name) });
                ui.label(event_label(&f.flag_type));
                ui.label(parse_ymd(&f.start_date).map(|d| d.format("%d/%m/%Y").to_string()).unwrap_or_default());
                ui.label(parse_ymd(&f.end_date).map(|d| d.format("%d/%m/%Y").to_string()).unwrap_or_default());
                ui.label(&f.note);
                if ui.small_button("Hapus").clicked() {
                    del = Some(f.id.clone());
                }
                ui.end_row();
            }
        }); }
        if let Some(id) = del {
            self.s.contents.redflag.remove(&id);
            self.mark();
        }
        if !conflicts.is_empty() {
            ui.add_space(6.0);
            ui.label(RichText::new(format!("{} bentrok: elemen dijadwalkan pada hari ia tidak bisa.", conflicts.len())).color(Color32::from_rgb(0xB6, 0x27, 0x14)).strong());
            for c in &conflicts {
                ui.label(format!("   {} dijadwalkan {} · {}", c.0, c.1, c.2));
            }
        }
        ui.add_space(10.0);
        egui::Frame::group(ui.style()).show(ui, |ui| {
            ui.label(RichText::new("Tandai Ketersediaan").strong());
            ui.horizontal_wrapped(|ui| {
                let all: Vec<(String, String)> = self
                    .s
                    .sorted_categories()
                    .into_iter()
                    .filter(|c| c.code.is_none() || c.code.as_deref() == Some("castMember") || c.code.as_deref() == Some("location"))
                    .flat_map(|c| self.s.elements_of(&c.id).into_iter().map(|e| (e.id.clone(), e.name.clone())).collect::<Vec<_>>())
                    .collect();
                let cur = self.s.elem_name(&self.rf_element);
                let _ = egui::ComboBox::from_id_salt("rf_el").selected_text(if cur.is_empty() { "elemen…".into() } else { cur }).width(200.0).show_ui(ui, |ui| {
                    for (id, name) in &all {
                        ui.selectable_value(&mut self.rf_element, id.clone(), name);
                    }
                }).response.on_hover_text("Elemen");
                let _ = egui::ComboBox::from_id_salt("rf_kind").selected_text(event_label(&self.rf_kind)).show_ui(ui, |ui| {
                    for k in ["unavailable", "travel", "fitting", "rehearsal", "none"] {
                        ui.selectable_value(&mut self.rf_kind, k.to_string(), event_label(k));
                    }
                }).response.on_hover_text("Jenis ketersediaan");
                ui.label("Dari");
                ui.add(egui::TextEdit::singleline(&mut self.rf_from).hint_text("YYYY-MM-DD").desired_width(95.0));
                ui.label("Sampai");
                ui.add(egui::TextEdit::singleline(&mut self.rf_to).hint_text("sama").desired_width(95.0));
                ui.add(egui::TextEdit::singleline(&mut self.rf_note).hint_text("catatan").desired_width(220.0));
                if ui.button("Tambah").clicked() {
                    match (parse_ymd(&self.rf_from), self.rf_element.is_empty()) {
                        (Some(a), false) => {
                            let b = parse_ymd(&self.rf_to).unwrap_or(a).max(a);
                            let id = new_id();
                            self.s.contents.redflag.insert(
                                id.clone(),
                                RedFlag { id, note: std::mem::take(&mut self.rf_note), start_date: fmt_ymd(a), end_date: fmt_ymd(b), element_id: self.rf_element.clone(), flag_type: self.rf_kind.clone(), color: "#661C15".into() },
                            );
                            self.mark();
                        }
                        _ => self.status = "Pilih elemen dan tanggal, misalnya 2027-03-08.".into(),
                    }
                }
            });
        });
    }

    // ---------------- reports ----------------

    fn reports(&mut self, ui: &mut egui::Ui) {
        egui::Panel::left("rep_list").default_size(220.0).show(ui, |ui| {
            ui.add_space(4.0);
            ui.label(RichText::new("LAPORAN").strong().size(12.0));
            for r in Report::ALL {
                if ui.selectable_label(self.report == r, r.title()).clicked() {
                    self.report = r;
                }
            }
            if self.report == Report::Dood {
                ui.separator();
                ui.label("Kategori:");
                let cats: Vec<(String, String)> = self.s.sorted_categories().into_iter().map(|c| (c.id.clone(), c.name.clone())).collect();
                let cur = cats.iter().find(|c| c.0 == self.dood_cat).map(|c| c.1.clone()).unwrap_or_default();
                let _ = egui::ComboBox::from_id_salt("rep_cat").selected_text(cur).show_ui(ui, |ui| {
                    for (id, name) in &cats {
                        ui.selectable_value(&mut self.dood_cat, id.clone(), name);
                    }
                }).response.on_hover_text("Kategori laporan");
            }
        });
        egui::CentralPanel::default().show(ui, |ui| {
            let mi = self.main_seg_index();
            let Some(board) = self.cur_board().cloned() else { return };
            let Some(seg) = board.segments.get(mi).cloned() else { return };
            let text = reports::build(self.report, &self.s, &board, &seg, &self.dood_cat);
            ui.horizontal_wrapped(|ui| {
                ui.heading(self.report.title());
                let ext = if self.report.is_csv() { "csv" } else { "txt" };
                if ui.button(format!("Ekspor .{ext}…")).clicked() {
                    if let Some(p) = rfd::FileDialog::new().add_filter(ext, &[ext]).set_file_name(format!("{}.{ext}", self.report.title())).save_file() {
                        self.status = match std::fs::write(&p, &text) {
                            Ok(_) => format!("Diekspor: {}", p.display()),
                            Err(e) => format!("Gagal mengekspor: {e}"),
                        };
                    }
                }
                if ui.button("Salin").clicked() {
                    ui.copy_text(text.clone());
                    self.status = "Laporan disalin.".into();
                }
                let export = ui.button("Ekspor PDF…").clicked();
                let print = ui.button("Cetak…").clicked();
                if export || print {
                    if self.report == Report::Breakdown {
                        self.breakdown_export(print);
                        return;
                    }
                    let bytes = crate::pdf::report(self.report, &self.s, &board, &seg, &self.dood_cat);
                    let name = format!("{} - {}", self.s.name, self.report.title());
                    self.deliver_pdf(bytes, &name, print);
                }
            });
            egui::ScrollArea::both().auto_shrink([false, false]).show(ui, |ui| {
                egui::Frame::new().fill(Color32::WHITE).inner_margin(12).stroke(Stroke::new(1.0, Color32::from_gray(210))).show(ui, |ui| {
                    ui.add(egui::Label::new(RichText::new(text).monospace().size(12.5)).extend());
                });
            });
        });
    }

    // ---------------- dialogs ----------------

    fn dialogs(&mut self, ctx: &egui::Context) {
        if let Some(mut dlg) = self.auto.take() {
            let mut open = true;
            let mut apply: Option<(AutoBreak, i64)> = None;
            egui::Window::new("Bagi Hari Otomatis").collapsible(false).resizable(false).open(&mut open).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.radio_value(&mut dlg.mode, AutoBreak::Pages, "Per halaman");
                    ui.radio_value(&mut dlg.mode, AutoBreak::ShootTime, "Per durasi syuting");
                    ui.radio_value(&mut dlg.mode, AutoBreak::ScreenTime, "Per durasi layar");
                });
                ui.add_space(4.0);
                match dlg.mode {
                    AutoBreak::Pages => {
                        ui.horizontal(|ui| {
                            ui.label("Halaman per hari");
                            ui.add(egui::TextEdit::singleline(&mut dlg.pages).desired_width(40.0)).on_hover_text("Halaman per hari");
                            ui.label("and");
                            ui.add(egui::TextEdit::singleline(&mut dlg.eighths).desired_width(30.0)).on_hover_text("Seperdelapan halaman");
                            ui.label("/8");
                        });
                    }
                    AutoBreak::ShootTime | AutoBreak::ScreenTime => {
                        ui.horizontal(|ui| {
                            ui.label(if dlg.mode == AutoBreak::ShootTime { "Jam per hari" } else { "Menit layar per hari" });
                            ui.add(egui::TextEdit::singleline(&mut dlg.hours).desired_width(40.0)).on_hover_text("Jam per hari");
                            ui.label(if dlg.mode == AutoBreak::ShootTime { "minutes" } else { "seconds" });
                            ui.add(egui::TextEdit::singleline(&mut dlg.minutes).desired_width(40.0)).on_hover_text("Menit per hari");
                        });
                    }
                }
                ui.label(RichText::new("Semua batas hari di papan ini akan diganti.").small().color(MUTED));
                if ui.button("Terapkan").clicked() {
                    let num = |s: &str| s.trim().parse::<i64>().unwrap_or(0).max(0);
                    let limit = match dlg.mode {
                        AutoBreak::Pages => 8 * num(&dlg.pages) + num(&dlg.eighths),
                        AutoBreak::ShootTime | AutoBreak::ScreenTime => 60 * num(&dlg.hours) + num(&dlg.minutes),
                    };
                    apply = Some((dlg.mode, limit));
                }
            });
            if let Some((m, l)) = apply {
                if l > 0 {
                    self.apply_auto(m, l);
                } else {
                    self.status = "Isi jumlah per hari dulu.".into();
                    self.auto = Some(dlg);
                }
            } else if open {
                self.auto = Some(dlg);
            }
        }
        if let Some((id, mut text, mut h, mut m)) = self.banner_edit.take() {
            let mut open = true;
            let mut done = false;
            egui::Window::new("Banner").collapsible(false).resizable(false).open(&mut open).show(ctx, |ui| {
                ui.add(egui::TextEdit::singleline(&mut text).desired_width(320.0)).on_hover_text("Teks banner");
                ui.horizontal(|ui| {
                    ui.label("Tambah durasi:");
                    ui.add(egui::TextEdit::singleline(&mut h).desired_width(30.0)).on_hover_text("Estimasi jam");
                    ui.label("h");
                    ui.add(egui::TextEdit::singleline(&mut m).desired_width(30.0)).on_hover_text("Estimasi menit");
                    ui.label("m");
                });
                if ui.button("Simpan").clicked() {
                    done = true;
                }
            });
            if done {
                let (hh, mm) = (h.trim().parse().unwrap_or(0), m.trim().parse().unwrap_or(0));
                if let Some(seg) = self.cur_seg_mut() {
                    if let Some(st) = seg.strips.iter_mut().find(|s| s.id == id) {
                        st.text = text.clone();
                        st.est_hours = hh;
                        st.est_minutes = mm;
                    }
                }
                self.mark();
            } else if open {
                self.banner_edit = Some((id, text, h, m));
            }
        }
        if let Some(ids) = self.confirm_delete.clone() {
            let mut close = false;
            egui::Window::new("Hapus strip dan scene terpilih?").collapsible(false).resizable(false).show(ctx, |ui| {
                ui.label("Scene ini terhapus dari semua papan di proyek ini.");
                ui.horizontal(|ui| {
                    if ui.button(RichText::new("Hapus").color(Color32::from_rgb(0xB6, 0x27, 0x14))).clicked() {
                        self.delete_strips(&ids);
                        close = true;
                    }
                    if ui.button("Batal").clicked() {
                        close = true;
                    }
                });
            });
            if close {
                self.confirm_delete = None;
            }
        }
        if self.show_info {
            let mut open = true;
            egui::Window::new("Info Produksi").collapsible(false).open(&mut open).default_height(560.0).show(ctx, |ui| {
                let mut changed = false;
                egui::ScrollArea::vertical().max_height(ctx.content_rect().height() - 140.0).show(ui, |ui| {
                egui::Grid::new("meta").num_columns(2).spacing([12.0, 6.0]).show(ui, |ui| {
                    ui.label("Judul produksi");
                    changed |= ui.add(egui::TextEdit::singleline(&mut self.s.name).desired_width(300.0)).on_hover_text("Nama proyek").changed();
                    ui.end_row();
                    let m = &mut self.s.contents.meta;
                    for (label, field) in [
                        ("Production house", &mut m.company),
                        ("No. produksi", &mut m.prod_number),
                        ("Draf dan tanggal naskah", &mut m.script_draft),
                        ("Penyusun breakdown", &mut m.breakdown_by),
                        ("Producer", &mut m.producer),
                        ("Director", &mut m.director),
                        ("DOP", &mut m.dop),
                        ("1st AD", &mut m.first_ad),
                        ("2nd AD", &mut m.second_ad),
                        ("Script supervisor", &mut m.script_supervisor),
                        ("Art director", &mut m.art_director),
                        ("Sound", &mut m.sound),
                        ("Basecamp", &mut m.basecamp),
                        ("Parkir kru", &mut m.crew_parking),
                        ("Kantor produksi", &mut m.production_office),
                        ("RS terdekat", &mut m.hospital),
                        ("Alamat RS", &mut m.hospital_address),
                        ("Nomor darurat", &mut m.emergency),
                        ("Kanal HT", &mut m.walkie),
                        ("Katering", &mut m.catering),
                        ("Cuaca umum", &mut m.weather),
                        ("Catatan produksi", &mut m.note),
                    ] {
                        ui.label(label);
                        changed |= ui.add(egui::TextEdit::singleline(field).desired_width(300.0)).on_hover_text(label).changed();
                        ui.end_row();
                    }
                });
                ui.add_space(10.0);
                ui.label(RichText::new("DAFTAR KRU DI CALL SHEET").size(11.0).strong().color(MUTED));
                ui.label(RichText::new("Jam call kosong = ikut crew call. Isi \"-1:00\" untuk satu jam lebih awal, atau jam pasti seperti \"04:30\".").size(11.0).color(MUTED));
                let contacts = &mut self.s.contents.meta.contacts;
                let mut remove = None;
                egui::Grid::new("contacts").num_columns(6).spacing([6.0, 4.0]).show(ui, |ui| {
                    for (i, c) in contacts.iter_mut().enumerate() {
                        let n = i + 1;
                        changed |= ui.add(egui::TextEdit::singleline(&mut c.dept).desired_width(100.0).hint_text("Departemen")).on_hover_text(format!("Departemen kontak {n}")).changed();
                        changed |= ui.add(egui::TextEdit::singleline(&mut c.role).desired_width(130.0).hint_text("Jabatan")).on_hover_text(format!("Jabatan kontak {n}")).changed();
                        changed |= ui.add(egui::TextEdit::singleline(&mut c.name).desired_width(130.0).hint_text("Nama")).on_hover_text(format!("Nama kontak {n}")).changed();
                        changed |= ui.add(egui::TextEdit::singleline(&mut c.phone).desired_width(110.0).hint_text("No. HP")).on_hover_text(format!("Nomor HP kontak {n}")).changed();
                        changed |= ui.add(egui::TextEdit::singleline(&mut c.call).desired_width(50.0).hint_text("Call")).on_hover_text(format!("Jam call kontak {n}")).changed();
                        if ui.button("Hapus").on_hover_text(format!("Hapus kontak {n}")).clicked() {
                            remove = Some(i);
                        }
                        ui.end_row();
                    }
                });
                if let Some(i) = remove {
                    contacts.remove(i);
                    changed = true;
                }
                if ui.button("Tambah kontak").clicked() {
                    contacts.push(crate::model::Contact::default());
                    changed = true;
                }
                });
                if changed {
                    self.changed = true;
                    self.dirty = true;
                }
                let sheets = self.s.breakdown().map(|b| b.sheets.len()).unwrap_or(0);
                ui.label(RichText::new(format!("{} breakdown sheets, {} elements, {} boards, {} takes", sheets, self.s.contents.element.len(), self.s.contents.stripboard.len(), self.s.contents.takes.len())).color(MUTED));
                if let Some(r) = &self.s.import_report {
                    ui.strong(format!("Saat diimpor · {}", r.source_name));
                    for line in &r.summary { ui.label(line); }
                    ui.small(format!("ID sumber · {}", r.source_id));
                }
                if let Some(p) = &self.path {
                    ui.label(format!("File: {}", p.display()));
                }
            });
            self.show_info = open;
        }
    }

    fn shortcuts(&mut self, ctx: &egui::Context) {
        if self.search.is_some() { return; }
        if ctx.input_mut(|i| i.consume_key(egui::Modifiers::COMMAND, egui::Key::K)) {
            self.search = Some(workspace::Search::default());
            return;
        }
        let (save, open, new, undo, redo, del) = ctx.input(|i| {
            let c = i.modifiers.command;
            (
                c && i.key_pressed(egui::Key::S),
                c && i.key_pressed(egui::Key::O),
                c && i.key_pressed(egui::Key::N),
                c && !i.modifiers.shift && i.key_pressed(egui::Key::Z),
                c && i.modifiers.shift && i.key_pressed(egui::Key::Z),
                i.key_pressed(egui::Key::Delete),
            )
        });
        let typing = ctx.egui_wants_keyboard_input();
        if save {
            self.save(false);
        }
        if open {
            self.request_project(ProjectAction::Open);
        }
        if new {
            self.request_project(ProjectAction::New);
        }
        if undo && !typing {
            self.undo();
        }
        if redo && !typing {
            self.redo();
        }
        if del && !typing && self.tab == Tab::Stripboard && !self.selected.is_empty() {
            self.ask_delete_selected();
        }
    }

    fn handle_screenshot(&mut self, ctx: &egui::Context) {
        let Some(path) = self.shot_path.clone() else { return };
        self.frame += 1;
        ctx.request_repaint();
        if self.shot_done.load(Ordering::SeqCst) {
            ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            return;
        }
        if self.frame >= 120 && !self.shot_requested {
            self.shot_requested = true;
            let done = self.shot_done.clone();
            let c2 = ctx.clone();
            ctx.request_screenshot(move |img| {
                let [w, h] = img.size;
                let mut buf = Vec::with_capacity(w * h * 4);
                for px in &img.pixels {
                    buf.extend_from_slice(&px.to_srgba_unmultiplied());
                }
                if let Some(parent) = path.parent() {
                    let _ = std::fs::create_dir_all(parent);
                }
                if let Err(e) = image::save_buffer(&path, &buf, w as u32, h as u32, image::ColorType::Rgba8) {
                    eprintln!("could not save screenshot: {e}");
                }
                done.store(true, Ordering::SeqCst);
                c2.request_repaint();
            });
        }
        if self.frame > 600 {
            ctx.send_viewport_cmd(egui::ViewportCommand::Close);
        }
    }
}

impl eframe::App for SchedulerApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        if self.review.is_none() && self.recovery.is_none() && self.pending.is_none() && self.export.is_none() { self.shortcuts(&ctx); }
        self.top_bar(ui);
        self.status_bar(ui);
        egui::CentralPanel::default().frame(egui::Frame::central_panel(ui.style()).fill(PANEL_BG)).show(ui, |ui| match self.tab {
            Tab::CallSheet => self.call_sheet(ui),
            Tab::Continuity => self.continuity(ui),
            Tab::Breakdown => self.breakdown(ui),
            Tab::Stripboard => self.stripboard(ui),
            Tab::Calendar => self.calendar(ui),
            Tab::Dood => self.dood(ui),
            Tab::Elements => self.elements(ui),
            Tab::RedFlags => {
                egui::ScrollArea::vertical().auto_shrink([false, false]).show(ui, |ui| self.red_flags(ui));
            }
            Tab::Reports => self.reports(ui),
        });
        self.dialogs(&ctx);
        self.project_dialog(&ctx);
        self.export_dialog(&ctx);
        self.recovery_dialog(&ctx);
        self.review_dialog(&ctx);
        self.search_dialog(&ctx);

        // undo bookkeeping: keep one snapshot per change
        if self.changed {
            self.queue_draft();
            self.changed = false;
            let prev = std::mem::replace(&mut self.snapshot, self.s.clone());
            self.undo.push(prev);
            if self.undo.len() > 200 {
                self.undo.remove(0);
            }
            self.redo.clear();
        }
        self.tick_draft(&ctx);
        let title = format!("{}{} · HongScript", self.s.name, if self.dirty { " (belum disimpan)" } else { "" });
        // sending a viewport command requests a repaint, so only send when the title changes
        if title != self.last_title {
            ctx.send_viewport_cmd(egui::ViewportCommand::Title(title.clone()));
            self.last_title = title;
        }
        self.handle_screenshot(&ctx);
    }
}

fn event_label(kind: &str) -> &'static str {
    match kind {
        "travel" => "Perjalanan",
        "fitting" => "Fitting",
        "rehearsal" => "Latihan",
        "unavailable" => "Tidak bisa",
        "cameratest" => "Tes kamera",
        "holiday" => "Libur",
        _ => "Catatan",
    }
}

pub(crate) fn load_file(p: &std::path::Path) -> Result<Schedule, String> {
    if p.extension().is_some_and(|e| e.eq_ignore_ascii_case("csv")) {
        let text = std::fs::read_to_string(p).map_err(|e| format!("Gagal membuka {}: {e}", p.display()))?;
        let takes = crate::davinci::parse(&text);
        if takes.is_empty() {
            return Err("CSV ini tidak berisi take DaVinci Resolve.".into());
        }
        let stem = p.file_stem().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        let name = stem.trim_start_matches("DaVinci_Resolve_").trim_end_matches("_Takes").replace('_', " ");
        return Ok(sample::from_davinci(name.trim(), takes));
    }
    project::load_project(p)
}

/// Column layout: (title, x offset, width).
fn strip_columns(width: f32) -> Vec<(&'static str, f32, f32)> {
    let fixed = [("Hari", 58.0), ("Scene", 56.0), ("I/E", 58.0), ("Set", 230.0), ("D/N", 70.0), ("Hal", 58.0), ("Cast", 150.0)];
    let est = 64.0;
    let mut x = 0.0;
    let mut v = vec![];
    for (n, w) in fixed {
        v.push((n, x, w));
        x += w;
    }
    let syn = (width - x - est).max(80.0);
    v.push(("Sinopsis", x, syn));
    x += syn;
    v.push(("Est.", x, est));
    v
}

/// Day-break title: custom text upper-cased,
/// else END OF DAY; " #n" is added outside the boneyard.
fn day_break_title(strip: &Strip, info: &StripInfo, boneyard: bool) -> String {
    let base = if strip.text.trim().is_empty() { "AKHIR HARI".to_string() } else { strip.text.to_uppercase() };
    if boneyard { base } else { format!("{} #{}", base, info.shoot_day.unwrap_or(0)) }
}

#[allow(clippy::too_many_arguments)]
fn draw_strip(p: &egui::Painter, r: Rect, strip: &Strip, info: &StripInfo, sheets: &HashMap<&str, &Sheet>, s: &Schedule, cols: &[(&str, f32, f32)], boneyard: bool) {
    if strip.is_day() {
        p.rect_filled(r, 0.0, DAY_BG);
        let mut parts = vec![day_break_title(strip, info, boneyard)];
        if let Some(d) = info.date {
            parts.push(tgl(d, Tgl::Sedang));
        }
        parts.push(format!("Total {} hal", fmt_total_pages(info.day_eighths)));
        let x = r.left() + 10.0;
        p.text(Pos2::new(x, r.center().y), Align2::LEFT_CENTER, parts.join("   ·   "), FontId::proportional(13.0), Color32::WHITE);
        p.text(Pos2::new(r.right() - 10.0, r.center().y), Align2::RIGHT_CENTER, format!("ESTIMASI {}", fmt_hm(info.day_minutes)), FontId::proportional(13.0), Color32::WHITE);
        return;
    }
    if strip.is_banner() {
        p.rect_filled(r, 0.0, BANNER_BG);
        p.text(r.center(), Align2::CENTER_CENTER, &strip.text, FontId::proportional(13.0), Color32::WHITE);
        let t = strip.est_hours * 60 + strip.est_minutes;
        if t > 0 {
            p.text(Pos2::new(r.right() - 10.0, r.center().y), Align2::RIGHT_CENTER, fmt_hm(t), FontId::proportional(12.0), Color32::WHITE);
        }
        return;
    }
    let Some(sh) = sheets.get(strip.sheet.as_str()) else {
        p.rect_filled(r, 0.0, Color32::from_gray(200));
        return;
    };
    let (fg, bg) = s.strip_colors(sh);
    p.rect_filled(r, 0.0, hex(&bg));
    p.line_segment([r.left_bottom(), r.right_bottom()], Stroke::new(1.0, Color32::from_rgba_unmultiplied(0, 0, 0, 60)));
    let fgc = hex(&fg);
    let vals = [
        info.shoot_day.map(|n| format!("{n}")).unwrap_or_default(),
        sh.scenes.clone(),
        s.elem_name(&sh.int_ext).to_uppercase(),
        s.elem_name(&sh.set),
        s.elem_name(&sh.day_night).to_uppercase(),
        fmt_eighths(sh.eighths),
        s.cast_ids(sh),
        sh.synopsis.clone(),
        fmt_hm(sh.est_minutes_total()),
    ];
    for ((_, x, w), v) in cols.iter().zip(vals.iter()) {
        let clip = Rect::from_min_size(Pos2::new(r.left() + x, r.top()), Vec2::new(*w - 4.0, r.height()));
        p.with_clip_rect(clip.intersect(p.clip_rect())).text(Pos2::new(clip.left() + 4.0, r.center().y), Align2::LEFT_CENTER, v, FontId::proportional(12.5), fgc);
        p.line_segment([Pos2::new(r.left() + x, r.top()), Pos2::new(r.left() + x, r.bottom())], Stroke::new(1.0, Color32::from_rgba_unmultiplied(0, 0, 0, 25)));
    }
}

/// Paints one line of text, cut with an ellipsis so it never runs past `max_w`.
fn paint_line(p: &egui::Painter, left_center: Pos2, text: &str, size: f32, color: Color32, max_w: f32) {
    let mut job = egui::text::LayoutJob::single_section(text.to_string(), egui::TextFormat::simple(FontId::proportional(size), color));
    job.wrap = egui::text::TextWrapping::truncate_at_width(max_w.max(10.0));
    let g = p.layout_job(job);
    let h = g.size().y;
    p.galley(Pos2::new(left_center.x, left_center.y - h / 2.0), g, color);
}

#[cfg(test)]
#[path = "ui_test.rs"]
mod ui_test;
