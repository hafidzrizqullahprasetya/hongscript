//! Line wrapping and pagination. All rules and numbers are listed in MECHANICS.md.

use crate::model::{Align, Document, ElementSpec, Para};

/// Width of one Courier character at 12 pt: 10 characters per inch.
pub const CHAR_IN: f32 = 0.1;
/// Height of one 12 pt line: 6 lines per inch.
pub const LINE_IN: f32 = 1.0 / 6.0;
/// Lines that make one eighth of a page = lines_per_page / EIGHTHS (integer division).
pub const EIGHTHS: usize = 8;
/// Minimum lines of a broken action or dialogue paragraph left on each page.
pub const MIN_SPLIT_LINES: usize = 2;
/// Minimum lines of the following paragraph that must stay with a scene heading
/// or a character name.
pub const KEEP_WITH_NEXT_LINES: usize = 2;
/// A paragraph before a transition this short (lines) moves with it.
pub const TRANSITION_PULL_LINES: usize = 4;

#[derive(Clone, Debug, PartialEq)]
pub enum LineKind {
    Text,
    /// "(MORE)" under a dialogue that continues on the next page.
    More(String),
    /// "NAME (CONT'D)" at the top of the next page.
    Contd(String),
    /// "(CONTINUED)" at the bottom of a page inside a scene.
    SceneBottom(String),
    /// "CONTINUED:" at the top of a page inside a scene.
    SceneTop(String),
}

#[derive(Clone, Debug)]
pub struct Line {
    pub kind: LineKind,
    pub para: usize,
    pub start: usize,
    pub end: usize,
    /// Left edge of the text column in inches.
    pub x: f32,
    /// Width of the column in characters.
    pub width: usize,
    pub align: Align,
    /// Line index on the page (0 = first body line).
    pub y: usize,
    /// True for the first line of a paragraph.
    pub first: bool,
}

#[derive(Clone, Debug, Default)]
pub struct Page {
    pub lines: Vec<Line>,
}

#[derive(Clone, Debug, Default)]
pub struct Layout {
    pub pages: Vec<Page>,
    pub lines_per_page: usize,
    /// For each paragraph, (page, line index in page.lines) of each wrapped line.
    pub para_lines: Vec<Vec<(usize, usize)>>,
    /// (heading paragraph, page number 1-based, length in eighths).
    pub scenes: Vec<(usize, usize, usize)>,
    /// Paragraphs that show an automatic "(CONT'D)" after the character name.
    pub auto_contd: Vec<bool>,
}

/// Effective formatting of a paragraph: element settings with paragraph overrides.
pub fn para_spec(doc: &Document, p: &Para) -> ElementSpec {
    let mut s = doc.spec(p.kind());
    let num = |k: &str| p.attr(k).and_then(|v| v.parse::<f32>().ok());
    if let Some(v) = num("LeftIndent") {
        s.left = v;
    }
    if let Some(v) = num("RightIndent") {
        s.right = v;
    }
    if let Some(v) = num("FirstIndent") {
        s.first = v;
    }
    if let Some(v) = num("SpaceBefore") {
        s.space_before = v;
    }
    if let Some(v) = num("Spacing") {
        s.spacing = v;
    }
    if let Some(a) = p.attr("Alignment") {
        s.align = Align::parse(a);
    }
    if let Some(v) = p.starts_new_page() {
        s.starts_new_page = v;
    }
    s
}

pub fn lines_per_page(doc: &Document) -> usize {
    let body_pt = doc.page.height * 72.0 - doc.page.top - doc.page.bottom;
    ((body_pt / 12.0).floor() as usize).max(10)
}

