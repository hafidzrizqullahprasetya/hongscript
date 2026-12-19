use super::{Font, Layout, Pdf, wrap};
use crate::model::*;

const INK: [u8; 3] = [27, 32, 41];
const MUTED: [u8; 3] = [75, 85, 100];
const RULE: [u8; 3] = [193, 201, 211];
const RED: [u8; 3] = [185, 24, 45];
const WHITE: [u8; 3] = [255; 3];

#[derive(Clone, Copy)]
pub struct BreakdownOptions<'a> {
    pub layout: Layout,
    pub selected: Option<&'a str>,
    pub empty: bool,
    pub notes: bool,
}

impl Default for BreakdownOptions<'_> {
    fn default() -> Self {
        Self {
            layout: Layout::default(),
            selected: None,
            empty: true,
            notes: true,
        }
    }
}

struct Cell {
    label: String,
    value: String,
    color: [u8; 3],
}

impl Cell {
    fn new(label: &str, value: String) -> Self {
        Self {
            label: label.to_owned(),
            value,
            color: MUTED,
        }
    }
}

fn header(p: &mut Pdf, margin: f32, project: &str, scene: &str, part: usize) -> f32 {
    p.new_page();
    let right = p.pw - margin;
    let y = margin;
    p.logo(margin - 4., y - 3., 45.);
    p.text(
        margin + 43.,
        y + 14.,
        "SCRIPT BREAKDOWN",
        Font::Bold,
        14.,
        INK,
        None,
    );
    p.text(
        margin + 43.,
        y + 31.,
        project,
        Font::Regular,
        11.,
        MUTED,
        Some(right - margin - 175.),
    );
    p.rect(right - 118., y, 118., 37., INK);
    p.text(right - 109., y + 13., "SCENE", Font::Bold, 8., WHITE, None);
    p.text(
        right - 109.,
        y + 30.,
        scene,
        Font::Bold,
        15.,
        WHITE,
        Some(102.),
    );
    let bottom = p.ph - margin;
    p.line(margin, bottom - 14., right, bottom - 14., RULE, 0.65);
    let number = format!(
        "HongScript   /   Lembar {}   /   Hal. {}",
        p.pages.len() + 1,
        part
    );
    p.text(margin, bottom - 2., &number, Font::Regular, 8., MUTED, None);
    p.text(
        right - 104.,
        bottom - 2.,
        "PARAF  ______________",
        Font::Regular,
        8.,
        MUTED,
        None,
    );
    y + 47.
}

fn row(
    p: &mut Pdf,
    y: &mut f32,
    cells: &[Cell],
    cols: usize,
    m: f32,
    mut next: impl FnMut(&mut Pdf) -> f32,
) {
    let w = (p.pw - 2. * m) / cols as f32;
    let lines: Vec<_> = cells
        .iter()
        .map(|c| {
            let mut v = vec![];
            for line in c.value.split('\n') {
                v.extend(wrap(line, w - 17., 10.));
            }
            v
        })
        .collect();
    let n = lines.iter().map(Vec::len).max().unwrap_or(1);
    let mut offset = 0;
    while offset < n {
        let available = |p: &Pdf, y: f32| ((p.ph - m - 20. - y - 22.) / 12.).floor() as usize;
        if available(p, *y) == 0 {
            *y = next(p);
        }
        let count = (n - offset).min(available(p, *y).max(1));
        let h = 22. + count as f32 * 12.;
        for (i, (cell, lines)) in cells.iter().zip(&lines).enumerate() {
            let x = m + i as f32 * w;
            p.rect(x, *y, w, 14., [240, 243, 246]);
            p.rect(x, *y, 2.5, 14., cell.color);
            p.text(
                x + 7.,
                *y + 10.,
                &cell.label,
                Font::Bold,
                8.,
                INK,
                Some(w - 12.),
            );
            for (j, text) in lines.iter().skip(offset).take(count).enumerate() {
                p.text(
                    x + 7.,
                    *y + 26. + j as f32 * 12.,
                    text,
                    Font::Regular,
                    10.,
                    INK,
                    None,
                );
            }
            p.line(x, *y, x, *y + h, RULE, 0.5);
        }
        let right = m + cells.len() as f32 * w;
        p.line(right, *y, right, *y + h, RULE, 0.5);
        p.line(m, *y + h, right, *y + h, RULE, 0.5);
        *y += h;
        offset += count;
    }
}

