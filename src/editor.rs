//! The page-view script editor: typing, element behaviour (Enter/Tab), SmartType,
//! selection, clipboard and drawing of pages.

use crate::app::App;
use crate::layout::{self, Line, LineKind, CHAR_IN, LINE_IN};
use crate::model::{Align, Document, Para, StyleFlags, StyleKey};
use eframe::egui::{self, Color32, FontFamily, FontId, Pos2, Rect, Sense, Stroke, Vec2};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Default)]
pub struct Pos {
    pub para: usize,
    pub off: usize,
}

#[derive(Clone, Debug)]
pub struct Popup {
    pub items: Vec<String>,
    pub selected: usize,
    /// Char range in the current paragraph replaced by the chosen item.
    pub from: usize,
    pub to: usize,
    pub kind: PopupKind,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PopupKind {
    Intro,
    Location,
    Time,
    Character,
    Extension,
    Transition,
}

#[derive(Default)]
pub struct EditorState {
    pub cur: Pos,
    pub anchor: Pos,
    pub want_x: Option<f32>,
    pub scroll_to_cursor: bool,
    pub coalesce: bool,
    pub popup: Option<Popup>,
    pub chooser: Option<usize>,
    pub zoom: f32,
    pub dragging: bool,
    pub has_focus: bool,
    pub clip_paras: Option<(String, Vec<Para>)>,
    pub last_click: Option<(f64, Pos, u8)>,
}

pub const PX_PER_IN: f32 = 80.0;
pub const PAGE_GAP: f32 = 24.0;

pub fn page_font(size: f32, s: StyleFlags) -> FontId {
    let fam = match (s.bold, s.italic) {
        (true, true) => "cousine-bi",
        (true, false) => "cousine-b",
        (false, true) => "cousine-i",
        _ => "cousine",
    };
    FontId::new(size, FontFamily::Name(fam.into()))
}

/// Text shown for one line, split into styled pieces.
pub struct Seg {
    pub col: usize,
    pub text: String,
    pub style: StyleFlags,
    pub rev: u32,
    pub tag: Option<u32>,
}

pub fn display_upper(c: char) -> char {
    c.to_uppercase().next().unwrap_or(c)
}

pub fn line_segments(doc: &Document, line: &Line) -> (Vec<Seg>, usize) {
    match &line.kind {
        LineKind::Text => {}
        LineKind::More(t) | LineKind::Contd(t) | LineKind::SceneBottom(t) | LineKind::SceneTop(t) => {
            let caps = !matches!(line.kind, LineKind::More(_));
            let text: String = if caps { t.chars().map(display_upper).collect() } else { t.clone() };
            let len = text.chars().count();
            let pad = align_pad(line.align, line.width, len);
            return (vec![Seg { col: pad, text, style: StyleFlags::default(), rev: 0, tag: None }], pad);
        }
    }
    let p = &doc.paras[line.para];
    let spec = layout::para_spec(doc, p);
    let mut segs = Vec::new();
    let mut pos = 0usize;
    for r in &p.runs {
        if r.inline.is_some() {
            continue;
        }
        let len = r.char_len();
        let a = pos.max(line.start);
        let b = (pos + len).min(line.end);
        if a < b {
            let st = spec.style.union(r.style());
            let mut text: String = r.text.chars().skip(a - pos).take(b - a).map(|c| if c == '\n' || c == '\t' { ' ' } else { c }).collect();
            if st.all_caps {
                text = text.chars().map(display_upper).collect();
            }
            segs.push(Seg { col: a - line.start, text, style: st, rev: r.revision(), tag: r.tag_number() });
        }
        pos += len;
    }
    let visible = {
        let chars: Vec<char> = p.text().chars().skip(line.start).take(line.end - line.start).collect();
        let mut n = chars.len();
        while n > 0 && (chars[n - 1] == ' ' || chars[n - 1] == '\n') {
            n -= 1;
        }
        n
    };
    let pad = align_pad(line.align, line.width, visible);
    for s in segs.iter_mut() {
        s.col += pad;
    }
    (segs, pad)
}

fn align_pad(a: Align, width: usize, len: usize) -> usize {
    match a {
        Align::Center => width.saturating_sub(len) / 2,
        Align::Right => width.saturating_sub(len),
        _ => 0,
    }
}

impl App {
    // --------------------------------------------------------- primitives
    pub fn mark_changed(&mut self) {
        self.doc_ver += 1;
        self.doc.edited = true;
        self.dirty = true;
    }

    pub fn ensure_layout(&mut self) {
        if self.layout_ver != self.doc_ver {
            self.layout = layout::compute(&self.doc);
            self.layout_ver = self.doc_ver;
        }
    }

    pub fn push_undo(&mut self) {
        self.undo.push((self.doc.paras.clone(), self.doc.notes.clone(), self.doc.duals.clone(), self.ed.cur));
        if self.undo.len() > 300 {
            self.undo.remove(0);
        }
        self.redo.clear();
    }

    pub fn begin_edit(&mut self, typing: bool) {
        if !(typing && self.ed.coalesce) {
            self.push_undo();
        }
        self.ed.coalesce = typing;
    }

    pub fn do_undo(&mut self) {
        if let Some((p, n, d, c)) = self.undo.pop() {
            self.redo.push((std::mem::replace(&mut self.doc.paras, p), std::mem::replace(&mut self.doc.notes, n), std::mem::replace(&mut self.doc.duals, d), self.ed.cur));
            self.set_cursor(c, false);
            self.ed.coalesce = false;
            self.mark_changed();
        }
    }

    pub fn do_redo(&mut self) {
        if let Some((p, n, d, c)) = self.redo.pop() {
            self.undo.push((std::mem::replace(&mut self.doc.paras, p), std::mem::replace(&mut self.doc.notes, n), std::mem::replace(&mut self.doc.duals, d), self.ed.cur));
            self.set_cursor(c, false);
            self.ed.coalesce = false;
            self.mark_changed();
        }
    }

    fn adjust_notes(&mut self, f: impl Fn((usize, usize)) -> (usize, usize)) {
        for n in self.doc.notes.iter_mut() {
            n.start = f(n.start);
            n.end = f(n.end);
        }
    }

    fn template_attrs(&self, p: usize) -> Vec<(String, String)> {
        // attributes for new text in an empty paragraph: copy a neighbour's font
        for q in (0..p).rev().take(20) {
            if let Some(r) = self.doc.paras[q].runs.iter().find(|r| r.inline.is_none() && !r.attrs.is_empty()) {
                let mut a: Vec<(String, String)> = r.attrs.iter().filter(|(k, _)| k == "Font" || k == "Size" || k == "AdornmentStyle" || k == "Background" || k == "Color").cloned().collect();
                if r.attr("Style").is_some() {
                    a.push(("Style".into(), String::new()));
                }
                if r.attr("RevisionID").is_some() {
                    a.push(("RevisionID".into(), "0".into()));
                }
                return a;
            }
        }
        Vec::new()
    }

