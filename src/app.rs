//! The HongScript window: menus, toolbar, navigator, views and dialogs.

use crate::editor::{EditorState, Pos};
use crate::i18n::{element_label, tr, Lang};
use crate::layout::{self, Layout};
use crate::model::{self, color_to_fd, Document, Para, ScriptNote, StyleKey};
use crate::template::{self, Kind};
use crate::xml::{Element, Node};
use eframe::egui::{self, Color32, RichText, Vec2};
use std::path::PathBuf;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum View {
    Script,
    Cards,
    Beats,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum NavTab {
    Scenes,
    Characters,
    Locations,
    Notes,
    Tags,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Report {
    Scenes,
    Characters,
    Locations,
    Stats,
    Notes,
    Tags,
    Cast,
}

#[derive(Clone)]
pub struct Theme {
    pub page: Color32,
    pub ink: Color32,
    pub selection: Color32,
    pub caret: Color32,
    pub desk_text: Color32,
    pub dark: bool,
}

impl Theme {
    pub fn light() -> Theme {
        Theme { page: Color32::WHITE, ink: Color32::from_rgb(20, 20, 24), selection: Color32::from_rgb(190, 215, 255), caret: Color32::from_rgb(200, 30, 60), desk_text: Color32::from_gray(90), dark: false }
    }
    pub fn dark() -> Theme {
        Theme { page: Color32::from_rgb(38, 40, 46), ink: Color32::from_rgb(230, 228, 220), selection: Color32::from_rgb(60, 90, 140), caret: Color32::from_rgb(255, 120, 140), desk_text: Color32::from_gray(170), dark: true }
    }
}

#[derive(Default)]
pub struct Dialogs {
    pub title_page: bool,
    pub page_layout: bool,
    pub mores: bool,
    pub elements: bool,
    pub elements_sel: usize,
    pub smart: bool,
    pub smart_text: [String; 6],
    pub find: bool,
    pub find_text: String,
    pub replace_text: String,
    pub find_case: bool,
    pub goto: bool,
    pub goto_text: String,
    pub goto_page: bool,
    pub report: Option<Report>,
    pub rename: bool,
    pub rename_from: String,
    pub rename_to: String,
    pub numbering: bool,
    pub number_start: String,
    pub edit_number: bool,
    pub edit_number_text: String,
    pub revisions: bool,
    pub tag: bool,
    pub tag_cat: usize,
    pub tag_label: String,
    pub prefs: bool,
    pub about: bool,
    pub shortcuts: bool,
    pub unfinished: bool,
    pub target: bool,
    pub confirm: Option<Pending>,
    pub message: Option<String>,
}

#[derive(Clone)]
pub enum Pending {
    New(Kind),
    Open,
    OpenPath(PathBuf),
    Quit,
}

#[derive(serde::Serialize, serde::Deserialize, Default, Clone)]
pub struct Config {
    pub lang_en: bool,
    pub dark: bool,
    pub recent: Vec<String>,
    pub autosave_min: u32,
    pub backup: bool,
}

pub type Snapshot = (Vec<Para>, Vec<ScriptNote>, Vec<model::DualWrap>, Pos);

pub struct App {
    pub doc: Document,
    pub layout: Layout,
    pub layout_ver: u64,
    pub doc_ver: u64,
    pub dirty: bool,
    pub path: Option<PathBuf>,
    pub ed: EditorState,
    pub undo: Vec<Snapshot>,
    pub redo: Vec<Snapshot>,
    pub lang: Lang,
    pub theme: Theme,
    pub view: View,
    pub show_nav: bool,
    pub nav_tab: NavTab,
    pub selected_note: Option<usize>,
    pub selected_beat: Option<usize>,
    pub scroll_to_para: Option<usize>,
    pub screenshot_mode: bool,
    pub shot_path: Option<PathBuf>,
    pub frames: u32,
    pub shot_requested: bool,
    pub dlg: Dialogs,
    pub status: String,
    pub config: Config,
    pub last_autosave: f64,
    pub focus_mode: bool,
    pub allow_close: bool,

}

fn config_path() -> Option<PathBuf> {
    dirs::config_dir().map(|d| d.join("hongscript").join("settings.json"))
}

impl App {
    pub fn new(cc: &eframe::CreationContext<'_>, open: Option<PathBuf>, shot: Option<PathBuf>) -> App {
        setup_fonts(&cc.egui_ctx);
        let config: Config = if shot.is_some() {
            Config::default()
        } else {
            config_path().and_then(|p| std::fs::read_to_string(p).ok()).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
        };
        let lang = if config.lang_en { Lang::En } else { Lang::Id };
        let theme = if config.dark { Theme::dark() } else { Theme::light() };
        apply_visuals(&cc.egui_ctx, &theme);
        let mut app = App {
            doc: template::new_document(Kind::Film, true),
            layout: Layout::default(),
            layout_ver: u64::MAX,
            doc_ver: 0,
            dirty: false,
            path: None,
            ed: EditorState { zoom: 1.0, ..Default::default() },
            undo: Vec::new(),
            redo: Vec::new(),
            lang,
            theme,
            view: View::Script,
            show_nav: true,
            nav_tab: NavTab::Scenes,
            selected_note: None,
            selected_beat: None,
            scroll_to_para: None,
            screenshot_mode: shot.is_some(),
            shot_path: shot,
            frames: 0,
            shot_requested: false,
            dlg: Dialogs { number_start: "1".into(), ..Default::default() },
            status: String::new(),
            config,
            last_autosave: 0.0,
            focus_mode: false,
            allow_close: false,

        };
        app.ed.has_focus = true;
        // put the caret at the end of the sample's first dialogue
        app.set_cursor(Pos { para: 6, off: 32 }, false);
        app.ed.scroll_to_cursor = false;
        if let Some(p) = open {
            app.open_path(&p);
        }
        // `--view cards|beats` (handy with --screenshot)
        let args: Vec<String> = std::env::args().collect();
        if let Some(i) = args.iter().position(|a| a == "--view") {
            match args.get(i + 1).map(|s| s.as_str()) {
                Some("cards") => app.view = View::Cards,
                Some("beats") => app.view = View::Beats,
                _ => {}
            }
        }
        app
    }

    pub fn t(&self, s: &str) -> String {
        tr(self.lang, s).to_string()
    }

    fn save_config(&self) {
        if self.screenshot_mode {
            return;
        }
        if let Some(p) = config_path() {
            let _ = std::fs::create_dir_all(p.parent().unwrap());
            let _ = std::fs::write(p, serde_json::to_string_pretty(&self.config).unwrap_or_default());
        }
    }

    fn reset_doc(&mut self, doc: Document, path: Option<PathBuf>) {
        self.doc = doc;
        self.path = path;
        self.undo.clear();
        self.redo.clear();
        self.dirty = false;
        self.doc_ver += 1;
        self.ed = EditorState { zoom: self.ed.zoom, has_focus: true, ..Default::default() };
        self.selected_note = None;
        self.selected_beat = None;
        self.view = View::Script;
    }

    // ------------------------------------------------------------- files
    pub fn open_path(&mut self, p: &PathBuf) {
        let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
        let data = match std::fs::read(p) {
            Ok(d) => d,
            Err(e) => {
                self.dlg.message = Some(format!("{}: {e}", self.t("Could not open the file")));
                return;
            }
        };
        let text = decode_text(&data);
        let result = match ext.as_str() {
            "fountain" | "txt" | "spmd" => Ok(crate::export::document_from_fountain(&text)),
            _ => Document::from_fdx(&text),
        };
        match result {
            Ok(doc) => {
                let keep = matches!(ext.as_str(), "fdx" | "fdxt");
                self.reset_doc(doc, if keep { Some(p.clone()) } else { None });
                if ext == "fdxt" {
                    // a template opens as a new untitled document
                    self.path = None;
                    self.doc.xml.root.set_attr("Template", "No");
                }
                let s = p.to_string_lossy().to_string();
                self.config.recent.retain(|r| r != &s);
                self.config.recent.insert(0, s);
                self.config.recent.truncate(10);
                self.save_config();
                self.status = format!("{} {}", self.t("Opened"), p.file_name().map(|f| f.to_string_lossy().to_string()).unwrap_or_default());
            }
            Err(e) => self.dlg.message = Some(format!("{}: {e}", self.t("Could not open the file"))),
        }
    }

    pub fn save(&mut self, save_as: bool) -> bool {
        let path = if save_as || self.path.is_none() {
            let name = self.path.as_ref().and_then(|p| p.file_name()).map(|f| f.to_string_lossy().to_string()).unwrap_or_else(|| "Naskah.fdx".into());
            match rfd::FileDialog::new().add_filter("Final Draft (.fdx)", &["fdx"]).set_file_name(&name).save_file() {
                Some(mut p) => {
                    if p.extension().is_none() {
                        p.set_extension("fdx");
                    }
                    p
                }
                None => return false,
            }
        } else {
            self.path.clone().unwrap()
        };
        self.write_fdx(&path)
    }

    pub fn write_fdx(&mut self, path: &PathBuf) -> bool {
        self.ensure_layout();
        let info = self.layout.scenes.clone();
        self.doc.refresh_scene_props(&info);
        self.doc.remember_smart_words();
        let data = self.doc.to_fdx();
        if self.config.backup && path.exists() {
            let _ = std::fs::copy(path, path.with_extension("fdx.bak"));
        }
        match std::fs::write(path, data) {
            Ok(_) => {
                self.path = Some(path.clone());
                self.dirty = false;
                self.status = format!("{} {}", self.t("Saved"), path.display());
                let s = path.to_string_lossy().to_string();
                self.config.recent.retain(|r| r != &s);
                self.config.recent.insert(0, s);
                self.config.recent.truncate(10);
                self.save_config();
                true
            }
            Err(e) => {
                self.dlg.message = Some(format!("{}: {e}", self.t("Could not save")));
                false
            }
        }
    }

    fn do_pending(&mut self, p: Pending, ctx: &egui::Context) {
        match p {
            Pending::New(k) => {
                let doc = template::new_document(k, false);
                self.reset_doc(doc, None);
            }
            Pending::Open => {
                if let Some(p) = rfd::FileDialog::new()
                    .add_filter(&self.t("Scripts"), &["fdx", "fdxt", "fountain", "txt"])
                    .add_filter("Final Draft", &["fdx", "fdxt"])
                    .add_filter("Fountain", &["fountain"])
                    .pick_file()
                {
                    self.open_path(&p);
                }
            }
            Pending::OpenPath(p) => self.open_path(&p),
            Pending::Quit => {
                self.allow_close = true;
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            }
        }
    }

    fn request(&mut self, p: Pending, ctx: &egui::Context) {
        if self.dirty {
            self.dlg.confirm = Some(p);
        } else {
            self.do_pending(p, ctx);
        }
    }

    fn export(&mut self, what: &str) {
        self.ensure_layout();
        let stem = self.path.as_ref().and_then(|p| p.file_stem()).map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "Naskah".into());
        let (filter, ext): (&str, &str) = match what {
            "pdf" => ("PDF", "pdf"),
            "fountain" => ("Fountain", "fountain"),
            _ => ("Text", "txt"),
        };
        if let Some(mut p) = rfd::FileDialog::new().add_filter(filter, &[ext]).set_file_name(format!("{stem}.{ext}")).save_file() {
            if p.extension().is_none() {
                p.set_extension(ext);
            }
            let data: Vec<u8> = match what {
                "pdf" => crate::export::to_pdf(&self.doc, &self.layout, true),
                "fountain" => crate::export::to_fountain(&self.doc).into_bytes(),
                _ => crate::export::to_text(&self.doc, &self.layout).into_bytes(),
            };
            match std::fs::write(&p, data) {
                Ok(_) => self.status = format!("{} {}", self.t("Exported"), p.display()),
                Err(e) => self.dlg.message = Some(format!("{}: {e}", self.t("Could not save"))),
            }
        }
    }

    // ------------------------------------------------------------- script commands
    fn current_scene(&self) -> Option<usize> {
        (0..=self.ed.cur.para).rev().find(|&i| self.doc.paras[i].kind() == "Scene Heading")
    }

    fn jump_to(&mut self, para: usize) {
        self.view = View::Script;
        self.set_cursor(Pos { para, off: 0 }, false);
        self.ed.scroll_to_cursor = false;
        self.scroll_to_para = Some(para);
        self.ed.has_focus = true;
    }

    fn number_scenes(&mut self, keep: bool) {
        self.push_undo();
        let start: u32 = self.dlg.number_start.trim().parse().unwrap_or(1);
        let heads = self.doc.scenes();
        if !keep {
            for (k, &h) in heads.iter().enumerate() {
                self.doc.paras[h].set_attr("Number", &(start as usize + k).to_string());
            }
        } else {
            // keep existing numbers; new scenes get letters after the previous number (1A scheme)
            let mut prev: Option<String> = None;
            let mut pending_before: Vec<usize> = Vec::new();
            for &h in &heads {
                match self.doc.paras[h].number().map(|s| s.to_string()) {
                    Some(n) => {
                        if prev.is_none() && !pending_before.is_empty() {
                            // scenes before the first numbered one: A1, B1 ...
                            for (k, &ph) in pending_before.iter().enumerate() {
                                let letter = (b'A' + k as u8 % 26) as char;
                                self.doc.paras[ph].set_attr("Number", &format!("{letter}{n}"));
                            }
                        }
                        prev = Some(n);
                    }
                    None => match &prev {
                        Some(p) => {
                            let next = next_insert_number(p);
                            self.doc.paras[h].set_attr("Number", &next);
                            prev = Some(next);
                        }
                        None => pending_before.push(h),
                    },
                }
            }
            if prev.is_none() {
                for (k, &h) in heads.iter().enumerate() {
                    self.doc.paras[h].set_attr("Number", &(start as usize + k).to_string());
                }
            }
        }
        self.mark_changed();
    }

    fn clear_numbers(&mut self) {
        self.push_undo();
        for p in self.doc.paras.iter_mut() {
            p.remove_attr("Number");
        }
        self.mark_changed();
    }

    fn omit_scene(&mut self) {
        let Some(h) = self.current_scene() else { return };
        self.push_undo();
        let (s, e) = self.doc.scene_range(h);
        for _ in s + 1..e {
            self.op_remove_para(s + 1);
        }
        let len = self.doc.paras[h].char_len();
        self.op_delete(h, 0, len);
        self.op_insert(h, 0, "OMITTED");
        self.set_cursor(Pos { para: h, off: 7 }, false);
    }

    fn toggle_dual(&mut self) {
        let p = self.ed.cur.para;
        self.push_undo();
        if let Some(g) = self.doc.paras[p].dual {
            for q in self.doc.paras.iter_mut() {
                if q.dual == Some(g) {
                    q.dual = None;
                }
            }
            self.mark_changed();
            return;
        }
        // first speech: the character at/before the cursor
        let Some(c1) = (0..=p).rev().find(|&i| self.doc.paras[i].kind() == "Character") else { return };
        let speech_end = |from: usize, doc: &Document| -> usize {
            let mut e = from + 1;
            while e < doc.paras.len() && matches!(doc.paras[e].kind(), "Dialogue" | "Parenthetical") {
                e += 1;
            }
            e
        };
        let e1 = speech_end(c1, &self.doc);
        if e1 >= self.doc.paras.len() || self.doc.paras[e1].kind() != "Character" {
            self.dlg.message = Some(self.t("Dual dialogue needs two speeches in a row: put the cursor in the first one."));
            return;
        }
        let e2 = speech_end(e1, &self.doc);
        let g = self.doc.duals.len();
        self.doc.duals.push(model::DualWrap { attrs: vec![("Type".into(), "General".into())], extra: Vec::new(), tail: Vec::new() });
        for q in &mut self.doc.paras[c1..e2] {
            q.dual = Some(g);
        }
        self.mark_changed();
    }

    fn rename_character(&mut self) {
        let from = self.dlg.rename_from.trim().to_uppercase();
        let to = self.dlg.rename_to.trim().to_uppercase();
        if from.is_empty() || to.is_empty() {
            return;
        }
        self.push_undo();
        let mut count = 0;
        for i in 0..self.doc.paras.len() {
            let p = &self.doc.paras[i];
            let text = p.text();
            if p.kind() == "Character" {
                if Document::character_name(&text) == from {
                    let up = text.to_uppercase();
                    let at = up.find(&from).unwrap_or(0);
                    let a = text[..at].chars().count();
                    let b = a + from.chars().count();
                    self.op_delete(i, a, b);
                    self.op_insert(i, a, &to);
                    count += 1;
                }
            } else if matches!(p.kind(), "Action" | "General" | "Dialogue" | "Parenthetical") {
                // whole-word, exact-case (names in action are usually written in capitals on first use)
                let chars: Vec<char> = text.chars().collect();
                let f: Vec<char> = from.chars().collect();
                let title: Vec<char> = title_case(&from).chars().collect();
                let mut k = 0;
                let mut hits = Vec::new();
                while k + f.len() <= chars.len() {
                    let w = &chars[k..k + f.len()];
                    let bound_l = k == 0 || !chars[k - 1].is_alphanumeric();
                    let bound_r = k + f.len() == chars.len() || !chars[k + f.len()].is_alphanumeric();
                    if bound_l && bound_r && (w == f.as_slice() || w == title.as_slice()) {
                        hits.push((k, w == f.as_slice()));
                        k += f.len();
                    } else {
                        k += 1;
                    }
                }
                for (k, upper) in hits.into_iter().rev() {
                    self.op_delete(i, k, k + f.len());
                    let rep = if upper { to.clone() } else { title_case(&to) };
                    self.op_insert(i, k, &rep);
                    count += 1;
                }
            }
        }
        self.doc.smart.characters.retain(|c| !c.eq_ignore_ascii_case(&from));
        self.status = format!("{}: {count}", self.t("Replaced"));
    }

    fn find_next(&mut self, backwards: bool) -> bool {
        let needle = if self.dlg.find_case { self.dlg.find_text.clone() } else { self.dlg.find_text.to_lowercase() };
        if needle.is_empty() {
            return false;
        }
        let n = self.doc.paras.len();
        let (sa, sb) = self.sel_range();
        let nlen = needle.chars().count();
        let norm = |s: String, case: bool| if case { s } else { s.to_lowercase() };
        for step in 0..=n {
            let i = if backwards { (sa.para + n * 2 - step) % n } else { (sb.para + step) % n };
            let text: Vec<char> = norm(self.doc.paras[i].text(), self.dlg.find_case).chars().collect();
            let hay: String = text.iter().collect();
            let positions: Vec<usize> = hay.match_indices(&needle).map(|(b, _)| hay[..b].chars().count()).collect();
            let pick = if backwards {
                positions.into_iter().filter(|&p| step > 0 || p + nlen <= sa.off.saturating_sub(0) && p < sa.off).last()
            } else {
                positions.into_iter().find(|&p| step > 0 || p >= sb.off)
            };
            if let Some(p) = pick {
                self.set_cursor(Pos { para: i, off: p }, false);
                self.set_cursor(Pos { para: i, off: p + nlen }, true);
                self.view = View::Script;
                return true;
            }
        }
        self.status = self.t("Not found");
        false
    }

    fn replace_one(&mut self) {
        let sel = self.selected_text();
        let matches = if self.dlg.find_case { sel == self.dlg.find_text } else { sel.to_lowercase() == self.dlg.find_text.to_lowercase() };
        if matches && self.has_sel() {
            let r = self.dlg.replace_text.clone();
            self.begin_edit(false);
            self.delete_selection();
            let Pos { para, off } = self.ed.cur;
            self.op_insert(para, off, &r);
            self.set_cursor(Pos { para, off: off + r.chars().count() }, false);
        }
        self.find_next(false);
    }

    fn replace_all(&mut self) {
        if self.dlg.find_text.is_empty() {
            return;
        }
        self.push_undo();
        let mut count = 0;
        let needle = self.dlg.find_text.clone();
        let rep = self.dlg.replace_text.clone();
        for i in 0..self.doc.paras.len() {
            loop {
                let text = self.doc.paras[i].text();
                let (hay, nd) = if self.dlg.find_case { (text.clone(), needle.clone()) } else { (text.to_lowercase(), needle.to_lowercase()) };
                let start_from = 0;
                let Some(b) = hay[start_from..].find(&nd) else { break };
                let a = hay[..b].chars().count();
                let len = nd.chars().count();
                self.op_delete(i, a, a + len);
                self.op_insert(i, a, &rep);
                count += 1;
                if rep.to_lowercase().contains(&nd.to_lowercase()) || count > 100000 {
                    break;
                }
            }
        }
        self.status = format!("{}: {count}", self.t("Replaced"));
    }

    fn add_note(&mut self) {
        let max_id = self.doc.notes.iter().filter_map(|n| n.el.attr("Id").and_then(|v| v.parse::<u32>().ok())).max().unwrap_or(0);
        let now = chrono::Local::now().format("%Y%m%dT%H%M%S").to_string();
        let mut el = Element::with_attrs(
            "ScriptNote",
            &[
                ("Color", &color_to_fd([255, 214, 102])),
                ("DateModified", &now),
                ("DateTime", &now),
                ("Id", &(max_id + 1).to_string()),
                ("Name", &self.t("New note")),
                ("Range", "0,0"),
                ("Type", "Writer"),
            ],
        );
        model::set_rich_text(&mut el, "", "Arial");
        let (a, b) = self.sel_range();
        self.push_undo();
        self.doc.notes.push(ScriptNote { el, start: (a.para, a.off), end: (b.para, b.off) });
        self.selected_note = Some(self.doc.notes.len() - 1);
        self.nav_tab = NavTab::Notes;
        self.show_nav = true;
        self.mark_changed();
    }

    fn apply_tag(&mut self) {
        let Some(cat) = self.doc.tag_cats.get(self.dlg.tag_cat).cloned() else { return };
        let label = self.dlg.tag_label.trim().to_string();
        if label.is_empty() || !self.has_sel() {
            return;
        }
        let existing = self.doc.tag_defs.iter().find(|d| d.cat_id == cat.id && d.label.eq_ignore_ascii_case(&label)).map(|d| d.number);
        let number = existing.unwrap_or_else(|| {
            let max_def = self.doc.tag_defs.iter().map(|d| d.number).max().unwrap_or(0);
            let max_run = self.doc.paras.iter().flat_map(|p| p.runs.iter()).filter_map(|r| r.tag_number()).max().unwrap_or(0);
            let n = max_def.max(max_run) + 1;
            self.doc.tag_defs.push(model::TagDef { id: model::new_id(), cat_id: cat.id.clone(), label: label.clone(), number: n });
            n
        });
        self.set_run_attr_selection("TagNumber", Some(&number.to_string()));
        self.status = format!("{} {}: {}", self.t("Tagged"), label, cat.name);
    }

    fn mark_revised(&mut self, on: bool) {
        self.push_undo();
        let id = self.doc.revisions.active.to_string();
        if on {
            let (a, b) = self.sel_range();
            if a == b {
                return;
            }
            for i in a.para..=b.para {
                let len = self.doc.paras[i].char_len();
                let s = if i == a.para { a.off } else { 0 };
                let e = if i == b.para { b.off } else { len };
                self.doc.paras[i].set_run_attr(s, e, "RevisionID", Some(&id));
            }
        } else {
            let (a, b) = if self.has_sel() { self.sel_range() } else { (Pos { para: 0, off: 0 }, Pos { para: self.doc.paras.len() - 1, off: usize::MAX }) };
            for i in a.para..=b.para {
                let len = self.doc.paras[i].char_len();
                let s = if i == a.para { a.off } else { 0 };
                let e = if i == b.para { b.off.min(len) } else { len };
                if self.doc.paras[i].runs.iter().any(|r| r.revision() > 0) {
                    self.doc.paras[i].set_run_attr(s, e, "RevisionID", Some("0"));
                }
            }
        }
        self.mark_changed();
    }

    fn move_scene(&mut self, h: usize, dir: i32) {
        let heads = self.doc.scenes();
        let Some(k) = heads.iter().position(|&x| x == h) else { return };
        let other = if dir < 0 { k.checked_sub(1) } else if k + 1 < heads.len() { Some(k + 1) } else { None };
        let Some(o) = other else { return };
        self.push_undo();
        let (a, b) = if dir < 0 { (heads[o], h) } else { (h, heads[o]) };
        let (_, a_end) = self.doc.scene_range(a);
        let (_, b_end) = self.doc.scene_range(b);
        let _ = a_end;
        // swap blocks [a, b) and [b, b_end)
        let second: Vec<Para> = self.doc.paras.drain(b..b_end).collect();
        let n2 = second.len();
        for (k, p) in second.into_iter().enumerate() {
            self.doc.paras.insert(a + k, p);
        }
        // notes inside moved scenes keep their paragraph anchors only approximately
        let len_first = b - a;
        for note in self.doc.notes.iter_mut() {
            for anc in [&mut note.start, &mut note.end] {
                if anc.0 >= a && anc.0 < b {
                    anc.0 += n2;
                } else if anc.0 >= b && anc.0 < b_end {
                    anc.0 -= len_first;
                }
            }
        }
        self.mark_changed();
    }

    // ------------------------------------------------------------- UI pieces
    fn menu_bar(&mut self, ui: &mut egui::Ui, ctx: &egui::Context) {
        egui::MenuBar::new().ui(ui, |ui| {
            ui.menu_button(self.t("File"), |ui| {
                ui.menu_button(self.t("New"), |ui| {
                    if ui.button(self.t("Film screenplay")).clicked() {
                        self.request(Pending::New(Kind::Film), ctx);
                        ui.close();
                    }
                    if ui.button(self.t("TV series / sinetron")).clicked() {
                        self.request(Pending::New(Kind::Sinetron), ctx);
                        ui.close();
                    }
                    if ui.button(self.t("Blank document")).clicked() {
                        self.request(Pending::New(Kind::Blank), ctx);
                        ui.close();
                    }
                });
                if ui.button(format!("{}   Ctrl+O", self.t("Open…"))).clicked() {
                    self.request(Pending::Open, ctx);
                    ui.close();
                }
                ui.menu_button(self.t("Open Recent"), |ui| {
                    let recent = self.config.recent.clone();
                    if recent.is_empty() {
                        ui.label(self.t("(empty)"));
                    }
                    for r in recent {
                        if ui.button(&r).clicked() {
                            self.request(Pending::OpenPath(PathBuf::from(&r)), ctx);
                            ui.close();
                        }
                    }
                });
                ui.separator();
                if ui.button(format!("{}   Ctrl+S", self.t("Save"))).clicked() {
                    self.save(false);
                    ui.close();
                }
                if ui.button(self.t("Save As…")).clicked() {
                    self.save(true);
                    ui.close();
                }
                ui.separator();
                if ui.button(self.t("Export PDF…")).clicked() {
                    self.export("pdf");
                    ui.close();
                }
                if ui.button(self.t("Export Fountain…")).clicked() {
                    self.export("fountain");
                    ui.close();
                }
                if ui.button(self.t("Export Text…")).clicked() {
                    self.export("txt");
                    ui.close();
                }
                ui.separator();
                if ui.button(self.t("Quit")).clicked() {
                    self.request(Pending::Quit, ctx);
                    ui.close();
                }
            });
            ui.menu_button(self.t("Edit"), |ui| {
                if ui.add_enabled(!self.undo.is_empty(), egui::Button::new(format!("{}   Ctrl+Z", self.t("Undo")))).clicked() {
                    self.do_undo();
                    ui.close();
                }
                if ui.add_enabled(!self.redo.is_empty(), egui::Button::new(format!("{}   Ctrl+Shift+Z", self.t("Redo")))).clicked() {
                    self.do_redo();
                    ui.close();
                }
                ui.separator();
                if ui.button(format!("{}   Ctrl+X", self.t("Cut"))).clicked() {
                    self.copy(ctx);
                    self.begin_edit(false);
                    self.delete_selection();
                    ui.close();
                }
                if ui.button(format!("{}   Ctrl+C", self.t("Copy"))).clicked() {
                    self.copy(ctx);
                    ui.close();
                }
                if ui.button(format!("{}   Ctrl+A", self.t("Select All"))).clicked() {
                    let last = self.doc.paras.len() - 1;
                    self.set_cursor(Pos { para: 0, off: 0 }, false);
                    self.set_cursor(Pos { para: last, off: self.doc.paras[last].char_len() }, true);
                    ui.close();
                }
                if ui.button(self.t("Select Scene")).clicked() {
                    if let Some(h) = self.current_scene() {
                        let (_, e) = self.doc.scene_range(h);
                        self.set_cursor(Pos { para: h, off: 0 }, false);
                        self.set_cursor(Pos { para: e - 1, off: self.doc.paras[e - 1].char_len() }, true);
                    }
                    ui.close();
                }
                ui.separator();
                if ui.button(format!("{}   Ctrl+F", self.t("Find and Replace…"))).clicked() {
                    self.dlg.find = true;
                    ui.close();
                }
                if ui.button(format!("{}   Ctrl+G", self.t("Go To…"))).clicked() {
                    self.dlg.goto = true;
                    ui.close();
                }
            });
            ui.menu_button(self.t("View"), |ui| {
                ui.radio_value(&mut self.view, View::Script, tr(self.lang, "Script"));
                ui.radio_value(&mut self.view, View::Cards, tr(self.lang, "Index Cards"));
                ui.radio_value(&mut self.view, View::Beats, tr(self.lang, "Beat Board"));
                ui.separator();
                ui.checkbox(&mut self.show_nav, tr(self.lang, "Navigator"));
                ui.checkbox(&mut self.focus_mode, tr(self.lang, "Focus Mode"));
                ui.separator();
                if ui.button(format!("{}   Ctrl++", self.t("Zoom In"))).clicked() {
                    self.ed.zoom = (self.ed.zoom + 0.1).min(2.5);
                }
                if ui.button(format!("{}   Ctrl+-", self.t("Zoom Out"))).clicked() {
                    self.ed.zoom = (self.ed.zoom - 0.1).max(0.6);
                }
                ui.separator();
                let mut dark = self.theme.dark;
                if ui.checkbox(&mut dark, self.t("Dark theme")).changed() {
                    self.theme = if dark { Theme::dark() } else { Theme::light() };
                    apply_visuals(ctx, &self.theme);
                    self.config.dark = dark;
                    self.save_config();
                }
            });
            ui.menu_button(self.t("Format"), |ui| {
                ui.menu_button(self.t("Elements"), |ui| {
                    for s in self.doc.specs.clone() {
                        let label = if s.shortcut.len() == 1 { format!("{}   Ctrl+{}", element_label(self.lang, &s.name), s.shortcut) } else { element_label(self.lang, &s.name).to_string() };
                        if ui.button(label).clicked() {
                            self.set_kind_current(&s.name);
                            ui.close();
                        }
                    }
                });
                ui.separator();
                for (k, label, sc) in [(StyleKey::Bold, "Bold", "Ctrl+B"), (StyleKey::Italic, "Italic", "Ctrl+I"), (StyleKey::Underline, "Underline", "Ctrl+U"), (StyleKey::Strikeout, "Strikethrough", ""), (StyleKey::AllCaps, "ALL CAPS", "")] {
                    if ui.button(format!("{}   {sc}", self.t(label))).clicked() {
                        self.toggle_style(k);
                        ui.close();
                    }
                }
                ui.separator();
                if ui.button(self.t("Dual Dialogue")).clicked() {
                    self.toggle_dual();
                    ui.close();
                }
                if ui.button(format!("{}   Ctrl+Enter", self.t("Page Break"))).clicked() {
                    let p = self.ed.cur.para;
                    self.push_undo();
                    let cur = self.doc.paras[p].starts_new_page().unwrap_or(false);
                    self.doc.paras[p].set_attr("StartsNewPage", if cur { "No" } else { "Yes" });
                    self.mark_changed();
                    ui.close();
                }
            });
            ui.menu_button(self.t("Document"), |ui| {
                if ui.button(self.t("Title Page…")).clicked() {
                    self.dlg.title_page = true;
                    ui.close();
                }
                if ui.button(self.t("Page Layout…")).clicked() {
                    self.dlg.page_layout = true;
                    ui.close();
                }
                if ui.button(self.t("Mores and Continueds…")).clicked() {
                    self.dlg.mores = true;
                    ui.close();
                }
                if ui.button(self.t("Element Settings…")).clicked() {
                    self.dlg.elements = true;
                    ui.close();
                }
                if ui.button(self.t("SmartType Lists…")).clicked() {
                    let s = &self.doc.smart;
                    self.dlg.smart_text = [s.characters.join("\n"), s.extensions.join("\n"), s.intros.join("\n"), s.locations.join("\n"), s.times.join("\n"), s.transitions.join("\n")];
                    self.dlg.smart = true;
                    ui.close();
                }
                if ui.button(self.t("Target Script Length…")).clicked() {
                    self.dlg.target = true;
                    ui.close();
                }
            });
            ui.menu_button(self.t("Tools"), |ui| {
                ui.menu_button(self.t("Reports"), |ui| {
                    for (r, l) in [
                        (Report::Scenes, "Scene Report"),
                        (Report::Characters, "Character Report"),
                        (Report::Locations, "Location Report"),
                        (Report::Cast, "Cast List"),
                        (Report::Notes, "Script Notes Report"),
                        (Report::Tags, "Tags Report (breakdown)"),
                        (Report::Stats, "Statistics"),
                    ] {
                        if ui.button(self.t(l)).clicked() {
                            self.dlg.report = Some(r);
                            ui.close();
                        }
                    }
                });
                if ui.button(self.t("Rename Character…")).clicked() {
                    self.dlg.rename_from = self.doc.paras.get(self.ed.cur.para).filter(|p| p.kind() == "Character").map(|p| Document::character_name(&p.text())).unwrap_or_default();
                    self.dlg.rename = true;
                    ui.close();
                }
                if ui.button(self.t("New Script Note")).clicked() {
                    self.add_note();
                    ui.close();
                }
                if ui.add_enabled(self.has_sel(), egui::Button::new(self.t("Tag Selection…"))).clicked() {
                    self.dlg.tag_label = self.selected_text().trim().to_string();
                    self.dlg.tag = true;
                    ui.close();
                }
                if ui.add_enabled(self.has_sel(), egui::Button::new(self.t("Remove Tag from Selection"))).clicked() {
                    self.set_run_attr_selection("TagNumber", None);
                    ui.close();
                }
            });
            ui.menu_button(self.t("Production"), |ui| {
                if ui.button(self.t("Scene Numbers…")).clicked() {
                    self.dlg.numbering = true;
                    ui.close();
                }
                if ui.button(self.t("Edit Scene Number…")).clicked() {
                    if let Some(h) = self.current_scene() {
                        self.dlg.edit_number_text = self.doc.paras[h].number().unwrap_or("").to_string();
                        self.dlg.edit_number = true;
                    }
                    ui.close();
                }
                if ui.button(self.t("Omit Scene")).clicked() {
                    self.omit_scene();
                    ui.close();
                }
                ui.separator();
                if ui.button(self.t("Revisions…")).clicked() {
                    self.dlg.revisions = true;
                    ui.close();
                }
                let mut mode = self.doc.revisions.mode;
                if ui.checkbox(&mut mode, self.t("Revision Mode")).changed() {
                    self.doc.revisions.mode = mode;
                    self.doc.write_revisions();
                    self.dirty = true;
                }
                if ui.button(self.t("Mark Revised")).clicked() {
                    self.mark_revised(true);
                    ui.close();
                }
                if ui.button(self.t("Clear Revised")).clicked() {
                    self.mark_revised(false);
                    ui.close();
                }
                ui.separator();
                ui.add_enabled(false, egui::Button::new(self.t("Lock Pages (not yet)")));
            });
            ui.menu_button(self.t("Help"), |ui| {
                ui.menu_button(self.t("Language"), |ui| {
                    if ui.radio(self.lang == Lang::Id, "Bahasa Indonesia").clicked() {
                        self.lang = Lang::Id;
                        self.config.lang_en = false;
                        self.save_config();
                    }
                    if ui.radio(self.lang == Lang::En, "English").clicked() {
                        self.lang = Lang::En;
                        self.config.lang_en = true;
                        self.save_config();
                    }
                });
                if ui.button(self.t("Preferences…")).clicked() {
                    self.dlg.prefs = true;
                    ui.close();
                }
                if ui.button(self.t("Keyboard Shortcuts")).clicked() {
                    self.dlg.shortcuts = true;
                    ui.close();
                }
                if ui.button(self.t("Unfinished Features")).clicked() {
                    self.dlg.unfinished = true;
                    ui.close();
                }
                if ui.button(self.t("About HongScript")).clicked() {
                    self.dlg.about = true;
                    ui.close();
                }
            });
        });
    }

    fn toolbar(&mut self, ui: &mut egui::Ui, ctx: &egui::Context) {
        ui.horizontal(|ui| {
            ui.label(RichText::new("HongScript").strong().color(Color32::from_rgb(214, 48, 49)));
            ui.separator();
            if ui.button(self.t("Open")).on_hover_text(self.t("Open…")).clicked() {
                self.request(Pending::Open, ctx);
            }
            if ui.button(self.t("Save")).on_hover_text(self.t("Save")).clicked() {
                self.save(false);
            }
            if ui.button("PDF").on_hover_text(self.t("Export PDF…")).clicked() {
                self.export("pdf");
            }
            ui.separator();
            let cur_kind = self.doc.paras.get(self.ed.cur.para).map(|p| p.kind().to_string()).unwrap_or_default();
            let mut chosen: Option<String> = None;
            egui::ComboBox::from_id_salt("element-combo").width(150.0).selected_text(element_label(self.lang, &cur_kind)).show_ui(ui, |ui| {
                for s in &self.doc.specs {
                    if ui.selectable_label(s.name == cur_kind, element_label(self.lang, &s.name)).clicked() {
                        chosen = Some(s.name.clone());
                    }
                }
            });
            if let Some(c) = chosen {
                self.set_kind_current(&c);
            }
            if ui.button(RichText::new("B").strong()).on_hover_text(self.t("Bold")).clicked() {
                self.toggle_style(StyleKey::Bold);
            }
            if ui.button(RichText::new("I").italics()).on_hover_text(self.t("Italic")).clicked() {
                self.toggle_style(StyleKey::Italic);
            }
            if ui.button(RichText::new("U").underline()).on_hover_text(self.t("Underline")).clicked() {
                self.toggle_style(StyleKey::Underline);
            }
            ui.separator();
            ui.selectable_value(&mut self.view, View::Script, tr(self.lang, "Script"));
            ui.selectable_value(&mut self.view, View::Cards, tr(self.lang, "Index Cards"));
            ui.selectable_value(&mut self.view, View::Beats, tr(self.lang, "Beat Board"));
            ui.separator();
            ui.toggle_value(&mut self.show_nav, tr(self.lang, "Navigator"));
            if ui.button(self.t("Note")).on_hover_text(self.t("New Script Note")).clicked() {
                self.add_note();
            }
            let rev_label = if self.doc.revisions.mode { format!("* {}", self.t("Revision Mode")) } else { self.t("Revision Mode") };
            let mut mode = self.doc.revisions.mode;
            if ui.toggle_value(&mut mode, rev_label).changed() {
                self.doc.revisions.mode = mode;
                self.doc.write_revisions();
                self.dirty = true;
            }
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                let other = if self.lang == Lang::Id { "EN" } else { "ID" };
                if ui.button(other).on_hover_text(self.t("Language")).clicked() {
                    self.lang = if self.lang == Lang::Id { Lang::En } else { Lang::Id };
                    self.config.lang_en = self.lang == Lang::En;
                    self.save_config();
                }
                if ui.button(" + ").clicked() {
                    self.ed.zoom = (self.ed.zoom + 0.1).min(2.5);
                }
                ui.label(format!("{:.0}%", self.ed.zoom * 100.0));
                if ui.button(" - ").clicked() {
                    self.ed.zoom = (self.ed.zoom - 0.1).max(0.6);
                }
            });
        });
    }

    fn status_bar(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            let p = self.ed.cur.para;
            let page = self.line_of(self.ed.cur).map(|x| x.0 + 1).unwrap_or(1);
            let total = self.layout.pages.len();
            ui.label(format!("{} {page} / {total}", self.t("Page")));
            ui.separator();
            if let Some(para) = self.doc.paras.get(p) {
                let spec = layout::para_spec(&self.doc, para);
                ui.label(RichText::new(element_label(self.lang, para.kind())).strong());
                ui.label(format!("Enter: {}   Tab: {}", element_label(self.lang, &spec.return_key), element_label(self.lang, &spec.tab_key)));
            }
            ui.separator();
            ui.label(format!("{} {}", self.doc.scenes().len(), self.t("scenes")));
            ui.separator();
            let target = self.doc.target_pages;
            ui.label(format!("{} {target} {}", self.t("Target"), self.t("pages")));
            if !self.status.is_empty() {
                ui.separator();
                ui.label(RichText::new(&self.status).weak());
            }
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                let name = self.path.as_ref().and_then(|p| p.file_name()).map(|f| f.to_string_lossy().to_string()).unwrap_or_else(|| self.t("Untitled"));
                ui.label(format!("{}{}", name, if self.dirty { " •" } else { "" }));
            });
        });
    }

    fn navigator(&mut self, ui: &mut egui::Ui) {
        ui.horizontal_wrapped(|ui| {
            ui.selectable_value(&mut self.nav_tab, NavTab::Scenes, tr(self.lang, "Scenes"));
            ui.selectable_value(&mut self.nav_tab, NavTab::Characters, tr(self.lang, "Characters"));
            ui.selectable_value(&mut self.nav_tab, NavTab::Locations, tr(self.lang, "Locations"));
            ui.selectable_value(&mut self.nav_tab, NavTab::Notes, tr(self.lang, "Notes"));
            ui.selectable_value(&mut self.nav_tab, NavTab::Tags, tr(self.lang, "Tags"));
        });
        ui.separator();
        self.ensure_layout();
        let cur_scene = self.current_scene();
        egui::ScrollArea::vertical().id_salt("nav-scroll").auto_shrink([false, false]).show(ui, |ui| match self.nav_tab {
            NavTab::Scenes => {
                let mut jump = None;
                for &(h, page, eighths) in &self.layout.scenes {
                    let p = &self.doc.paras[h];
                    let num = p.number().unwrap_or("").to_string();
                    let heading = p.text().to_uppercase();
                    let title = p.scene_title();
                    let sel = cur_scene == Some(h);
                    let label = format!("{:>3} {}", num, if heading.is_empty() { "—".to_string() } else { heading });
                    let resp = ui.selectable_label(sel, RichText::new(label).monospace().size(12.0));
                    if resp.clicked() {
                        jump = Some(h);
                    }
                    ui.horizontal(|ui| {
                        ui.add_space(26.0);
                        ui.label(RichText::new(format!("{} {page} · {}", self.t("p."), model::eighths_text(eighths))).weak().size(11.0));
                        if !title.is_empty() {
                            ui.label(RichText::new(title).italics().size(11.0));
                        }
                    });
                }
                if let Some(h) = jump {
                    self.jump_to(h);
                }
            }
            NavTab::Characters => {
                let chars = self.doc.characters();
                let mut find = None;
                for (name, count) in chars {
                    if ui.selectable_label(false, format!("{name}  ({count})")).clicked() {
                        find = Some(name);
                    }
                }
                if let Some(n) = find {
                    // jump to the next speech of this character
                    let start = self.ed.cur.para + 1;
                    let len = self.doc.paras.len();
                    if let Some(i) = (0..len).map(|k| (start + k) % len).find(|&i| self.doc.paras[i].kind() == "Character" && Document::character_name(&self.doc.paras[i].text()) == n) {
                        self.jump_to(i);
                    }
                }
            }
            NavTab::Locations => {
                let mut locs: std::collections::BTreeMap<String, Vec<usize>> = Default::default();
                for &h in &self.doc.scenes() {
                    if let Some(l) = model::heading_location(&self.doc.paras[h].text(), &self.doc.smart) {
                        locs.entry(l).or_default().push(h);
                    }
                }
                let mut jump = None;
                for (l, hs) in locs {
                    ui.collapsing(format!("{} ({})", if l.is_empty() { "—" } else { &l }, hs.len()), |ui| {
                        for h in hs {
                            if ui.selectable_label(false, self.doc.paras[h].text().to_uppercase()).clicked() {
                                jump = Some(h);
                            }
                        }
                    });
                }
                if let Some(h) = jump {
                    self.jump_to(h);
                }
            }
            NavTab::Notes => self.notes_panel(ui),
            NavTab::Tags => {
                let mut jump = None;
                for cat in self.doc.tag_cats.clone() {
                    let defs: Vec<model::TagDef> = self.doc.tag_defs.iter().filter(|d| d.cat_id == cat.id).cloned().collect();
                    let c = cat.color;
                    ui.horizontal(|ui| {
                        let (r, _) = ui.allocate_exact_size(Vec2::splat(10.0), egui::Sense::hover());
                        ui.painter().rect_filled(r, 2.0, Color32::from_rgb(c[0], c[1], c[2]));
                        ui.label(format!("{} ({})", cat.name, defs.len()));
                    });
                    for d in defs {
                        if ui.selectable_label(false, format!("    {}", d.label)).clicked() {
                            jump = self.doc.paras.iter().position(|p| p.runs.iter().any(|r| r.tag_number() == Some(d.number)));
                        }
                    }
                }
                if let Some(h) = jump {
                    self.jump_to(h);
                }
            }
        });
    }

    fn notes_panel(&mut self, ui: &mut egui::Ui) {
        if ui.button(format!("+ {}", self.t("New Script Note"))).clicked() {
            self.add_note();
        }
        let offsets_page: Vec<usize> = self.doc.notes.iter().map(|n| self.layout.page_of_para(n.start.0)).collect();
        let mut select = None;
        for (i, n) in self.doc.notes.iter().enumerate() {
            let c = n.color();
            ui.horizontal(|ui| {
                let (r, _) = ui.allocate_exact_size(Vec2::splat(10.0), egui::Sense::hover());
                ui.painter().rect_filled(r, 2.0, Color32::from_rgb(c[0], c[1], c[2]));
                let title = if n.title().is_empty() { n.body().chars().take(30).collect() } else { n.title() };
                if ui.selectable_label(self.selected_note == Some(i), format!("{} {} · {}", self.t("p."), offsets_page[i], title)).clicked() {
                    select = Some(i);
                }
            });
        }
        if let Some(i) = select {
            self.selected_note = Some(i);
            let p = self.doc.notes[i].start.0;
            self.jump_to(p.min(self.doc.paras.len() - 1));
        }
        if let Some(i) = self.selected_note {
            if i >= self.doc.notes.len() {
                self.selected_note = None;
                return;
            }
            ui.separator();
            let mut title = self.doc.notes[i].title();
            let mut body = self.doc.notes[i].body();
            let mut kind = self.doc.notes[i].kind();
            let mut changed = false;
            ui.label(self.t("Title"));
            changed |= ui.text_edit_singleline(&mut title).changed();
            ui.label(self.t("Type"));
            changed |= ui.text_edit_singleline(&mut kind).changed();
            ui.label(self.t("Note"));
            changed |= ui.add(egui::TextEdit::multiline(&mut body).desired_rows(6).desired_width(f32::INFINITY)).changed();
            let c = self.doc.notes[i].color();
            let mut col = [c[0], c[1], c[2]];
            ui.horizontal(|ui| {
                ui.label(self.t("Color"));
                if ui.color_edit_button_srgb(&mut col).changed() {
                    changed = true;
                }
            });
            if changed {
                let now = chrono::Local::now().format("%Y%m%dT%H%M%S").to_string();
                let n = &mut self.doc.notes[i];
                n.el.set_attr("Name", &title);
                n.el.set_attr("Type", &kind);
                n.el.set_attr("Color", &color_to_fd(col));
                n.el.set_attr("DateModified", &now);
                if body != n.body() {
                    model::set_rich_text(&mut n.el, &body, "Arial");
                }
                self.dirty = true;
            }
            if ui.button(format!("{}", self.t("Delete Note"))).clicked() {
                self.push_undo();
                self.doc.notes.remove(i);
                self.selected_note = None;
                self.mark_changed();
            }
        }
    }

    fn cards_view(&mut self, ui: &mut egui::Ui) {
        self.ensure_layout();
        let heads = self.doc.scenes();
        let mut action: Option<(usize, i32)> = None;
        let mut open: Option<usize> = None;
        egui::ScrollArea::vertical().id_salt("cards").auto_shrink([false, false]).show(ui, |ui| {
            ui.add_space(8.0);
            let card_w = 260.0;
            let per_row = ((ui.available_width() / (card_w + 16.0)).floor() as usize).max(1);
            for row in heads.chunks(per_row) {
                ui.horizontal_top(|ui| {
                    for &h in row {
                        let color = self.doc.paras[h].scene_color().map(|c| model::parse_color(&c)).unwrap_or([255, 252, 235]);
                        egui::Frame::new()
                            .fill(Color32::from_rgb(color[0], color[1], color[2]))
                            .stroke(egui::Stroke::new(1.0_f32, Color32::from_gray(170)))
                            .corner_radius(4.0)
                            .inner_margin(8.0)
                            .show(ui, |ui| ui.vertical(|ui| {
                                ui.set_width(card_w);
                                ui.set_min_height(150.0);
                                ui.visuals_mut().override_text_color = Some(Color32::from_rgb(30, 30, 30));
                                let num = self.doc.paras[h].number().unwrap_or("").to_string();
                                let heading = self.doc.paras[h].text().to_uppercase();
                                ui.label(RichText::new(format!("{} {}", num, heading)).strong().monospace().size(12.0));
                                let mut title = self.doc.paras[h].scene_title();
                                let te = ui.add(egui::TextEdit::singleline(&mut title).hint_text(self.t("Scene title")).desired_width(card_w));
                                if te.changed() {
                                    self.doc.paras[h].scene_props_mut().set_attr("Title", &title);
                                    self.dirty = true;
                                }
                                let mut sum = self.doc.paras[h].scene_summary();
                                let se = ui.add(egui::TextEdit::multiline(&mut sum).hint_text(self.t("Summary")).desired_rows(3).desired_width(card_w));
                                if se.changed() {
                                    self.doc.paras[h].set_scene_summary(&sum);
                                    self.dirty = true;
                                }
                                ui.horizontal(|ui| {
                                    let page = self.layout.page_of_para(h);
                                    ui.label(RichText::new(format!("{} {} · {}", self.t("p."), page, model::eighths_text(self.layout.eighths_of(h)))).size(11.0));
                                    if ui.small_button("◀").on_hover_text(self.t("Move scene earlier")).clicked() {
                                        action = Some((h, -1));
                                    }
                                    if ui.small_button("▶").on_hover_text(self.t("Move scene later")).clicked() {
                                        action = Some((h, 1));
                                    }
                                    if ui.small_button(self.t("Open")).clicked() {
                                        open = Some(h);
                                    }
                                });
                            }));
                        ui.add_space(8.0);
                    }
                });
                ui.add_space(8.0);
            }
            if heads.is_empty() {
                ui.label(self.t("No scenes yet. Write a scene heading in the script."));
            }
        });
        if let Some((h, d)) = action {
            self.move_scene(h, d);
        }
        if let Some(h) = open {
            self.jump_to(h);
        }
    }

    fn beats_view(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            if ui.button(format!("+ {}", self.t("New Beat"))).clicked() {
                let id = model::new_id();
                let mut el = Element::with_attrs("ListItem", &[("Id", &id), ("Title", &self.t("New beat")), ("Type", "Beat")]);
                let mut c = Element::new("Content");
                model::set_rich_text(&mut c, "", "Arial");
                el.children.push(Node::Element(c));
                let n = self.doc.beats.len();
                self.doc.beats.push(model::Beat { el, pos: [40.0 + (n % 4) as f32 * 280.0, 40.0 + (n / 4) as f32 * 140.0], size: [240.0, 100.0], item: None });
                self.selected_beat = Some(n);
                self.dirty = true;
            }
            if let Some(i) = self.selected_beat {
                if i < self.doc.beats.len() {
                    if ui.button(format!("{}", self.t("Delete Beat"))).clicked() {
                        self.doc.beats.remove(i);
                        self.selected_beat = None;
                        self.dirty = true;
                    } else if ui.button(self.t("Send to Script")).clicked() {
                        let b = &self.doc.beats[i];
                        let title = b.title();
                        let body = b.body();
                        let p = self.ed.cur.para;
                        self.push_undo();
                        let kind = if self.doc.specs.iter().any(|s| s.name == "Summary") { "Summary" } else { "Action" };
                        let text = if body.is_empty() { title } else { format!("{title}: {body}") };
                        self.op_insert_para(p + 1, Para::new(kind, &text));
                        self.view = View::Script;
                        self.set_cursor(Pos { para: p + 1, off: 0 }, false);
                    }
                }
            }
            ui.label(RichText::new(self.t("Drag beats to arrange them. Click a beat to edit it.")).weak());
        });
        ui.separator();
        let avail = ui.available_rect_before_wrap();
        // editor for the selected beat on the right
        let mut edit_rect = avail;
        if self.selected_beat.is_some() {
            edit_rect.min.x = avail.max.x - 260.0;
        }
        let board_rect = egui::Rect::from_min_max(avail.min, egui::pos2(if self.selected_beat.is_some() { edit_rect.min.x - 8.0 } else { avail.max.x }, avail.max.y));
        let mut board_ui = ui.new_child(egui::UiBuilder::new().max_rect(board_rect));
        egui::ScrollArea::both().id_salt("beats").auto_shrink([false, false]).show(&mut board_ui, |ui| {
            let max_x = self.doc.beats.iter().map(|b| b.pos[0] + b.size[0]).fold(800.0f32, f32::max) + 200.0;
            let max_y = self.doc.beats.iter().map(|b| b.pos[1] + b.size[1]).fold(600.0f32, f32::max) + 200.0;
            let (rect, _) = ui.allocate_exact_size(Vec2::new(max_x, max_y), egui::Sense::hover());
            let painter = ui.painter_at(rect);
            painter.rect_filled(rect, 0.0, if self.theme.dark { Color32::from_rgb(30, 32, 36) } else { Color32::from_rgb(232, 230, 224) });
            for i in 0..self.doc.beats.len() {
                let b = &self.doc.beats[i];
                let r = egui::Rect::from_min_size(rect.min + Vec2::new(b.pos[0], b.pos[1]), Vec2::new(b.size[0], b.size[1]));
                let id = ui.id().with(("beat", b.id()));
                let resp = ui.interact(r, id, egui::Sense::click_and_drag());
                let c = b.color().unwrap_or([255, 255, 255]);
                painter.rect_filled(r.translate(Vec2::new(2.0, 3.0)), 6.0, Color32::from_black_alpha(40));
                painter.rect_filled(r, 6.0, Color32::from_rgb(c[0], c[1], c[2]));
                let stroke = if self.selected_beat == Some(i) { egui::Stroke::new(2.0_f32, Color32::from_rgb(214, 48, 49)) } else { egui::Stroke::new(1.0_f32, Color32::from_gray(150)) };
                painter.rect_stroke(r, 6.0, stroke, egui::StrokeKind::Inside);
                let title_g = painter.layout(b.title(), egui::FontId::proportional(14.0), Color32::from_rgb(25, 25, 25), r.width() - 16.0);
                let th = title_g.size().y;
                painter.galley(r.min + Vec2::new(8.0, 6.0), title_g, Color32::BLACK);
                let body_g = painter.layout(b.body(), egui::FontId::proportional(12.0), Color32::from_rgb(60, 60, 60), r.width() - 16.0);
                painter.with_clip_rect(r.shrink(4.0)).galley(r.min + Vec2::new(8.0, 10.0 + th), body_g, Color32::BLACK);
                if resp.clicked() || resp.drag_started() {
                    self.selected_beat = Some(i);
                }
                if resp.dragged() {
                    let d = resp.drag_delta();
                    let b = &mut self.doc.beats[i];
                    b.pos[0] = (b.pos[0] + d.x).max(0.0);
                    b.pos[1] = (b.pos[1] + d.y).max(0.0);
                    self.dirty = true;
                }
                if resp.drag_stopped() {
                    // snap to a 20 px grid
                    let b = &mut self.doc.beats[i];
                    b.pos[0] = (b.pos[0] / 20.0).round() * 20.0;
                    b.pos[1] = (b.pos[1] / 20.0).round() * 20.0;
                }
            }
        });
        if let Some(i) = self.selected_beat {
            if i < self.doc.beats.len() {
                let mut eui = ui.new_child(egui::UiBuilder::new().max_rect(edit_rect));
                eui.heading(self.t("Beat"));
                let mut title = self.doc.beats[i].title();
                let mut body = self.doc.beats[i].body();
                let mut changed = false;
                eui.label(self.t("Title"));
                changed |= eui.text_edit_singleline(&mut title).changed();
                eui.label(self.t("Text"));
                changed |= eui.add(egui::TextEdit::multiline(&mut body).desired_rows(8).desired_width(f32::INFINITY)).changed();
                let c = self.doc.beats[i].color().unwrap_or([255, 255, 255]);
                let mut col = c;
                eui.horizontal(|ui| {
                    ui.label(self.t("Color"));
                    if ui.color_edit_button_srgb(&mut col).changed() {
                        changed = true;
                    }
                });
                if changed {
                    let b = &mut self.doc.beats[i];
                    b.el.set_attr("Title", &title);
                    if col != c {
                        b.el.set_attr("Color", &color_to_fd(col));
                    }
                    if body != b.body() {
                        let content = b.el.ensure_child("Content");
                        model::set_rich_text(content, &body, "Arial");
                    }
                    self.dirty = true;
                }
            }
        }
        ui.allocate_rect(avail, egui::Sense::hover());
    }

    // ------------------------------------------------------------- dialogs
    fn dialogs(&mut self, ctx: &egui::Context) {
        let lang = self.lang;
        let t = |s: &str| tr(lang, s).to_string();

        if let Some(msg) = self.dlg.message.clone() {
            let mut open = true;
            egui::Window::new("HongScript").collapsible(false).resizable(false).anchor(egui::Align2::CENTER_CENTER, Vec2::ZERO).open(&mut open).show(ctx, |ui| {
                ui.label(&msg);
                if ui.button("OK").clicked() {
                    self.dlg.message = None;
                }
            });
            if !open {
                self.dlg.message = None;
            }
        }

        if let Some(p) = self.dlg.confirm.clone() {
            egui::Window::new(t("Unsaved changes")).collapsible(false).resizable(false).anchor(egui::Align2::CENTER_CENTER, Vec2::ZERO).show(ctx, |ui| {
                ui.label(t("Save changes to this script first?"));
                ui.horizontal(|ui| {
                    if ui.button(t("Save")).clicked() {
                        if self.save(false) {
                            self.dlg.confirm = None;
                            self.do_pending(p.clone(), ctx);
                        }
                    }
                    if ui.button(t("Don't Save")).clicked() {
                        self.dlg.confirm = None;
                        self.dirty = false;
                        self.do_pending(p.clone(), ctx);
                    }
                    if ui.button(t("Cancel")).clicked() {
                        self.dlg.confirm = None;
                    }
                });
            });
        }

        if self.dlg.title_page {
            let mut open = true;
            egui::Window::new(t("Title Page")).open(&mut open).default_width(520.0).vscroll(true).show(ctx, |ui| {
                ui.label(RichText::new(t("Each line is one line of the title page. Empty lines add space.")).weak());
                if ui.button(t("Fill in a standard title page")).clicked() {
                    let title = self.doc.title_page.iter().map(|p| p.text()).find(|s| !s.trim().is_empty()).unwrap_or_else(|| t("SCRIPT TITLE"));
                    self.doc.title_page = template::title_paras(&title, &t("Writer's Name"));
                    self.dirty = true;
                }
                let mut remove = None;
                let n = self.doc.title_page.len();
                for i in 0..n {
                    ui.horizontal(|ui| {
                        let p = &mut self.doc.title_page[i];
                        let mut text = p.text();
                        let mut align = p.attr("Alignment").unwrap_or("Left").to_string();
                        egui::ComboBox::from_id_salt(("tp-al", i)).width(70.0).selected_text(tr(lang, &align)).show_ui(ui, |ui| {
                            for a in ["Left", "Center", "Right"] {
                                if ui.selectable_label(align == a, tr(lang, a)).clicked() {
                                    align = a.to_string();
                                }
                            }
                        });
                        if p.attr("Alignment").unwrap_or("Left") != align {
                            p.set_attr("Alignment", &align);
                            self.dirty = true;
                        }
                        if ui.add(egui::TextEdit::singleline(&mut text).desired_width(360.0)).changed() {
                            let len = p.char_len();
                            p.delete(0, len);
                            p.insert(0, &text, 0, &[]);
                            self.dirty = true;
                        }
                        if ui.small_button("✖").clicked() {
                            remove = Some(i);
                        }
                    });
                }
                if let Some(i) = remove {
                    self.doc.title_page.remove(i);
                    self.dirty = true;
                }
                if ui.button(format!("+ {}", t("Add line"))).clicked() {
                    let mut p = Para::new("General", "");
                    p.set_attr("Alignment", "Center");
                    self.doc.title_page.push(p);
                    self.dirty = true;
                }
            });
            self.dlg.title_page = open;
        }

        if self.dlg.page_layout {
            let mut open = true;
            let mut changed = false;
            egui::Window::new(t("Page Layout")).open(&mut open).resizable(false).show(ctx, |ui| {
                let pg = &mut self.doc.page;
                ui.horizontal(|ui| {
                    ui.label(t("Paper"));
                    if ui.selectable_label((pg.width - 8.5).abs() < 0.01 && (pg.height - 11.0).abs() < 0.01, "US Letter").clicked() {
                        pg.width = 8.5;
                        pg.height = 11.0;
                        changed = true;
                    }
                    if ui.selectable_label((pg.width - 8.27).abs() < 0.01, "A4").clicked() {
                        pg.width = 8.27;
                        pg.height = 11.69;
                        changed = true;
                    }
                });
                egui::Grid::new("pl").num_columns(2).show(ui, |ui| {
                    for (label, v) in [("Top margin (pt)", &mut pg.top), ("Bottom margin (pt)", &mut pg.bottom), ("Header margin (pt)", &mut pg.header), ("Footer margin (pt)", &mut pg.footer)] {
                        ui.label(tr(lang, label));
                        changed |= ui.add(egui::DragValue::new(v).range(18.0..=216.0).speed(1.0)).changed();
                        ui.end_row();
                    }
                });
                changed |= ui.checkbox(&mut pg.break_at_sentences, t("Break dialogue and action at sentences")).changed();
                changed |= ui.checkbox(&mut pg.smart_quotes, t("Smart quotes")).changed();
            });
            if changed {
                self.doc.write_page_setup();
                self.mark_changed();
            }
            self.dlg.page_layout = open;
        }

        if self.dlg.mores {
            let mut open = true;
            let mut changed = false;
            egui::Window::new(t("Mores and Continueds")).open(&mut open).resizable(false).show(ctx, |ui| {
                let m = &mut self.doc.mores;
                ui.heading(t("Dialogue"));
                changed |= ui.checkbox(&mut m.bottom_on, t("Bottom of page")).changed();
                changed |= ui.text_edit_singleline(&mut m.dialogue_bottom).changed();
                changed |= ui.checkbox(&mut m.top_on, t("Top of next page")).changed();
                changed |= ui.text_edit_singleline(&mut m.dialogue_top).changed();
                changed |= ui.checkbox(&mut m.auto_contd, t("Automatic character (CONT'D)")).changed();
                ui.separator();
                ui.heading(t("Scenes"));
                changed |= ui.checkbox(&mut m.scene_bottom_on, t("Bottom of page")).changed();
                changed |= ui.text_edit_singleline(&mut m.scene_bottom).changed();
                changed |= ui.checkbox(&mut m.scene_top_on, t("Top of next page")).changed();
                changed |= ui.text_edit_singleline(&mut m.scene_top).changed();
            });
            if changed {
                self.doc.write_mores();
                self.mark_changed();
            }
            self.dlg.mores = open;
        }

        if self.dlg.elements {
            let mut open = true;
            let mut changed = false;
            egui::Window::new(t("Element Settings")).open(&mut open).default_width(420.0).show(ctx, |ui| {
                let names = self.doc.element_names();
                let sel = self.dlg.elements_sel.min(names.len().saturating_sub(1));
                egui::ComboBox::from_id_salt("el-sel").selected_text(element_label(lang, &names[sel])).show_ui(ui, |ui| {
                    for (i, n) in names.iter().enumerate() {
                        ui.selectable_value(&mut self.dlg.elements_sel, i, element_label(lang, n));
                    }
                });
                let all_names = names.clone();
                let s = &mut self.doc.specs[sel];
                egui::Grid::new("el-grid").num_columns(2).show(ui, |ui| {
                    ui.label(t("Left indent (in)"));
                    changed |= ui.add(egui::DragValue::new(&mut s.left).range(0.0..=8.0).speed(0.05).fixed_decimals(2)).changed();
                    ui.end_row();
                    ui.label(t("Right indent (in)"));
                    changed |= ui.add(egui::DragValue::new(&mut s.right).range(0.5..=8.5).speed(0.05).fixed_decimals(2)).changed();
                    ui.end_row();
                    ui.label(t("First line indent (in)"));
                    changed |= ui.add(egui::DragValue::new(&mut s.first).range(-2.0..=2.0).speed(0.05).fixed_decimals(2)).changed();
                    ui.end_row();
                    ui.label(t("Space before (pt)"));
                    changed |= ui.add(egui::DragValue::new(&mut s.space_before).range(0.0..=72.0).speed(1.0)).changed();
                    ui.end_row();
                    ui.label(t("Alignment"));
                    ui.horizontal(|ui| {
                        for (a, l) in [(model::Align::Left, "Left"), (model::Align::Center, "Center"), (model::Align::Right, "Right")] {
                            if ui.selectable_label(s.align == a, tr(lang, l)).clicked() {
                                s.align = a;
                                changed = true;
                            }
                        }
                    });
                    ui.end_row();
                    ui.label(t("Style"));
                    ui.horizontal(|ui| {
                        changed |= ui.checkbox(&mut s.style.all_caps, t("ALL CAPS")).changed();
                        changed |= ui.checkbox(&mut s.style.bold, t("Bold")).changed();
                        changed |= ui.checkbox(&mut s.style.underline, t("Underline")).changed();
                    });
                    ui.end_row();
                    ui.label(t("Starts new page"));
                    changed |= ui.checkbox(&mut s.starts_new_page, "").changed();
                    ui.end_row();
                    for (label, field) in [("After Enter", 0), ("After Tab", 1)] {
                        ui.label(tr(lang, label));
                        let cur = if field == 0 { s.return_key.clone() } else { s.tab_key.clone() };
                        egui::ComboBox::from_id_salt(("next", field)).selected_text(element_label(lang, &cur)).show_ui(ui, |ui| {
                            for n in &all_names {
                                if ui.selectable_label(&cur == n, element_label(lang, n)).clicked() {
                                    if field == 0 {
                                        s.return_key = n.clone();
                                    } else {
                                        s.tab_key = n.clone();
                                    }
                                    changed = true;
                                }
                            }
                        });
                        ui.end_row();
                    }
                });
            });
            if changed {
                self.doc.write_specs();
                self.mark_changed();
            }
            self.dlg.elements = open;
        }

        if self.dlg.smart {
            let mut open = true;
            let mut apply = false;
            egui::Window::new(t("SmartType Lists")).open(&mut open).default_width(640.0).show(ctx, |ui| {
                ui.label(RichText::new(t("One entry per line. HongScript suggests these while you type.")).weak());
                ui.columns(3, |cols| {
                    let labels = ["Characters", "Extensions", "Scene intros", "Locations", "Times of day", "Transitions"];
                    for (i, l) in labels.iter().enumerate() {
                        let c = &mut cols[i % 3];
                        c.label(RichText::new(tr(lang, l)).strong());
                        c.add(egui::TextEdit::multiline(&mut self.dlg.smart_text[i]).desired_rows(8).desired_width(f32::INFINITY));
                    }
                });
                if ui.button(t("Apply")).clicked() {
                    apply = true;
                }
            });
            if apply {
                let split = |s: &str| s.lines().map(|l| l.trim().to_string()).filter(|l| !l.is_empty()).collect::<Vec<_>>();
                let st = &self.dlg.smart_text;
                self.doc.smart.characters = split(&st[0]);
                self.doc.smart.extensions = split(&st[1]);
                self.doc.smart.intros = split(&st[2]);
                self.doc.smart.locations = split(&st[3]);
                self.doc.smart.times = split(&st[4]);
                self.doc.smart.transitions = split(&st[5]);
                write_smart(&mut self.doc);
                self.dirty = true;
                open = false;
            }
            self.dlg.smart = open;
        }

        if self.dlg.target {
            let mut open = true;
            egui::Window::new(t("Target Script Length")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    if ui.add(egui::DragValue::new(&mut self.doc.target_pages).range(1..=999)).changed() {
                        self.doc.write_target();
                        self.dirty = true;
                    }
                    ui.label(t("pages"));
                });
                ui.label(format!("{}: {}", t("Current length"), self.layout.pages.len()));
            });
            self.dlg.target = open;
        }

        if self.dlg.find {
            let mut open = true;
            let mut act = 0;
            egui::Window::new(t("Find and Replace")).open(&mut open).resizable(false).show(ctx, |ui| {
                egui::Grid::new("find").num_columns(2).show(ui, |ui| {
                    ui.label(t("Find"));
                    let r = ui.text_edit_singleline(&mut self.dlg.find_text);
                    if r.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                        act = 1;
                    }
                    ui.end_row();
                    ui.label(t("Replace with"));
                    ui.text_edit_singleline(&mut self.dlg.replace_text);
                    ui.end_row();
                });
                ui.checkbox(&mut self.dlg.find_case, t("Match case"));
                ui.horizontal(|ui| {
                    if ui.button(t("Previous")).clicked() {
                        act = 2;
                    }
                    if ui.button(t("Next")).clicked() {
                        act = 1;
                    }
                    if ui.button(t("Replace")).clicked() {
                        act = 3;
                    }
                    if ui.button(t("Replace All")).clicked() {
                        act = 4;
                    }
                });
            });
            match act {
                1 => {
                    self.find_next(false);
                }
                2 => {
                    self.find_next(true);
                }
                3 => self.replace_one(),
                4 => self.replace_all(),
                _ => {}
            }
            self.dlg.find = open;
        }

        if self.dlg.goto {
            let mut open = true;
            let mut go = false;
            egui::Window::new(t("Go To")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.radio_value(&mut self.dlg.goto_page, true, t("Page"));
                    ui.radio_value(&mut self.dlg.goto_page, false, t("Scene number"));
                });
                let r = ui.text_edit_singleline(&mut self.dlg.goto_text);
                if r.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                    go = true;
                }
                if ui.button(t("Go")).clicked() {
                    go = true;
                }
            });
            if go {
                let q = self.dlg.goto_text.trim().to_string();
                if self.dlg.goto_page {
                    if let Ok(n) = q.parse::<usize>() {
                        let pg = n.saturating_sub(1).min(self.layout.pages.len().saturating_sub(1));
                        if let Some(l) = self.layout.pages.get(pg).and_then(|p| p.lines.iter().find(|l| l.kind == layout::LineKind::Text)) {
                            let para = l.para;
                            let off = l.start;
                            self.jump_to(para);
                            self.set_cursor(Pos { para, off }, false);
                        }
                    }
                } else {
                    let heads = self.doc.scenes();
                    let target = heads.iter().copied().find(|&h| self.doc.paras[h].number() == Some(q.as_str())).or_else(|| q.parse::<usize>().ok().and_then(|n| heads.get(n.saturating_sub(1)).copied()));
                    if let Some(h) = target {
                        self.jump_to(h);
                    }
                }
                open = false;
            }
            self.dlg.goto = open;
        }

        if self.dlg.rename {
            let mut open = true;
            let mut go = false;
            egui::Window::new(t("Rename Character")).open(&mut open).resizable(false).show(ctx, |ui| {
                egui::Grid::new("ren").num_columns(2).show(ui, |ui| {
                    ui.label(t("Old name"));
                    ui.text_edit_singleline(&mut self.dlg.rename_from);
                    ui.end_row();
                    ui.label(t("New name"));
                    ui.text_edit_singleline(&mut self.dlg.rename_to);
                    ui.end_row();
                });
                if ui.button(t("Rename")).clicked() {
                    go = true;
                }
            });
            if go {
                self.rename_character();
                open = false;
            }
            self.dlg.rename = open;
        }

        if self.dlg.numbering {
            let mut open = true;
            let mut act = 0;
            egui::Window::new(t("Scene Numbers")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.label(t("Start at"));
                    ui.add(egui::TextEdit::singleline(&mut self.dlg.number_start).desired_width(50.0));
                });
                if ui.button(t("Number all scenes again")).clicked() {
                    act = 1;
                }
                if ui.button(t("Keep existing numbers, number new scenes (5A, 5B…)")).clicked() {
                    act = 2;
                }
                if ui.button(t("Remove all scene numbers")).clicked() {
                    act = 3;
                }
                ui.separator();
                let mut changed = false;
                changed |= ui.checkbox(&mut self.doc.numbering.left, t("Show on the left")).changed();
                changed |= ui.checkbox(&mut self.doc.numbering.right, t("Show on the right")).changed();
                if changed {
                    act = 4;
                }
            });
            match act {
                1 => self.number_scenes(false),
                2 => self.number_scenes(true),
                3 => self.clear_numbers(),
                4 => {
                    self.doc.write_numbering();
                    self.dirty = true;
                }
                _ => {}
            }
            self.dlg.numbering = open;
        }

        if self.dlg.edit_number {
            let mut open = true;
            let mut go = false;
            egui::Window::new(t("Edit Scene Number")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.text_edit_singleline(&mut self.dlg.edit_number_text);
                if ui.button("OK").clicked() {
                    go = true;
                }
            });
            if go {
                if let Some(h) = self.current_scene() {
                    self.push_undo();
                    let v = self.dlg.edit_number_text.trim().to_string();
                    if v.is_empty() {
                        self.doc.paras[h].remove_attr("Number");
                    } else {
                        self.doc.paras[h].set_attr("Number", &v);
                    }
                    self.mark_changed();
                }
                open = false;
            }
            self.dlg.edit_number = open;
        }

        if self.dlg.revisions {
            let mut open = true;
            let mut changed = false;
            egui::Window::new(t("Revisions")).open(&mut open).default_width(380.0).show(ctx, |ui| {
                changed |= ui.checkbox(&mut self.doc.revisions.mode, t("Revision Mode (new text is marked)")).changed();
                ui.horizontal(|ui| {
                    ui.label(t("Show marks for"));
                    changed |= ui.radio_value(&mut self.doc.revisions.shown_all, false, t("active set")).changed();
                    changed |= ui.radio_value(&mut self.doc.revisions.shown_all, true, t("all sets")).changed();
                });
                ui.separator();
                for s in self.doc.revisions.sets.clone() {
                    ui.horizontal(|ui| {
                        let (r, _) = ui.allocate_exact_size(Vec2::new(18.0, 14.0), egui::Sense::hover());
                        ui.painter().rect_filled(r, 2.0, Color32::from_rgb(s.color[0], s.color[1], s.color[2]));
                        ui.painter().rect_stroke(r, 2.0, egui::Stroke::new(1.0_f32, Color32::GRAY), egui::StrokeKind::Inside);
                        if ui.radio(self.doc.revisions.active == s.id, &s.name).clicked() {
                            self.doc.revisions.active = s.id;
                            changed = true;
                        }
                    });
                }
                if self.doc.revisions.sets.is_empty() {
                    ui.label(t("This file has no revision sets."));
                }
            });
            if changed {
                self.doc.write_revisions();
                self.mark_changed();
            }
            self.dlg.revisions = open;
        }

        if self.dlg.tag {
            let mut open = true;
            let mut go = false;
            egui::Window::new(t("Tag Selection")).open(&mut open).resizable(false).show(ctx, |ui| {
                let cats = self.doc.tag_cats.clone();
                if cats.is_empty() {
                    ui.label(t("This file has no tag categories."));
                    if ui.button(t("Add the standard categories")).clicked() {
                        add_default_tag_categories(&mut self.doc);
                    }
                    return;
                }
                let sel = self.dlg.tag_cat.min(cats.len() - 1);
                egui::ComboBox::from_id_salt("tagcat").selected_text(&cats[sel].name).show_ui(ui, |ui| {
                    for (i, c) in cats.iter().enumerate() {
                        ui.selectable_value(&mut self.dlg.tag_cat, i, &c.name);
                    }
                });
                ui.label(t("Item name"));
                ui.text_edit_singleline(&mut self.dlg.tag_label);
                if ui.button(t("Tag")).clicked() {
                    go = true;
                }
            });
            if go {
                self.apply_tag();
                open = false;
            }
            self.dlg.tag = open;
        }

        if self.dlg.prefs {
            let mut open = true;
            egui::Window::new(t("Preferences")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    ui.label(t("Language"));
                    if ui.radio(self.lang == Lang::Id, "Bahasa Indonesia").clicked() {
                        self.lang = Lang::Id;
                        self.config.lang_en = false;
                        self.save_config();
                    }
                    if ui.radio(self.lang == Lang::En, "English").clicked() {
                        self.lang = Lang::En;
                        self.config.lang_en = true;
                        self.save_config();
                    }
                });
                ui.horizontal(|ui| {
                    ui.label(t("Autosave every (minutes, 0 = off)"));
                    if ui.add(egui::DragValue::new(&mut self.config.autosave_min).range(0..=60)).changed() {
                        self.save_config();
                    }
                });
                if ui.checkbox(&mut self.config.backup, t("Keep a backup (.bak) when saving")).changed() {
                    self.save_config();
                }
            });
            self.dlg.prefs = open;
        }

        if self.dlg.about {
            let mut open = true;
            egui::Window::new(t("About HongScript")).open(&mut open).resizable(false).show(ctx, |ui| {
                ui.heading(RichText::new("HongScript").color(Color32::from_rgb(214, 48, 49)));
                ui.label(t("A screenwriting app for Indonesian film crews."));
                ui.label(format!("{} {}", t("Version"), env!("CARGO_PKG_VERSION")));
                ui.label(t("Opens and saves Final Draft (.fdx) files, Fountain and plain text."));
                ui.label(RichText::new(t("Script font: Cousine (SIL Open Font License).")).weak());
            });
            self.dlg.about = open;
        }

        if self.dlg.shortcuts {
            let mut open = true;
            egui::Window::new(t("Keyboard Shortcuts")).open(&mut open).resizable(false).show(ctx, |ui| {
                egui::Grid::new("sc").striped(true).show(ui, |ui| {
                    for (k, d) in [
                        ("Enter", "Next element (or choose an element on an empty line)"),
                        ("Tab", "Switch element / next element"),
                        ("Shift+Tab", "Previous element"),
                        ("Ctrl+1 … Ctrl+9", "Change element"),
                        ("Ctrl+B / I / U", "Bold / Italic / Underline"),
                        ("Ctrl+Z / Ctrl+Shift+Z", "Undo / Redo"),
                        ("Ctrl+F", "Find and Replace"),
                        ("Ctrl+G", "Go To"),
                        ("Ctrl+S", "Save"),
                        ("Ctrl+O", "Open"),
                        ("Ctrl+Enter", "Page Break"),
                        ("Up / Down + Enter", "Pick a SmartType suggestion"),
                    ] {
                        ui.label(RichText::new(k).monospace());
                        ui.label(tr(lang, d));
                        ui.end_row();
                    }
                });
            });
            self.dlg.shortcuts = open;
        }

        if self.dlg.unfinished {
            let mut open = true;
            egui::Window::new(t("Unfinished Features")).open(&mut open).default_width(460.0).vscroll(true).show(ctx, |ui| {
                ui.label(t("These parts of the original are not built yet:"));
                for item in crate::i18n::UNFINISHED {
                    ui.label(format!("• {}", tr(lang, item)));
                }
            });
            self.dlg.unfinished = open;
        }

        if let Some(r) = self.dlg.report {
            let mut open = true;
            let (title, header, rows) = self.report_data(r);
            let mut export = false;
            egui::Window::new(t(&title)).open(&mut open).default_size([720.0, 480.0]).show(ctx, |ui| {
                ui.horizontal(|ui| {
                    if ui.button(t("Export CSV…")).clicked() {
                        export = true;
                    }
                    if ui.button(t("Copy")).clicked() {
                        let txt: Vec<String> = std::iter::once(header.join("\t")).chain(rows.iter().map(|r| r.join("\t"))).collect();
                        ctx.copy_text(txt.join("\n"));
                    }
                });
                egui::ScrollArea::both().show(ui, |ui| {
                    egui::Grid::new("report").striped(true).show(ui, |ui| {
                        for h in &header {
                            ui.label(RichText::new(h).strong());
                        }
                        ui.end_row();
                        for row in &rows {
                            for c in row {
                                ui.label(c);
                            }
                            ui.end_row();
                        }
                    });
                });
            });
            if export {
                if let Some(mut p) = rfd::FileDialog::new().add_filter("CSV", &["csv"]).set_file_name(format!("{}.csv", t(&title))).save_file() {
                    if p.extension().is_none() {
                        p.set_extension("csv");
                    }
                    let esc = |s: &String| format!("\"{}\"", s.replace('"', "\"\""));
                    let mut out = header.iter().map(|h| esc(&h.to_string())).collect::<Vec<_>>().join(",") + "\n";
                    for r in &rows {
                        out += &(r.iter().map(esc).collect::<Vec<_>>().join(",") + "\n");
                    }
                    let _ = std::fs::write(p, out);
                }
            }
            if !open {
                self.dlg.report = None;
            }
        }
    }

    fn report_data(&mut self, r: Report) -> (String, Vec<String>, Vec<Vec<String>>) {
        self.ensure_layout();
        let t = |s: &str| tr(self.lang, s).to_string();
        let doc = &self.doc;
        let heads = doc.scenes();
        let scene_chars = |h: usize| -> Vec<String> {
            let (s, e) = doc.scene_range(h);
            let mut v: Vec<String> = Vec::new();
            for p in &doc.paras[s..e] {
                if p.kind() == "Character" {
                    let n = Document::character_name(&p.text());
                    if !n.is_empty() && !v.contains(&n) {
                        v.push(n);
                    }
                }
            }
            v
        };
        match r {
            Report::Scenes => {
                let rows = self
                    .layout
                    .scenes
                    .iter()
                    .map(|&(h, page, e)| {
                        let p = &doc.paras[h];
                        vec![p.number().unwrap_or("").to_string(), p.text().to_uppercase(), page.to_string(), model::eighths_text(e), scene_chars(h).join(", "), p.scene_title()]
                    })
                    .collect();
                ("Scene Report".into(), vec![t("No."), t("Scene heading"), t("Page"), t("Length"), t("Characters"), t("Title")], rows)
            }
            Report::Characters | Report::Cast => {
                let mut stats: std::collections::BTreeMap<String, (usize, usize, usize, usize)> = Default::default();
                let mut cur: Option<String> = None;
                for (i, p) in doc.paras.iter().enumerate() {
                    match p.kind() {
                        "Character" => {
                            let n = Document::character_name(&p.text());
                            let e = stats.entry(n.clone()).or_insert((0, 0, 0, self.layout.page_of_para(i)));
                            e.1 += 1;
                            cur = Some(n);
                        }
                        "Dialogue" => {
                            if let Some(n) = &cur {
                                stats.entry(n.clone()).or_default().2 += p.text().split_whitespace().count();
                            }
                        }
                        "Parenthetical" => {}
                        _ => cur = None,
                    }
                }
                for &h in &heads {
                    for n in scene_chars(h) {
                        stats.entry(n).or_default().0 += 1;
                    }
                }
                let mut rows: Vec<Vec<String>> = stats.into_iter().map(|(n, (sc, sp, w, pg))| vec![n, sc.to_string(), sp.to_string(), w.to_string(), pg.to_string()]).collect();
                if r == Report::Cast {
                    rows.sort_by(|a, b| b[2].parse::<usize>().unwrap_or(0).cmp(&a[2].parse::<usize>().unwrap_or(0)));
                    return ("Cast List".into(), vec![t("Character"), t("Scenes"), t("Speeches"), t("Words"), t("First page")], rows);
                }
                ("Character Report".into(), vec![t("Character"), t("Scenes"), t("Speeches"), t("Words"), t("First page")], rows)
            }
            Report::Locations => {
                let mut m: std::collections::BTreeMap<String, (Vec<String>, Vec<String>, usize, Vec<String>)> = Default::default();
                for &(h, page, _) in &self.layout.scenes {
                    let text = doc.paras[h].text();
                    let loc = model::heading_location(&text, &doc.smart).unwrap_or_default();
                    let e = m.entry(loc).or_default();
                    let intro = model::heading_intro(&text);
                    if !e.0.contains(&intro) {
                        e.0.push(intro);
                    }
                    let time = model::heading_time(&text, &doc.smart);
                    if !time.is_empty() && !e.1.contains(&time) {
                        e.1.push(time);
                    }
                    e.2 += 1;
                    e.3.push(page.to_string());
                }
                let rows = m.into_iter().map(|(l, (i, tm, c, pg))| vec![l, i.join("/"), tm.join(", "), c.to_string(), pg.join(", ")]).collect();
                ("Location Report".into(), vec![t("Location"), "INT/EXT".into(), t("Time"), t("Scenes"), t("Pages")], rows)
            }
            Report::Notes => {
                let rows = doc.notes.iter().map(|n| vec![self.layout.page_of_para(n.start.0).to_string(), n.title(), n.kind(), n.el.attr("WriterName").unwrap_or("").to_string(), n.body()]).collect();
                ("Script Notes Report".into(), vec![t("Page"), t("Title"), t("Type"), t("Writer"), t("Note")], rows)
            }
            Report::Tags => {
                let mut rows = Vec::new();
                for d in &doc.tag_defs {
                    let cat = doc.tag_cat(&d.cat_id).map(|c| c.name.clone()).unwrap_or_default();
                    let mut scenes: Vec<String> = Vec::new();
                    for (i, p) in doc.paras.iter().enumerate() {
                        if p.runs.iter().any(|r| r.tag_number() == Some(d.number)) {
                            let h = (0..=i).rev().find(|&k| doc.paras[k].kind() == "Scene Heading");
                            let label = h.map(|h| doc.paras[h].number().map(|s| s.to_string()).unwrap_or_else(|| (heads.iter().position(|&x| x == h).unwrap_or(0) + 1).to_string())).unwrap_or("-".into());
                            if !scenes.contains(&label) {
                                scenes.push(label);
                            }
                        }
                    }
                    rows.push(vec![cat, d.label.clone(), scenes.join(", ")]);
                }
                rows.sort();
                ("Tags Report (breakdown)".into(), vec![t("Category"), t("Item"), t("Scenes")], rows)
            }
            Report::Stats => {
                let mut counts: std::collections::BTreeMap<String, usize> = Default::default();
                let mut words = 0;
                let mut dlg_words = 0;
                for p in &doc.paras {
                    *counts.entry(element_label(self.lang, p.kind()).to_string()).or_default() += 1;
                    let w = p.text().split_whitespace().count();
                    words += w;
                    if p.kind() == "Dialogue" {
                        dlg_words += w;
                    }
                }
                let mut ints = 0;
                let mut exts = 0;
                let mut day = 0;
                let mut night = 0;
                for &h in &heads {
                    let up = doc.paras[h].text().to_uppercase();
                    if up.starts_with("INT") {
                        ints += 1;
                    }
                    if up.starts_with("EXT") || up.starts_with("EKS") || up.contains("/EXT") {
                        exts += 1;
                    }
                    let time = model::heading_time(&up, &doc.smart);
                    if ["DAY", "SIANG", "PAGI", "SORE", "MORNING"].iter().any(|d| time.contains(d)) {
                        day += 1;
                    }
                    if ["NIGHT", "MALAM", "DINI HARI", "SUBUH"].iter().any(|d| time.contains(d)) {
                        night += 1;
                    }
                }
                let mut rows = vec![
                    vec![t("Pages"), self.layout.pages.len().to_string()],
                    vec![t("Scenes"), heads.len().to_string()],
                    vec![t("Words"), words.to_string()],
                    vec![t("Dialogue share"), format!("{:.0}%", if words > 0 { dlg_words as f32 * 100.0 / words as f32 } else { 0.0 })],
                    vec![t("Characters"), doc.characters().len().to_string()],
                    vec!["INT".into(), ints.to_string()],
                    vec!["EXT".into(), exts.to_string()],
                    vec![t("Day scenes"), day.to_string()],
                    vec![t("Night scenes"), night.to_string()],
                    vec![t("Target length (pages)"), doc.target_pages.to_string()],
                ];
                for (k, v) in counts {
                    rows.push(vec![format!("{}: {k}", t("Paragraphs")), v.to_string()]);
                }
                ("Statistics".into(), vec![t("Item"), t("Value")], rows)
            }
        }
    }

    fn global_shortcuts(&mut self, ctx: &egui::Context) {
        let (open, save, find, goto, zin, zout) = ctx.input_mut(|i| {
            (
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::O),
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::S),
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::F),
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::G),
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::Plus) || i.consume_key(egui::Modifiers::COMMAND, egui::Key::Equals),
                i.consume_key(egui::Modifiers::COMMAND, egui::Key::Minus),
            )
        });
        if open {
            self.request(Pending::Open, ctx);
        }
        if save {
            self.save(false);
        }
        if find {
            self.dlg.find = true;
        }
        if goto {
            self.dlg.goto = true;
        }
        if zin {
            self.ed.zoom = (self.ed.zoom + 0.1).min(2.5);
        }
        if zout {
            self.ed.zoom = (self.ed.zoom - 0.1).max(0.6);
        }
    }
}

