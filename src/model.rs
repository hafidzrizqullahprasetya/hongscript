//! The script document: paragraphs with styled runs, element settings, and
//! everything else in a Final Draft file kept as an XML tree for lossless saving.

use crate::xml::{self, Element, Node, XmlDocument};
use std::collections::BTreeMap;

// ------------------------------------------------------------------ runs

#[derive(Clone, Debug, PartialEq)]
pub struct Run {
    pub text: String,
    /// Attributes of the original `<Text>` element, in order.
    pub attrs: Vec<(String, String)>,
    /// A non-text inline element (e.g. DynamicLabel) kept as-is; it has no characters.
    pub inline: Option<Element>,
}

impl Run {
    pub fn plain(text: &str) -> Run {
        Run { text: text.to_string(), attrs: Vec::new(), inline: None }
    }
    pub fn attr(&self, k: &str) -> Option<&str> {
        self.attrs.iter().find(|(a, _)| a == k).map(|(_, v)| v.as_str())
    }
    pub fn set_attr(&mut self, k: &str, v: &str) {
        if let Some(s) = self.attrs.iter_mut().find(|(a, _)| a == k) {
            s.1 = v.to_string();
        } else {
            self.attrs.push((k.to_string(), v.to_string()));
        }
    }
    pub fn remove_attr(&mut self, k: &str) {
        self.attrs.retain(|(a, _)| a != k);
    }
    pub fn style(&self) -> StyleFlags {
        StyleFlags::parse(self.attr("Style").unwrap_or(""))
    }
    pub fn char_len(&self) -> usize {
        self.text.chars().count()
    }
    pub fn revision(&self) -> u32 {
        self.attr("RevisionID").and_then(|v| v.parse().ok()).unwrap_or(0)
    }
    pub fn tag_number(&self) -> Option<u32> {
        self.attr("TagNumber").and_then(|v| v.parse().ok())
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct StyleFlags {
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub all_caps: bool,
    pub hidden: bool,
}

impl StyleFlags {
    pub fn parse(s: &str) -> StyleFlags {
        let mut f = StyleFlags::default();
        for part in s.split('+') {
            match part.trim() {
                "Bold" => f.bold = true,
                "Italic" => f.italic = true,
                "Underline" | "DoubleUnderline" | "DottedUnderline" | "WordUnderline" => f.underline = true,
                "Strikeout" => f.strike = true,
                "AllCaps" => f.all_caps = true,
                "HiddenText" => f.hidden = true,
                _ => {}
            }
        }
        f
    }
    pub fn union(self, o: StyleFlags) -> StyleFlags {
        StyleFlags {
            bold: self.bold || o.bold,
            italic: self.italic || o.italic,
            underline: self.underline || o.underline,
            strike: self.strike || o.strike,
            all_caps: self.all_caps || o.all_caps,
            hidden: self.hidden || o.hidden,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StyleKey {
    Bold,
    Italic,
    Underline,
    Strikeout,
    AllCaps,
}

impl StyleKey {
    pub fn token(self) -> &'static str {
        match self {
            StyleKey::Bold => "Bold",
            StyleKey::Italic => "Italic",
            StyleKey::Underline => "Underline",
            StyleKey::Strikeout => "Strikeout",
            StyleKey::AllCaps => "AllCaps",
        }
    }
}

fn style_set(style: &str, key: StyleKey, on: bool) -> String {
    let mut parts: Vec<String> = style.split('+').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
    parts.retain(|p| p != key.token());
    if on {
        parts.push(key.token().to_string());
    }
    // Final Draft writes styles in a fixed order.
    let order = ["Bold", "Italic", "Underline", "DoubleUnderline", "DottedUnderline", "WordUnderline", "Strikeout", "AllCaps", "HiddenText"];
    parts.sort_by_key(|p| order.iter().position(|o| o == p).unwrap_or(99));
    parts.join("+")
}

// ------------------------------------------------------------- paragraphs

#[derive(Clone, Debug, PartialEq)]
pub struct Para {
    /// Attributes of `<Paragraph>` in order (including Type, Number, id).
    pub attrs: Vec<(String, String)>,
    pub runs: Vec<Run>,
    /// Non-text children before the first Text (SceneProperties, ...).
    pub before: Vec<Node>,
    /// Non-text children after the last Text.
    pub after: Vec<Node>,
    /// Index of the dual-dialogue wrapper this paragraph belongs to.
    pub dual: Option<usize>,
}

pub const FORMAT_ATTRS: [&str; 9] =
    ["Alignment", "FirstIndent", "Leading", "LeftIndent", "RightIndent", "SpaceBefore", "Spacing", "StartsNewPage", "OutlineLevel"];

impl Para {
    pub fn new(kind: &str, text: &str) -> Para {
        let mut p = Para { attrs: vec![("Type".into(), kind.into())], runs: Vec::new(), before: Vec::new(), after: Vec::new(), dual: None };
        if !text.is_empty() {
            p.runs.push(Run::plain(text));
        }
        p
    }
    pub fn attr(&self, k: &str) -> Option<&str> {
        self.attrs.iter().find(|(a, _)| a == k).map(|(_, v)| v.as_str())
    }
    pub fn set_attr(&mut self, k: &str, v: &str) {
        if let Some(s) = self.attrs.iter_mut().find(|(a, _)| a == k) {
            s.1 = v.to_string();
        } else {
            self.attrs.push((k.to_string(), v.to_string()));
        }
    }
    pub fn remove_attr(&mut self, k: &str) {
        self.attrs.retain(|(a, _)| a != k);
    }
    pub fn kind(&self) -> &str {
        self.attr("Type").unwrap_or("General")
    }
    pub fn set_kind(&mut self, k: &str) {
        if self.kind() == k {
            return;
        }
        self.set_attr("Type", k);
        for a in FORMAT_ATTRS {
            if a != "StartsNewPage" {
                self.remove_attr(a);
            }
        }
        if k != "Scene Heading" {
            self.remove_attr("Number");
        }
    }
    pub fn text(&self) -> String {
        let mut s = String::new();
        for r in &self.runs {
            s.push_str(&r.text);
        }
        s
    }
    pub fn char_len(&self) -> usize {
        self.runs.iter().map(|r| r.char_len()).sum()
    }
    pub fn number(&self) -> Option<&str> {
        self.attr("Number").filter(|s| !s.is_empty())
    }
    pub fn starts_new_page(&self) -> Option<bool> {
        self.attr("StartsNewPage").map(|v| v == "Yes")
    }

    /// Run index and offset inside it for a char position. Positions at a run
    /// boundary belong to the run on the left (so typing continues its style).
    fn locate(&self, pos: usize) -> Option<(usize, usize)> {
        let mut acc = 0;
        let mut last_text = None;
        for (i, r) in self.runs.iter().enumerate() {
            if r.inline.is_some() {
                continue;
            }
            let l = r.char_len();
            if pos <= acc + l {
                return Some((i, pos - acc));
            }
            acc += l;
            last_text = Some((i, l));
        }
        last_text
    }

    /// Splits runs so that `pos` is a run boundary; returns the index of the
    /// first run starting at or after `pos`.
    fn split_at_boundary(&mut self, pos: usize) -> usize {
        let mut acc = 0;
        let mut i = 0;
        while i < self.runs.len() {
            let l = self.runs[i].char_len();
            if self.runs[i].inline.is_some() {
                if acc >= pos {
                    return i;
                }
                i += 1;
                continue;
            }
            if pos == acc {
                return i;
            }
            if pos < acc + l {
                let off = pos - acc;
                let byte = char_to_byte(&self.runs[i].text, off);
                let right = self.runs[i].text[byte..].to_string();
                self.runs[i].text.truncate(byte);
                let mut r2 = self.runs[i].clone();
                r2.text = right;
                self.runs.insert(i + 1, r2);
                return i + 1;
            }
            acc += l;
            i += 1;
        }
        self.runs.len()
    }

    /// Inserts text at `pos`. `revision` > 0 marks the inserted text with that
    /// revision set; `template` gives attributes for a paragraph with no runs.
    pub fn insert(&mut self, pos: usize, s: &str, revision: u32, template: &[(String, String)]) {
        if s.is_empty() {
            return;
        }
        match self.locate(pos) {
            None => {
                let mut r = Run { text: s.to_string(), attrs: template.to_vec(), inline: None };
                if revision > 0 {
                    r.set_attr("RevisionID", &revision.to_string());
                }
                self.runs.push(r);
            }
            Some((ri, off)) => {
                let cur_rev = self.runs[ri].revision();
                if revision > 0 && cur_rev != revision {
                    let idx = self.split_at_boundary(pos);
                    let base = if idx > 0 { idx - 1 } else { 0 };
                    let mut r = self.runs.get(base).cloned().unwrap_or_else(|| Run::plain(""));
                    r.inline = None;
                    r.text = s.to_string();
                    r.set_attr("RevisionID", &revision.to_string());
                    r.remove_attr("TagNumber");
                    self.runs.insert(idx, r);
                } else {
                    let byte = char_to_byte(&self.runs[ri].text, off);
                    self.runs[ri].text.insert_str(byte, s);
                }
            }
        }
    }

    pub fn delete(&mut self, a: usize, b: usize) {
        if a >= b {
            return;
        }
        let i = self.split_at_boundary(a);
        let j = self.split_at_boundary(b);
        let removed: Vec<Run> = self.runs.drain(i..j).collect();
        // keep inline elements that fell inside the range
        let mut k = i;
        for r in removed {
            if r.inline.is_some() {
                self.runs.insert(k, r);
                k += 1;
            }
        }
        self.normalize();
    }

    /// Splits the paragraph at `pos`; self keeps the left part, the right part
    /// (same element, no Number/id/SceneProperties) is returned.
    pub fn split(&mut self, pos: usize) -> Para {
        let i = self.split_at_boundary(pos);
        let right_runs: Vec<Run> = self.runs.drain(i..).collect();
        let mut attrs: Vec<(String, String)> = self.attrs.iter().filter(|(k, _)| k != "Number" && k != "id").cloned().collect();
        attrs.retain(|(k, _)| k != "StartsNewPage" || true);
        let mut right = Para { attrs, runs: right_runs, before: Vec::new(), after: Vec::new(), dual: self.dual };
        right.normalize();
        if right.runs.is_empty() {
            if let Some(last) = self.runs.iter().rev().find(|r| r.inline.is_none()) {
                let mut r = last.clone();
                r.text.clear();
                r.remove_attr("TagNumber");
                right.runs.push(r);
            }
        }
        self.normalize();
        right
    }

    pub fn append(&mut self, other: Para) {
        self.runs.extend(other.runs);
        self.after.extend(other.after);
        self.normalize();
    }

    pub fn set_style(&mut self, a: usize, b: usize, key: StyleKey, on: bool) {
        if a >= b {
            return;
        }
        let i = self.split_at_boundary(a);
        let j = self.split_at_boundary(b);
        for r in &mut self.runs[i..j] {
            if r.inline.is_some() {
                continue;
            }
            let ns = style_set(r.attr("Style").unwrap_or(""), key, on);
            r.set_attr("Style", &ns);
        }
        self.normalize();
    }

    pub fn style_at(&self, pos: usize) -> StyleFlags {
        match self.locate(pos) {
            Some((i, _)) => self.runs[i].style(),
            None => StyleFlags::default(),
        }
    }

    pub fn set_run_attr(&mut self, a: usize, b: usize, key: &str, value: Option<&str>) {
        if a >= b {
            return;
        }
        let i = self.split_at_boundary(a);
        let j = self.split_at_boundary(b);
        for r in &mut self.runs[i..j] {
            if r.inline.is_some() {
                continue;
            }
            match value {
                Some(v) => r.set_attr(key, v),
                None => r.remove_attr(key),
            }
        }
        self.normalize();
    }

    pub fn set_all_runs_attr(&mut self, key: &str, value: &str) {
        for r in &mut self.runs {
            if r.inline.is_none() && r.attr(key).is_some() {
                r.set_attr(key, value);
            }
        }
        self.normalize();
    }

    /// Merges neighbouring runs with identical attributes and drops empty runs
    /// (keeping one empty run when the paragraph would otherwise lose its attributes).
    pub fn normalize(&mut self) {
        let mut out: Vec<Run> = Vec::with_capacity(self.runs.len());
        for r in self.runs.drain(..) {
            if r.inline.is_none() && r.text.is_empty() {
                if out.is_empty() {
                    out.push(r);
                }
                continue;
            }
            if let Some(last) = out.last_mut() {
                if last.inline.is_none() && r.inline.is_none() && (last.attrs == r.attrs || last.text.is_empty()) {
                    if last.text.is_empty() {
                        *last = r;
                    } else {
                        last.text.push_str(&r.text);
                    }
                    continue;
                }
            }
            out.push(r);
        }
        self.runs = out;
    }

    // -------- scene properties (index card data)
    pub fn scene_props(&self) -> Option<&Element> {
        self.before.iter().chain(self.after.iter()).find_map(|n| match n {
            Node::Element(e) if e.name == "SceneProperties" => Some(e),
            _ => None,
        })
    }
    pub fn scene_props_mut(&mut self) -> &mut Element {
        let pos = self.before.iter().position(|n| matches!(n, Node::Element(e) if e.name == "SceneProperties"));
        let idx = match pos {
            Some(i) => i,
            None => {
                let mut e = Element::new("SceneProperties");
                e.set_attr("Length", "");
                e.set_attr("Page", "");
                e.set_attr("Title", "");
                self.before.insert(0, Node::Element(e));
                0
            }
        };
        match &mut self.before[idx] {
            Node::Element(e) => e,
            _ => unreachable!(),
        }
    }
    pub fn scene_title(&self) -> String {
        self.scene_props().and_then(|e| e.attr("Title")).unwrap_or("").to_string()
    }
    pub fn scene_summary(&self) -> String {
        self.scene_props().and_then(|e| e.child("Summary")).map(rich_text_of).unwrap_or_default()
    }
    pub fn set_scene_summary(&mut self, text: &str) {
        let sp = self.scene_props_mut();
        let sum = sp.ensure_child("Summary");
        sum.children.clear();
        sum.children.push(Node::Element(note_paragraph(text, "Arial")));
    }
    pub fn scene_color(&self) -> Option<String> {
        self.scene_props().and_then(|e| e.attr("Color")).map(|s| s.to_string())
    }
}

pub fn char_to_byte(s: &str, ci: usize) -> usize {
    s.char_indices().nth(ci).map(|(b, _)| b).unwrap_or(s.len())
}

/// Text of all `<Text>` descendants, paragraphs joined with newlines.
pub fn rich_text_of(el: &Element) -> String {
    let mut lines = Vec::new();
    for p in el.elements_named("Paragraph") {
        let mut s = String::new();
        for t in p.elements_named("Text") {
            s.push_str(&t.text());
        }
        lines.push(s);
    }
    lines.join("\n")
}

/// A paragraph in the side-note style Final Draft uses for notes and summaries.
pub fn note_paragraph(text: &str, font: &str) -> Element {
    let mut wrapper = Element::new("__wrap");
    for (i, line) in text.split('\n').enumerate() {
        let _ = i;
        let mut p = Element::with_attrs(
            "Paragraph",
            &[
                ("Alignment", "Left"),
                ("FirstIndent", "0.00"),
                ("Leading", "Regular"),
                ("LeftIndent", "0.00"),
                ("RightIndent", "1.39"),
                ("SpaceBefore", "0"),
                ("Spacing", "1"),
                ("StartsNewPage", "No"),
            ],
        );
        if !line.is_empty() {
            let mut t = Element::with_attrs(
                "Text",
                &[("AdornmentStyle", "0"), ("Background", "#FFFFFFFFFFFF"), ("Color", "#000000000000"), ("Font", font), ("RevisionID", "0"), ("Size", "12"), ("Style", "")],
            );
            t.children.push(Node::Text(line.to_string()));
            p.children.push(Node::Element(t));
        }
        wrapper.children.push(Node::Element(p));
    }
    // single paragraph is the common case; multi-line text becomes one paragraph
    // per line, which callers flatten.
    if wrapper.children.len() == 1 {
        if let Node::Element(p) = wrapper.children.remove(0) {
            return p;
        }
    }
    wrapper
}

pub fn set_rich_text(el: &mut Element, text: &str, font: &str) {
    el.children.retain(|n| !matches!(n, Node::Element(e) if e.name == "Paragraph"));
    let p = note_paragraph(text, font);
    if p.name == "__wrap" {
        for c in p.children {
            el.children.push(c);
        }
    } else {
        el.children.push(Node::Element(p));
    }
}

// --------------------------------------------------------- element settings

#[derive(Clone, Debug)]
pub struct ElementSpec {
    pub name: String,
    pub left: f32,
    pub right: f32,
    pub first: f32,
    pub space_before: f32,
    pub spacing: f32,
    pub align: Align,
    pub starts_new_page: bool,
    pub style: StyleFlags,
    pub font_size: f32,
    pub return_key: String,
    pub tab_key: String,
    pub paginate_as: String,
    pub shortcut: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Align {
    Left,
    Center,
    Right,
    Full,
}

impl Align {
    pub fn parse(s: &str) -> Align {
        match s {
            "Center" => Align::Center,
            "Right" => Align::Right,
            "Full" => Align::Full,
            _ => Align::Left,
        }
    }
}

/// HongScript's own defaults for standard screenplay elements (inches from the
/// left paper edge, space before in points). See MECHANICS.md.
pub fn default_specs() -> Vec<ElementSpec> {
    let mk = |name: &str, l: f32, r: f32, f: f32, sb: f32, al: Align, caps: bool, ret: &str, tab: &str, pag: &str, sc: &str| ElementSpec {
        name: name.into(),
        left: l,
        right: r,
        first: f,
        space_before: sb,
        spacing: 1.0,
        align: al,
        starts_new_page: false,
        style: StyleFlags { all_caps: caps, ..Default::default() },
        font_size: 12.0,
        return_key: ret.into(),
        tab_key: tab.into(),
        paginate_as: pag.into(),
        shortcut: sc.into(),
    };
    let mut v = vec![
        mk("General", 1.5, 7.5, 0.0, 0.0, Align::Left, false, "General", "General", "General", "0"),
        mk("Scene Heading", 1.5, 7.5, 0.0, 24.0, Align::Left, true, "Action", "Action", "Scene Heading", "1"),
        mk("Action", 1.5, 7.5, 0.0, 12.0, Align::Left, false, "Action", "Character", "Action", "2"),
        mk("Character", 3.5, 7.25, 0.0, 12.0, Align::Left, true, "Dialogue", "Transition", "Character", "3"),
        mk("Parenthetical", 3.0, 5.5, -0.1, 0.0, Align::Left, false, "Dialogue", "Dialogue", "Parenthetical", "4"),
        mk("Dialogue", 2.5, 6.0, 0.0, 0.0, Align::Left, false, "Action", "Parenthetical", "Dialogue", "5"),
        mk("Transition", 5.5, 7.1, 0.0, 12.0, Align::Right, true, "Scene Heading", "Scene Heading", "Transition", "6"),
        mk("Shot", 1.5, 7.5, 0.0, 12.0, Align::Left, true, "Action", "Action", "Scene Heading", "7"),
        mk("Cast List", 1.5, 7.5, 0.0, 0.0, Align::Left, false, "Action", "Action", "Action", "8"),
        mk("New Act", 1.0, 7.5, 0.0, 12.0, Align::Center, true, "Scene Heading", "Scene Heading", "Scene Heading", "9"),
        mk("End of Act", 1.0, 7.5, 0.0, 24.0, Align::Center, true, "New Act", "New Act", "Character", ""),
        mk("Summary", 0.875, 7.5, 0.0, 12.0, Align::Left, false, "Summary", "Outline 1", "Outline Body", ""),
        mk("Outline 1", 0.875, 7.5, 0.0, 16.0, Align::Left, true, "Summary", "Outline 2", "Outline", ""),
        mk("Outline 2", 1.125, 7.5, 0.0, 14.0, Align::Left, true, "Summary", "Outline 3", "Outline", ""),
        mk("Outline 3", 1.375, 7.5, 0.0, 12.0, Align::Left, false, "Summary", "Summary", "Outline", ""),
    ];
    for s in v.iter_mut() {
        if s.name == "New Act" {
            s.starts_new_page = true;
            s.style.underline = true;
        }
        if s.name == "End of Act" {
            s.style.underline = true;
        }
    }
    v
}

fn parse_spec(el: &Element, fallback: &ElementSpec) -> ElementSpec {
    let mut s = fallback.clone();
    s.name = el.attr("Type").unwrap_or(&fallback.name).to_string();
    if let Some(f) = el.child("FontSpec") {
        s.style = StyleFlags::parse(f.attr("Style").unwrap_or(""));
        if let Some(sz) = f.attr("Size").and_then(|v| v.parse().ok()) {
            s.font_size = sz;
        }
    }
    if let Some(p) = el.child("ParagraphSpec") {
        let num = |k: &str, d: f32| p.attr(k).and_then(|v| v.parse::<f32>().ok()).unwrap_or(d);
        s.left = num("LeftIndent", s.left);
        s.right = num("RightIndent", s.right);
        s.first = num("FirstIndent", s.first);
        s.space_before = num("SpaceBefore", s.space_before);
        s.spacing = num("Spacing", s.spacing);
        if let Some(a) = p.attr("Alignment") {
            s.align = Align::parse(a);
        }
        if let Some(v) = p.attr("StartsNewPage") {
            s.starts_new_page = v == "Yes";
        }
    }
    if let Some(b) = el.child("Behavior") {
        if let Some(v) = b.attr("ReturnKey") {
            s.return_key = v.into();
        }
        if let Some(v) = b.attr("TabKey") {
            s.tab_key = v.into();
        }
        if let Some(v) = b.attr("PaginateAs") {
            s.paginate_as = v.into();
        }
        if let Some(v) = b.attr("Shortcut") {
            s.shortcut = v.into();
        }
    }
    s
}

fn spec_to_xml(s: &ElementSpec) -> Element {
    let mut el = Element::with_attrs("ElementSettings", &[("Type", &s.name)]);
    let mut style = String::new();
    for (on, k) in [(s.style.bold, StyleKey::Bold), (s.style.italic, StyleKey::Italic), (s.style.underline, StyleKey::Underline), (s.style.all_caps, StyleKey::AllCaps)] {
        if on {
            style = style_set(&style, k, true);
        }
    }
    el.children.push(Node::Element(Element::with_attrs(
        "FontSpec",
        &[("AdornmentStyle", "0"), ("Font", FONT_NAME), ("RevisionID", "0"), ("Size", &format!("{}", s.font_size)), ("Style", &style)],
    )));
    let al = match s.align {
        Align::Left => "Left",
        Align::Center => "Center",
        Align::Right => "Right",
        Align::Full => "Full",
    };
    el.children.push(Node::Element(Element::with_attrs(
        "ParagraphSpec",
        &[
            ("Alignment", al),
            ("FirstIndent", &format!("{:.2}", s.first)),
            ("Leading", "Regular"),
            ("LeftIndent", &fmt_in(s.left)),
            ("RightIndent", &fmt_in(s.right)),
            ("SpaceBefore", &format!("{}", s.space_before)),
            ("Spacing", &format!("{}", s.spacing)),
            ("StartsNewPage", if s.starts_new_page { "Yes" } else { "No" }),
            ("Type", &s.name),
        ],
    )));
    el.children.push(Node::Element(Element::with_attrs(
        "Behavior",
        &[("PaginateAs", &s.paginate_as), ("ReturnKey", &s.return_key), ("TabKey", &s.tab_key), ("Shortcut", &s.shortcut)],
    )));
    el
}

fn fmt_in(v: f32) -> String {
    let s = format!("{:.3}", v);
    let s = s.trim_end_matches('0').to_string();
    if s.ends_with('.') { format!("{s}00") } else if s.split('.').nth(1).map(|d| d.len()).unwrap_or(0) == 1 { format!("{s}0") } else { s }
}

/// Font name HongScript writes into files it creates. Final Draft falls back to
/// its own Courier when the font is not installed.
pub const FONT_NAME: &str = "Courier Prime";

// ----------------------------------------------------------- other settings

#[derive(Clone, Debug)]
pub struct PageSetup {
    pub width: f32,
    pub height: f32,
    pub top: f32,
    pub bottom: f32,
    pub header: f32,
    pub footer: f32,
    pub break_at_sentences: bool,
    pub smart_quotes: bool,
}

#[derive(Clone, Debug)]
pub struct Mores {
    pub dialogue_bottom: String,
    pub dialogue_top: String,
    pub bottom_on: bool,
    pub top_on: bool,
    pub auto_contd: bool,
    pub scene_bottom: String,
    pub scene_top: String,
    pub scene_bottom_on: bool,
    pub scene_top_on: bool,
    pub scene_contd_number: bool,
}

#[derive(Clone, Debug, Default)]
pub struct SmartLists {
    pub characters: Vec<String>,
    pub extensions: Vec<String>,
    pub intros: Vec<String>,
    pub intro_sep: String,
    pub locations: Vec<String>,
    pub times: Vec<String>,
    pub time_sep: String,
    pub transitions: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct RevisionSet {
    pub id: u32,
    pub name: String,
    pub mark: String,
    pub color: [u8; 3],
}

#[derive(Clone, Debug)]
pub struct Revisions {
    pub active: u32,
    pub mode: bool,
    pub location: f32,
    pub sets: Vec<RevisionSet>,
    pub shown_all: bool,
}

#[derive(Clone, Debug)]
pub struct SceneNumbering {
    pub left: bool,
    pub right: bool,
    pub left_loc: f32,
    pub right_loc: f32,
}

#[derive(Clone, Debug)]
pub struct TagCategory {
    pub id: String,
    pub name: String,
    pub number: u32,
    pub color: [u8; 3],
}

#[derive(Clone, Debug)]
pub struct TagDef {
    pub id: String,
    pub cat_id: String,
    pub label: String,
    pub number: u32,
}

#[derive(Clone, Debug)]
pub struct ScriptNote {
    /// The original element (kept for unknown attributes and rich text).
    pub el: Element,
    /// Anchor (paragraph index, char offset) for start and end of the range.
    pub start: (usize, usize),
    pub end: (usize, usize),
}

impl ScriptNote {
    pub fn title(&self) -> String {
        self.el.attr("Name").unwrap_or("").to_string()
    }
    pub fn body(&self) -> String {
        rich_text_of(&self.el)
    }
    pub fn color(&self) -> [u8; 3] {
        self.el.attr("Color").map(parse_color).unwrap_or([255, 210, 80])
    }
    pub fn kind(&self) -> String {
        self.el.attr("Type").unwrap_or("").to_string()
    }
}

#[derive(Clone, Debug)]
pub struct Beat {
    pub el: Element,
    pub pos: [f32; 2],
    pub size: [f32; 2],
    pub item: Option<Element>,
}

impl Beat {
    pub fn id(&self) -> String {
        self.el.attr("Id").unwrap_or("").to_string()
    }
    pub fn title(&self) -> String {
        self.el.attr("Title").unwrap_or("").to_string()
    }
    pub fn body(&self) -> String {
        self.el.child("Content").map(rich_text_of).unwrap_or_default()
    }
    pub fn color(&self) -> Option<[u8; 3]> {
        self.el.attr("Color").map(parse_color)
    }
}

/// Final Draft colours are `#RRRRGGGGBBBB` (16 bits per channel).
pub fn parse_color(s: &str) -> [u8; 3] {
    let h = s.trim_start_matches('#');
    let parse = |part: &str| u8::from_str_radix(part.get(0..2).unwrap_or("00"), 16).unwrap_or(0);
    if h.len() >= 12 {
        [parse(&h[0..4]), parse(&h[4..8]), parse(&h[8..12])]
    } else if h.len() >= 6 {
        [parse(&h[0..2]), parse(&h[2..4]), parse(&h[4..6])]
    } else {
        [0, 0, 0]
    }
}

pub fn color_to_fd(c: [u8; 3]) -> String {
    format!("#{:02X}{:02X}{:02X}{:02X}{:02X}{:02X}", c[0], c[0], c[1], c[1], c[2], c[2])
}

// ------------------------------------------------------------------ document

#[derive(Clone, Debug)]
pub struct DualWrap {
    pub attrs: Vec<(String, String)>,
    /// Non-paragraph children of `<DualDialogue>` (spell-check lists...).
    pub extra: Vec<Node>,
    /// Children of the wrapping paragraph after `<DualDialogue>` (often an empty `<Text/>`).
    pub tail: Vec<Node>,
}

#[derive(Clone)]
pub struct Document {
    pub xml: XmlDocument,
    pub paras: Vec<Para>,
    pub duals: Vec<DualWrap>,
    /// Non-paragraph children of `<Content>` with the paragraph index they preceded.
    pub content_extra: Vec<(usize, Node)>,
    pub title_page: Vec<Para>,
    pub notes: Vec<ScriptNote>,
    pub beats: Vec<Beat>,
    pub specs: Vec<ElementSpec>,
    pub page: PageSetup,
    pub mores: Mores,
    pub smart: SmartLists,
    pub revisions: Revisions,
    pub numbering: SceneNumbering,
    pub tag_cats: Vec<TagCategory>,
    pub tag_defs: Vec<TagDef>,
    pub target_pages: u32,
    pub edited: bool,
}

impl Document {
    // ---------------------------------------------------------- loading
    pub fn from_fdx(data: &str) -> Result<Document, String> {
        let xml = xml::parse(data)?;
        if xml.root.name != "FinalDraft" {
            return Err("Bukan file Final Draft (tidak ada <FinalDraft>)".into());
        }
        let mut doc = Document {
            xml,
            paras: Vec::new(),
            duals: Vec::new(),
            content_extra: Vec::new(),
            title_page: Vec::new(),
            notes: Vec::new(),
            beats: Vec::new(),
            specs: Vec::new(),
            page: PageSetup { width: 8.5, height: 11.0, top: 72.0, bottom: 72.0, header: 36.0, footer: 36.0, break_at_sentences: true, smart_quotes: true },
            mores: Mores {
                dialogue_bottom: "(MORE)".into(),
                dialogue_top: "(CONT'D)".into(),
                bottom_on: true,
                top_on: true,
                auto_contd: true,
                scene_bottom: "(CONTINUED)".into(),
                scene_top: "CONTINUED:".into(),
                scene_bottom_on: false,
                scene_top_on: false,
                scene_contd_number: false,
            },
            smart: SmartLists::default(),
            revisions: Revisions { active: 1, mode: false, location: 7.75, sets: Vec::new(), shown_all: false },
            numbering: SceneNumbering { left: true, right: true, left_loc: 0.75, right_loc: 7.38 },
            tag_cats: Vec::new(),
            tag_defs: Vec::new(),
            target_pages: 120,
            edited: false,
        };
        doc.load_content();
        doc.load_settings();
        doc.load_notes();
        doc.load_beats();
        Ok(doc)
    }

    fn load_content(&mut self) {
        let content = self.xml.root.child("Content").cloned().unwrap_or_default();
        let mut paras = Vec::new();
        let mut duals = Vec::new();
        let mut extra = Vec::new();
        for n in &content.children {
            match n {
                Node::Element(e) if e.name == "Paragraph" => {
                    if let Some(dd) = e.child("DualDialogue") {
                        let idx = duals.len();
                        let mut wrap = DualWrap { attrs: e.attrs.clone(), extra: Vec::new(), tail: Vec::new() };
                        let mut after = false;
                        for c in &e.children {
                            match c {
                                Node::Element(x) if x.name == "DualDialogue" => after = true,
                                Node::Text(t) if t.trim().is_empty() => {}
                                other if after => wrap.tail.push(other.clone()),
                                _ => {}
                            }
                        }
                        for c in &dd.children {
                            match c {
                                Node::Element(p) if p.name == "Paragraph" => {
                                    let mut para = para_from_xml(p);
                                    para.dual = Some(idx);
                                    paras.push(para);
                                }
                                Node::Text(t) if t.trim().is_empty() => {}
                                other => wrap.extra.push(other.clone()),
                            }
                        }
                        duals.push(wrap);
                    } else {
                        paras.push(para_from_xml(e));
                    }
                }
                Node::Text(t) if t.trim().is_empty() => {}
                other => extra.push((paras.len(), other.clone())),
            }
        }
        self.paras = paras;
        self.duals = duals;
        self.content_extra = extra;
        if self.paras.is_empty() {
            self.paras.push(Para::new("Scene Heading", ""));
        }
        self.title_page = self
            .xml
            .root
            .child("TitlePage")
            .and_then(|t| t.child("Content"))
            .map(|c| c.elements_named("Paragraph").map(para_from_xml).collect())
            .unwrap_or_default();
    }

    pub fn load_settings(&mut self) {
        let defaults = default_specs();
        let root = &self.xml.root;
        let mut specs = Vec::new();
        for el in root.elements_named("ElementSettings") {
            let name = el.attr("Type").unwrap_or("General");
            let fb = defaults.iter().find(|d| d.name == name).cloned().unwrap_or_else(|| {
                let mut g = defaults[0].clone();
                g.name = name.to_string();
                g
            });
            specs.push(parse_spec(el, &fb));
        }
        for d in &defaults {
            if !specs.iter().any(|s| s.name == d.name) && matches!(d.name.as_str(), "General" | "Scene Heading" | "Action" | "Character" | "Parenthetical" | "Dialogue" | "Transition" | "Shot") {
                specs.push(d.clone());
            }
        }
        self.specs = specs;

        if let Some(pl) = root.child("PageLayout") {
            let n = |k: &str, d: f32| pl.attr(k).and_then(|v| v.parse::<f32>().ok()).unwrap_or(d);
            self.page.top = n("TopMargin", 72.0);
            self.page.bottom = n("BottomMargin", 72.0);
            self.page.header = n("HeaderMargin", 36.0);
            self.page.footer = n("FooterMargin", 36.0);
            self.page.break_at_sentences = pl.attr("BreakDialogueAndActionAtSentences") != Some("No");
            self.page.smart_quotes = pl.attr("UsesSmartQuotes") != Some("No");
            if let Some(ps) = pl.child("PageSize") {
                self.page.width = ps.attr("Width").and_then(|v| v.parse().ok()).unwrap_or(8.5);
                self.page.height = ps.attr("Height").and_then(|v| v.parse().ok()).unwrap_or(11.0);
            }
        }
        if let Some(m) = root.child("MoresAndContinueds") {
            if let Some(d) = m.child("DialogueBreaks") {
                let yes = |k: &str, def: bool| d.attr(k).map(|v| v == "Yes").unwrap_or(def);
                self.mores.dialogue_bottom = d.attr("DialogueBottom").unwrap_or("(MORE)").into();
                self.mores.dialogue_top = d.attr("DialogueTop").unwrap_or("(CONT'D)").into();
                self.mores.bottom_on = yes("BottomOfPage", true);
                self.mores.top_on = yes("TopOfNext", true);
                self.mores.auto_contd = yes("AutomaticCharacterContinueds", true);
            }
            if let Some(s) = m.child("SceneBreaks") {
                let yes = |k: &str, def: bool| s.attr(k).map(|v| v == "Yes").unwrap_or(def);
                self.mores.scene_bottom = s.attr("SceneBottom").unwrap_or("(CONTINUED)").into();
                self.mores.scene_top = s.attr("SceneTop").unwrap_or("CONTINUED:").into();
                self.mores.scene_bottom_on = yes("SceneBottomOfPage", false);
                self.mores.scene_top_on = yes("SceneTopOfNext", false);
                self.mores.scene_contd_number = yes("ContinuedNumber", false);
            }
        }
        let list = |parent: Option<&Element>, name: &str| -> Vec<String> {
            parent.map(|p| p.elements_named(name).map(|e| e.text().trim().to_string()).filter(|s| !s.is_empty()).collect()).unwrap_or_default()
        };
        if let Some(st) = root.child("SmartType") {
            self.smart.characters = list(st.child("Characters"), "Character");
            self.smart.extensions = list(st.child("Extensions"), "Extension");
            self.smart.intros = list(st.child("SceneIntros"), "SceneIntro");
            self.smart.intro_sep = st.child("SceneIntros").and_then(|e| e.attr("Separator")).unwrap_or(". ").to_string();
            self.smart.locations = list(st.child("Locations"), "Location");
            self.smart.times = list(st.child("TimesOfDay"), "TimeOfDay");
            self.smart.time_sep = st.child("TimesOfDay").and_then(|e| e.attr("Separator")).unwrap_or(" - ").to_string();
            self.smart.transitions = list(st.child("Transitions"), "Transition");
        }
        if self.smart.intro_sep.is_empty() {
            self.smart.intro_sep = ". ".into();
        }
        if self.smart.time_sep.is_empty() {
            self.smart.time_sep = " - ".into();
        }
        if let Some(r) = root.child("Revisions") {
            self.revisions.active = r.attr("ActiveSet").and_then(|v| v.parse().ok()).unwrap_or(1);
            self.revisions.mode = r.attr("RevisionMode") == Some("Yes");
            self.revisions.location = r.attr("Location").and_then(|v| v.parse().ok()).unwrap_or(7.75);
            self.revisions.shown_all = r.attr("RevisionsShown") == Some("All");
            self.revisions.sets = r
                .elements_named("Revision")
                .map(|e| RevisionSet {
                    id: e.attr("ID").and_then(|v| v.parse().ok()).unwrap_or(0),
                    name: e.attr("Name").unwrap_or("").into(),
                    mark: e.attr("Mark").unwrap_or("*").into(),
                    color: e.attr("PageColor").map(parse_color).unwrap_or([255, 255, 255]),
                })
                .collect();
        }
        if let Some(s) = root.child("SceneNumberOptions") {
            self.numbering.left = s.attr("ShowNumbersOnLeft") != Some("No");
            self.numbering.right = s.attr("ShowNumbersOnRight") != Some("No");
            self.numbering.left_loc = s.attr("LeftLocation").and_then(|v| v.parse().ok()).unwrap_or(0.75);
            self.numbering.right_loc = s.attr("RightLocation").and_then(|v| v.parse().ok()).unwrap_or(7.38);
        }
        if let Some(td) = root.child("TagData") {
            self.tag_cats = td
                .child("TagCategories")
                .map(|c| {
                    c.elements_named("TagCategory")
                        .map(|e| TagCategory {
                            id: e.attr("Id").unwrap_or("").into(),
                            name: e.attr("Name").unwrap_or("").into(),
                            number: e.attr("Number").and_then(|v| v.parse().ok()).unwrap_or(0),
                            color: e.attr("Color").map(parse_color).unwrap_or([120, 120, 120]),
                        })
                        .collect()
                })
                .unwrap_or_default();
            self.tag_cats.sort_by_key(|c| c.number);
            self.tag_defs = td
                .child("TagDefinitions")
                .map(|c| {
                    c.elements_named("TagDefinition")
                        .map(|e| TagDef {
                            id: e.attr("Id").unwrap_or("").into(),
                            cat_id: e.attr("CatId").unwrap_or("").into(),
                            label: e.attr("Label").unwrap_or("").into(),
                            number: e.attr("Number").and_then(|v| v.parse().ok()).unwrap_or(0),
                        })
                        .collect()
                })
                .unwrap_or_default();
        }
        if let Some(t) = root.child("TargetScriptLength") {
            self.target_pages = t.text().trim().parse().unwrap_or(120);
        }
    }

    fn load_notes(&mut self) {
        let offsets = self.para_offsets();
        let mut notes = Vec::new();
        if let Some(sn) = self.xml.root.child("ScriptNotes") {
            for e in sn.elements_named("ScriptNote") {
                let (a, b) = e
                    .attr("Range")
                    .and_then(|r| {
                        let mut it = r.split(',').map(|x| x.trim().parse::<usize>().ok());
                        Some((it.next()??, it.next()??))
                    })
                    .unwrap_or((0, 0));
                notes.push(ScriptNote { el: e.clone(), start: anchor_of(&offsets, &self.paras, a), end: anchor_of(&offsets, &self.paras, b) });
            }
        }
        self.notes = notes;
    }

    fn load_beats(&mut self) {
        let items: BTreeMap<String, Element> = self
            .xml
            .root
            .child("DisplayBoards")
            .and_then(|d| d.elements_named("DisplayBoard").find(|b| b.attr("Type") == Some("Beat")))
            .map(|b| b.elements_named("Item").map(|i| (i.attr("Id").unwrap_or("").to_string(), i.clone())).collect())
            .unwrap_or_default();
        let mut beats = Vec::new();
        if let Some(li) = self.xml.root.child("ListItems") {
            for (n, e) in li.elements_named("ListItem").filter(|e| e.attr("Type") == Some("Beat")).enumerate() {
                let id = e.attr("Id").unwrap_or("").to_string();
                let item = items.get(&id).cloned();
                let num = |it: &Option<Element>, k: &str, d: f32| it.as_ref().and_then(|i| i.attr(k)).and_then(|v| v.parse::<f32>().ok()).unwrap_or(d);
                let pos = [num(&item, "Left", 40.0 + (n % 4) as f32 * 260.0), num(&item, "Top", 40.0 + (n / 4) as f32 * 140.0)];
                let size = [num(&item, "Width", 240.0), num(&item, "Height", 100.0)];
                beats.push(Beat { el: e.clone(), pos, size, item });
            }
        }
        self.beats = beats;
    }

    /// Global character offset of each paragraph start (each paragraph counts
    /// its characters plus one separator), the model used for note ranges.
    pub fn para_offsets(&self) -> Vec<usize> {
        let mut v = Vec::with_capacity(self.paras.len());
        let mut acc = 0;
        for p in &self.paras {
            v.push(acc);
            acc += p.char_len() + 1;
        }
        v
    }

    // ---------------------------------------------------------- saving
    pub fn to_fdx(&self) -> String {
        let mut x = self.xml.clone();
        let root = &mut x.root;
        // Content
        let mut content_children: Vec<Node> = Vec::new();
        let mut extra_iter = self.content_extra.iter().peekable();
        let mut i = 0;
        while i < self.paras.len() {
            while let Some((at, n)) = extra_iter.peek() {
                if *at <= i {
                    content_children.push(n.clone());
                    extra_iter.next();
                } else {
                    break;
                }
            }
            let p = &self.paras[i];
            if let Some(d) = p.dual {
                let mut j = i;
                let mut inner = Element::new("DualDialogue");
                let wrap = self.duals.get(d);
                if let Some(w) = wrap {
                    inner.children.extend(w.extra.iter().cloned());
                }
                while j < self.paras.len() && self.paras[j].dual == Some(d) {
                    inner.children.push(Node::Element(para_to_xml(&self.paras[j])));
                    j += 1;
                }
                let mut outer = Element::new("Paragraph");
                outer.attrs = wrap.map(|w| w.attrs.clone()).unwrap_or_else(|| vec![("Type".into(), "General".into())]);
                outer.children.push(Node::Element(inner));
                if let Some(w) = wrap {
                    outer.children.extend(w.tail.iter().cloned());
                }
                content_children.push(Node::Element(outer));
                i = j;
            } else {
                content_children.push(Node::Element(para_to_xml(p)));
                i += 1;
            }
        }
        for (_, n) in extra_iter {
            content_children.push(n.clone());
        }
        root.ensure_child("Content").children = content_children;

        // Title page
        if !self.title_page.is_empty() || root.child("TitlePage").is_some() {
            let tp = root.ensure_child("TitlePage");
            let c = tp.ensure_child("Content");
            c.children = self.title_page.iter().map(|p| Node::Element(para_to_xml(p))).collect();
        }

        // Script notes with recomputed ranges
        let offsets = self.para_offsets();
        let total: usize = self.paras.iter().map(|p| p.char_len() + 1).sum();
        let had_notes = root.child("ScriptNotes").is_some();
        if had_notes || !self.notes.is_empty() {
            let sn = root.ensure_child("ScriptNotes");
            sn.children.retain(|n| !matches!(n, Node::Element(e) if e.name == "ScriptNote"));
            for note in &self.notes {
                let mut e = note.el.clone();
                let a = offset_of(&offsets, &self.paras, note.start).min(total);
                let b = offset_of(&offsets, &self.paras, note.end).min(total).max(a);
                let new_range = format!("{a},{b}");
                if e.attr("Range") != Some(new_range.as_str()) {
                    e.set_attr("Range", &new_range);
                }
                sn.children.push(Node::Element(e));
            }
        }

        // Beats: walk the original lists in place so their order and any other
        // kinds of items (acts, story-map entries, text boxes) stay as they were.
        if !self.beats.is_empty() || root.child("ListItems").is_some() {
            let current: BTreeMap<String, &Beat> = self.beats.iter().map(|b| (b.id(), b)).collect();
            let li = root.ensure_child("ListItems");
            let old_beat_ids: Vec<String> = li.elements_named("ListItem").filter(|e| e.attr("Type") == Some("Beat")).map(|e| e.attr("Id").unwrap_or("").to_string()).collect();
            let mut kids: Vec<Node> = Vec::new();
            let mut last_beat = None;
            for n in li.children.drain(..) {
                match n {
                    Node::Element(e) if e.name == "ListItem" && e.attr("Type") == Some("Beat") => {
                        if let Some(b) = current.get(e.attr("Id").unwrap_or("")) {
                            kids.push(Node::Element(b.el.clone()));
                            last_beat = Some(kids.len());
                        }
                    }
                    Node::Text(t) if t.trim().is_empty() => {}
                    other => kids.push(other),
                }
            }
            let mut at = last_beat.unwrap_or(0);
            for b in &self.beats {
                if !old_beat_ids.contains(&b.id()) {
                    kids.insert(at, Node::Element(b.el.clone()));
                    at += 1;
                }
            }
            li.children = kids;
            let boards = root.ensure_child("DisplayBoards");
            if !boards.elements_named("DisplayBoard").any(|b| b.attr("Type") == Some("Beat")) {
                boards.children.insert(
                    0,
                    Node::Element(Element::with_attrs(
                        "DisplayBoard",
                        &[("Height", "10000"), ("Id", &new_id()), ("ScrollOrigin", "0,0"), ("Type", "Beat"), ("Width", "24000"), ("ZoomLevel", "100.000")],
                    )),
                );
            }
            let board_item = |beat: &Beat| -> Element {
                let mut it = beat.item.clone().unwrap_or_else(|| Element::new("Item"));
                let set_num = |it: &mut Element, k: &str, v: f32| {
                    let s = format!("{}", v.round() as i64);
                    if it.attr(k).and_then(|o| o.parse::<f32>().ok()).map(|o| o.round() as i64) != Some(v.round() as i64) {
                        it.set_attr(k, &s);
                    }
                };
                set_num(&mut it, "Height", beat.size[1]);
                if it.attr("Id").is_none() {
                    it.set_attr("Id", &beat.id());
                }
                set_num(&mut it, "Left", beat.pos[0]);
                set_num(&mut it, "Top", beat.pos[1]);
                set_num(&mut it, "Width", beat.size[0]);
                it
            };
            for n in boards.children.iter_mut() {
                let Node::Element(b) = n else { continue };
                let is_beat_board = b.attr("Type") == Some("Beat");
                let mut seen: Vec<String> = Vec::new();
                let mut kids = Vec::new();
                for c in b.children.drain(..) {
                    match c {
                        Node::Element(e) if e.name == "Item" => {
                            let id = e.attr("Id").unwrap_or("").to_string();
                            if let Some(beat) = current.get(&id) {
                                seen.push(id);
                                kids.push(Node::Element(if is_beat_board { board_item(beat) } else { e }));
                            } else if !old_beat_ids.contains(&id) {
                                kids.push(Node::Element(e));
                            }
                        }
                        other => kids.push(other),
                    }
                }
                if is_beat_board {
                    for beat in &self.beats {
                        if !seen.contains(&beat.id()) {
                            kids.push(Node::Element(board_item(beat)));
                        }
                    }
                }
                b.children = kids;
            }
        }

        // Tag definitions (new ones are appended)
        if !self.tag_defs.is_empty() {
            let td = root.ensure_child("TagData");
            let defs = td.ensure_child("TagDefinitions");
            let existing: Vec<String> = defs.elements_named("TagDefinition").map(|e| e.attr("Id").unwrap_or("").to_string()).collect();
            for d in &self.tag_defs {
                if !existing.contains(&d.id) {
                    defs.children.push(Node::Element(Element::with_attrs(
                        "TagDefinition",
                        &[("CatId", &d.cat_id), ("Id", &d.id), ("Label", &d.label), ("Number", &d.number.to_string())],
                    )));
                }
            }
            let ids: Vec<&String> = self.tag_defs.iter().map(|d| &d.id).collect();
            defs.children.retain(|n| match n {
                Node::Element(e) if e.name == "TagDefinition" => ids.iter().any(|i| Some(i.as_str()) == e.attr("Id")),
                _ => true,
            });
        }

        // SmartType: add newly used characters and locations
        if let Some(st) = root.child_mut("SmartType") {
            sync_list(st, "Characters", "Character", &self.smart.characters);
            sync_list(st, "Locations", "Location", &self.smart.locations);
        }
        // Scene properties: page and length are derived values; refresh them only
        // after the person edited the script so untouched files stay identical.
        xml::serialize(&x)
    }

    // ------------------------------------------------------ queries
    pub fn spec(&self, kind: &str) -> ElementSpec {
        if let Some(s) = self.specs.iter().find(|s| s.name == kind) {
            return s.clone();
        }
        if let Some(s) = default_specs().into_iter().find(|s| s.name == kind) {
            return s;
        }
        let mut g = self.specs.iter().find(|s| s.name == "General").cloned().unwrap_or_else(|| default_specs()[0].clone());
        g.name = kind.into();
        g
    }

    /// Element names in menu order.
    pub fn element_names(&self) -> Vec<String> {
        self.specs.iter().map(|s| s.name.clone()).collect()
    }

    pub fn scenes(&self) -> Vec<usize> {
        self.paras.iter().enumerate().filter(|(_, p)| p.kind() == "Scene Heading").map(|(i, _)| i).collect()
    }

    /// Paragraph range [start, end) of the scene starting at heading `h`.
    pub fn scene_range(&self, h: usize) -> (usize, usize) {
        let mut e = h + 1;
        while e < self.paras.len() && self.paras[e].kind() != "Scene Heading" {
            e += 1;
        }
        (h, e)
    }

    pub fn character_name(text: &str) -> String {
        let t = text.trim();
        let base = match t.find('(') {
            Some(i) => &t[..i],
            None => t,
        };
        base.trim().trim_end_matches('^').trim().to_uppercase()
    }

    pub fn characters(&self) -> Vec<(String, usize)> {
        let mut m: BTreeMap<String, usize> = BTreeMap::new();
        for p in &self.paras {
            if p.kind() == "Character" {
                let n = Self::character_name(&p.text());
                if !n.is_empty() {
                    *m.entry(n).or_default() += 1;
                }
            }
        }
        m.into_iter().collect()
    }

    pub fn tag_cat(&self, id: &str) -> Option<&TagCategory> {
        self.tag_cats.iter().find(|c| c.id == id)
    }
    pub fn tag_def_by_number(&self, n: u32) -> Option<&TagDef> {
        self.tag_defs.iter().find(|d| d.number == n)
    }

    pub fn revision_color(&self, id: u32) -> Option<[u8; 3]> {
        self.revisions.sets.iter().find(|s| s.id == id).map(|s| s.color)
    }

    // ----------------------------------------------------- settings writes
    pub fn write_page_setup(&mut self) {
        let p = self.page.clone();
        let pl = self.xml.root.ensure_child("PageLayout");
        pl.set_attr("BottomMargin", &format!("{}", p.bottom));
        pl.set_attr("BreakDialogueAndActionAtSentences", yn(p.break_at_sentences));
        pl.set_attr("FooterMargin", &format!("{}", p.footer));
        pl.set_attr("HeaderMargin", &format!("{}", p.header));
        pl.set_attr("TopMargin", &format!("{}", p.top));
        pl.set_attr("UsesSmartQuotes", yn(p.smart_quotes));
        let ps = pl.ensure_child("PageSize");
        ps.set_attr("Height", &format!("{:.2}", p.height));
        ps.set_attr("Width", &format!("{:.2}", p.width));
    }

    pub fn write_mores(&mut self) {
        let m = self.mores.clone();
        let mc = self.xml.root.ensure_child("MoresAndContinueds");
        let d = mc.ensure_child("DialogueBreaks");
        d.set_attr("AutomaticCharacterContinueds", yn(m.auto_contd));
        d.set_attr("BottomOfPage", yn(m.bottom_on));
        d.set_attr("DialogueBottom", &m.dialogue_bottom);
        d.set_attr("DialogueTop", &m.dialogue_top);
        d.set_attr("TopOfNext", yn(m.top_on));
        let s = mc.ensure_child("SceneBreaks");
        s.set_attr("ContinuedNumber", yn(m.scene_contd_number));
        s.set_attr("SceneBottom", &m.scene_bottom);
        s.set_attr("SceneBottomOfPage", yn(m.scene_bottom_on));
        s.set_attr("SceneTop", &m.scene_top);
        s.set_attr("SceneTopOfNext", yn(m.scene_top_on));
    }

    pub fn write_revisions(&mut self) {
        let r = self.revisions.clone();
        let el = self.xml.root.ensure_child("Revisions");
        el.set_attr("ActiveSet", &r.active.to_string());
        el.set_attr("RevisionMode", yn(r.mode));
        el.set_attr("RevisionsShown", if r.shown_all { "All" } else { "Active" });
        for n in el.children.iter_mut() {
            if let Node::Element(e) = n {
                if e.name == "Revision" {
                    let id: u32 = e.attr("ID").and_then(|v| v.parse().ok()).unwrap_or(0);
                    if let Some(s) = r.sets.iter().find(|s| s.id == id) {
                        if e.attr("Name") != Some(s.name.as_str()) {
                            e.set_attr("Name", &s.name);
                        }
                    }
                }
            }
        }
    }

    pub fn write_numbering(&mut self) {
        let n = self.numbering.clone();
        let el = self.xml.root.ensure_child("SceneNumberOptions");
        el.set_attr("ShowNumbersOnLeft", yn(n.left));
        el.set_attr("ShowNumbersOnRight", yn(n.right));
    }

    pub fn write_specs(&mut self) {
        let specs = self.specs.clone();
        let root = &mut self.xml.root;
        for s in &specs {
            let new_el = spec_to_xml(s);
            let mut found = false;
            for n in root.children.iter_mut() {
                if let Node::Element(e) = n {
                    if e.name == "ElementSettings" && e.attr("Type") == Some(s.name.as_str()) {
                        // update only the values we manage, keep the rest
                        if let (Some(p), Some(np)) = (e.child_mut("ParagraphSpec"), new_el.child("ParagraphSpec")) {
                            for k in ["Alignment", "FirstIndent", "LeftIndent", "RightIndent", "SpaceBefore", "Spacing", "StartsNewPage"] {
                                let nv = np.attr(k).unwrap_or("").to_string();
                                let ov = p.attr(k).and_then(|v| v.parse::<f32>().ok());
                                let nvf = nv.parse::<f32>().ok();
                                if ov.is_some() && nvf.is_some() && (ov.unwrap() - nvf.unwrap()).abs() < 1e-4 {
                                    continue;
                                }
                                if p.attr(k) != Some(nv.as_str()) {
                                    p.set_attr(k, &nv);
                                }
                            }
                        }
                        if let (Some(b), Some(nb)) = (e.child_mut("Behavior"), new_el.child("Behavior")) {
                            for k in ["ReturnKey", "TabKey"] {
                                let nv = nb.attr(k).unwrap_or("").to_string();
                                if b.attr(k) != Some(nv.as_str()) {
                                    b.set_attr(k, &nv);
                                }
                            }
                        }
                        found = true;
                    }
                }
            }
            if !found {
                // insert after the last ElementSettings
                let pos = root.children.iter().rposition(|n| matches!(n, Node::Element(e) if e.name == "ElementSettings")).map(|p| p + 1).unwrap_or(root.children.len());
                root.children.insert(pos, Node::Element(new_el));
            }
        }
    }

    pub fn write_target(&mut self) {
        let t = self.target_pages;
        self.xml.root.ensure_child("TargetScriptLength").set_text(&t.to_string());
    }

    pub fn remember_smart_words(&mut self) {
        for (name, _) in self.characters() {
            if !self.smart.characters.iter().any(|c| c.eq_ignore_ascii_case(&name)) {
                self.smart.characters.push(name);
            }
        }
        let headings: Vec<String> = self.scenes().iter().map(|&i| self.paras[i].text()).collect();
        for h in headings {
            if let Some(loc) = heading_location(&h, &self.smart) {
                if !loc.is_empty() && !self.smart.locations.iter().any(|c| c.eq_ignore_ascii_case(&loc)) {
                    self.smart.locations.push(loc);
                }
            }
        }
    }

    /// Updates Page/Length of each scene's properties (derived data).
    pub fn refresh_scene_props(&mut self, info: &[(usize, usize, usize)]) {
        if !self.edited {
            return;
        }
        for &(para, page, eighths) in info {
            if let Some(p) = self.paras.get_mut(para) {
                if p.scene_props().is_some() {
                    let sp = p.scene_props_mut();
                    let len = eighths_text(eighths);
                    if sp.attr("Length") != Some(len.as_str()) {
                        sp.set_attr("Length", &len);
                    }
                    let pg = page.to_string();
                    if sp.attr("Page") != Some(pg.as_str()) {
                        sp.set_attr("Page", &pg);
                    }
                }
            }
        }
    }
}

fn yn(b: bool) -> &'static str {
    if b { "Yes" } else { "No" }
}

fn sync_list(st: &mut Element, parent: &str, item: &str, values: &[String]) {
    let p = st.ensure_child(parent);
    let existing: Vec<String> = p.elements_named(item).map(|e| e.text().trim().to_string()).collect();
    for v in values {
        if !existing.iter().any(|e| e.eq_ignore_ascii_case(v)) {
            let mut e = Element::new(item);
            e.set_text(v);
            p.children.push(Node::Element(e));
        }
    }
}

/// Location part of a scene heading: between the intro (INT./EXT.) and the time separator.
pub fn heading_location(h: &str, smart: &SmartLists) -> Option<String> {
    let up = h.trim().to_uppercase();
    let mut rest = up.as_str();
    let mut intros: Vec<String> = smart.intros.clone();
    intros.extend(["INT", "EXT", "I/E", "INT/EXT", "EXT/INT", "EKS", "INT./EXT", "EXT./INT"].iter().map(|s| s.to_string()));
    intros.sort_by_key(|s| std::cmp::Reverse(s.len()));
    for i in &intros {
        if let Some(r) = rest.strip_prefix(i.as_str()) {
            rest = r.trim_start_matches(['.', ' ']);
            break;
        }
    }
    let sep = smart.time_sep.trim();
    let loc = if !sep.is_empty() {
        match rest.rfind(&format!(" {sep} ")) {
            Some(i) => &rest[..i],
            None => rest.trim_end_matches(&format!(" {sep}")),
        }
    } else {
        rest
    };
    Some(loc.trim().to_string())
}

pub fn heading_time(h: &str, smart: &SmartLists) -> String {
    let up = h.trim().to_uppercase();
    let sep = smart.time_sep.trim();
    match up.rfind(&format!(" {sep} ")) {
        Some(i) => up[i + sep.len() + 2..].trim().to_string(),
        None => String::new(),
    }
}

pub fn heading_intro(h: &str) -> String {
    let up = h.trim().to_uppercase();
    up.split(['.', ' ']).next().unwrap_or("").to_string()
}

pub fn eighths_text(e: usize) -> String {
    if e == 0 {
        return "0".into();
    }
    let whole = e / 8;
    let rem = e % 8;
    if whole == 0 {
        format!("{rem}/8")
    } else if rem == 0 {
        format!("{whole}")
    } else {
        format!("{whole} {rem}/8")
    }
}

fn anchor_of(offsets: &[usize], paras: &[Para], off: usize) -> (usize, usize) {
    if offsets.is_empty() {
        return (0, 0);
    }
    let idx = match offsets.binary_search(&off) {
        Ok(i) => i,
        Err(i) => i.saturating_sub(1),
    };
    let within = off - offsets[idx];
    (idx, within.min(paras[idx].char_len() + 1))
}

fn offset_of(offsets: &[usize], paras: &[Para], a: (usize, usize)) -> usize {
    if offsets.is_empty() {
        return 0;
    }
    let i = a.0.min(offsets.len() - 1);
    offsets[i] + a.1.min(paras[i].char_len() + 1)
}

pub fn para_from_xml(e: &Element) -> Para {
    let mut p = Para { attrs: e.attrs.clone(), runs: Vec::new(), before: Vec::new(), after: Vec::new(), dual: None };
    let structural = e.children.iter().any(|n| matches!(n, Node::Element(_)));
    for n in &e.children {
        match n {
            Node::Element(c) if c.name == "Text" => {
                p.runs.push(Run { text: c.text(), attrs: c.attrs.clone(), inline: None });
            }
            Node::Element(c) if c.name == "DynamicLabel" => {
                p.runs.push(Run { text: String::new(), attrs: Vec::new(), inline: Some(c.clone()) });
            }
            Node::Text(t) if structural && t.trim().is_empty() => {}
            other => {
                if p.runs.is_empty() {
                    p.before.push(other.clone());
                } else {
                    p.after.push(other.clone());
                }
            }
        }
    }
    p
}

pub fn para_to_xml(p: &Para) -> Element {
    let mut e = Element::new("Paragraph");
    e.attrs = p.attrs.clone();
    e.children.extend(p.before.iter().cloned());
    for r in &p.runs {
        if let Some(i) = &r.inline {
            e.children.push(Node::Element(i.clone()));
        } else {
            let mut t = Element::new("Text");
            t.attrs = r.attrs.clone();
            if !r.text.is_empty() {
                t.children.push(Node::Text(r.text.clone()));
            }
            e.children.push(Node::Element(t));
        }
    }
    e.children.extend(p.after.iter().cloned());
    e
}

pub fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn edit_runs() {
        let mut p = Para::new("Action", "Hello world");
        p.set_style(0, 5, StyleKey::Bold, true);
        assert_eq!(p.runs.len(), 2);
        p.insert(5, "!", 0, &[]);
        assert_eq!(p.text(), "Hello! world");
        let r = p.split(6);
        assert_eq!(p.text(), "Hello!");
        assert_eq!(r.text(), " world");
        p.append(r);
        assert_eq!(p.text(), "Hello! world");
        p.delete(0, 7);
        assert_eq!(p.text(), "world");
    }

    #[test]
    fn eighths() {
        assert_eq!(eighths_text(3), "3/8");
        assert_eq!(eighths_text(8), "1");
        assert_eq!(eighths_text(11), "1 3/8");
    }
}
