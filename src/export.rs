//! PDF, Fountain and plain-text export; Fountain and text import.

use crate::editor::{line_segments, display_upper};
use crate::layout::{self, Layout, LineKind, CHAR_IN};
use crate::model::{Document, Para, StyleFlags};

// ------------------------------------------------------------------ PDF

fn win_ansi(c: char) -> u8 {
    let u = c as u32;
    if (0x20..0x7f).contains(&u) || (0xa0..=0xff).contains(&u) {
        return u as u8;
    }
    match c {
        '‘' => 0x91,
        '’' => 0x92,
        '“' => 0x93,
        '”' => 0x94,
        '–' => 0x96,
        '—' => 0x97,
        '…' => 0x85,
        '•' => 0x95,
        '€' => 0x80,
        '\t' => b' ',
        _ => b'?',
    }
}

fn pdf_string(s: &str) -> Vec<u8> {
    let mut out = vec![b'('];
    for c in s.chars() {
        let b = win_ansi(c);
        if b == b'(' || b == b')' || b == b'\\' {
            out.push(b'\\');
        }
        out.push(b);
    }
    out.push(b')');
    out
}

fn font_ref(s: StyleFlags) -> &'static str {
    match (s.bold, s.italic) {
        (true, true) => "/F4",
        (true, false) => "/F2",
        (false, true) => "/F3",
        _ => "/F1",
    }
}

struct PdfPage {
    content: Vec<u8>,
}

fn text_at(buf: &mut Vec<u8>, x: f32, y: f32, font: &str, size: f32, s: &str) {
    buf.extend_from_slice(format!("BT {font} {size} Tf {x:.2} {y:.2} Td ").as_bytes());
    buf.extend_from_slice(&pdf_string(s));
    buf.extend_from_slice(b" Tj ET\n");
}