impl eframe::App for App {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.frames += 1;
        // screenshot mode: draw ~120 frames, save the picture and quit
        if self.screenshot_mode {
            ctx.request_repaint();
            if self.frames == 120 && !self.shot_requested {
                ctx.send_viewport_cmd(egui::ViewportCommand::Screenshot(egui::UserData::default()));
                self.shot_requested = true;
            }
            let shot = ctx.input(|i| {
                i.raw.events.iter().find_map(|e| match e {
                    egui::Event::Screenshot { image, .. } => Some(image.clone()),
                    _ => None,
                })
            });
            if let Some(img) = shot {
                if let Some(p) = &self.shot_path {
                    let [w, h] = img.size;
                    let bytes: Vec<u8> = img.pixels.iter().flat_map(|c| c.to_array()).collect();
                    if let Some(parent) = p.parent() {
                        let _ = std::fs::create_dir_all(parent);
                    }
                    if let Some(buf) = image::RgbaImage::from_raw(w as u32, h as u32, bytes) {
                        let _ = buf.save(p);
                    }
                }
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            }
            if self.frames > 400 {
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            }
        }

        if ctx.input(|i| i.viewport().close_requested()) && self.dirty && !self.allow_close && !self.screenshot_mode {
            ctx.send_viewport_cmd(egui::ViewportCommand::CancelClose);
            self.dlg.confirm = Some(Pending::Quit);
        }

