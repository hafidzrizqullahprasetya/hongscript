use super::*;

fn preference_path() -> Option<PathBuf> {
    if cfg!(test) {
        return None;
    }
    let root = if cfg!(windows) {
        PathBuf::from(std::env::var_os("APPDATA")?)
    } else if cfg!(target_os = "macos") {
        PathBuf::from(std::env::var_os("HOME")?).join("Library/Application Support")
    } else {
        std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .or_else(|| std::env::var_os("HOME").map(|p| PathBuf::from(p).join(".config")))?
    };
    Some(root.join("hongscript").join("appearance"))
}

pub(super) fn modern_default() -> bool {
    preference_path()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .as_deref()
        != Some("classic")
}

impl SchedulerApp {
    pub(super) fn preset(&mut self, ui: &mut egui::Ui) {
        // Explicit layout keeps the same order even inside the right-aligned header.
        let before = self.modern;
        ui.allocate_ui_with_layout(
            Vec2::new(158., 34.),
            egui::Layout::left_to_right(egui::Align::Center),
            |ui| {
                egui::Frame::new()
                    .fill(PANEL_BG)
                    .corner_radius(9)
                    .inner_margin(3)
                    .show(ui, |ui| {
                        ui.spacing_mut().item_spacing.x = 1.;
                        for (value, label) in [(false, "Classic"), (true, "Modern")] {
                            let active = self.modern == value;
                            let text = RichText::new(label)
                                .color(if active { Color32::WHITE } else { INK })
                                .size(13.);
                            let button = egui::Button::new(text)
                                .selected(active)
                                .stroke(Stroke::NONE)
                                .fill(if active { HEADER_BG } else { PANEL_BG })
                                .corner_radius(7);
                            if ui.add_sized([74., 28.], button).clicked() {
                                self.modern = value;
                            }
                        }
                    });
            },
        );
        if self.modern != before {
            if let Some(p) = preference_path() {
                let bytes = if self.modern {
                    b"modern".as_slice()
                } else {
                    b"classic".as_slice()
                };
                if let Err(e) = std::fs::create_dir_all(p.parent().unwrap())
                    .and_then(|_| project::publish(&p, bytes, false))
                {
                    self.status = format!("Tampilan berlaku untuk sesi ini. {e}");
                }
            }
        }
    }

    pub(super) fn scene_banner(&self, ui: &mut egui::Ui, sh: &Sheet) {
        let (fg, bg) = self.s.strip_colors(sh);
        let (r, _) = ui.allocate_exact_size(
            Vec2::new(ui.available_width(), if self.modern { 66. } else { 42. }),
            Sense::hover(),
        );
        let p = ui.painter();
        let ie = self.s.elem_name(&sh.int_ext).to_uppercase();
        let time = self.s.elem_name(&sh.day_night).to_uppercase();
        let set = self.s.elem_name(&sh.set);
        let pages = fmt_eighths(sh.eighths);
        let est = fmt_hm(sh.est_minutes_total());
        let episode = self.s.elem_name(&sh.sequence);
        if self.modern {
            let mut m = egui::Mesh::default();
            for (point, color) in [
                (r.left_top(), "#281820"),
                (r.right_top(), "#8F1729"),
                (r.left_bottom(), "#1B1921"),
                (r.right_bottom(), "#B72932"),
            ] {
                m.colored_vertex(point, hex(color));
            }
            m.add_triangle(0, 1, 2);
            m.add_triangle(2, 1, 3);
            p.add(m);
            let left = r.left() + 16.;
            let white = Color32::WHITE;
            paint_line(
                p,
                Pos2::new(left, r.top() + 18.),
                &format!(
                    "{episode}    /    Scene {}    ·    {ie}    ·    {time}",
                    sh.scenes
                ),
                12.5,
                hex("#F9DADC"),
                r.width() - 165.,
            );
            paint_line(
                p,
                Pos2::new(left, r.top() + 43.),
                &set,
                18.,
                white,
                r.width() - 165.,
            );
            for (y, text) in [
                (18., format!("{pages} halaman")),
                (42., format!("Estimasi {est}")),
            ] {
                p.text(
                    Pos2::new(r.right() - 16., r.top() + y),
                    Align2::RIGHT_CENTER,
                    text,
                    FontId::proportional(13.),
                    white,
                );
            }
        } else if r.width() < 575. {
            p.rect_filled(r, 3., hex(&bg));
            paint_line(
                p,
                Pos2::new(r.left() + 10., r.top() + 12.),
                &format!(
                    "{episode}   /   SCENE {}   ·   {ie}   ·   {time}",
                    sh.scenes
                ),
                12.,
                hex(&fg),
                r.width() - 20.,
            );
            paint_line(
                p,
                Pos2::new(r.left() + 10., r.top() + 29.),
                &set,
                13.,
                hex(&fg),
                r.width() - 158.,
            );
            p.text(
                Pos2::new(r.right() - 10., r.top() + 29.),
                Align2::RIGHT_CENTER,
                format!("{pages} hal   Est {est}"),
                FontId::proportional(12.),
                hex(&fg),
            );
        } else {
            p.rect_filled(r, 3., hex(&bg));
            p.rect_stroke(
                r,
                3.,
                Stroke::new(1., Color32::from_gray(170)),
                StrokeKind::Inside,
            );
            paint_line(
                p,
                Pos2::new(r.left() + 10., r.center().y),
                &format!("{episode}   /   SCENE {}   {ie} {set} - {time}", sh.scenes),
                15.,
                hex(&fg),
                r.width() - 187.,
            );
            p.text(
                Pos2::new(r.right() - 10., r.center().y),
                Align2::RIGHT_CENTER,
                format!("{pages} hal   Est {est}"),
                FontId::proportional(13.),
                hex(&fg),
            );
        }
    }
}