    pub fn op_insert(&mut self, p: usize, o: usize, s: &str) {
        let rev = if self.doc.revisions.mode { self.doc.revisions.active } else { 0 };
        let tpl = self.template_attrs(p);
        self.doc.paras[p].insert(o, s, rev, &tpl);
        let n = s.chars().count();
        self.adjust_notes(|(q, x)| if q == p && x > o { (q, x + n) } else { (q, x) });
        self.mark_changed();
    }

    pub fn op_delete(&mut self, p: usize, a: usize, b: usize) {
        if a >= b {
            return;
        }
        self.doc.paras[p].delete(a, b);
        self.adjust_notes(|(q, x)| {
            if q != p {
                (q, x)
            } else if x > b {
                (q, x - (b - a))
            } else if x > a {
                (q, a)
            } else {
                (q, x)
            }
        });
        self.mark_changed();
    }

    pub fn op_split(&mut self, p: usize, o: usize) {
        let right = self.doc.paras[p].split(o);
        self.doc.paras.insert(p + 1, right);
        self.adjust_notes(|(q, x)| {
            if q == p && x >= o && x > 0 {
                (p + 1, x - o)
            } else if q > p {
                (q + 1, x)
            } else {
                (q, x)
            }
        });
        self.mark_changed();
    }

    pub fn op_merge(&mut self, p: usize) {
        if p + 1 >= self.doc.paras.len() {
            return;
        }
        let l = self.doc.paras[p].char_len();
        let next = self.doc.paras.remove(p + 1);
        if self.doc.paras[p].char_len() == 0 && self.doc.paras[p].runs.iter().all(|r| r.inline.is_none()) {
            let kind = next.kind().to_string();
            let keep_before = std::mem::take(&mut self.doc.paras[p].before);
            let dual = self.doc.paras[p].dual;
            self.doc.paras[p] = next;
            self.doc.paras[p].before.splice(0..0, keep_before);
            self.doc.paras[p].dual = dual;
            let _ = kind;
        } else {
            self.doc.paras[p].append(next);
        }
        self.adjust_notes(|(q, x)| {
            if q == p + 1 {
                (p, l + x)
            } else if q > p + 1 {
                (q - 1, x)
            } else {
                (q, x)
            }
        });
        self.mark_changed();
    }

    pub fn op_insert_para(&mut self, k: usize, para: Para) {
        self.doc.paras.insert(k, para);
        self.adjust_notes(|(q, x)| if q >= k { (q + 1, x) } else { (q, x) });
        self.mark_changed();
    }

    pub fn op_remove_para(&mut self, k: usize) -> Para {
        let p = self.doc.paras.remove(k);
        if self.doc.paras.is_empty() {
            self.doc.paras.push(Para::new("Action", ""));
        }
        self.adjust_notes(|(q, x)| if q > k { (q - 1, x) } else if q == k { (q, 0) } else { (q, x) });
        self.mark_changed();
        p
    }

    // --------------------------------------------------------- selection
    pub fn sel_range(&self) -> (Pos, Pos) {
        let (a, b) = (self.ed.anchor, self.ed.cur);
        if a <= b { (a, b) } else { (b, a) }
    }
    pub fn has_sel(&self) -> bool {
        self.ed.anchor != self.ed.cur
    }
    pub fn clamp_pos(&self, p: Pos) -> Pos {
        let para = p.para.min(self.doc.paras.len().saturating_sub(1));
        Pos { para, off: p.off.min(self.doc.paras[para].char_len()) }
    }
    pub fn set_cursor(&mut self, p: Pos, extend: bool) {
        let p = self.clamp_pos(p);
        self.ed.cur = p;
        if !extend {
            self.ed.anchor = p;
        }
        self.ed.scroll_to_cursor = true;
        self.ed.popup = None;
    }

    pub fn selected_text(&self) -> String {
        let (a, b) = self.sel_range();
        let mut out = String::new();
        for i in a.para..=b.para.min(self.doc.paras.len() - 1) {
            let t: Vec<char> = self.doc.paras[i].text().chars().collect();
            let s = if i == a.para { a.off } else { 0 };
            let e = if i == b.para { b.off } else { t.len() };
            out.extend(t[s.min(t.len())..e.min(t.len())].iter());
            if i != b.para {
                out.push('\n');
            }
        }
        out
    }

    pub fn selected_paras(&self) -> Vec<Para> {
        let (a, b) = self.sel_range();
        let mut v = Vec::new();
        for i in a.para..=b.para {
            let mut p = self.doc.paras[i].clone();
            let len = p.char_len();
            let e = if i == b.para { b.off } else { len };
            let s = if i == a.para { a.off } else { 0 };
            p.delete(e, len);
            p.delete(0, s);
            p.remove_attr("Number");
            p.remove_attr("id");
            p.dual = None;
            if i != a.para {
                // keep scene data only for whole paragraphs
            } else {
                p.before.clear();
            }
            v.push(p);
        }
        v
    }

    pub fn delete_selection(&mut self) -> bool {
        if !self.has_sel() {
            return false;
        }
        let (a, b) = self.sel_range();
        if a.para == b.para {
            self.op_delete(a.para, a.off, b.off);
        } else {
            let len_a = self.doc.paras[a.para].char_len();
            self.op_delete(a.para, a.off, len_a);
            self.op_delete(b.para, 0, b.off);
            for _ in a.para + 1..b.para {
                self.op_remove_para(a.para + 1);
            }
            self.op_merge(a.para);
        }
        self.set_cursor(a, false);
        true
    }

    // --------------------------------------------------------- commands
    pub fn insert_text(&mut self, s: &str) {
        let typed: String = if self.doc.page.smart_quotes { self.smart_quotes(s) } else { s.to_string() };
        self.begin_edit(true);
        self.delete_selection();
        let Pos { para, off } = self.ed.cur;
        // typing ")" before an existing ")" just moves past it
        if typed == ")" {
            let t: Vec<char> = self.doc.paras[para].text().chars().collect();
            if t.get(off) == Some(&')') {
                self.set_cursor(Pos { para, off: off + 1 }, false);
                return;
            }
        }
        self.op_insert(para, off, &typed);
        let n = typed.chars().count();
        self.set_cursor(Pos { para, off: off + n }, false);
        self.auto_detect_heading(para);
        self.update_popup();
    }

    fn smart_quotes(&self, s: &str) -> String {
        let Pos { para, off } = self.ed.cur;
        let t: Vec<char> = self.doc.paras[para].text().chars().collect();
        let mut prev = if off > 0 { t.get(off - 1).copied() } else { None };
        let mut out = String::new();
        for c in s.chars() {
            let open = prev.map(|p| p.is_whitespace() || "([{—-".contains(p)).unwrap_or(true);
            let r = match c {
                '"' => if open { '“' } else { '”' },
                '\'' => if open { '‘' } else { '’' },
                _ => c,
            };
            out.push(r);
            prev = Some(r);
        }
        out
    }

