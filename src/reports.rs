//! Text and CSV reports built from the schedule.

use crate::model::*;
use chrono::Duration;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Report {
    OneLine,
    Shooting,
    Dood,
    ElementList,
    Breakdown,
    Conflicts,
}

impl Report {
    pub const ALL: [Report; 6] = [Report::OneLine, Report::Shooting, Report::Dood, Report::ElementList, Report::Breakdown, Report::Conflicts];
    pub fn title(self) -> &'static str {
        match self {
            Report::OneLine => "Jadwal Ringkas",
            Report::Shooting => "Jadwal Syuting Lengkap",
            Report::Dood => "Rekap Hari Kerja",
            Report::ElementList => "Daftar Elemen",
            Report::Breakdown => "Lembar Breakdown",
            Report::Conflicts => "Bentrok Jadwal",
        }
    }
    pub fn is_csv(self) -> bool {
        matches!(self, Report::Dood | Report::ElementList)
    }
}

fn pad(s: &str, w: usize) -> String {
    let mut t: String = s.chars().take(w).collect();
    while t.chars().count() < w {
        t.push(' ');
    }
    t
}

fn csv(s: &str) -> String {
    if s.contains(',') || s.contains('"') || s.contains('\n') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

pub fn build(report: Report, s: &Schedule, board: &Stripboard, seg: &Segment, dood_cat: &str) -> String {
    let sheets = s.sheet_map();
    let info = compute_segment(seg, &sheets);
    let mut out = String::new();
    let title = format!("{} · {} · {}\n", s.name, board.name, report.title());
    match report {
        Report::OneLine | Report::Shooting => {
            out += &title;
            out += &"=".repeat(title.chars().count().min(100));
            out += "\n";
            let mut day_open = true;
            for (strip, inf) in seg.strips.iter().zip(&info) {
                if day_open && strip.is_breakdown() {
                    if let (Some(d), Some(n)) = (inf.date, inf.shoot_day) {
                        out += &format!("\nHari Syuting #{} · {}\n", n, tgl(d, Tgl::Panjang));
                    } else {
                        out += "\nBelum dijadwalkan\n";
                    }
                    day_open = false;
                }
                if strip.is_day() {
                    out += &format!(
                        "---- AKHIR HARI {} {} · Total {} hal · Estimasi {} ----\n",
                        inf.shoot_day.map(|n| format!("#{n}")).unwrap_or_default(),
                        inf.date.map(|d| tgl(d, Tgl::Pendek)).unwrap_or_default(),
                        fmt_total_pages(inf.day_eighths),
                        fmt_hm(inf.day_minutes)
                    );
                    day_open = true;
                } else if strip.is_banner() {
                    out += &format!("  >> {} <<\n", strip.text);
                } else if let Some(sh) = sheets.get(strip.sheet.as_str()) {
                    let ie = s.elem_name(&sh.int_ext);
                    let dn = s.elem_name(&sh.day_night);
                    out += &format!(
                        "  Sc. {} {} {} {} · {} hal · Cast: {}\n",
                        pad(&sh.scenes, 6),
                        pad(&ie, 7),
                        pad(&s.elem_name(&sh.set), 28),
                        pad(&dn, 8),
                        fmt_eighths(sh.eighths),
                        s.cast_ids(sh)
                    );
                    if !sh.synopsis.is_empty() {
                        out += &format!("        {}\n", sh.synopsis);
                    }
                    if report == Report::Shooting {
                        for cat in s.sorted_categories() {
                            if cat.code.is_some() && cat.code.as_deref() != Some("castMember") {
                                continue;
                            }
                            let names: Vec<String> = sh
                                .elements
                                .keys()
                                .filter_map(|id| s.contents.element.get(id))
                                .filter(|e| e.category_id == cat.id)
                                .map(|e| if e.board_id.is_empty() { e.name.clone() } else { format!("{}. {}", e.board_id, e.name) })
                                .collect();
                            if !names.is_empty() {
                                out += &format!("        {}: {}\n", cat.name, names.join(", "));
                            }
                        }
                        if !sh.location.is_empty() {
                            out += &format!("        Lokasi: {}\n", s.elem_name(&sh.location));
                        }
                    }
                }
            }
        }
        Report::Dood => {
            let ids: Vec<String> = s.elements_of(dood_cat).iter().map(|e| e.id.clone()).collect();
            let d = compute_dood(s, seg, &ids);
            let Some(start) = d.start else { return "Tanggal mulai syuting belum diisi.".into() };
            out += "ID,Elemen";
            for n in 0..d.days {
                out += &format!(",{}", (start + Duration::days(n as i64)).format("%d/%m"));
            }
            out += ",Kerja,Hold,Libur,Mulai,Selesai,Total\n";
            out += ",Hari Syuting";
            for l in &d.day_labels {
                out += &format!(",{l}");
            }
            out += ",,,,,,\n";
            for r in &d.rows {
                let e = s.contents.element.get(&r.element_id);
                out += &format!("{},{}", csv(&e.map(|e| e.board_id.clone()).unwrap_or_default()), csv(&e.map(|e| e.name.clone()).unwrap_or_default()));
                for f in &r.flags {
                    out += &format!(",{}", dood_code(*f));
                }
                let sd = r.start_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m/%Y").to_string()).unwrap_or_default();
                let fd = r.end_index.map(|i| (start + Duration::days(i as i64)).format("%d/%m/%Y").to_string()).unwrap_or_default();
                out += &format!(",{},{},{},{},{},{}\n", r.work_days, r.held_days, r.holiday_days, sd, fd, r.work_days + r.held_days + r.holiday_days);
            }
        }
        Report::ElementList => {
            let totals = element_totals(s, seg);
            out += "Kategori,ID,Elemen,Scene,Halaman,Hari\n";
            for cat in s.sorted_categories() {
                for e in s.elements_of(&cat.id) {
                    let t = totals.get(&e.id).cloned().unwrap_or_default();
                    out += &format!("{},{},{},{},{},{}\n", csv(&cat.name), csv(&e.board_id), csv(&e.name), t.occurrences, csv(&fmt_eighths(t.eighths)), t.days);
                }
            }
        }
        Report::Breakdown => {
            out += &title;
            for strip in &seg.strips {
                let Some(sh) = sheets.get(strip.sheet.as_str()) else { continue };
                out += &format!(
                    "\n==== Scene {} · {} {} - {} · {} hal · Est {} ====\n",
                    sh.scenes,
                    s.elem_name(&sh.int_ext),
                    s.elem_name(&sh.set),
                    s.elem_name(&sh.day_night),
                    fmt_eighths(sh.eighths),
                    fmt_hm(sh.est_minutes_total())
                );
                out += &format!("Sinopsis: {}\n", sh.synopsis);
                for cat in s.sorted_categories() {
                    let names: Vec<String> = sh
                        .elements
                        .keys()
                        .filter_map(|id| s.contents.element.get(id))
                        .filter(|e| e.category_id == cat.id)
                        .map(|e| e.name.clone())
                        .collect();
                    if !names.is_empty() {
                        out += &format!("  {}: {}\n", cat.name, names.join(", "));
                    }
                }
            }
        }
        Report::Conflicts => {
            out += &title;
            let list = conflicts(s, seg);
            if list.is_empty() {
                out += "\nTidak ada bentrok: tidak ada elemen yang dijadwalkan pada hari ia tidak bisa.\n";
            }
            for c in list {
                out += &format!("\n{} · {} · {}", c.0, c.1, c.2);
            }
            out += "\n";
        }
    }
    out
}

/// (element name, date, note) where an element works on a day a red flag or event marks it unavailable.
pub fn conflicts(s: &Schedule, seg: &Segment) -> Vec<(String, String, String)> {
    let sheets = s.sheet_map();
    let info = compute_segment(seg, &sheets);
    let mut out = Vec::new();
    let mut work: Vec<(String, chrono::NaiveDate)> = Vec::new();
    for (strip, inf) in seg.strips.iter().zip(&info) {
        if let (Some(d), Some(sh)) = (inf.date, sheets.get(strip.sheet.as_str())) {
            for id in Schedule::sheet_element_ids(sh) {
                work.push((id, d));
            }
        }
    }
    for f in s.contents.redflag.values() {
        if f.flag_type != "unavailable" {
            continue;
        }
        let (Some(a), Some(b)) = (parse_ymd(&f.start_date), parse_ymd(&f.end_date)) else { continue };
        for (id, d) in &work {
            if *id == f.element_id && *d >= a && *d <= b {
                let entry = (s.elem_name(id), d.format("%d/%m/%Y").to_string(), f.note.clone());
                if !out.contains(&entry) {
                    out.push(entry);
                }
            }
        }
    }
    for ev in &seg.calendar.events {
        if ev.kind != "unavailable" {
            continue;
        }
        let (Some(a), Some(b)) = (parse_ymd(&ev.start_date), parse_ymd(&ev.end_date)) else { continue };
        for (id, d) in &work {
            if ev.elements.contains(id) && *d >= a && *d <= b {
                let entry = (s.elem_name(id), d.format("%d/%m/%Y").to_string(), ev.note.clone());
                if !out.contains(&entry) {
                    out.push(entry);
                }
            }
        }
    }
    out
}

pub fn breakdown_csv(s: &Schedule) -> String {
    fn row(out: &mut String, fields: Vec<String>) {
        for (i, value) in fields.iter().enumerate() {
            if i > 0 { out.push(','); }
            out.push('"');
            if value.trim_start().starts_with(['=', '+', '-', '@']) { out.push('\''); }
            out.push_str(&value.replace('"', "\"\""));
            out.push('"');
        }
        out.push_str("\r\n");
    }

    let mut out = String::from("\u{feff}");
    let cats: Vec<_> = s.sorted_categories().into_iter()
        .filter(|c| matches!(c.code.as_deref(), None | Some("castMember")))
        .map(|c| (c, s.elements_of(&c.id))).collect();
    let mut header: Vec<String> = ["Produksi", "Scene", "INT/EXT", "Waktu", "Set", "Lokasi", "Hari cerita",
        "Unit", "Sequence", "Halaman naskah", "Jumlah per 1/8", "Estimasi jam:menit", "Sinopsis", "Catatan continuity"]
        .into_iter().map(String::from).collect();
    header.extend(cats.iter().map(|(cat, _)| cat.name.clone()));
    row(&mut out, header);
    for sh in s.breakdown().into_iter().flat_map(|b| &b.sheets) {
        let mut fields = vec![s.name.clone(), sh.scenes.clone(), s.elem_name(&sh.int_ext), s.elem_name(&sh.day_night),
            s.elem_name(&sh.set), s.elem_name(&sh.location), s.elem_name(&sh.script_day), s.elem_name(&sh.unit),
            s.elem_name(&sh.sequence), sh.script_pages.clone(), sh.eighths.to_string(), fmt_hm(sh.est_minutes_total()),
            sh.synopsis.clone(), sh.comments.clone()];
        fields.extend(cats.iter().map(|(_, elements)| elements.iter()
            .filter(|e| sh.elements.get(&e.id) == Some(&true)).map(|e| e.name.as_str()).collect::<Vec<_>>().join(", ")));
        row(&mut out, fields);
    }
    out
}

#[test]
fn breakdown_csv_quotes_notes_and_lists_department_names() {
    let mut s = crate::sample::hongfilms_demo();
    s.breakdown_mut().sheets[0].comments = "A, \"B\"\nC".into();
    let out = breakdown_csv(&s);
    assert!(out.contains("\"A, \"\"B\"\"\nC\""));
    assert!(out.contains("\"Pemain\"") && out.contains("RAKA"));
    assert_eq!(out.matches("\r\n").count(), 1 + s.breakdown().unwrap().sheets.len());
}
