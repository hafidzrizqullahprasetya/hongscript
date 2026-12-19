//! Minimal PDF writer (no extra crates) and the PDF layouts for the stripboard and reports.

mod layout;
mod breakdown;
pub use layout::{Layout, Paper};
pub use breakdown::{breakdown, BreakdownOptions};

use crate::model::*;
use crate::reports::{self, Report};

const W: f32 = 792.0; // US Letter landscape
const H: f32 = 612.0;
const M: f32 = 24.0;

pub struct Pdf {
    pages: Vec<String>,
    cur: String,
    pw: f32,
    ph: f32,
}

/// Hong Film Industry logo as PDF image streams: (width, height, deflated RGB, deflated alpha).
fn logo_streams() -> &'static Option<(u32, u32, Vec<u8>, Vec<u8>)> {
    static LOGO: std::sync::OnceLock<Option<(u32, u32, Vec<u8>, Vec<u8>)>> = std::sync::OnceLock::new();
    LOGO.get_or_init(|| {
        let img = image::load_from_memory(include_bytes!("../assets/app-icon.png")).ok()?.thumbnail(128, 128).to_rgba8();
        let (w, h) = img.dimensions();
        let mut rgb = Vec::with_capacity((w * h * 3) as usize);
        let mut alpha = Vec::with_capacity((w * h) as usize);
        for p in img.pixels() {
            rgb.extend_from_slice(&p.0[..3]);
            alpha.push(p.0[3]);
        }
        Some((w, h, miniz_oxide::deflate::compress_to_vec_zlib(&rgb, 9), miniz_oxide::deflate::compress_to_vec_zlib(&alpha, 9)))
    })
}

/// Company name printed next to the logo on every PDF.
pub const COMPANY: &str = "Hong Film Industry";

#[derive(Clone, Copy)]
pub enum Font {
    Regular,
    Bold,
    Mono,
}

fn rgb(c: [u8; 3]) -> String {
    format!("{:.3} {:.3} {:.3}", c[0] as f32 / 255.0, c[1] as f32 / 255.0, c[2] as f32 / 255.0)
}

/// PDF literal string in WinAnsi encoding.
fn lit(s: &str) -> String {
    let mut o = String::from("(");
    for ch in s.chars() {
        let b: u32 = match ch {
            '\u{2014}' => 0x97,
            '–' => 0x96,
            '…' => 0x85,
            '‘' => 0x91,
            '’' => 0x92,
            '“' => 0x93,
            '”' => 0x94,
            '•' => 0x95,
            c if (c as u32) < 0x100 => c as u32,
            _ => '?' as u32,
        };
        match b {
            0x28 => o.push_str("\\("),
            0x29 => o.push_str("\\)"),
            0x5c => o.push_str("\\\\"),
            0x20..=0x7e => o.push(char::from_u32(b).unwrap()),
            _ => o.push_str(&format!("\\{:03o}", b)),
        }
    }
    o.push(')');
    o
}

impl Pdf {
    pub fn new() -> Self {
        Pdf { pages: Vec::new(), cur: String::new(), pw: W, ph: H }
    }

    /// A4 portrait (595 x 842 pt), the paper size used for call sheets in Indonesia.
    pub fn a4() -> Self {
        Pdf { pages: Vec::new(), cur: String::new(), pw: 595.28, ph: 841.89 }
    }

    fn circle_path(&self, cx: f32, cy: f32, r: f32) -> String {
        let (x, y, k) = (cx, self.ph - cy, r * 0.552_284_8);
        format!(
            "{:.2} {:.2} m {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c h ",
            x + r, y,
            x + r, y + k, x + k, y + r, x, y + r,
            x - k, y + r, x - r, y + k, x - r, y,
            x - r, y - k, x - k, y - r, x, y - r,
            x + k, y - r, x + r, y - k, x + r, y
        )
    }

    fn rrect_path(&self, x: f32, y: f32, w: f32, h: f32, r: f32) -> String {
        let r = r.min(w / 2.0).min(h / 2.0);
        let (l, t, rt, b) = (x, self.ph - y, x + w, self.ph - y - h);
        let k = r * 0.552_284_8;
        format!(
            "{:.2} {:.2} m {:.2} {:.2} l {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} l {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} l {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c {:.2} {:.2} l {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} c h ",
            l + r, t, rt - r, t,
            rt - r + k, t, rt, t - r + k, rt, t - r,
            rt, b + r,
            rt, b + r - k, rt - r + k, b, rt - r, b,
            l + r, b,
            l + r - k, b, l, b + r - k, l, b + r,
            l, t - r,
            l, t - r + k, l + r - k, t, l + r, t
        )
    }

    pub fn fill_circle(&mut self, cx: f32, cy: f32, r: f32, c: [u8; 3]) {
        let p = self.circle_path(cx, cy, r);
        self.cur += &format!("{} rg {}f\n", rgb(c), p);
    }