    fn auto_detect_heading(&mut self, para: usize) {
        let p = &self.doc.paras[para];
        if !matches!(p.kind(), "Action" | "General") || p.dual.is_some() {
            return;
        }
        let up = p.text().to_uppercase();
        let triggers = ["INT. ", "EXT. ", "INT/EXT. ", "I/E. ", "EST. ", "INT./EXT. ", "EKS. "];
        if triggers.iter().any(|t| up.starts_with(t)) && up.len() <= 12 {
            self.doc.paras[para].set_kind("Scene Heading");
            self.mark_changed();
        }
    }

    pub fn set_kind_current(&mut self, kind: &str) {
        self.begin_edit(false);
        let (a, b) = self.sel_range();
        for i in a.para..=b.para {
            self.doc.paras[i].set_kind(kind);
        }
        if kind == "Parenthetical" && a.para == b.para && self.doc.paras[a.para].char_len() == 0 {
            self.op_insert(a.para, 0, "()");
            self.set_cursor(Pos { para: a.para, off: 1 }, false);
        }
        self.mark_changed();
        self.ed.chooser = None;
        self.update_popup();
    }

    fn new_para_after(&mut self, kind: &str) {
        let Pos { para, .. } = self.ed.cur;
        let len = self.doc.paras[para].char_len();
        self.op_split(para, len);
        self.doc.paras[para + 1].set_kind(kind);
        self.doc.paras[para + 1].remove_attr("StartsNewPage");
        if self.doc.paras[para + 1].dual.is_some() && matches!(kind, "Scene Heading" | "Action" | "Transition" | "Shot") {
            self.doc.paras[para + 1].dual = None;
        }
        if kind == "Parenthetical" {
            self.op_insert(para + 1, 0, "()");
            self.set_cursor(Pos { para: para + 1, off: 1 }, false);
        } else {
            self.set_cursor(Pos { para: para + 1, off: 0 }, false);
        }
        self.update_popup();
    }

    pub fn key_enter(&mut self) {
        if let Some(pop) = self.ed.popup.clone() {
            self.accept_popup(&pop);
            return;
        }
        self.begin_edit(false);
        self.delete_selection();
        let Pos { para, off } = self.ed.cur;
        let p = &self.doc.paras[para];
        let len = p.char_len();
        if len == 0 && para > 0 {
            // empty paragraph: show the element chooser
            let names = self.doc.element_names();
            let idx = names.iter().position(|n| n == p.kind()).unwrap_or(0);
            self.ed.chooser = Some(idx);
            return;
        }
        let spec = layout::para_spec(&self.doc, p);
        let text: Vec<char> = p.text().chars().collect();
        let at_end = off >= len || (p.kind() == "Parenthetical" && text[off..].iter().all(|&c| c == ')' || c == ' '));
        if at_end {
            self.set_cursor(Pos { para, off: len }, false);
            let next = spec.return_key.clone();
            self.new_para_after(&next);
        } else {
            self.op_split(para, off);
            self.set_cursor(Pos { para: para + 1, off: 0 }, false);
        }
    }

    pub fn key_tab(&mut self, shift: bool) {
        if let Some(pop) = self.ed.popup.clone() {
            self.accept_popup(&pop);
            return;
        }
        let Pos { para, off } = self.ed.cur;
        let p = &self.doc.paras[para];
        let kind = p.kind().to_string();
        if shift {
            // go back to the element whose Tab leads here
            if let Some(prev) = self.doc.specs.iter().find(|s| s.tab_key == kind && s.name != kind).map(|s| s.name.clone()) {
                self.set_kind_current(&prev);
            }
            return;
        }
        let spec = layout::para_spec(&self.doc, p);
        let len = p.char_len();
        if len == 0 || (kind == "Parenthetical" && p.text().trim() == "()") {
            if kind == "Parenthetical" {
                self.begin_edit(false);
                self.op_delete(para, 0, len);
                self.set_cursor(Pos { para, off: 0 }, false);
            }
            self.set_kind_current(&spec.tab_key);
        } else if off >= len || (kind == "Parenthetical" && off + 1 >= len) {
            self.begin_edit(false);
            self.set_cursor(Pos { para, off: len }, false);
            self.new_para_after(&spec.tab_key);
        } else {
            self.set_kind_current(&spec.tab_key);
        }
    }

    pub fn key_backspace(&mut self, word: bool) {
        self.begin_edit(false);
        if self.delete_selection() {
            self.update_popup();
            return;
        }
        let Pos { para, off } = self.ed.cur;
        if off > 0 {
            let start = if word { self.word_left(Pos { para, off }).off } else { off - 1 };
            self.op_delete(para, start, off);
            self.set_cursor(Pos { para, off: start }, false);
        } else if para > 0 {
            let l = self.doc.paras[para - 1].char_len();
            if self.doc.paras[para].dual != self.doc.paras[para - 1].dual && self.doc.paras[para].char_len() > 0 {
                self.doc.paras[para].dual = self.doc.paras[para - 1].dual;
            }
            self.op_merge(para - 1);
            self.set_cursor(Pos { para: para - 1, off: l }, false);
        }
        self.update_popup();
    }

    pub fn key_delete(&mut self, word: bool) {
        self.begin_edit(false);
        if self.delete_selection() {
            return;
        }
        let Pos { para, off } = self.ed.cur;
        let len = self.doc.paras[para].char_len();
        if off < len {
            let end = if word { self.word_right(Pos { para, off }).off } else { off + 1 };
            self.op_delete(para, off, end.min(len));
        } else if para + 1 < self.doc.paras.len() {
            self.op_merge(para);
        }
        self.set_cursor(Pos { para, off }, false);
    }

    pub fn toggle_style(&mut self, key: StyleKey) {
        if !self.has_sel() {
            return;
        }
        self.begin_edit(false);
        let (a, b) = self.sel_range();
        let cur = self.doc.paras[a.para].style_at(a.off + 1);
        let on = !match key {
            StyleKey::Bold => cur.bold,
            StyleKey::Italic => cur.italic,
            StyleKey::Underline => cur.underline,
            StyleKey::Strikeout => cur.strike,
            StyleKey::AllCaps => cur.all_caps,
        };
        for i in a.para..=b.para {
            let len = self.doc.paras[i].char_len();
            let s = if i == a.para { a.off } else { 0 };
            let e = if i == b.para { b.off } else { len };
            self.doc.paras[i].set_style(s, e, key, on);
        }
        self.mark_changed();
    }

    pub fn set_run_attr_selection(&mut self, key: &str, value: Option<&str>) {
        if !self.has_sel() {
            return;
        }
        self.begin_edit(false);
        let (a, b) = self.sel_range();
        for i in a.para..=b.para {
            let len = self.doc.paras[i].char_len();
            let s = if i == a.para { a.off } else { 0 };
            let e = if i == b.para { b.off } else { len };
            self.doc.paras[i].set_run_attr(s, e, key, value);
        }
        self.mark_changed();
    }