pub fn to_pdf(doc: &Document, layout: &Layout, with_title: bool) -> Vec<u8> {
    let w = doc.page.width * 72.0;
    let h = doc.page.height * 72.0;
    let size = 12.0;
    let cw = CHAR_IN * 72.0; // 7.2 pt per char
    let mut pages: Vec<PdfPage> = Vec::new();

    if with_title && doc.title_page.iter().any(|p| !p.text().trim().is_empty()) {
        let mut buf = Vec::new();
        let mut yline = 0usize;
        for p in &doc.title_page {
            let spec = layout::para_spec(doc, p);
            let chars: Vec<char> = p.text().chars().collect();
            let width = (((spec.right - spec.left) / CHAR_IN) as usize).max(1);
            for (a, b) in layout::wrap(&chars, width, width) {
                let mut text: String = chars[a..b].iter().collect::<String>().trim_end().to_string();
                let st = p.runs.first().map(|r| r.style()).unwrap_or_default();
                if st.all_caps {
                    text = text.chars().map(display_upper).collect();
                }
                let len = text.chars().count();
                let pad = match spec.align {
                    crate::model::Align::Center => width.saturating_sub(len) / 2,
                    crate::model::Align::Right => width.saturating_sub(len),
                    _ => 0,
                };
                let x = spec.left * 72.0 + pad as f32 * cw;
                let y = h - doc.page.top - (yline as f32 + 1.0) * 12.0 + 2.5;
                if !text.is_empty() {
                    text_at(&mut buf, x, y, font_ref(st), size, &text);
                    if st.underline {
                        buf.extend_from_slice(format!("0.6 w {x:.2} {:.2} m {:.2} {:.2} l S\n", y - 1.5, x + len as f32 * cw, y - 1.5).as_bytes());
                    }
                }
                yline += 1;
            }
        }
        pages.push(PdfPage { content: buf });
    }

    for (pi, page) in layout.pages.iter().enumerate() {
        let mut buf = Vec::new();
        // page number
        if pi > 0 {
            let txt = format!("{}.", pi + 1);
            let x = doc.spec("Action").right * 72.0 - txt.len() as f32 * cw;
            text_at(&mut buf, x, h - doc.page.header - 10.0, "/F1", size, &txt);
        }
        for l in &page.lines {
            let y = h - doc.page.top - (l.y as f32 + 1.0) * 12.0 + 2.5;
            let (segs, _) = line_segments(doc, l);
            for s in &segs {
                let x = l.x * 72.0 + s.col as f32 * cw;
                if s.style.hidden {
                    continue;
                }
                text_at(&mut buf, x, y, font_ref(s.style), size, &s.text);
                let len = s.text.chars().count() as f32;
                if s.style.underline {
                    buf.extend_from_slice(format!("0.6 w {x:.2} {:.2} m {:.2} {:.2} l S\n", y - 1.5, x + len * cw, y - 1.5).as_bytes());
                }
                if s.style.strike {
                    buf.extend_from_slice(format!("0.6 w {x:.2} {:.2} m {:.2} {:.2} l S\n", y + 3.0, x + len * cw, y + 3.0).as_bytes());
                }
            }
            if l.kind == LineKind::Text {
                if l.first && layout.auto_contd.get(l.para).copied().unwrap_or(false) {
                    let col = segs.last().map(|s| s.col + s.text.chars().count()).unwrap_or(0);
                    text_at(&mut buf, l.x * 72.0 + (col + 1) as f32 * cw, y, "/F1", size, &doc.mores.dialogue_top);
                }
                let p = &doc.paras[l.para];
                if l.first && p.kind() == "Scene Heading" {
                    if let Some(n) = p.number() {
                        if doc.numbering.left {
                            text_at(&mut buf, doc.numbering.left_loc * 72.0, y, "/F1", size, n);
                        }
                        if doc.numbering.right {
                            text_at(&mut buf, doc.numbering.right_loc * 72.0, y, "/F1", size, n);
                        }
                    }
                }
                let revs = &doc.revisions;
                if segs.iter().any(|s| s.rev > 0 && (revs.shown_all || s.rev == revs.active)) {
                    text_at(&mut buf, revs.location * 72.0, y, "/F2", size, "*");
                }
            }
        }
        pages.push(PdfPage { content: buf });
    }

    // assemble
    let mut objs: Vec<Vec<u8>> = Vec::new();
    // 1 catalog, 2 pages, 3-6 fonts, then (page, content) pairs
    let n = pages.len();
    let first_page_obj = 7;
    objs.push(b"<< /Type /Catalog /Pages 2 0 R >>".to_vec());
    let kids: Vec<String> = (0..n).map(|i| format!("{} 0 R", first_page_obj + i * 2)).collect();
    objs.push(format!("<< /Type /Pages /Count {n} /Kids [{}] >>", kids.join(" ")).into_bytes());
    for f in ["Courier", "Courier-Bold", "Courier-Oblique", "Courier-BoldOblique"] {
        objs.push(format!("<< /Type /Font /Subtype /Type1 /BaseFont /{f} /Encoding /WinAnsiEncoding >>").into_bytes());
    }
    for (i, p) in pages.iter().enumerate() {
        let content_obj = first_page_obj + i * 2 + 1;
        objs.push(
            format!(
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w:.0} {h:.0}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents {content_obj} 0 R >>"
            )
            .into_bytes(),
        );
        let mut c = format!("<< /Length {} >>\nstream\n", p.content.len()).into_bytes();
        c.extend_from_slice(&p.content);
        c.extend_from_slice(b"\nendstream");
        objs.push(c);
    }
    let mut out = b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n".to_vec();
    let mut offsets = Vec::new();
    for (i, o) in objs.iter().enumerate() {
        offsets.push(out.len());
        out.extend_from_slice(format!("{} 0 obj\n", i + 1).as_bytes());
        out.extend_from_slice(o);
        out.extend_from_slice(b"\nendobj\n");
    }
    let xref = out.len();
    out.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", objs.len() + 1).as_bytes());
    for off in offsets {
        out.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(format!("trailer\n<< /Size {} /Root 1 0 R /Info << /Producer (HongScript) >> >>\nstartxref\n{xref}\n%%EOF\n", objs.len() + 1).as_bytes());
    out
}