/// Word wrap by character count. Returns [start, end) char ranges covering the
/// whole text (trailing spaces stay on the line they follow).
pub fn wrap(chars: &[char], first_width: usize, width: usize) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    let n = chars.len();
    let mut start = 0;
    let mut w = first_width.max(1);
    if n == 0 {
        return vec![(0, 0)];
    }
    while start < n {
        // a forced line break inside a paragraph (Final Draft stores soft returns as \n)
        let limit = (start + w).min(n);
        if let Some(nl) = chars[start..limit].iter().position(|&c| c == '\n') {
            out.push((start, start + nl + 1));
            start += nl + 1;
            w = width.max(1);
            continue;
        }
        if n - start <= w {
            out.push((start, n));
            break;
        }
        // find last space within [start, start+w]
        let mut brk = None;
        let mut i = start + w;
        while i > start {
            if chars[i] == ' ' || chars[i] == '\t' {
                brk = Some(i);
                break;
            }
            if chars[i - 1] == '-' && i - 1 > start {
                brk = Some(i - 1);
                break;
            }
            i -= 1;
        }
        let mut end = match brk {
            Some(b) if chars[b] == '-' => b + 1,
            Some(b) => b,
            None => start + w,
        };
        // swallow following spaces onto this line
        while end < n && (chars[end] == ' ' || chars[end] == '\t') {
            end += 1;
        }
        out.push((start, end));
        start = end;
        w = width.max(1);
    }
    out
}

struct Unit {
    /// Paragraph indices in this unit (one, or a whole dual-dialogue group).
    paras: Vec<usize>,
    /// Lines relative to the unit: (para, start, end, x, width, align, rel_y, first)
    lines: Vec<(usize, usize, usize, f32, usize, Align, usize, bool)>,
    height: usize,
    space_before: usize,
    kind: String,
    paginate_as: String,
    starts_new_page: bool,
    breakable: bool,
}

fn chars_in(width_in: f32) -> usize {
    ((width_in / CHAR_IN) + 0.01).floor().max(1.0) as usize
}

fn build_para_lines(doc: &Document, idx: usize, spec: &ElementSpec, x_shift: f32, col_width_override: Option<f32>, suffix_len: usize) -> Vec<(usize, usize, usize, f32, usize, Align, usize, bool)> {
    let p = &doc.paras[idx];
    let chars: Vec<char> = p.text().chars().collect();
    let total_w = col_width_override.unwrap_or(spec.right - spec.left);
    let width = chars_in(total_w);
    let first_w = chars_in(total_w - spec.first);
    let mut wrapped = wrap(&chars, first_w.saturating_sub(if chars.len() + suffix_len <= first_w { 0 } else { 0 }), width);
    if suffix_len > 0 && wrapped.len() == 1 && chars.len() + suffix_len > first_w {
        // keep suffix on the same line visually; it simply overflows a little
        wrapped = vec![(0, chars.len())];
    }
    let spacing = spec.spacing.max(1.0).round() as usize;
    wrapped
        .iter()
        .enumerate()
        .map(|(i, &(a, b))| {
            let x = spec.left + x_shift + if i == 0 { spec.first } else { 0.0 };
            let w = if i == 0 { first_w } else { width };
            (idx, a, b, x, w, spec.align, i * spacing, i == 0)
        })
        .collect()
}

fn space_lines(spec: &ElementSpec) -> usize {
    (spec.space_before / 12.0).round().max(0.0) as usize
}