#[derive(Default)]
pub(super) struct Search {
    query: String,
    index: usize,
    focused: bool,
}

#[derive(Clone)]
enum Destination {
    Page(Tab),
    Reserve,
    DayBreak,
    Scene(String),
}
pub(super) fn scene_match(s: &Schedule, sh: &Sheet, query: &str) -> bool {
    if query.is_empty() {
        return true;
    }
    let ep = s.elem_name(&sh.sequence);
    let mut text = format!(
        "scene {} {} ep {} {} {}",
        sh.scenes,
        ep,
        review::episode(&ep),
        s.elem_name(&sh.set),
        sh.synopsis
    );
    for id in sh.elements.keys() {
        text.push(' ');
        text.push_str(&s.elem_name(id));
    }
    let text = text.to_lowercase();
    query.split_whitespace().all(|term| text.contains(term))
}

fn results(s: &Schedule, query: &str) -> Vec<(String, Destination)> {
    let mut rows = vec![];
    use Destination::*;
    let q = query.trim().to_lowercase();
    for (label, action) in [
        (
            "Breakdown Naskah   ·   Breakdown Sheet",
            Page(Tab::Breakdown),
        ),
        ("Papan Jadwal   ·   Stripboard", Page(Tab::Stripboard)),
        ("Tutup Hari   ·   Day Break", DayBreak),
        ("Cadangan   ·   Boneyard", Reserve),
        (
            "Rekap Hari Kerja   ·   Day Out of Days / DOOD",
            Page(Tab::Dood),
        ),
        ("Bank Elemen   ·   Element Manager", Page(Tab::Elements)),
        ("Ketersediaan   ·   Red Flags", Page(Tab::RedFlags)),
        ("Laporan   ·   Reports", Page(Tab::Reports)),
        ("Kalender Syuting   ·   Calendar", Page(Tab::Calendar)),
        ("Call Sheet   ·   Lembar panggilan", Page(Tab::CallSheet)),
        ("Log Take & DIT   ·   Continuity", Page(Tab::Continuity)),
    ] {
        if label.to_lowercase().contains(&q) {
            rows.push((label.to_string(), action));
        }
    }
    for sh in s.breakdown().into_iter().flat_map(|b| &b.sheets) {
        if scene_match(s, sh, &q) {
            let label = format!(
                "Scene {}    /    {}    ·    {}",
                sh.scenes,
                s.elem_name(&sh.sequence),
                s.elem_name(&sh.set)
            );
            let row = (label, Scene(sh.id.clone()));
            if sh.scenes.eq_ignore_ascii_case(&q) {
                rows.insert(0, row);
            } else {
                rows.push(row);
            }
        }
    }
    rows
}

pub(super) const MOD: &str = if cfg!(target_os = "macos") {
    "Cmd"
} else {
    "Ctrl"
};