// --------------------------------------------------------------- Fountain

fn styled_fountain(p: &Para) -> String {
    let mut s = String::new();
    for r in &p.runs {
        if r.inline.is_some() {
            continue;
        }
        let st = r.style();
        let mut t = r.text.clone();
        if st.underline {
            t = format!("_{t}_");
        }
        if st.italic {
            t = format!("*{t}*");
        }
        if st.bold {
            t = format!("**{t}**");
        }
        s.push_str(&t);
    }
    s
}

pub fn to_fountain(doc: &Document) -> String {
    let mut out = String::new();
    let title_lines: Vec<String> = doc.title_page.iter().map(|p| p.text().trim().to_string()).filter(|s| !s.is_empty()).collect();
    if let Some(t) = title_lines.first() {
        out.push_str(&format!("Title: {t}\n"));
        if title_lines.len() > 2 {
            out.push_str(&format!("Credit: {}\n", title_lines[1]));
            out.push_str(&format!("Author: {}\n", title_lines[2]));
        }
        out.push('\n');
    }
    let mut prev_kind = String::new();
    for p in &doc.paras {
        let k = p.kind();
        let text = styled_fountain(p);
        let up = text.to_uppercase();
        match k {
            "Scene Heading" => {
                let natural = ["INT", "EXT", "EST", "I/E", "INT/EXT"].iter().any(|i| up.starts_with(i));
                out.push('\n');
                if !natural {
                    out.push('.');
                }
                out.push_str(&up);
                if let Some(n) = p.number() {
                    out.push_str(&format!(" #{n}#"));
                }
                out.push('\n');
            }
            "Character" => {
                out.push('\n');
                if text.chars().any(|c| c.is_lowercase()) && !text.contains('(') {
                    out.push('@');
                }
                out.push_str(&up);
                if p.dual.is_some() && prev_kind != "" && doc.paras.iter().position(|q| std::ptr::eq(q, p)).map(|i| i > 0 && doc.paras[..i].iter().rev().find(|q| q.kind() == "Character").map(|q| q.dual == p.dual).unwrap_or(false)).unwrap_or(false) {
                    out.push_str(" ^");
                }
                out.push('\n');
            }
            "Dialogue" | "Parenthetical" => {
                out.push_str(&text);
                out.push('\n');
            }
            "Transition" => {
                out.push('\n');
                if up.ends_with("TO:") {
                    out.push_str(&up);
                } else {
                    out.push_str(&format!("> {up}"));
                }
                out.push('\n');
            }
            "Shot" => {
                out.push_str(&format!("\n.{up}\n"));
            }
            _ => {
                out.push('\n');
                if p.attr("Alignment") == Some("Center") {
                    out.push_str(&format!("> {text} <"));
                } else {
                    out.push_str(&text);
                }
                out.push('\n');
            }
        }
        prev_kind = k.to_string();
    }
    // notes
    if !doc.notes.is_empty() {
        out.push('\n');
        for n in &doc.notes {
            out.push_str(&format!("\n[[{}: {}]]\n", n.title(), n.body().replace('\n', " ")));
        }
    }
    out
}