pub fn compute(doc: &Document) -> Layout {
    let lpp = lines_per_page(doc);
    let n = doc.paras.len();

    // automatic (CONT'D) for a character speaking again in the same scene
    let mut auto_contd = vec![false; n];
    if doc.mores.auto_contd {
        let mut last: Option<String> = None;
        for (i, p) in doc.paras.iter().enumerate() {
            match p.kind() {
                "Scene Heading" => last = None,
                "Character" => {
                    let name = Document::character_name(&p.text());
                    let has_ext = p.text().to_uppercase().contains(&doc.mores.dialogue_top.to_uppercase()) || p.text().contains('(');
                    if p.dual.is_none() && !has_ext && last.as_deref() == Some(name.as_str()) && !name.is_empty() {
                        auto_contd[i] = true;
                    }
                    last = Some(name);
                }
                "Action" | "General" | "Parenthetical" | "Dialogue" | "Shot" => {}
                _ => last = None,
            }
        }
    }
    let contd_suffix_len = doc.mores.dialogue_top.chars().count() + 1;

    // build units
    let mut units: Vec<Unit> = Vec::new();
    let mut i = 0;
    while i < n {
        let p = &doc.paras[i];
        if let Some(g) = p.dual {
            let mut j = i;
            while j < n && doc.paras[j].dual == Some(g) {
                j += 1;
            }
            units.push(dual_unit(doc, i, j));
            i = j;
            continue;
        }
        let spec = para_spec(doc, p);
        let suffix = if auto_contd[i] { contd_suffix_len } else { 0 };
        let lines = build_para_lines(doc, i, &spec, 0.0, None, suffix);
        let height = lines.last().map(|l| l.6 + 1).unwrap_or(1);
        let breakable = matches!(spec.paginate_as.as_str(), "Action" | "General" | "Dialogue" | "Outline Body");
        units.push(Unit {
            paras: vec![i],
            lines,
            height,
            space_before: space_lines(&spec),
            kind: p.kind().to_string(),
            paginate_as: spec.paginate_as.clone(),
            starts_new_page: spec.starts_new_page,
            breakable,
        });
        i += 1;
    }

    // minimum lines a unit needs on the page it starts (for keep-with-next)
    let min_first = |u: usize| -> usize {
        let unit = &units[u];
        if unit.breakable { unit.height.min(MIN_SPLIT_LINES) } else { unit.height }
    };
    let keep_block = |u: usize| -> usize {
        // lines needed to place unit u plus what must follow it on the same page
        let unit = &units[u];
        let pa = unit.paginate_as.as_str();
        if pa == "Scene Heading" || pa == "Character" || pa == "Parenthetical" {
            let mut need = unit.height;
            let mut k = u + 1;
            while k < units.len() {
                let nu = &units[k];
                need += nu.space_before;
                let npa = nu.paginate_as.as_str();
                if pa == "Character" || pa == "Parenthetical" {
                    if npa == "Parenthetical" {
                        need += nu.height;
                        k += 1;
                        continue;
                    }
                    if npa == "Dialogue" {
                        need += nu.height.min(KEEP_WITH_NEXT_LINES);
                    }
                    break;
                }
                // scene heading: keep with the first lines of what follows
                if npa == "Character" {
                    need += nu.height;
                    // and its first dialogue lines
                    let mut kk = k + 1;
                    while kk < units.len() && units[kk].paginate_as == "Parenthetical" {
                        need += units[kk].height;
                        kk += 1;
                    }
                    if kk < units.len() && units[kk].paginate_as == "Dialogue" {
                        need += units[kk].height.min(KEEP_WITH_NEXT_LINES);
                    }
                } else if npa != "Scene Heading" {
                    need += min_first(k).min(KEEP_WITH_NEXT_LINES.max(1));
                } else {
                    need -= nu.space_before;
                }
                break;
            }
            need
        } else {
            unit.height
        }
    };

    let mut layout = Layout { pages: vec![Page::default()], lines_per_page: lpp, para_lines: vec![Vec::new(); n], scenes: Vec::new(), auto_contd: auto_contd.clone() };
    let mut y: usize = 0;
    let mut speaker: Option<(usize, String)> = None; // (character para, name) of the speech in progress
    let mut in_scene = false;
    let mut last_unit_on_page: Option<(usize, usize, usize)> = None; // (unit, first line idx in page, y before)

    let new_page = |layout: &mut Layout, y: &mut usize| {
        layout.pages.push(Page::default());
        *y = 0;
    };

    let mut u = 0;
    while u < units.len() {
        let unit = &units[u];
        let pa = unit.paginate_as.clone();
        if unit.kind == "Scene Heading" {
            in_scene = true;
            speaker = None;
        }
        if pa == "Character" {
            let p = unit.paras[0];
            speaker = Some((p, Document::character_name(&doc.paras[p].text())));
        } else if !matches!(pa.as_str(), "Dialogue" | "Parenthetical") {
            speaker = None;
        }
        if unit.starts_new_page && y > 0 {
            new_page(&mut layout, &mut y);
        }
        let sb = if y == 0 { 0 } else { unit.space_before };
        let need = keep_block(u);
        let fits_whole = y + sb + unit.height <= lpp;
        let fits_keep = y + sb + need <= lpp || y == 0;

        if fits_whole && fits_keep {
            let start_idx = layout.pages.last().unwrap().lines.len();
            place(&mut layout, unit, y + sb, 0, unit.lines.len(), 0);
            last_unit_on_page = Some((u, start_idx, y));
            y += sb + unit.height;
            u += 1;
            continue;
        }

        // transition: never alone at the top of a page
        if unit.kind == "Transition" && fits_keep == false || (unit.kind == "Transition" && !fits_whole) {
            if let Some((pu, start_idx, prev_y)) = last_unit_on_page {
                if pu + 1 == u && units[pu].height <= TRANSITION_PULL_LINES && prev_y > 0 {
                    // pull the previous unit to the next page together with the transition
                    let page = layout.pages.last_mut().unwrap();
                    page.lines.truncate(start_idx);
                    for &pi in &units[pu].paras {
                        layout.para_lines[pi].clear();
                    }
                    new_page(&mut layout, &mut y);
                    let prev = &units[pu];
                    let start_idx = layout.pages.last().unwrap().lines.len();
                    place(&mut layout, prev, 0, 0, prev.lines.len(), 0);
                    y = prev.height;
                    let sb2 = unit.space_before;
                    place(&mut layout, unit, y + sb2, 0, unit.lines.len(), 0);
                    last_unit_on_page = Some((u, start_idx, 0));
                    y += sb2 + unit.height;
                    u += 1;
                    continue;
                }
            }
        }

        // try to break a long paragraph across the page
        let is_dialogue = pa == "Dialogue";
        let more_room = if is_dialogue && doc.mores.bottom_on { 1 } else { 0 };
        if unit.breakable && fits_keep_or_single(unit) {
            let avail = lpp.saturating_sub(y + sb + more_room);
            let total = unit.lines.len();
            if avail >= MIN_SPLIT_LINES && total >= MIN_SPLIT_LINES * 2 {
                let mut cut = avail.min(total - MIN_SPLIT_LINES);
                if doc.page.break_at_sentences {
                    let p = &doc.paras[unit.paras[0]];
                    let chars: Vec<char> = p.text().chars().collect();
                    let mut c = cut;
                    while c >= MIN_SPLIT_LINES {
                        let end = unit.lines[c - 1].2;
                        if ends_sentence(&chars, end) {
                            break;
                        }
                        c -= 1;
                    }
                    cut = if c >= MIN_SPLIT_LINES { c } else { 0 };
                }
                if cut >= MIN_SPLIT_LINES {
                    place(&mut layout, unit, y + sb, 0, cut, 0);
                    let last_y = y + sb + unit.lines[cut - 1].6;
                    let pi = unit.paras[0];
                    if is_dialogue && doc.mores.bottom_on {
                        push_virtual(&mut layout, LineKind::More(doc.mores.dialogue_bottom.clone()), pi, last_y + 1, doc, "More");
                    }
                    if !is_dialogue && in_scene && doc.mores.scene_bottom_on {
                        push_virtual(&mut layout, LineKind::SceneBottom(doc.mores.scene_bottom.clone()), pi, lpp, doc, "SceneBottom");
                    }
                    new_page(&mut layout, &mut y);
                    let mut top = 0;
                    if is_dialogue && doc.mores.top_on {
                        let name = speaker.as_ref().map(|s| s.1.clone()).unwrap_or_default();
                        push_virtual(&mut layout, LineKind::Contd(format!("{} {}", name, doc.mores.dialogue_top)), pi, 0, doc, "Contd");
                        top = 1;
                    } else if !is_dialogue && in_scene && doc.mores.scene_top_on {
                        push_virtual(&mut layout, LineKind::SceneTop(doc.mores.scene_top.clone()), pi, 0, doc, "SceneTop");
                        top = 2;
                    }
                    let base = unit.lines[cut].6;
                    place(&mut layout, unit, top, cut, total, base);
                    let start_idx = 0;
                    last_unit_on_page = Some((u, start_idx, 0));
                    y = top + (unit.height - base);
                    u += 1;
                    continue;
                }
            }
        }

        // move the whole unit to a new page
        let continuing_speech = matches!(pa.as_str(), "Dialogue" | "Parenthetical") && speaker.is_some() && y > 0 && !units_start_speech(&units, u);
        if continuing_speech && doc.mores.bottom_on {
            let pi = unit.paras[0];
            push_virtual(&mut layout, LineKind::More(doc.mores.dialogue_bottom.clone()), pi, y, doc, "More");
        } else if in_scene && doc.mores.scene_bottom_on && unit.kind != "Scene Heading" && y > 0 {
            push_virtual(&mut layout, LineKind::SceneBottom(doc.mores.scene_bottom.clone()), unit.paras[0], lpp, doc, "SceneBottom");
        }
        if y > 0 {
            new_page(&mut layout, &mut y);
        }
        let mut top = 0;
        if continuing_speech && doc.mores.top_on {
            let name = speaker.as_ref().map(|s| s.1.clone()).unwrap_or_default();
            push_virtual(&mut layout, LineKind::Contd(format!("{} {}", name, doc.mores.dialogue_top)), unit.paras[0], 0, doc, "Contd");
            top = 1;
        } else if in_scene && doc.mores.scene_top_on && unit.kind != "Scene Heading" {
            push_virtual(&mut layout, LineKind::SceneTop(doc.mores.scene_top.clone()), unit.paras[0], 0, doc, "SceneTop");
            top = 2;
        }
        let start_idx = layout.pages.last().unwrap().lines.len();
        place(&mut layout, unit, top, 0, unit.lines.len(), 0);
        last_unit_on_page = Some((u, start_idx, top));
        y = top + unit.height;
        u += 1;
    }

    // scene lengths
    let eighth = (lpp / EIGHTHS).max(1);
    let heads: Vec<usize> = doc.scenes();
    for (k, &h) in heads.iter().enumerate() {
        let end = heads.get(k + 1).copied().unwrap_or(n);
        let (page, start_line) = match layout.para_lines[h].first() {
            Some(&(pg, li)) => (pg, layout.pages[pg].lines[li].y),
            None => continue,
        };
        // lines from heading start to the start of the next heading (or the end)
        let (end_page, end_line) = if end < n {
            match layout.para_lines[end].first() {
                Some(&(pg, li)) => {
                    let ly = layout.pages[pg].lines[li].y;
                    let sb = space_lines(&para_spec(doc, &doc.paras[end]));
                    (pg, ly.saturating_sub(sb))
                }
                None => (page, start_line),
            }
        } else {
            let lp = layout.pages.len() - 1;
            let last_y = layout.pages[lp].lines.iter().map(|l| l.y + 1).max().unwrap_or(0);
            (lp, last_y)
        };
        let mut lines = if end_page == page { end_line.saturating_sub(start_line) } else { (lpp - start_line) + (end_page - page - 1) * lpp + end_line };
        // outline elements (summaries, outline headings, notes) take page space
        // but are not counted in a scene's length
        for i in h + 1..end {
            let spec = para_spec(doc, &doc.paras[i]);
            if matches!(spec.paginate_as.as_str(), "Outline" | "Outline Body") {
                let first_on_page_top = layout.para_lines[i].first().map(|&(pg, li)| layout.pages[pg].lines[li].y == 0).unwrap_or(true);
                let sb = if first_on_page_top { 0 } else { space_lines(&spec) };
                lines = lines.saturating_sub(layout.para_lines[i].len() + sb);
            }
        }
        let eighths = lines.div_ceil(eighth);
        layout.scenes.push((h, page + 1, eighths.max(1)));
    }
    layout
}