    pub fn copy(&mut self, ctx: &egui::Context) {
        if !self.has_sel() {
            return;
        }
        let text = self.selected_text();
        self.ed.clip_paras = Some((text.clone(), self.selected_paras()));
        ctx.copy_text(text);
    }

    pub fn paste(&mut self, text: &str) {
        self.begin_edit(false);
        self.delete_selection();
        let paras: Vec<Para> = match &self.ed.clip_paras {
            Some((t, p)) if t.replace("\r\n", "\n") == text.replace("\r\n", "\n") => p.clone(),
            _ => {
                if text.contains('\n') {
                    crate::export::fountain_to_paras(text)
                } else {
                    vec![Para::new(self.doc.paras[self.ed.cur.para].kind(), text)]
                }
            }
        };
        if paras.is_empty() {
            return;
        }
        let Pos { para, off } = self.ed.cur;
        if paras.len() == 1 {
            let t = paras[0].text();
            self.op_insert(para, off, &t);
            self.set_cursor(Pos { para, off: off + t.chars().count() }, false);
            return;
        }
        // split current paragraph, insert first text at the end of the left part,
        // the middle paragraphs as they are, the last text at the start of the right part
        self.op_split(para, off);
        let first = paras[0].text();
        let left_len = self.doc.paras[para].char_len();
        self.op_insert(para, left_len, &first);
        if left_len == 0 {
            let k = paras[0].kind().to_string();
            self.doc.paras[para].set_kind(&k);
        }
        let mut k = para + 1;
        for p in &paras[1..paras.len() - 1] {
            self.op_insert_para(k, p.clone());
            k += 1;
        }
        let last = paras.last().unwrap();
        let lt = last.text();
        if self.doc.paras[k].char_len() == 0 {
            let lk = last.kind().to_string();
            self.doc.paras[k].set_kind(&lk);
        }
        self.op_insert(k, 0, &lt);
        self.set_cursor(Pos { para: k, off: lt.chars().count() }, false);
    }

    // --------------------------------------------------------- movement
    fn word_left(&self, p: Pos) -> Pos {
        let t: Vec<char> = self.doc.paras[p.para].text().chars().collect();
        let mut i = p.off.min(t.len());
        while i > 0 && !t[i - 1].is_alphanumeric() {
            i -= 1;
        }
        while i > 0 && t[i - 1].is_alphanumeric() {
            i -= 1;
        }
        Pos { para: p.para, off: i }
    }
    fn word_right(&self, p: Pos) -> Pos {
        let t: Vec<char> = self.doc.paras[p.para].text().chars().collect();
        let mut i = p.off;
        while i < t.len() && t[i].is_alphanumeric() {
            i += 1;
        }
        while i < t.len() && !t[i].is_alphanumeric() {
            i += 1;
        }
        Pos { para: p.para, off: i }
    }

    fn move_h(&mut self, dir: i32, word: bool, extend: bool) {
        if !extend && self.has_sel() {
            let (a, b) = self.sel_range();
            self.set_cursor(if dir < 0 { a } else { b }, false);
            return;
        }
        let c = self.ed.cur;
        let np = if dir < 0 {
            if c.off > 0 {
                if word { self.word_left(c) } else { Pos { para: c.para, off: c.off - 1 } }
            } else if c.para > 0 {
                Pos { para: c.para - 1, off: self.doc.paras[c.para - 1].char_len() }
            } else {
                c
            }
        } else {
            let len = self.doc.paras[c.para].char_len();
            if c.off < len {
                if word { self.word_right(c) } else { Pos { para: c.para, off: c.off + 1 } }
            } else if c.para + 1 < self.doc.paras.len() {
                Pos { para: c.para + 1, off: 0 }
            } else {
                c
            }
        };
        self.ed.want_x = None;
        self.set_cursor(np, extend);
    }

    /// (page, index in page.lines) of the line holding a position.
    pub fn line_of(&self, p: Pos) -> Option<(usize, usize)> {
        let lines = self.layout.para_lines.get(p.para)?;
        let mut best = None;
        for &(pg, li) in lines {
            let l = &self.layout.pages[pg].lines[li];
            if p.off >= l.start && (p.off < l.end || best.is_none() || p.off == l.end) {
                best = Some((pg, li));
                if p.off < l.end {
                    break;
                }
            }
        }
        best.or_else(|| lines.first().copied())
    }

    /// x position (inches) of a cursor position.
    pub fn x_of(&self, p: Pos) -> f32 {
        if let Some((pg, li)) = self.line_of(p) {
            let l = &self.layout.pages[pg].lines[li];
            let (_, pad) = line_segments(&self.doc, l);
            l.x + (pad + p.off.saturating_sub(l.start)) as f32 * CHAR_IN
        } else {
            0.0
        }
    }

    fn pos_in_line(&self, pg: usize, li: usize, x_in: f32) -> Pos {
        let l = &self.layout.pages[pg].lines[li];
        let (_, pad) = line_segments(&self.doc, l);
        let col = ((x_in - l.x) / CHAR_IN - pad as f32).round().max(0.0) as usize;
        let mut off = l.start + col;
        let max = if l.end > l.start && self.doc.paras[l.para].text().chars().nth(l.end - 1).map(|c| c == ' ').unwrap_or(false) && l.end < self.doc.paras[l.para].char_len() {
            l.end - 1
        } else {
            l.end
        };
        if off > max {
            off = max;
        }
        Pos { para: l.para, off }
    }

    /// All text lines in reading order: (page, index).
    fn text_lines(&self) -> Vec<(usize, usize)> {
        let mut v = Vec::new();
        for (pg, page) in self.layout.pages.iter().enumerate() {
            let mut idx: Vec<usize> = (0..page.lines.len()).filter(|&i| page.lines[i].kind == LineKind::Text).collect();
            idx.sort_by_key(|&i| (page.lines[i].para, page.lines[i].start));
            for i in idx {
                v.push((pg, i));
            }
        }
        v
    }

    fn move_v(&mut self, lines: i32, extend: bool) {
        self.ensure_layout();
        let cur = self.ed.cur;
        let x = self.ed.want_x.unwrap_or_else(|| self.x_of(cur));
        let all = self.text_lines();
        let Some(here) = self.line_of(cur) else { return };
        let Some(i) = all.iter().position(|&l| l == here) else { return };
        let ni = (i as i64 + lines as i64).clamp(0, all.len() as i64 - 1) as usize;
        let np = if ni == i && lines < 0 {
            Pos { para: cur.para, off: 0 }
        } else if ni == i && lines > 0 {
            Pos { para: cur.para, off: self.doc.paras[cur.para].char_len() }
        } else {
            self.pos_in_line(all[ni].0, all[ni].1, x)
        };
        self.set_cursor(np, extend);
        self.ed.want_x = Some(x);
    }

    fn move_line_edge(&mut self, end: bool, extend: bool) {
        self.ensure_layout();
        if let Some((pg, li)) = self.line_of(self.ed.cur) {
            let l = &self.layout.pages[pg].lines[li];
            let len = self.doc.paras[l.para].char_len();
            let off = if end {
                if l.end < len { l.end.saturating_sub(1).max(l.start) } else { l.end }
            } else {
                l.start
            };
            let p = Pos { para: l.para, off };
            self.ed.want_x = None;
            self.set_cursor(p, extend);
        }
    }