/// Parses Fountain (or plain screenplay text) into paragraphs.
pub fn fountain_to_paras(src: &str) -> Vec<Para> {
    let src = src.replace("\r\n", "\n").replace('\r', "\n");
    let lines: Vec<&str> = src.lines().collect();
    let mut out: Vec<Para> = Vec::new();
    let mut i = 0;
    let is_heading = |s: &str| {
        let u = s.trim().to_uppercase();
        (s.starts_with('.') && !s.starts_with("..")) || ["INT.", "EXT.", "EST.", "INT/EXT", "I/E", "INT ", "EXT ", "EKS."].iter().any(|p| u.starts_with(p))
    };
    let blank = |s: &str| s.trim().is_empty();
    while i < lines.len() {
        let raw = lines[i];
        let line = raw.trim_end();
        if blank(line) {
            i += 1;
            continue;
        }
        let prev_blank = i == 0 || blank(lines[i - 1]);
        let next_blank = i + 1 >= lines.len() || blank(lines[i + 1]);
        let t = line.trim();
        if t.starts_with("[[") || t.starts_with("/*") || t.starts_with('#') || t.starts_with('=') {
            i += 1;
            continue;
        }
        if prev_blank && is_heading(t) {
            let mut h = t.trim_start_matches('.').to_string();
            let mut num = None;
            if let (Some(a), true) = (h.find('#'), h.ends_with('#')) {
                num = Some(h[a + 1..h.len() - 1].to_string());
                h = h[..a].trim().to_string();
            }
            let mut p = Para::new("Scene Heading", &h);
            if let Some(n) = num {
                p.set_attr("Number", &n);
            }
            out.push(p);
            i += 1;
            continue;
        }
        if t.starts_with('>') && t.ends_with('<') {
            let mut p = Para::new("Action", t.trim_start_matches('>').trim_end_matches('<').trim());
            p.set_attr("Alignment", "Center");
            out.push(p);
            i += 1;
            continue;
        }
        if prev_blank && next_blank && (t.starts_with('>') || (t.to_uppercase() == t && t.ends_with("TO:"))) {
            out.push(Para::new("Transition", t.trim_start_matches('>').trim()));
            i += 1;
            continue;
        }
        let upper_line = t.chars().any(|c| c.is_alphabetic()) && t.to_uppercase() == t || t.starts_with('@');
        if prev_blank && !next_blank && upper_line && !t.starts_with('!') {
            let dual = t.ends_with('^');
            let name = t.trim_start_matches('@').trim_end_matches('^').trim();
            let mut c = Para::new("Character", name);
            if dual {
                // mark this and the previous speech as one dual-dialogue group
                c.dual = Some(usize::MAX);
            }
            out.push(c);
            i += 1;
            while i < lines.len() && !blank(lines[i]) {
                let d = lines[i].trim();
                let kind = if d.starts_with('(') && d.ends_with(')') { "Parenthetical" } else { "Dialogue" };
                let mut p = Para::new(kind, d);
                if dual {
                    p.dual = Some(usize::MAX);
                }
                out.push(p);
                i += 1;
            }
            continue;
        }
        // action: consecutive lines form one paragraph each (Fountain keeps line breaks)
        let text = t.trim_start_matches('!');
        out.push(Para::new("Action", text));
        i += 1;
    }
    // strip inline emphasis markers into styles
    for p in out.iter_mut() {
        apply_emphasis(p);
    }
    out
}

fn apply_emphasis(p: &mut Para) {
    let t = p.text();
    if !(t.contains('*') || t.contains('_')) {
        return;
    }
    let chars: Vec<char> = t.chars().collect();
    let mut runs: Vec<(String, StyleFlags)> = Vec::new();
    let mut st = StyleFlags::default();
    let mut cur = String::new();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        let toggle = if c == '*' && chars.get(i + 1) == Some(&'*') {
            i += 2;
            Some(1)
        } else if c == '*' {
            i += 1;
            Some(2)
        } else if c == '_' {
            i += 1;
            Some(3)
        } else {
            None
        };
        match toggle {
            Some(k) => {
                if !cur.is_empty() {
                    runs.push((std::mem::take(&mut cur), st));
                }
                match k {
                    1 => st.bold = !st.bold,
                    2 => st.italic = !st.italic,
                    _ => st.underline = !st.underline,
                }
            }
            None => {
                cur.push(c);
                i += 1;
            }
        }
    }
    if !cur.is_empty() {
        runs.push((cur, st));
    }
    p.runs = runs
        .into_iter()
        .map(|(text, s)| {
            let mut r = crate::model::Run::plain(&text);
            let mut parts = Vec::new();
            if s.bold {
                parts.push("Bold");
            }
            if s.italic {
                parts.push("Italic");
            }
            if s.underline {
                parts.push("Underline");
            }
            if !parts.is_empty() {
                r.set_attr("Style", &parts.join("+"));
            }
            r
        })
        .collect();
}