fn fits_keep_or_single(_u: &Unit) -> bool {
    true
}

fn units_start_speech(units: &[Unit], u: usize) -> bool {
    // true when no character precedes this unit in the current speech
    if u == 0 {
        return true;
    }
    let prev = &units[u - 1].paginate_as;
    !(prev == "Character" || prev == "Dialogue" || prev == "Parenthetical")
}

fn ends_sentence(chars: &[char], end: usize) -> bool {
    let mut i = end;
    while i > 0 && (chars[i - 1] == ' ' || chars[i - 1] == '\t') {
        i -= 1;
    }
    while i > 0 && matches!(chars[i - 1], '"' | '\'' | '”' | '’' | ')') {
        i -= 1;
    }
    i > 0 && matches!(chars[i - 1], '.' | '?' | '!' | '…')
}

fn place(layout: &mut Layout, unit: &Unit, y0: usize, from: usize, to: usize, base: usize) {
    let page_idx = layout.pages.len() - 1;
    for l in &unit.lines[from..to] {
        let page = layout.pages.last_mut().unwrap();
        let idx = page.lines.len();
        page.lines.push(Line { kind: LineKind::Text, para: l.0, start: l.1, end: l.2, x: l.3, width: l.4, align: l.5, y: y0 + l.6 - base, first: l.7 });
        layout.para_lines[l.0].push((page_idx, idx));
    }
}