    // --------------------------------------------------------- SmartType
    pub fn update_popup(&mut self) {
        self.ed.popup = None;
        let Pos { para, off } = self.ed.cur;
        let p = &self.doc.paras[para];
        let text: Vec<char> = p.text().chars().collect();
        if off != text.len() {
            return;
        }
        let up: String = text.iter().collect::<String>().to_uppercase();
        let smart = &self.doc.smart;
        let mut items: Vec<String> = Vec::new();
        let (mut from, kind);
        match p.kind() {
            "Scene Heading" => {
                let sep = smart.intro_sep.trim_end();
                let intros: Vec<String> = if smart.intros.is_empty() { crate::template::INTROS.iter().map(|s| s.to_string()).collect() } else { smart.intros.clone() };
                let has_intro = intros.iter().any(|i| up.starts_with(&format!("{i}{sep}")) || up.starts_with(&format!("{i} ")));
                if !has_intro {
                    from = 0;
                    kind = PopupKind::Intro;
                    for i in &intros {
                        if i.starts_with(up.trim()) && up.trim() != i.as_str() {
                            items.push(format!("{i}{}", smart.intro_sep));
                        }
                    }
                } else {
                    let tsep = smart.time_sep.clone();
                    if let Some(ti) = up.rfind(&tsep) {
                        from = up[..ti + tsep.len()].chars().count();
                        kind = PopupKind::Time;
                        let frag = &up[ti + tsep.len()..];
                        let mut times: Vec<String> = smart.times.clone();
                        if times.is_empty() {
                            times = crate::template::TIMES.iter().map(|s| s.to_string()).collect();
                        }
                        for t in times {
                            if t.starts_with(frag) && t != frag {
                                items.push(t);
                            }
                        }
                    } else {
                        // location after the intro
                        let intro_end = intros
                            .iter()
                            .filter_map(|i| {
                                let a = format!("{i}{sep}");
                                if up.starts_with(&a) { Some(a.chars().count()) } else { None }
                            })
                            .max()
                            .unwrap_or(0);
                        let mut fe = intro_end;
                        while fe < text.len() && text[fe] == ' ' {
                            fe += 1;
                        }
                        from = fe;
                        kind = PopupKind::Location;
                        let frag: String = up.chars().skip(fe).collect();
                        if !frag.is_empty() {
                            let mut locs = smart.locations.clone();
                            for &h in &self.doc.scenes() {
                                if let Some(l) = crate::model::heading_location(&self.doc.paras[h].text(), smart) {
                                    if !l.is_empty() && !locs.contains(&l) {
                                        locs.push(l);
                                    }
                                }
                            }
                            for l in locs {
                                if l.to_uppercase().starts_with(&frag) && l.to_uppercase() != frag {
                                    items.push(l.to_uppercase());
                                }
                            }
                        }
                    }
                }
            }
            "Character" => {
                if let Some(pi) = up.rfind('(') {
                    from = up[..pi].chars().count();
                    kind = PopupKind::Extension;
                    let frag = &up[pi..];
                    for e in &smart.extensions {
                        if e.to_uppercase().starts_with(frag) && e.to_uppercase() != frag {
                            items.push(e.clone());
                        }
                    }
                } else {
                    from = 0;
                    kind = PopupKind::Character;
                    let frag = up.trim().to_string();
                    if frag.is_empty() {
                        return;
                    }
                    let mut names: Vec<String> = self.doc.characters().into_iter().map(|c| c.0).collect();
                    for c in &smart.characters {
                        let c = c.to_uppercase();
                        if !names.contains(&c) {
                            names.push(c);
                        }
                    }
                    for n in names {
                        if n.starts_with(&frag) && n != frag {
                            items.push(n);
                        }
                    }
                }
            }
            "Transition" => {
                from = 0;
                kind = PopupKind::Transition;
                let frag = up.trim().to_string();
                let list: Vec<String> = if smart.transitions.is_empty() { crate::template::TRANSITIONS.iter().map(|s| s.to_string()).collect() } else { smart.transitions.clone() };
                for t in list {
                    if t.starts_with(&frag) && t != frag {
                        items.push(t);
                    }
                }
            }
            _ => return,
        }
        if from > text.len() {
            from = text.len();
        }
        items.dedup();
        items.truncate(12);
        if !items.is_empty() {
            self.ed.popup = Some(Popup { items, selected: 0, from, to: text.len(), kind });
        }
    }

    pub fn accept_popup(&mut self, pop: &Popup) {
        let Some(item) = pop.items.get(pop.selected).cloned() else { return };
        self.begin_edit(false);
        let para = self.ed.cur.para;
        self.op_delete(para, pop.from, pop.to);
        let mut ins = item.clone();
        if pop.kind == PopupKind::Location {
            ins.push_str(&self.doc.smart.time_sep.clone());
        }
        if pop.kind == PopupKind::Extension && pop.from > 0 {
            let t: Vec<char> = self.doc.paras[para].text().chars().collect();
            if t.get(pop.from - 1) != Some(&' ') {
                ins = format!(" {ins}");
            }
        }
        self.op_insert(para, pop.from, &ins);
        let off = pop.from + ins.chars().count();
        self.set_cursor(Pos { para, off }, false);
        self.ed.popup = None;
        if matches!(pop.kind, PopupKind::Intro | PopupKind::Location) {
            self.update_popup();
        }
    }