        // autosave to a recovery copy
        let now = ctx.input(|i| i.time);
        if self.config.autosave_min > 0 && self.dirty && now - self.last_autosave > self.config.autosave_min as f64 * 60.0 {
            self.last_autosave = now;
            if let Some(dir) = dirs::data_local_dir() {
                let d = dir.join("hongscript").join("autosave");
                let _ = std::fs::create_dir_all(&d);
                let name = self.path.as_ref().and_then(|p| p.file_name()).map(|f| f.to_string_lossy().to_string()).unwrap_or_else(|| "Tanpa-judul.fdx".into());
                let _ = std::fs::write(d.join(name), self.doc.to_fdx());
            }
        }

        let title = format!("{}{} — HongScript", self.path.as_ref().and_then(|p| p.file_name()).map(|f| f.to_string_lossy().to_string()).unwrap_or_else(|| self.t("Untitled")), if self.dirty { " •" } else { "" });
        if self.frames % 30 == 1 {
            ctx.send_viewport_cmd(egui::ViewportCommand::Title(title));
        }

        self.global_shortcuts(ctx);
        self.ensure_layout();

        if !self.focus_mode {
            egui::TopBottomPanel::top("menu").show(ctx, |ui| {
                self.menu_bar(ui, ctx);
            });
            egui::TopBottomPanel::top("toolbar").show(ctx, |ui| {
                ui.add_space(2.0);
                self.toolbar(ui, ctx);
                ui.add_space(2.0);
            });
            egui::TopBottomPanel::bottom("status").show(ctx, |ui| {
                self.status_bar(ui);
            });
            if self.show_nav {
                egui::SidePanel::left("navigator").default_width(270.0).resizable(true).show(ctx, |ui| {
                    self.navigator(ui);
                });
            }
        } else {
            egui::TopBottomPanel::top("focusbar").show(ctx, |ui| {
                ui.horizontal(|ui| {
                    if ui.button(self.t("Exit Focus Mode")).clicked() {
                        self.focus_mode = false;
                    }
                });
            });
        }
        let desk = if self.theme.dark { Color32::from_rgb(24, 25, 28) } else { Color32::from_rgb(206, 208, 212) };
        egui::CentralPanel::default().frame(egui::Frame::new().fill(desk)).show(ctx, |ui| match self.view {
            View::Script => self.editor_ui(ui),
            View::Cards => self.cards_view(ui),
            View::Beats => self.beats_view(ui),
        });
        self.dialogs(ctx);
    }
}

