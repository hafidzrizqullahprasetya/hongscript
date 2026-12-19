use super::{Font, Pdf};
use serde::Deserialize;
#[derive(Deserialize)]
pub struct Document {
    title: String,
    subtitle: String,
    sections: Vec<Section>,
}
#[derive(Deserialize)]
struct Section {
    name: String,
    headers: Vec<String>,
    rows: Vec<Vec<String>>,
}
const INK: [u8; 3] = [26, 27, 34];
const RED: [u8; 3] = [166, 25, 37];
fn lines(text: &str, width: f32) -> Vec<String> {
    let mut out = vec![];
    for para in text.split('\n') {
        let mut line = String::new();
        for word in para.split_whitespace() {
            if !line.is_empty() && Pdf::width(&format!("{line} {word}"), 9.) > width {
                out.push(std::mem::take(&mut line));
            }
            if !line.is_empty() {
                line.push(' ');
            }
            for ch in word.chars() {
                if Pdf::width(&line, 9.) + Pdf::width(&ch.to_string(), 9.) > width {
                    out.push(std::mem::take(&mut line));
                }
                line.push(ch);
            }
        }
        out.push(line);
    }
    out
}
pub fn daily(doc: &Document, letter: bool) -> Pdf {
    let mut pdf = Pdf::a4();
    if letter {
        pdf.pw = 612.;
        pdf.ph = 792.;
    }
    let w = pdf.pw - 64.;
    let bottom = pdf.ph - 38.;
    let mut page = 0;
    let mut head = |p: &mut Pdf| {
        page += 1;
        p.new_page();
        p.logo(32., 24., 27.);
        p.text(66., 43., &doc.title, Font::Bold, 18., INK, Some(w - 90.));
        p.text(
            w - 5.,
            43.,
            &format!("{page:02}"),
            Font::Bold,
            12.,
            RED,
            None,
        );
        let mut y = 65.;
        for line in lines(&doc.subtitle, w) {
            p.text(32., y, &line, Font::Regular, 9., INK, None);
            y += 12.;
            if y > 140. {
                break;
            }
        }
        p.line(32., y, 32. + w, y, RED, 1.);
        y + 10.
    };
    let mut y = head(&mut pdf);
    for section in &doc.sections {
        let n = section.headers.len();
        if n == 0 || n > 10 {
            continue;
        }
        let weights: Vec<f32> = section
            .headers
            .iter()
            .map(|h| match h.as_str() {
                "Catatan" | "Rincian" | "Tindakan" | "Instruksi" | "Sinopsis" => 2.3,
                "Set" if n == 8 => 0.75,
                "Jumlah" | "Menit" | "Halaman" => 0.8,
                _ => 1.2,
            })
            .collect();
        let sum: f32 = weights.iter().sum();
        let widths: Vec<_> = weights.iter().map(|v| w * v / sum).collect();
        let header = |p: &mut Pdf, mut y: f32, cont: bool| {
            let suffix = if cont { " · lanjutan" } else { "" };
            p.text(
                32.,
                y + 12.,
                &format!("{}{suffix}", section.name),
                Font::Bold,
                11.,
                RED,
                Some(w),
            );
            y += 19.;
            p.rect(32., y, w, 21., INK);
            let mut x = 32.;
            for (h, width) in section.headers.iter().zip(&widths) {
                p.text(
                    x + 4.,
                    y + 14.,
                    h,
                    Font::Bold,
                    8.,
                    [255; 3],
                    Some(*width - 5.),
                );
                x += width;
            }
            y + 21.
        };
        if y + 70. > bottom {
            y = head(&mut pdf)
        }
        y = header(&mut pdf, y, false);
        for row in &section.rows {
            let cells: Vec<_> = row
                .iter()
                .zip(&widths)
                .map(|(t, width)| lines(t, width - 9.))
                .collect();
            let count = cells.iter().map(Vec::len).max().unwrap_or(1);
            if y + count as f32 * 12. + 9. > bottom && count < 38 {
                y = head(&mut pdf);
                y = header(&mut pdf, y, true);
            }
            for i in 0..count {
                if y + 20. > bottom {
                    y = head(&mut pdf);
                    y = header(&mut pdf, y, true);
                }
                let mut x = 32.;
                for (cell, width) in cells.iter().zip(&widths) {
                    if let Some(text) = cell.get(i) {
                        pdf.text(x + 4., y + 13., text, Font::Regular, 9., INK, None);
                    }
                    x += width;
                }
                y += 12.;
            }
            y += 7.;
            pdf.line(32., y, 32. + w, y, [217, 220, 225], 0.6);
        }
        y += 11.;
    }
    pdf
}
#[test]
fn long_words_and_lines_survive() {
    let value = "W".repeat(900);
    let output = lines(&value, 43.);
    assert_eq!(output.join(""), value);
    assert!(output.iter().all(|s| Pdf::width(s, 9.) <= 43.1));
}