    // --------------------------------------------------------- the widget
    pub fn editor_ui(&mut self, ui: &mut egui::Ui) {
        self.ensure_layout();
        let zoom = self.ed.zoom.max(0.5);
        let ppi = PX_PER_IN * zoom;
        let page_w = self.doc.page.width * ppi;
        let page_h = self.doc.page.height * ppi;
        let n_pages = self.layout.pages.len();
        let total_h = n_pages as f32 * (page_h + PAGE_GAP) + PAGE_GAP;
        let id = ui.make_persistent_id("script-editor");
        let line_px = LINE_IN * ppi;
        let char_px = CHAR_IN * ppi;
        let font_size = line_px; // 12 pt on a 72 pt inch

        let scroll = egui::ScrollArea::both().id_salt("editor-scroll").auto_shrink([false, false]);
        let mut scroll_target: Option<Rect> = None;
        let mut clicked_pos: Option<(Pos, bool, u8)> = None;
        let mut drag_pos: Option<Pos> = None;
        let mut caret_screen: Option<Rect> = None;
        let mut note_clicked: Option<usize> = None;
        scroll.show_viewport(ui, |ui, viewport| {
            let avail_w = ui.available_width().max(page_w + 2.0 * PAGE_GAP);
            let (rect, resp) = ui.allocate_exact_size(Vec2::new(avail_w, total_h), Sense::click_and_drag());
            let resp = resp.on_hover_cursor(egui::CursorIcon::Text);
            let resp = ui.interact(rect, id, Sense::click_and_drag()).union(resp);
            if resp.clicked() || resp.drag_started() {
                resp.request_focus();
            }
            self.ed.has_focus = resp.has_focus();
            if self.ed.has_focus {
                ui.memory_mut(|m| m.set_focus_lock_filter(id, egui::EventFilter { tab: true, horizontal_arrows: true, vertical_arrows: true, escape: true }));
            }
            let painter = ui.painter_at(rect);
            let left = rect.left() + ((avail_w - page_w) / 2.0).max(PAGE_GAP);
            let top0 = rect.top() + PAGE_GAP;
            let body_top_in = self.doc.page.top / 72.0;

            let pos_to_screen = |pg: usize, x_in: f32, y_line: usize| -> Pos2 {
                Pos2::new(left + x_in * ppi, top0 + pg as f32 * (page_h + PAGE_GAP) + body_top_in * ppi + y_line as f32 * line_px)
            };

            // hit testing
            let hit = |pt: Pos2, app: &App| -> Option<Pos> {
                let rel = pt.y - top0;
                let pg = ((rel / (page_h + PAGE_GAP)).floor().max(0.0) as usize).min(n_pages.saturating_sub(1));
                let y_in_page = rel - pg as f32 * (page_h + PAGE_GAP) - body_top_in * ppi;
                let yl = (y_in_page / line_px).floor();
                let x_in = (pt.x - left) / ppi;
                let page = app.layout.pages.get(pg)?;
                let mut best: Option<(f32, usize)> = None;
                for (i, l) in page.lines.iter().enumerate() {
                    if l.kind != LineKind::Text {
                        continue;
                    }
                    let dy = (l.y as f32 - yl).abs();
                    let dx = if x_in < l.x { l.x - x_in } else if x_in > l.x + l.width as f32 * CHAR_IN { x_in - (l.x + l.width as f32 * CHAR_IN) } else { 0.0 };
                    let d = dy * 10.0 + dx;
                    if best.map(|b| d < b.0).unwrap_or(true) {
                        best = Some((d, i));
                    }
                }
                best.map(|(_, i)| app.pos_in_line(pg, i, x_in))
            };

            if let Some(pt) = resp.interact_pointer_pos() {
                if resp.clicked() || resp.drag_started() {
                    if let Some(p) = hit(pt, self) {
                        let shift = ui.input(|i| i.modifiers.shift);
                        let now = ui.input(|i| i.time);
                        let count = match self.ed.last_click {
                            Some((t, lp, c)) if now - t < 0.4 && lp == p => (c % 3) + 1,
                            _ => 1,
                        };
                        clicked_pos = Some((p, shift, count));
                        self.ed.last_click = Some((now, p, count));
                    }
                    // note markers in the left margin
                    for (ni, note) in self.doc.notes.iter().enumerate() {
                        if let Some(&(pg, li)) = self.layout.para_lines.get(note.start.0).and_then(|v| v.first()) {
                            let l = &self.layout.pages[pg].lines[li];
                            let c = pos_to_screen(pg, 0.35, l.y);
                            let r = Rect::from_min_size(c, Vec2::splat(line_px));
                            if r.expand(3.0).contains(pt) {
                                note_clicked = Some(ni);
                            }
                        }
                    }
                } else if resp.dragged() {
                    drag_pos = hit(pt, self);
                }
            }

            // draw visible pages
            let first_pg = ((viewport.top() - PAGE_GAP) / (page_h + PAGE_GAP)).floor().max(0.0) as usize;
            let last_pg = (((viewport.bottom()) / (page_h + PAGE_GAP)).ceil() as usize + 1).min(n_pages);
            let (sa, sb) = self.sel_range();
            let has_sel = sa != sb;
            let header_on = self.header_page_numbers();
            for pg in first_pg..last_pg {
                let ptop = top0 + pg as f32 * (page_h + PAGE_GAP);
                let prect = Rect::from_min_size(Pos2::new(left, ptop), Vec2::new(page_w, page_h));
                painter.rect_filled(prect.translate(Vec2::new(3.0, 4.0)), 2.0, Color32::from_black_alpha(50));
                painter.rect_filled(prect, 0.0, self.theme.page);
                // header page number
                if header_on.0 && (pg > 0 || header_on.1) {
                    let txt = format!("{}.", pg + 1);
                    let x = left + (self.doc.spec("Action").right) * ppi - txt.chars().count() as f32 * char_px;
                    let y = ptop + (self.doc.page.header / 72.0) * ppi;
                    painter.text(Pos2::new(x, y), egui::Align2::LEFT_TOP, txt, page_font(font_size, StyleFlags::default()), self.theme.ink);
                }
                let page = &self.layout.pages[pg];
                for l in &page.lines {
                    let (segs, pad) = line_segments(&self.doc, l);
                    let origin = pos_to_screen(pg, l.x, l.y);
                    // selection background
                    if has_sel && l.kind == LineKind::Text {
                        let s = if l.para == sa.para { sa.off } else if l.para > sa.para { 0 } else { usize::MAX };
                        let e = if l.para == sb.para { sb.off } else if l.para < sb.para { usize::MAX } else { 0 };
                        if l.para >= sa.para && l.para <= sb.para {
                            let a = s.max(l.start);
                            let b = e.min(l.end);
                            if a < b || (a == b && l.para != sb.para && l.end == l.start) {
                                let x0 = origin.x + (pad + a - l.start) as f32 * char_px;
                                let x1 = origin.x + (pad + b - l.start).max(pad + a - l.start + 1) as f32 * char_px;
                                painter.rect_filled(Rect::from_min_max(Pos2::new(x0, origin.y), Pos2::new(x1, origin.y + line_px)), 0.0, self.theme.selection);
                            }
                        }
                    }
                    let mut job = egui::text::LayoutJob::default();
                    let mut col = 0usize;
                    for s in &segs {
                        if s.col > col {
                            job.append(&" ".repeat(s.col - col), 0.0, egui::TextFormat { font_id: page_font(font_size, StyleFlags::default()), color: self.theme.ink, ..Default::default() });
                            col = s.col;
                        }
                        let mut color = self.theme.ink;
                        let mut bg = Color32::TRANSPARENT;
                        if let Some(tn) = s.tag {
                            if let Some(c) = self.doc.tag_def_by_number(tn).and_then(|d| self.doc.tag_cat(&d.cat_id)).map(|c| c.color) {
                                bg = Color32::from_rgba_unmultiplied(c[0], c[1], c[2], 70);
                            }
                        }
                        if s.style.hidden {
                            color = Color32::from_gray(160);
                        }
                        let fmt = egui::TextFormat {
                            font_id: page_font(font_size, s.style),
                            color,
                            background: bg,
                            underline: if s.style.underline { Stroke::new(1.0_f32, color) } else { Stroke::NONE },
                            strikethrough: if s.style.strike { Stroke::new(1.0_f32, color) } else { Stroke::NONE },
                            ..Default::default()
                        };
                        job.append(&s.text, 0.0, fmt);
                        col += s.text.chars().count();
                    }
                    // automatic (CONT'D)
                    if l.kind == LineKind::Text && l.first && self.layout.auto_contd.get(l.para).copied().unwrap_or(false) && l.end >= self.doc.paras[l.para].char_len() {
                        job.append(&format!(" {}", self.doc.mores.dialogue_top), 0.0, egui::TextFormat { font_id: page_font(font_size, StyleFlags::default()), color: self.theme.ink, ..Default::default() });
                    }
                    if !job.sections.is_empty() {
                        let galley = ui.fonts_mut(|f| f.layout_job(job));
                        painter.galley(origin, galley, self.theme.ink);
                    }
                    if l.kind == LineKind::Text {
                        // scene numbers
                        if l.first {
                            let p = &self.doc.paras[l.para];
                            if p.kind() == "Scene Heading" {
                                if let Some(num) = p.number() {
                                    let f = page_font(font_size, StyleFlags::default());
                                    if self.doc.numbering.left {
                                        painter.text(pos_to_screen(pg, self.doc.numbering.left_loc, l.y), egui::Align2::LEFT_TOP, num, f.clone(), self.theme.ink);
                                    }
                                    if self.doc.numbering.right {
                                        painter.text(pos_to_screen(pg, self.doc.numbering.right_loc, l.y), egui::Align2::LEFT_TOP, num, f, self.theme.ink);
                                    }
                                }
                            }
                        }
                        // revision marks
                        let revs = &self.doc.revisions;
                        let mut mark: Option<u32> = None;
                        for s in &segs {
                            if s.rev > 0 && (revs.shown_all || s.rev == revs.active) {
                                mark = Some(s.rev);
                            }
                        }
                        if let Some(r) = mark {
                            let m = revs.sets.iter().find(|s| s.id == r).map(|s| s.mark.clone()).unwrap_or("*".into());
                            painter.text(pos_to_screen(pg, revs.location, l.y), egui::Align2::LEFT_TOP, m, page_font(font_size, StyleFlags { bold: true, ..Default::default() }), self.theme.ink);
                        }
                    }
                }
                // note markers
                for note in &self.doc.notes {
                    if let Some(&(npg, li)) = self.layout.para_lines.get(note.start.0).and_then(|v| v.first()) {
                        if npg == pg {
                            let l = &self.layout.pages[pg].lines[li];
                            let c = note.color();
                            let r = Rect::from_min_size(pos_to_screen(pg, 0.35, l.y), Vec2::splat(line_px * 0.9));
                            painter.rect_filled(r, 2.0, Color32::from_rgb(c[0], c[1], c[2]));
                            painter.rect_stroke(r, 2.0, Stroke::new(1.0_f32, Color32::from_gray(90)), egui::StrokeKind::Inside);
                        }
                    }
                }
                // page number badge at the bottom of the desk
                painter.text(Pos2::new(prect.right() + 6.0, prect.bottom() - 14.0), egui::Align2::LEFT_TOP, format!("{}", pg + 1), FontId::proportional(11.0), self.theme.desk_text);
            }

            // caret
            if let Some((pg, li)) = self.line_of(self.ed.cur) {
                let l = &self.layout.pages[pg].lines[li];
                let x = self.x_of(self.ed.cur);
                let o = pos_to_screen(pg, x, l.y);
                let caret = Rect::from_min_size(o, Vec2::new(1.5, line_px));
                caret_screen = Some(caret);
                if self.ed.has_focus {
                    let t = ui.input(|i| i.time);
                    if (t * 2.0) as i64 % 2 == 0 || self.screenshot_mode {
                        painter.rect_filled(caret, 0.0, self.theme.caret);
                    }
                    ui.ctx().request_repaint_after(std::time::Duration::from_millis(500));
                }
                if self.ed.scroll_to_cursor {
                    scroll_target = Some(caret.expand2(Vec2::new(40.0, line_px * 3.0)));
                }
            }
            if let Some(r) = scroll_target {
                ui.scroll_to_rect(r, None);
                self.ed.scroll_to_cursor = false;
            }
            if let Some(target) = self.scroll_to_para.take() {
                if let Some(&(pg, li)) = self.layout.para_lines.get(target).and_then(|v| v.first()) {
                    let l = &self.layout.pages[pg].lines[li];
                    let o = pos_to_screen(pg, l.x, l.y);
                    ui.scroll_to_rect(Rect::from_min_size(o, Vec2::new(10.0, page_h * 0.6)), Some(egui::Align::TOP));
                }
            }
        });

        if let Some(ni) = note_clicked {
            self.selected_note = Some(ni);
            self.nav_tab = crate::app::NavTab::Notes;
            self.show_nav = true;
        }
        if let Some((p, shift, count)) = clicked_pos {
            self.ed.coalesce = false;
            match count {
                2 => {
                    let a = self.word_left(Pos { para: p.para, off: (p.off + 1).min(self.doc.paras[p.para].char_len()) });
                    let b = self.word_right(p);
                    self.set_cursor(a, false);
                    self.set_cursor(b, true);
                }
                3 => {
                    self.set_cursor(Pos { para: p.para, off: 0 }, false);
                    let len = self.doc.paras[p.para].char_len();
                    self.set_cursor(Pos { para: p.para, off: len }, true);
                }
                _ => self.set_cursor(p, shift),
            }
            self.ed.scroll_to_cursor = false;
            self.ed.want_x = None;
            self.ed.chooser = None;
        }
        if let Some(p) = drag_pos {
            self.ed.cur = self.clamp_pos(p);
            self.ed.popup = None;
        }

        if self.ed.has_focus {
            self.handle_keys(ui.ctx());
        }

        // SmartType popup and element chooser
        if let Some(caret) = caret_screen {
            self.draw_popups(ui.ctx(), caret);
        }
    }