/// Builds a document from Fountain text (title page keys become the title page).
pub fn document_from_fountain(src: &str) -> Document {
    let mut doc = crate::template::new_document(crate::template::Kind::Film, false);
    let mut body = src.replace("\r\n", "\n");
    // title page block: "Key: value" lines at the very top
    let mut title = String::new();
    let mut author = String::new();
    if body.lines().next().map(|l| l.contains(':') && !l.trim_start().starts_with(['.', '>', '!'])).unwrap_or(false) {
        if let Some(end) = body.find("\n\n") {
            let head = body[..end].to_string();
            if head.lines().all(|l| l.starts_with(' ') || l.starts_with('\t') || l.contains(':')) {
                for l in head.lines() {
                    if let Some((k, v)) = l.split_once(':') {
                        match k.trim().to_lowercase().as_str() {
                            "title" => title = v.trim().to_string(),
                            "author" | "authors" => author = v.trim().to_string(),
                            _ => {}
                        }
                    }
                }
                body = body[end + 2..].to_string();
            }
        }
    }
    let mut paras = fountain_to_paras(&body);
    // resolve dual dialogue markers
    let mut g = 0usize;
    let mut i = 0;
    while i < paras.len() {
        if paras[i].dual == Some(usize::MAX) && paras[i].kind() == "Character" {
            // the previous speech joins the group
            let mut s = i;
            while s > 0 && matches!(paras[s - 1].kind(), "Dialogue" | "Parenthetical") {
                s -= 1;
            }
            if s > 0 && paras[s - 1].kind() == "Character" {
                s -= 1;
            }
            let mut e = i + 1;
            while e < paras.len() && paras[e].dual == Some(usize::MAX) && paras[e].kind() != "Character" {
                e += 1;
            }
            for p in &mut paras[s..e] {
                p.dual = Some(g);
            }
            doc.duals.push(crate::model::DualWrap { attrs: vec![("Type".into(), "General".into())], extra: Vec::new(), tail: Vec::new() });
            g += 1;
            i = e;
        } else {
            if paras[i].dual == Some(usize::MAX) {
                paras[i].dual = None;
            }
            i += 1;
        }
    }
    if paras.is_empty() {
        paras.push(Para::new("Scene Heading", ""));
    }
    doc.paras = paras;
    if !title.is_empty() {
        doc.title_page = crate::template::title_paras(&title, if author.is_empty() { "" } else { &author });
    }
    doc.edited = true;
    doc.remember_smart_words();
    doc
}

// ------------------------------------------------------------- plain text

pub fn to_text(doc: &Document, layout: &Layout) -> String {
    let mut out = String::new();
    for (pi, page) in layout.pages.iter().enumerate() {
        if pi > 0 {
            out.push('\u{0C}');
            out.push('\n');
        }
        let max_y = page.lines.iter().map(|l| l.y).max().unwrap_or(0);
        let mut rows: Vec<String> = vec![String::new(); max_y + 1];
        for l in &page.lines {
            let (segs, _) = line_segments(doc, l);
            let row = &mut rows[l.y];
            let base = ((l.x - 1.0).max(0.0) / CHAR_IN).round() as usize;
            for s in segs {
                let col = base + s.col;
                let cur = row.chars().count();
                if cur < col {
                    row.push_str(&" ".repeat(col - cur));
                }
                row.push_str(&s.text);
            }
        }
        if pi > 0 {
            out.push_str(&format!("{:>66}\n\n", format!("{}.", pi + 1)));
        }
        for r in rows {
            out.push_str(r.trim_end());
            out.push('\n');
        }
    }
    out
}

pub fn text_to_document(src: &str) -> Document {
    document_from_fountain(src)
}