    pub fn fill_rrect(&mut self, x: f32, y: f32, w: f32, h: f32, r: f32, c: [u8; 3]) {
        let p = self.rrect_path(x, y, w, h, r);
        self.cur += &format!("{} rg {}f\n", rgb(c), p);
    }


    /// Line with round caps, for icons.
    pub fn seg(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, c: [u8; 3], w: f32) {
        self.cur += &format!("{} RG {:.2} w 1 J {:.2} {:.2} m {:.2} {:.2} l S 0 J\n", rgb(c), w, x1, self.ph - y1, x2, self.ph - y2);
    }


    pub fn fill_poly(&mut self, pts: &[(f32, f32)], c: [u8; 3]) {
        if pts.is_empty() {
            return;
        }
        let mut path = format!("{:.2} {:.2} m ", pts[0].0, self.ph - pts[0].1);
        for (x, y) in &pts[1..] {
            path += &format!("{:.2} {:.2} l ", x, self.ph - y);
        }
        self.cur += &format!("{} rg {}h f\n", rgb(c), path);
    }

    /// Draws the Hong Film Industry logo as a square of `size` points with its top-left at (x, y).
    pub fn logo(&mut self, x: f32, y: f32, size: f32) {
        if logo_streams().is_some() {
            self.cur += &format!("q {:.2} 0 0 {:.2} {:.2} {:.2} cm /Logo Do Q\n", size, size, x, self.ph - y - size);
        }
    }

    pub fn new_page(&mut self) {
        if !self.cur.is_empty() {
            self.pages.push(std::mem::take(&mut self.cur));
        }
        self.cur.push_str(" ");
    }

    /// Filled rectangle; (x, y) is the top-left corner in points from the page's top-left.
    pub fn rect(&mut self, x: f32, y: f32, w: f32, h: f32, fill: [u8; 3]) {
        self.cur += &format!("{} rg {:.2} {:.2} {:.2} {:.2} re f\n", rgb(fill), x, self.ph - y - h, w, h);
    }

    pub fn line(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, color: [u8; 3], width: f32) {
        self.cur += &format!("{} RG {:.2} w {:.2} {:.2} m {:.2} {:.2} l S\n", rgb(color), width, x1, self.ph - y1, x2, self.ph - y2);
    }

    /// Text with its baseline at y (from the top), optionally clipped to a box width.
    pub fn text(&mut self, x: f32, y: f32, s: &str, font: Font, size: f32, color: [u8; 3], clip_w: Option<f32>) {
        let f = match font {
            Font::Regular => "F1",
            Font::Bold => "F2",
            Font::Mono => "F3",
        };
        let body = format!("BT /{} {:.2} Tf {} rg {:.2} {:.2} Td {} Tj ET", f, size, rgb(color), x, self.ph - y, lit(s));
        match clip_w {
            Some(w) => self.cur += &format!("q {:.2} {:.2} {:.2} {:.2} re W n {} Q\n", x - 1.0, self.ph - y - size * 0.4, w, size * 1.6, body),
            None => self.cur += &format!("{}\n", body),
        }
    }

    /// Approximate width of Helvetica text, for right/center alignment.
    /// Text width in points, from Helvetica's advance widths (per 1000 em, rounded per character class).
    pub fn width(s: &str, size: f32) -> f32 {
        let units: f32 = s
            .chars()
            .map(|c| match c {
                ' ' | '.' | ',' | ':' | ';' | '!' | '\'' | '|' | 'i' | 'j' | 'l' | 'I' => 278.0,
                'f' | 't' | '/' | '(' | ')' | '[' | ']' => 290.0,
                'r' | '-' => 333.0,
                'm' | 'M' => 833.0,
                'W' => 944.0,
                'w' => 722.0,
                'a'..='z' => 556.0,
                'A'..='Z' => 722.0,
                '0'..='9' => 556.0,
                _ => 600.0,
            })
            .sum();
        units / 1000.0 * size * 1.04
    }