    fn header_page_numbers(&self) -> (bool, bool) {
        match self.doc.xml.root.child("HeaderAndFooter") {
            Some(h) => {
                let visible = h.attr("HeaderVisible") != Some("No");
                let first = h.attr("HeaderFirstPage") == Some("Yes");
                let has_num = h.child("Header").map(|hd| format!("{:?}", hd).contains("Page #")).unwrap_or(false);
                (visible && has_num, first)
            }
            None => (true, false),
        }
    }

    fn draw_popups(&mut self, ctx: &egui::Context, caret: Rect) {
        if let Some(pop) = self.ed.popup.clone() {
            let mut choose: Option<usize> = None;
            egui::Area::new(egui::Id::new("smarttype"))
                .order(egui::Order::Foreground)
                .fixed_pos(caret.left_bottom() + Vec2::new(0.0, 4.0))
                .show(ctx, |ui| {
                    egui::Frame::popup(ui.style()).show(ui, |ui| {
                        ui.set_min_width(180.0);
                        for (i, it) in pop.items.iter().enumerate() {
                            if ui.selectable_label(i == pop.selected, egui::RichText::new(it).monospace()).clicked() {
                                choose = Some(i);
                            }
                        }
                    });
                });
            if let Some(i) = choose {
                let mut p = pop.clone();
                p.selected = i;
                self.accept_popup(&p);
            }
        }
        if let Some(sel) = self.ed.chooser {
            let names = self.doc.element_names();
            let mut choose: Option<String> = None;
            let lang = self.lang;
            egui::Area::new(egui::Id::new("element-chooser"))
                .order(egui::Order::Foreground)
                .fixed_pos(caret.left_bottom() + Vec2::new(0.0, 4.0))
                .show(ctx, |ui| {
                    egui::Frame::popup(ui.style()).show(ui, |ui| {
                        ui.label(egui::RichText::new(crate::i18n::tr(lang, "Change element to")).strong());
                        for (i, n) in names.iter().enumerate() {
                            let label = format!("{}  {}", i, crate::i18n::element_label(lang, n));
                            if ui.selectable_label(i == sel, label).clicked() {
                                choose = Some(n.clone());
                            }
                        }
                    });
                });
            if let Some(n) = choose {
                self.set_kind_current(&n);
            }
        }
    }