pub fn breakdown(s: &Schedule, opts: BreakdownOptions<'_>) -> Pdf {
    let (pw, ph) = opts.layout.size();
    let m = opts.layout.margin().max(12.);
    let mut p = Pdf {
        pw,
        ph,
        ..Pdf::a4()
    };
    let departments: Vec<_> = s
        .sorted_categories()
        .into_iter()
        .filter(|c| matches!(c.code.as_deref(), None | Some("castMember")))
        .map(|c| (c, s.elements_of(&c.id)))
        .collect();
    for sh in s
        .breakdown()
        .into_iter()
        .flat_map(|b| &b.sheets)
        .filter(|sh| opts.selected.is_none_or(|id| sh.id == id))
    {
        let mut part = 0;
        let mut next = |p: &mut Pdf| {
            part += 1;
            header(p, m, &s.name, &sh.scenes, part)
        };
        let mut y = next(&mut p);
        let meta = &s.contents.meta;
        if !meta.script_draft.is_empty() || !meta.breakdown_by.is_empty() {
            row(
                &mut p,
                &mut y,
                &[
                    Cell::new("DRAF / TANGGAL", meta.script_draft.clone()),
                    Cell::new("DISUSUN OLEH", meta.breakdown_by.clone()),
                ],
                2,
                m,
                &mut next,
            );
        }
        let details = [
            Cell::new("SET", s.elem_name(&sh.set)),
            Cell::new("LOKASI SYUTING", s.elem_name(&sh.location)),
            Cell::new("INT / EXT", s.elem_name(&sh.int_ext)),
            Cell::new("WAKTU", s.elem_name(&sh.day_night)),
            Cell::new("HALAMAN NASKAH", sh.script_pages.clone()),
            Cell::new("PANJANG (1/8)", fmt_eighths(sh.eighths)),
            Cell::new("HARI CERITA", s.elem_name(&sh.script_day)),
            Cell::new("UNIT", s.elem_name(&sh.unit)),
            Cell::new("SEQUENCE", s.elem_name(&sh.sequence)),
            Cell::new("EST. SYUTING (J:M)", fmt_hm(sh.est_minutes_total())),
            Cell::new(
                "DURASI (M:D)",
                format!("{:02}:{:02}", sh.screen_mins, sh.screen_secs),
            ),
            Cell::new("NO. PRODUKSI", s.contents.meta.prod_number.clone()),
        ];
        for chunk in details.chunks(4) {
            row(&mut p, &mut y, chunk, 4, m, &mut next);
        }
        row(
            &mut p,
            &mut y,
            &[Cell::new("SINOPSIS", sh.synopsis.clone())],
            1,
            m,
            &mut next,
        );
        y += 8.;
        let mut items = vec![];
        for (cat, elems) in &departments {
            let names = elems
                .iter()
                .filter(|e| sh.elements.get(&e.id) == Some(&true))
                .map(|e| {
                    if e.board_id.is_empty() {
                        e.name.clone()
                    } else {
                        format!("{} · {}", e.board_id, e.name)
                    }
                })
                .collect::<Vec<_>>()
                .join(", ");
            if opts.empty || !names.is_empty() {
                items.push(Cell {
                    label: cat.name.to_uppercase(),
                    value: names,
                    color: parse_hex(&cat.color),
                });
            }
        }
        let cols = if opts.layout.landscape { 4 } else { 2 };
        for chunk in items.chunks(cols) {
            row(&mut p, &mut y, chunk, cols, m, &mut next);
        }
        if opts.notes {
            y += 8.;
            let notes = Cell {
                label: "CATATAN CONTINUITY".into(),
                value: sh.comments.clone(),
                color: RED,
            };
            row(&mut p, &mut y, &[notes], 1, m, &mut next);
        }
    }
    if p.cur.is_empty() {
        header(&mut p, m, &s.name, "-", 1);
        p.text(
            m,
            m + 68.,
            "Belum ada scene.",
            Font::Regular,
            11.,
            INK,
            None,
        );
    }
    p
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn single_scene_and_long_notes() {
        let mut s = crate::sample::hongfilms_demo();
        let id = s.breakdown().unwrap().sheets[0].id.clone();
        let opts = BreakdownOptions {
            selected: Some(&id),
            ..Default::default()
        };
        let first = breakdown(&s, opts);
        assert_eq!(first.pages.len(), 0);
        assert!(first.cur.contains("PEMAIN") && first.cur.contains("PROPERTI"));
        s.sheet_mut(&id).unwrap().comments = format!("{} ENDNOTES", "W".repeat(5000));
        let long = breakdown(&s, opts);
        assert!(!long.pages.is_empty() && long.cur.contains("ENDNOTES"));
        let hidden = breakdown(
            &s,
            BreakdownOptions {
                notes: false,
                ..opts
            },
        );
        assert!(!hidden.cur.contains("ENDNOTES") && hidden.pages.is_empty());
    }
}