    pub fn finish(mut self) -> Vec<u8> {
        if !self.cur.is_empty() {
            self.pages.push(std::mem::take(&mut self.cur));
        }
        if self.pages.is_empty() {
            self.pages.push(String::new());
        }
        let n = self.pages.len();
        let logo = logo_streams();
        // objects: 1 catalog, 2 pages, 3-5 fonts, then page + content per page, then the logo image and its mask
        let img_obj = 6 + n * 2;
        let xobj = if logo.is_some() { format!(" /XObject << /Logo {} 0 R >>", img_obj) } else { String::new() };
        let mut objs: Vec<Vec<u8>> = Vec::new();
        objs.push(b"<< /Type /Catalog /Pages 2 0 R >>".to_vec());
        let kids: Vec<String> = (0..n).map(|i| format!("{} 0 R", 6 + i * 2)).collect();
        objs.push(format!("<< /Type /Pages /Kids [{}] /Count {} >>", kids.join(" "), n).into_bytes());
        for base in ["Helvetica", "Helvetica-Bold", "Courier"] {
            objs.push(format!("<< /Type /Font /Subtype /Type1 /BaseFont /{} /Encoding /WinAnsiEncoding >>", base).into_bytes());
        }
        for (i, content) in self.pages.iter().enumerate() {
            objs.push(
                format!(
                    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {} {}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>{} >> /Contents {} 0 R >>",
                    self.pw, self.ph, xobj, 7 + i * 2
                )
                .into_bytes(),
            );
            objs.push(format!("<< /Length {} >>\nstream\n{}\nendstream", content.len() + 1, content).into_bytes());
        }
        if let Some((w, h, rgb, alpha)) = logo {
            let mut img = format!("<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask {} 0 R /Length {} >>\nstream\n", img_obj + 1, rgb.len()).into_bytes();
            img.extend_from_slice(rgb);
            img.extend_from_slice(b"\nendstream");
            objs.push(img);
            let mut mask = format!("<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length {} >>\nstream\n", alpha.len()).into_bytes();
            mask.extend_from_slice(alpha);
            mask.extend_from_slice(b"\nendstream");
            objs.push(mask);
        }
        let mut out: Vec<u8> = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n".to_vec();
        let mut offs = Vec::new();
        for (i, o) in objs.iter().enumerate() {
            offs.push(out.len());
            out.extend_from_slice(format!("{} 0 obj\n", i + 1).as_bytes());
            out.extend_from_slice(o);
            out.extend_from_slice(b"\nendobj\n");
        }
        let xref = out.len();
        out.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", objs.len() + 1).as_bytes());
        for o in offs {
            out.extend_from_slice(format!("{:010} 00000 n \n", o).as_bytes());
        }
        out.extend_from_slice(format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{}\n%%EOF\n", objs.len() + 1, xref).as_bytes());
        out
    }
}

const WHITE: [u8; 3] = [255, 255, 255];
const BLACK: [u8; 3] = [0, 0, 0];
const GRAY: [u8; 3] = [110, 110, 110];
const HEAD_BG: [u8; 3] = [0x14, 0x15, 0x1B];
const ACCENT: [u8; 3] = [0xD3, 0x2F, 0x2F];
const COLHEAD_BG: [u8; 3] = [0xE4, 0xE4, 0xE4];
const DAY_BG: [u8; 3] = [0x33, 0x33, 0x33];
const BANNER_BG: [u8; 3] = [0x66, 0x33, 0x01];

fn page_header(pdf: &mut Pdf, title: &str, subtitle: &str, page: usize) {
    pdf.rect(0.0, 0.0, W, 40.0, HEAD_BG);
    pdf.rect(0.0, 37.0, W, 3.0, ACCENT);
    pdf.logo(M, 7.0, 24.0);
    pdf.text(M + 31.0, 24.0, COMPANY, Font::Bold, 12.0, WHITE, None);
    let tx = M + 31.0 + Pdf::width(COMPANY, 12.0) + 14.0;
    pdf.rect(tx - 7.0, 12.0, 0.8, 16.0, [0x4A, 0x4C, 0x57]);
    let right = format!("{}   ·   Hal. {}", subtitle, page);
    let right_w = Pdf::width(&right, 9.0);
    pdf.text(tx, 24.0, title, Font::Regular, 11.0, [0xDD, 0xDE, 0xE3], Some(W - M - right_w - tx - 16.0));
    pdf.text(W - M - right_w, 24.0, &right, Font::Regular, 9.0, WHITE, None);
}

fn footer(pdf: &mut Pdf, note: &str) {
    pdf.text(M, H - 14.0, note, Font::Regular, 7.5, GRAY, None);
}

/// Colored stripboard, the same rows as the Stripboard view.
pub fn stripboard(s: &Schedule, board: &Stripboard, seg: &Segment) -> Pdf {
    let sheets = s.sheet_map();
    let info = compute_segment(seg, &sheets);
    let boneyard = seg.is_boneyard();
    let cols: [(&str, f32); 9] = [("Hari", 30.0), ("Scene", 42.0), ("I/E", 46.0), ("Set", 168.0), ("D/N", 58.0), ("Hal", 40.0), ("Cast", 70.0), ("Sinopsis", 248.0), ("Est.", 42.0)];
    let row_h = 17.0;
    let top = 52.0;
    let bottom = H - 26.0;
    let printed = now_stamp();
    let seg_name = if boneyard { "Cadangan".to_string() } else { seg.name.clone() };
    let subtitle = format!("{} · {}", board.name, seg_name);
    let mut pdf = Pdf::new();
    let mut page = 0;
    let mut y = f32::MAX;
    let (mut sheets_n, mut eighths, mut days) = (0usize, 0i64, 0usize);
    for (strip, inf) in seg.strips.iter().zip(&info) {
        if y + row_h > bottom {
            page += 1;
            pdf.new_page();
            page_header(&mut pdf, &s.name, &subtitle, page);
            footer(&mut pdf, &format!("{} · dibuat dengan HongScript · dicetak {}", COMPANY, printed));
            y = top;
            pdf.rect(M, y, W - 2.0 * M, row_h, COLHEAD_BG);
            let mut x = M;
            for (name, w) in cols {
                pdf.text(x + 4.0, y + 12.0, name, Font::Bold, 8.5, BLACK, Some(w - 4.0));
                x += w;
            }
            y += row_h;
        }
        if strip.is_day() {
            days += 1;
            pdf.rect(M, y, W - 2.0 * M, row_h, DAY_BG);
            let title = if strip.text.trim().is_empty() { "AKHIR HARI".to_string() } else { strip.text.to_uppercase() };
            let mut parts = vec![if boneyard { title } else { format!("{} #{}", title, inf.shoot_day.unwrap_or(0)) }];
            if let Some(d) = inf.date {
                parts.push(tgl(d, Tgl::Sedang));
            }
            parts.push(format!("Total {} hal", fmt_total_pages(inf.day_eighths)));
            pdf.text(M + 8.0, y + 12.0, &parts.join("   ·   "), Font::Bold, 8.5, WHITE, None);
            let est = format!("ESTIMASI {}", fmt_hm(inf.day_minutes));
            pdf.text(W - M - 8.0 - Pdf::width(&est, 8.5), y + 12.0, &est, Font::Bold, 8.5, WHITE, None);
        } else if strip.is_banner() {
            pdf.rect(M, y, W - 2.0 * M, row_h, BANNER_BG);
            pdf.text(W / 2.0 - Pdf::width(&strip.text, 9.0) / 2.0, y + 12.0, &strip.text, Font::Bold, 9.0, WHITE, None);
        } else if let Some(sh) = sheets.get(strip.sheet.as_str()) {
            sheets_n += 1;
            eighths += sh.eighths;
            let (fg, bg) = s.strip_colors(sh);
            let (fg, bg) = (parse_hex(&fg), parse_hex(&bg));
            pdf.rect(M, y, W - 2.0 * M, row_h, bg);
            let vals = [
                inf.shoot_day.map(|n| n.to_string()).unwrap_or_default(),
                sh.scenes.clone(),
                s.elem_name(&sh.int_ext).to_uppercase(),
                s.elem_name(&sh.set),
                s.elem_name(&sh.day_night).to_uppercase(),
                fmt_eighths(sh.eighths),
                s.cast_ids(sh),
                sh.synopsis.clone(),
                fmt_hm(sh.est_minutes_total()),
            ];
            let mut x = M;
            for ((_, w), v) in cols.iter().zip(vals.iter()) {
                pdf.text(x + 4.0, y + 12.0, &fit(v, w - 8.0, 8.5), Font::Regular, 8.5, fg, Some(w - 6.0));
                pdf.line(x, y, x, y + row_h, [0, 0, 0], 0.15);
                x += w;
            }
            pdf.line(M, y + row_h, W - M, y + row_h, [80, 80, 80], 0.3);
        } else {
            continue;
        }
        y += row_h;
    }
    if page == 0 {
        pdf.new_page();
        page_header(&mut pdf, &s.name, &subtitle, 1);
    }
    let summary = format!("{} scene  ·  {} halaman  ·  {} hari syuting", sheets_n, fmt_total_pages(eighths).trim(), days);
    pdf.text(W - M - Pdf::width(&summary, 8.0), H - 14.0, &summary, Font::Bold, 8.0, BLACK, None);
    pdf
}

/// Shortens text with an ellipsis so it fits `width` points at `size`.
fn fit(text: &str, width: f32, size: f32) -> String {
    if Pdf::width(text, size) <= width {
        return text.to_string();
    }
    let mut out: String = text.to_string();
    while !out.is_empty() && Pdf::width(&format!("{}…", out.trim_end()), size) > width {
        out.pop();
    }
    format!("{}…", out.trim_end())
}

fn split_csv(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut q = false;
    let mut it = line.chars().peekable();
    while let Some(c) = it.next() {
        match (c, q) {
            ('"', true) if it.peek() == Some(&'"') => {
                cur.push('"');
                it.next();
            }
            ('"', _) => q = !q,
            (',', false) => out.push(std::mem::take(&mut cur)),
            _ => cur.push(c),
        }
    }
    out.push(cur);
    out
}

/// Any report as PDF: CSV reports become tables, text reports keep their layout in a fixed-width font.
pub fn report(report: Report, s: &Schedule, board: &Stripboard, seg: &Segment, dood_cat: &str) -> Pdf {
    if report == Report::Breakdown { return breakdown(s, BreakdownOptions::default()); }
    let text = reports::build(report, s, board, seg, dood_cat);
    let printed = now_stamp();
    let subtitle = format!("{} · {}", board.name, report.title());
    let mut pdf = Pdf::new();
    let mut page = 0;
    let top = 56.0;
    let bottom = H - 26.0;
    if report.is_csv() {
        let rows: Vec<Vec<String>> = text.lines().map(split_csv).collect();
        let ncols = rows.iter().map(|r| r.len()).max().unwrap_or(1);
        let mut widths = vec![2usize; ncols];
        for r in &rows {
            for (i, c) in r.iter().enumerate() {
                widths[i] = widths[i].max(c.chars().count().min(28));
            }
        }
        let total: usize = widths.iter().sum::<usize>() + ncols;
        let size = ((W - 2.0 * M) / (total as f32 * 0.55)).clamp(5.0, 9.0);
        let scale = (W - 2.0 * M) / widths.iter().map(|w| (*w as f32 + 1.0) * size * 0.55).sum::<f32>();
        let colw: Vec<f32> = widths.iter().map(|w| (*w as f32 + 1.0) * size * 0.55 * scale.min(1.6)).collect();
        let row_h = size * 1.9;
        let header = rows.first().cloned().unwrap_or_default();
        let mut y = f32::MAX;
        for (ri, r) in rows.iter().enumerate().skip(1) {
            if y + row_h > bottom {
                page += 1;
                pdf.new_page();
                page_header(&mut pdf, &s.name, &subtitle, page);
                footer(&mut pdf, &format!("{} · dibuat dengan HongScript · dicetak {}", COMPANY, printed));
                y = top;
                pdf.rect(M, y, colw.iter().sum(), row_h, COLHEAD_BG);
                let mut x = M;
                for (i, c) in header.iter().enumerate() {
                    pdf.text(x + 2.0, y + row_h * 0.68, c, Font::Bold, size, BLACK, Some(colw[i] - 2.0));
                    x += colw[i];
                }
                y += row_h;
            }
            if ri % 2 == 0 {
                pdf.rect(M, y, colw.iter().sum(), row_h, [0xF4, 0xF6, 0xF8]);
            }
            let mut x = M;
            for (i, c) in r.iter().enumerate() {
                let bold = report == Report::Dood && ri == 1;
                pdf.text(x + 2.0, y + row_h * 0.68, c, if bold { Font::Bold } else { Font::Regular }, size, BLACK, Some(colw[i] - 2.0));
                x += colw[i];
            }
            y += row_h;
        }
    } else {
        let size = 8.5;
        let line_h = 11.0;
        let max_chars = ((W - 2.0 * M) / (size * 0.6)) as usize;
        let mut y = f32::MAX;
        for raw in text.lines() {
            let mut chunks: Vec<String> = Vec::new();
            let chars: Vec<char> = raw.chars().collect();
            if chars.is_empty() {
                chunks.push(String::new());
            }
            for c in chars.chunks(max_chars.max(20)) {
                chunks.push(c.iter().collect());
            }
            for line in chunks {
                if y + line_h > bottom {
                    page += 1;
                    pdf.new_page();
                    page_header(&mut pdf, &s.name, &subtitle, page);
                    footer(&mut pdf, &format!("{} · dibuat dengan HongScript · dicetak {}", COMPANY, printed));
                    y = top;
                }
                let t = line.trim_start();
                let (font, color, fill) = if t.starts_with("Hari Syuting #") || t.starts_with("==== ") {
                    (Font::Bold, BLACK, Some([0xE4, 0xE4, 0xE4]))
                } else if t.starts_with("---- AKHIR HARI") {
                    (Font::Bold, WHITE, Some(DAY_BG))
                } else if t.starts_with(">> ") {
                    (Font::Bold, WHITE, Some(BANNER_BG))
                } else {
                    (Font::Mono, BLACK, None)
                };
                if let Some(f) = fill {
                    // keep a gap between the band and the text line above it
                    y += 3.0;
                    pdf.rect(M, y - 2.0, W - 2.0 * M, line_h, f);
                }
                pdf.text(M + 3.0, y + 6.5, &line, font, size, color, None);
                y += line_h + if fill.is_some() { 2.0 } else { 0.0 };
            }
        }
    }
    if page == 0 {
        pdf.new_page();
        page_header(&mut pdf, &s.name, &subtitle, 1);
    }
    pdf
}

/// Opens a file with the system viewer (Preview on macOS), where it can be printed.
pub fn open_in_viewer(path: &std::path::Path) {
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(path).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("cmd").args(["/C", "start", ""]).arg(path).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let _ = std::process::Command::new("xdg-open").arg(path).spawn();
}

// ---------- call sheet (one portrait page per shoot day) ----------

pub fn hm_dot(mins: i64) -> String {
    let m = mins.rem_euclid(24 * 60);
    format!("{:02}.{:02}", m / 60, m % 60)
}

/// Splits text into lines that fit `width` points at `size`, measured with `Pdf::width`.
fn wrap(text: &str, width: f32, size: f32) -> Vec<String> {
    let mut lines = Vec::new();
    let mut cur = String::new();
    for word in text.split_whitespace() {
        if !cur.is_empty() && Pdf::width(&format!("{cur} {word}"), size) > width {
            lines.push(std::mem::take(&mut cur));
        }
        if !cur.is_empty() {
            cur.push(' ');
        }
        if Pdf::width(word, size) <= width {
            cur.push_str(word);
        } else {
            let mut used = 0.;
            for c in word.chars() {
                let w = Pdf::width(&c.to_string(), size);
                if used + w > width && !cur.is_empty() {
                    lines.push(std::mem::take(&mut cur));
                    used = 0.;
                }
                cur.push(c);
                used += w;
            }
        }
    }
    if !cur.is_empty() || lines.is_empty() {
        lines.push(cur);
    }
    lines
}

pub enum CallRow {
    Note { start: i64, end: i64, text: String },
    Scene { start: i64, end: i64, scene: String, synopsis: String, cast: String, set: String, dn: String, pages: String, notes: String, ie: String, dn_full: String, location: String, sheet_id: String },
}

pub struct CastCall {
    pub id: String,
    pub actor: String,
    pub character: String,
    pub stats: &'static str,
    pub call: i64,
    pub on_set: i64,
}

pub struct DayCall {
    pub shoot_day: i64,
    pub total_days: usize,
    pub date: Option<chrono::NaiveDate>,
    pub crew_call: i64,
    pub roll: i64,
    pub lunch: Option<i64>,
    pub dinner: Option<i64>,
    pub wrap: i64,
    pub eighths: i64,
    pub locations: Vec<String>,
    pub rows: Vec<CallRow>,
    pub cast: Vec<CastCall>,
    /// breakdown sheets shot this day, in order
    pub sheet_ids: Vec<String>,
}

/// Lays out every shoot day of a segment from the crew call: preparation, scenes, set moves and meal breaks.
pub fn plan_days(s: &Schedule, seg: &Segment, crew_call: i64) -> Vec<DayCall> {
    let sheets_map = s.sheet_map();
    let info = compute_segment(seg, &sheets_map);
    let mut groups: Vec<(i64, Option<chrono::NaiveDate>, Vec<&Sheet>)> = Vec::new();
    let mut cur: Vec<&Sheet> = Vec::new();
    for (strip, inf) in seg.strips.iter().zip(&info) {
        if let Some(sh) = sheets_map.get(strip.sheet.as_str()) {
            cur.push(sh);
        } else if strip.is_day() && !cur.is_empty() {
            groups.push((inf.shoot_day.unwrap_or(groups.len() as i64 + 1), inf.date, std::mem::take(&mut cur)));
        }
    }
    let cast_cat = s.category_by_code("castMember").map(|c| c.id.clone()).unwrap_or_default();
    let cast_of = |sh: &Sheet| -> Vec<String> {
        sh.elements.keys().filter(|id| s.contents.element.get(*id).map(|e| e.category_id == cast_cat).unwrap_or(false)).cloned().collect()
    };
    let day_cast: Vec<std::collections::BTreeSet<String>> = groups.iter().map(|g| g.2.iter().flat_map(|sh| cast_of(sh)).collect()).collect();
    let total_days = groups.len();
    let mut out = Vec::new();
    for (di, (shoot_day, date, sheets)) in groups.iter().enumerate() {
        // a day may have its own crew call (night shoots); the argument is the production-wide one
        let crew_call = s.contents.meta.days.get(&shoot_day.to_string()).and_then(|d| parse_hm(&d.crew_call)).unwrap_or(crew_call);
        let mut rows = Vec::new();
        let mut t = crew_call;
        let first_sc = sheets.first().map(|sh| sh.scenes.clone()).unwrap_or_default();
        rows.push(CallRow::Note { start: t, end: t + 60, text: format!("PERSIAPAN SCENE {}", first_sc) });
        t += 60;
        let roll = t;
        let (mut lunch, mut dinner): (Option<i64>, Option<i64>) = (None, None);
        let mut last_set = sheets.first().map(|sh| s.elem_name(&sh.set)).unwrap_or_default();
        let mut first_on_set: std::collections::BTreeMap<String, i64> = std::collections::BTreeMap::new();
        let mut locations: Vec<String> = Vec::new();
        let meal_name = |at: i64| {
            let h = at.rem_euclid(24 * 60) / 60;
            if (11..15).contains(&h) { "ISHOMA (ISTIRAHAT, SHOLAT, MAKAN)" } else if (17..22).contains(&h) { "MAKAN MALAM" } else { "ISTIRAHAT MAKAN" }
        };
        for (i, sh) in sheets.iter().enumerate() {
            let set = s.elem_name(&sh.set);
            let loc = if sh.location.is_empty() { set.clone() } else { s.elem_name(&sh.location) };
            if !locations.contains(&loc) {
                locations.push(loc.clone());
            }
            if i > 0 && set != last_set {
                rows.push(CallRow::Note { start: t, end: t + 30, text: format!("PINDAH & SET UP: {} (SC. {})", set.to_uppercase(), sh.scenes) });
                t += 30;
            }
            let dur = sh.est_minutes_total().max(15);
            // a meal before the 6-hour mark from crew call, a second one 6 hours after the first
            if lunch.is_none() && t - crew_call >= 3 * 60 && t + dur - crew_call > 6 * 60 {
                rows.push(CallRow::Note { start: t, end: t + 60, text: meal_name(t).into() });
                lunch = Some(t);
                t += 60;
            } else if let (Some(l), None) = (lunch, dinner) {
                if t + dur - (l + 60) > 6 * 60 {
                    rows.push(CallRow::Note { start: t, end: t + 30, text: meal_name(t).into() });
                    dinner = Some(t);
                    t += 30;
                }
            }
            for id in cast_of(sh) {
                first_on_set.entry(id).or_insert(t);
            }
            let dn_full = s.elem_name(&sh.day_night);
            rows.push(CallRow::Scene {
                start: t,
                end: t + dur,
                scene: sh.scenes.clone(),
                synopsis: sh.synopsis.clone(),
                cast: s.cast_ids(sh),
                set: set.clone(),
                dn: dn_full.chars().next().map(|c| c.to_string()).unwrap_or_default(),
                pages: fmt_eighths(sh.eighths),
                notes: sh.comments.clone(),
                ie: s.elem_name(&sh.int_ext),
                dn_full,
                location: loc,
                sheet_id: sh.id.clone(),
            });
            t += dur;
            last_set = set;
        }
        let mut cast: Vec<CastCall> = first_on_set
            .iter()
            .filter_map(|(id, on)| s.contents.element.get(id).map(|e| (e, *on)))
            .map(|(e, on)| {
                let before = day_cast[..di].iter().any(|d| d.contains(&e.id));
                let after = day_cast[di + 1..].iter().any(|d| d.contains(&e.id));
                CastCall {
                    id: e.board_id.clone(),
                    actor: e.properties.get("actor").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    character: e.name.clone(),
                    stats: match (before, after) {
                        (false, false) => "SWF",
                        (false, true) => "SW",
                        (true, true) => "W",
                        (true, false) => "WF",
                    },
                    call: on - 75,
                    on_set: on,
                }
            })
            .collect();
        cast.sort_by_key(|c| c.id.parse::<i64>().unwrap_or(9999));
        out.push(DayCall {
            shoot_day: *shoot_day,
            total_days,
            date: *date,
            crew_call,
            roll,
            lunch,
            dinner,
            wrap: t,
            eighths: sheets.iter().map(|sh| sh.eighths).sum(),
            locations,
            rows,
            cast,
            sheet_ids: sheets.iter().map(|sh| sh.id.clone()).collect(),
        });
    }
    out
}

/// Call sheet as a WhatsApp message (bold with *…*).
pub fn whatsapp_text(s: &Schedule, d: &DayCall) -> String {
    let m = &s.contents.meta;
    let dm = m.day(d.shoot_day);
    let mut o = format!("*CALL SHEET: {}*\n", s.name.to_uppercase());
    o += &format!("Hari {} dari {}  ·  {}\n", d.shoot_day, d.total_days, d.date.map(|x| tgl(x, Tgl::Panjang)).unwrap_or_default());
    o += &format!("*CREW CALL {}*  ·  Roll {}  ·  Est. wrap {}\n", hm_dot(d.crew_call), hm_dot(d.roll), hm_dot(d.wrap));
    o += &format!("🎬 Lokasi: {}\n", d.locations.join(", "));
    if !m.basecamp.is_empty() {
        o += &format!("📍 Basecamp: {}\n", m.basecamp);
    }
    if !m.crew_parking.is_empty() {
        o += &format!("🅿️ Parkir kru: {}\n", m.crew_parking);
    }
    let mut weather = dm.weather.clone();
    if !dm.temp_high.is_empty() {
        weather += &if dm.temp_low.is_empty() { format!(" {}°C", dm.temp_high) } else { format!(" {}°/{}°C", dm.temp_high, dm.temp_low) };
    }
    if !dm.rain.is_empty() {
        weather += &format!(", hujan {}", dm.rain);
    }
    if !dm.sunset.is_empty() {
        weather += &format!(" · Sunset {}", dm.sunset);
    }
    if !weather.trim().is_empty() {
        o += &format!("☁️ Cuaca: {}\n", weather.trim());
    }
    if !m.hospital.is_empty() {
        o += &format!("🏥 RS terdekat: {}\n", m.hospital);
    }
    if !m.emergency.is_empty() {
        o += &format!("🚨 Darurat: {}\n", m.emergency);
    }
    for n in [&dm.note, &m.note] {
        if !n.trim().is_empty() {
            o += &format!("⚠️ {}\n", n.trim());
        }
    }
    o += "\n*JADWAL*\n";
    for r in &d.rows {
        match r {
            CallRow::Note { start, end, text } => o += &format!("{}-{}  _{}_\n", hm_dot(*start), hm_dot(*end), text),
            CallRow::Scene { start, end, scene, synopsis, set, pages, .. } => o += &format!("{}-{}  Sc.{} {} ({} pg): {}\n", hm_dot(*start), hm_dot(*end), scene, set, pages, synopsis),
        }
    }
    o += "\n*CAST CALL*\n";
    for c in &d.cast {
        let who = if c.actor.is_empty() { c.character.clone() } else { format!("{} ({})", c.actor, c.character) };
        o += &format!("{}. {}: call {} · on set {} [{}]\n", c.id, who, hm_dot(c.call), hm_dot(c.on_set), c.stats);
    }
    let key = ["sutradara", "astrada", "production manager", "koordinator produksi", "location manager", "transport", "medis"];
    let contacts: Vec<String> = m
        .contacts
        .iter()
        .filter(|c| !c.phone.is_empty() && (m.contacts.len() <= 10 || key.iter().any(|k| c.role.to_lowercase().contains(k))))
        .map(|c| format!("{} {}: {}", c.role, c.name, c.phone))
        .collect();
    if !contacts.is_empty() {
        o += "\n*KONTAK*\n";
        o += &contacts.join("\n");
        o += "\n";
    }
    o += "\n_Jadwal bisa berubah sewaktu-waktu._";
    o
}

#[path = "callsheet.rs"]
mod callsheet;
pub use callsheet::call_sheet;

/// DIT take log as PDF (landscape table).
pub fn take_log(s: &Schedule, takes: &[Take]) -> Pdf {
    let cols: [(&str, f32); 12] = [("SLATE", 40.0), ("SCENE", 40.0), ("SHOT", 34.0), ("TAKE", 30.0), ("STATUS", 46.0), ("CAM", 28.0), ("LENS", 32.0), ("REEL", 40.0), ("FILE NAME", 110.0), ("TYPE", 40.0), ("DESKRIPSI", 180.0), ("CATATAN", 0.0)];
    let last = W - 2.0 * M - cols.iter().map(|c| c.1).sum::<f32>();
    let cw: Vec<f32> = cols.iter().map(|c| if c.1 == 0.0 { last } else { c.1 }).collect();
    let mut pdf = Pdf::new();
    let mut page = 0;
    let mut y = f32::MAX;
    let row_h = 15.0;
    for (ri, t) in takes.iter().enumerate() {
        if y + row_h > H - 26.0 {
            page += 1;
            pdf.new_page();
            page_header(&mut pdf, &s.name, "Script Continuity & DIT Log", page);
            y = 52.0;
            pdf.rect(M, y, W - 2.0 * M, row_h, COLHEAD_BG);
            let mut x = M;
            for (i, (n, _)) in cols.iter().enumerate() {
                pdf.text(x + 3.0, y + 10.5, n, Font::Bold, 7.5, BLACK, Some(cw[i] - 4.0));
                x += cw[i];
            }
            y += row_h;
        }
        if ri % 2 == 1 {
            pdf.rect(M, y, W - 2.0 * M, row_h, [0xF4, 0xF6, 0xF8]);
        }
        let status_color = match t.good.as_str() {
            "YES" => [0x2E, 0x7D, 0x32],
            "NG" => [0xC6, 0x28, 0x28],
            _ => [0x8A, 0x53, 0x00],
        };
        let vals = [&t.slate, &t.scene, &t.shot, &t.take, &t.good, &t.camera, &t.lens, &t.reel, &t.file_name, &t.shot_type, &t.description, &t.comments];
        let mut x = M;
        for (i, v) in vals.iter().enumerate() {
            let (f, c) = if i == 4 { (Font::Bold, status_color) } else { (Font::Regular, BLACK) };
            pdf.text(x + 3.0, y + 10.5, &fit(v, cw[i] - 8.0, 7.0), f, 7.0, c, Some(cw[i] - 4.0));
            x += cw[i];
        }
        y += row_h;
    }
    if page == 0 {
        pdf.new_page();
        page_header(&mut pdf, &s.name, "Script Continuity & DIT Log", 1);
        pdf.text(M, 70.0, "Belum ada take.", Font::Bold, 11.0, BLACK, None);
    }
    pdf
}