    fn handle_keys(&mut self, ctx: &egui::Context) {
        let events = ctx.input(|i| i.events.clone());
        for ev in events {
            match ev {
                egui::Event::Text(t) => {
                    if self.ed.chooser.is_some() {
                        if let Some(d) = t.chars().next().and_then(|c| c.to_digit(10)) {
                            let names = self.doc.element_names();
                            if let Some(n) = names.get(d as usize) {
                                let n = n.clone();
                                self.set_kind_current(&n);
                            }
                        }
                        continue;
                    }
                    self.insert_text(&t);
                }
                egui::Event::Ime(egui::ImeEvent::Commit(t)) => {
                    self.insert_text(&t);
                }
                egui::Event::Copy => self.copy(ctx),
                egui::Event::Cut => {
                    self.copy(ctx);
                    self.begin_edit(false);
                    self.delete_selection();
                }
                egui::Event::Paste(t) => self.paste(&t),
                egui::Event::Key { key, pressed: true, modifiers, .. } => self.on_key(key, modifiers),
                _ => {}
            }
        }
    }

    fn on_key(&mut self, key: egui::Key, m: egui::Modifiers) {
        use egui::Key;
        // element chooser navigation
        if let Some(sel) = self.ed.chooser {
            let n = self.doc.element_names().len();
            match key {
                Key::ArrowDown => self.ed.chooser = Some((sel + 1) % n.max(1)),
                Key::ArrowUp => self.ed.chooser = Some((sel + n - 1) % n.max(1)),
                Key::Enter | Key::Tab => {
                    let name = self.doc.element_names()[sel].clone();
                    self.set_kind_current(&name);
                }
                Key::Escape => self.ed.chooser = None,
                _ => {}
            }
            return;
        }
        if let Some(pop) = self.ed.popup.as_mut() {
            match key {
                Key::ArrowDown => {
                    pop.selected = (pop.selected + 1) % pop.items.len();
                    return;
                }
                Key::ArrowUp => {
                    pop.selected = (pop.selected + pop.items.len() - 1) % pop.items.len();
                    return;
                }
                Key::Escape => {
                    self.ed.popup = None;
                    return;
                }
                _ => {}
            }
        }
        let cmd = m.command;
        let shift = m.shift;
        let word = m.alt || m.ctrl && !m.mac_cmd;
        if cmd {
            // element shortcuts: Ctrl/Cmd + digit
            let digit = match key {
                Key::Num0 => Some(0),
                Key::Num1 => Some(1),
                Key::Num2 => Some(2),
                Key::Num3 => Some(3),
                Key::Num4 => Some(4),
                Key::Num5 => Some(5),
                Key::Num6 => Some(6),
                Key::Num7 => Some(7),
                Key::Num8 => Some(8),
                Key::Num9 => Some(9),
                _ => None,
            };
            if let Some(d) = digit {
                if let Some(name) = self.doc.specs.iter().find(|s| s.shortcut == d.to_string()).map(|s| s.name.clone()) {
                    self.set_kind_current(&name);
                }
                return;
            }
            match key {
                Key::A => {
                    let last = self.doc.paras.len() - 1;
                    self.set_cursor(Pos { para: 0, off: 0 }, false);
                    self.set_cursor(Pos { para: last, off: self.doc.paras[last].char_len() }, true);
                    self.ed.scroll_to_cursor = false;
                }
                Key::Z => {
                    if shift { self.do_redo() } else { self.do_undo() }
                }
                Key::Y => self.do_redo(),
                Key::B => self.toggle_style(StyleKey::Bold),
                Key::I => self.toggle_style(StyleKey::Italic),
                Key::U => self.toggle_style(StyleKey::Underline),
                Key::Home => self.set_cursor(Pos { para: 0, off: 0 }, shift),
                Key::End => {
                    let last = self.doc.paras.len() - 1;
                    self.set_cursor(Pos { para: last, off: self.doc.paras[last].char_len() }, shift);
                }
                Key::ArrowLeft => self.move_h(-1, true, shift),
                Key::ArrowRight => self.move_h(1, true, shift),
                Key::ArrowUp => {
                    let p = Pos { para: self.ed.cur.para.saturating_sub(if self.ed.cur.off == 0 { 1 } else { 0 }), off: 0 };
                    self.set_cursor(p, shift);
                }
                Key::ArrowDown => {
                    let np = (self.ed.cur.para + 1).min(self.doc.paras.len() - 1);
                    self.set_cursor(Pos { para: np, off: 0 }, shift);
                }
                Key::Backspace => self.key_backspace(true),
                Key::Delete => self.key_delete(true),
                Key::Enter => {
                    // Ctrl+Enter: page break before the next paragraph
                    self.key_enter();
                    let p = self.ed.cur.para;
                    self.doc.paras[p].set_attr("StartsNewPage", "Yes");
                    self.mark_changed();
                }
                _ => {}
            }
            return;
        }
        match key {
            Key::ArrowLeft => self.move_h(-1, word, shift),
            Key::ArrowRight => self.move_h(1, word, shift),
            Key::ArrowUp => self.move_v(-1, shift),
            Key::ArrowDown => self.move_v(1, shift),
            Key::PageUp => self.move_v(-(self.layout.lines_per_page as i32 - 4), shift),
            Key::PageDown => self.move_v(self.layout.lines_per_page as i32 - 4, shift),
            Key::Home => self.move_line_edge(false, shift),
            Key::End => self.move_line_edge(true, shift),
            Key::Enter => {
                self.ed.coalesce = false;
                self.key_enter()
            }
            Key::Tab => {
                self.ed.coalesce = false;
                self.key_tab(shift)
            }
            Key::Backspace => self.key_backspace(word),
            Key::Delete => self.key_delete(word),
            Key::Escape => {
                self.ed.popup = None;
                self.ed.anchor = self.ed.cur;
            }
            _ => {}
        }
    }
}