impl SchedulerApp {
    pub(super) fn search_dialog(&mut self, ctx: &egui::Context) {
        let Some(search) = self.search.as_mut() else {
            return;
        };
        let mut chosen = None;
        let modal = egui::Modal::new(egui::Id::unique("commands")).show(ctx, |ui| {
            ui.set_width(530.);
            ui.heading("Cari perintah atau scene");
            let (up, down, enter) = ui.input_mut(|i| {
                let mut key = |k| i.consume_key(egui::Modifiers::NONE, k);
                (
                    key(egui::Key::ArrowUp),
                    key(egui::Key::ArrowDown),
                    key(egui::Key::Enter),
                )
            });
            let input = ui.add(
                egui::TextEdit::singleline(&mut search.query)
                    .desired_width(f32::INFINITY)
                    .hint_text("Nomor, episode, set, pemain atau istilah Movie Magic"),
            );
            input.widget_info(|| {
                egui::WidgetInfo::labeled(egui::Role::TextInput, true, "Cari perintah atau scene")
            });
            if !search.focused {
                input.request_focus();
                search.focused = true;
            }
            if input.changed() {
                search.index = 0;
            }
            let rows = results(&self.s, &search.query);
            if up {
                search.index = search.index.saturating_sub(1);
            }
            if down {
                search.index += 1;
            }
            search.index = search.index.min(rows.len().saturating_sub(1));
            ui.separator();
            egui::ScrollArea::vertical()
                .max_height(275.)
                .show(ui, |ui| {
                    if rows.is_empty() {
                        ui.label("Tidak ada hasil. Coba nomor scene atau nama set.");
                    }
                    for (i, (label, action)) in rows.iter().enumerate() {
                        let active = i == search.index;
                        let text =
                            RichText::new(label).color(if active { Color32::WHITE } else { INK });
                        let r = ui.add_sized(
                            [ui.available_width(), 29.],
                            egui::Button::new(text)
                                .selected(active)
                                .fill(if active { HEADER_BG } else { Color32::WHITE })
                                .stroke(Stroke::NONE)
                                .shortcut_text(""),
                        );
                        if active && (up || down || input.changed()) {
                            r.scroll_to_me(None);
                        }
                        if r.clicked() || (enter && active) {
                            chosen = Some(action.clone());
                        }
                    }
                });
            ui.separator();
            ui.small("Panah atas/bawah memilih    ·    Enter membuka    ·    Esc menutup");
            ui.small(format!(
                "{MOD}+K Cari     {MOD}+S Simpan     {MOD}+O Buka     {MOD}+Z Urungkan"
            ));
        });
        if modal.should_close() || chosen.is_some() {
            self.search = None;
        }
        if let Some(action) = chosen {
            self.navigate(action);
        }
    }

    fn navigate(&mut self, action: Destination) {
        match action {
            Destination::Page(t) => self.tab = t,
            Destination::Scene(id) => {
                if let Some(sh) = self.s.sheet(&id) {
                    if !scene_match(&self.s, sh, &self.sheet_filter.to_lowercase()) {
                        self.sheet_filter.clear();
                    }
                    self.status = format!(
                        "{}   /   Scene {}   ·   {}",
                        self.s.elem_name(&sh.sequence),
                        sh.scenes,
                        self.s.elem_name(&sh.set)
                    );
                    self.sheet = Some(id);
                    self.tab = Tab::Breakdown;
                    self.reveal_scene = true;
                }
            }
            Destination::Reserve | Destination::DayBreak => {
                let reserve = matches!(action, Destination::Reserve);
                self.tab = Tab::Stripboard;
                self.seg = self
                    .cur_board()
                    .and_then(|b| b.segments.iter().position(|g| g.is_boneyard() == reserve))
                    .unwrap_or(0);
                self.selected.clear();
                self.anchor = None;
                if reserve {
                    self.status = "Cadangan · Strip di sini belum dijadwalkan.".into();
                } else {
                    self.reveal_break = self
                        .cur_seg()
                        .and_then(|g| g.strips.iter().position(Strip::is_day));
                    if let Some(i) = self.reveal_break {
                        self.selected.insert(i);
                    }
                    self.status="Tutup Hari · Pilih strip terakhir lalu tekan Tutup Hari untuk menyisipkan batas.".into();
                }
            }
        }
    }
}