fn title_case(s: &str) -> String {
    s.split(' ')
        .map(|w| {
            let mut c = w.chars();
            match c.next() {
                Some(f) => f.to_uppercase().collect::<String>() + &c.as_str().to_lowercase(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// Next scene number inserted after `prev` in the "1A" scheme: 5 → 5A, 5A → 5B.
pub fn next_insert_number(prev: &str) -> String {
    let p = prev.trim();
    match p.chars().last() {
        Some(c) if c.is_ascii_alphabetic() && c != 'Z' && c != 'z' => {
            let base = &p[..p.len() - 1];
            format!("{base}{}", ((c as u8) + 1) as char)
        }
        Some(c) if c == 'Z' || c == 'z' => format!("{p}A"),
        _ => format!("{p}A"),
    }
}

fn write_smart(doc: &mut Document) {
    let s = doc.smart.clone();
    let st = doc.xml.root.ensure_child("SmartType");
    let set = |st: &mut Element, parent: &str, item: &str, vals: &[String]| {
        let p = st.ensure_child(parent);
        p.children.retain(|n| !matches!(n, Node::Element(e) if e.name == item));
        for v in vals {
            let mut e = Element::new(item);
            e.set_text(v);
            p.children.push(Node::Element(e));
        }
    };
    set(st, "Characters", "Character", &s.characters);
    set(st, "Extensions", "Extension", &s.extensions);
    set(st, "SceneIntros", "SceneIntro", &s.intros);
    set(st, "Locations", "Location", &s.locations);
    set(st, "TimesOfDay", "TimeOfDay", &s.times);
    set(st, "Transitions", "Transition", &s.transitions);
}

fn add_default_tag_categories(doc: &mut Document) {
    let td = doc.xml.root.ensure_child("TagData");
    let cats = td.ensure_child("TagCategories");
    for (i, (name, c)) in template::TAG_CATEGORIES.iter().enumerate() {
        cats.children.push(Node::Element(Element::with_attrs(
            "TagCategory",
            &[("Color", &color_to_fd(*c)), ("Id", &model::new_id()), ("Name", name), ("Number", &(i + 1).to_string()), ("Style", "Bold")],
        )));
    }
    doc.load_settings();
}

fn decode_text(data: &[u8]) -> String {
    if data.starts_with(&[0xEF, 0xBB, 0xBF]) {
        return String::from_utf8_lossy(&data[3..]).to_string();
    }
    if data.starts_with(&[0xFF, 0xFE]) {
        let u: Vec<u16> = data[2..].chunks(2).map(|c| u16::from_le_bytes([c[0], *c.get(1).unwrap_or(&0)])).collect();
        return String::from_utf16_lossy(&u);
    }
    match std::str::from_utf8(data) {
        Ok(s) => s.to_string(),
        Err(_) => data.iter().map(|&b| b as char).collect(),
    }
}

pub fn setup_fonts(ctx: &egui::Context) {
    let mut fonts = egui::FontDefinitions::default();
    for (name, bytes) in [
        ("cousine", &include_bytes!("../assets/fonts/Cousine-Regular.ttf")[..]),
        ("cousine-b", &include_bytes!("../assets/fonts/Cousine-Bold.ttf")[..]),
        ("cousine-i", &include_bytes!("../assets/fonts/Cousine-Italic.ttf")[..]),
        ("cousine-bi", &include_bytes!("../assets/fonts/Cousine-BoldItalic.ttf")[..]),
    ] {
        fonts.font_data.insert(name.to_string(), std::sync::Arc::new(egui::FontData::from_static(bytes)));
        let mut fam = vec![name.to_string()];
        // fall back to egui's default fonts for symbols
        fam.extend(fonts.families.get(&egui::FontFamily::Proportional).cloned().unwrap_or_default());
        fonts.families.insert(egui::FontFamily::Name(name.into()), fam);
    }
    ctx.set_fonts(fonts);
}

pub fn apply_visuals(ctx: &egui::Context, theme: &Theme) {
    let mut v = if theme.dark { egui::Visuals::dark() } else { egui::Visuals::light() };
    let accent = Color32::from_rgb(214, 48, 49);
    v.selection.bg_fill = if theme.dark { Color32::from_rgb(120, 40, 45) } else { Color32::from_rgb(250, 200, 200) };
    v.selection.stroke = egui::Stroke::new(1.0_f32, accent);
    v.hyperlink_color = accent;
    ctx.set_visuals(v);
}