fn push_virtual(layout: &mut Layout, kind: LineKind, para: usize, y: usize, doc: &Document, which: &str) {
    let (x, width, align) = match which {
        "More" => {
            let s = doc.spec("Character");
            (s.left, 30, Align::Left)
        }
        "Contd" => {
            let s = doc.spec("Character");
            (s.left, 40, Align::Left)
        }
        "SceneBottom" => (doc.spec("Transition").left, 20, Align::Right),
        _ => (doc.spec("Action").left, 60, Align::Left),
    };
    let y = y.min(layout.lines_per_page);
    layout.pages.last_mut().unwrap().lines.push(Line { kind, para, start: 0, end: 0, x, width, align, y, first: false });
}

fn dual_unit(doc: &Document, from: usize, to: usize) -> Unit {
    // split into two speakers: second Character starts the right column
    let mut split = to;
    let mut seen_char = false;
    for k in from..to {
        if doc.paras[k].kind() == "Character" {
            if seen_char {
                split = k;
                break;
            }
            seen_char = true;
        }
    }
    let left_edge = doc.spec("Action").left;
    let right_edge = doc.spec("Action").right;
    let col = ((right_edge - left_edge) - 0.2) / 2.0;
    let mut lines = Vec::new();
    let mut heights = [0usize; 2];
    for (side, range) in [(0usize, from..split), (1usize, split..to)] {
        let x0 = left_edge + side as f32 * (col + 0.2);
        let mut y = 0;
        for k in range {
            let p = &doc.paras[k];
            let kind = p.kind();
            let mut spec = para_spec(doc, p);
            // column-relative indents (estimated, see MECHANICS.md)
            let (off, w) = match kind {
                "Character" => (col * 0.3, col * 0.7),
                "Parenthetical" => (col * 0.15, col * 0.75),
                _ => (0.0, col),
            };
            spec.left = x0 + off;
            spec.right = spec.left + w;
            spec.first = if kind == "Parenthetical" { -0.1 } else { 0.0 };
            spec.align = Align::Left;
            let pl = build_para_lines(doc, k, &spec, 0.0, None, 0);
            let h = pl.last().map(|l| l.6 + 1).unwrap_or(1);
            for mut l in pl {
                l.6 += y;
                lines.push(l);
            }
            y += h;
        }
        heights[side] = y;
    }
    let first_spec = para_spec(doc, &doc.paras[from]);
    Unit {
        paras: (from..to).collect(),
        lines,
        height: heights[0].max(heights[1]).max(1),
        space_before: space_lines(&first_spec),
        kind: "Dual".into(),
        paginate_as: "Dual".into(),
        starts_new_page: false,
        breakable: false,
    }
}

impl Layout {
    pub fn page_of_para(&self, p: usize) -> usize {
        self.para_lines.get(p).and_then(|v| v.first()).map(|x| x.0 + 1).unwrap_or(1)
    }
    pub fn eighths_of(&self, heading: usize) -> usize {
        self.scenes.iter().find(|s| s.0 == heading).map(|s| s.2).unwrap_or(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wraps_words() {
        let c: Vec<char> = "aaa bbb ccc".chars().collect();
        let w = wrap(&c, 7, 7);
        assert_eq!(w, vec![(0, 8), (8, 11)]);
    }
}
