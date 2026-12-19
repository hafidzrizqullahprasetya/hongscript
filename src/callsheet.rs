//! Call sheet PDF in the usual table layout: production block, important notes, scene schedule,
//! cast, transport and department notes, crew list and key contacts. One A4 page per shoot day;
//! a day that does not fit continues on the next page.

use super::*;

const PW: f32 = 595.28;
const PH: f32 = 841.89;
const MX: f32 = 26.0;
const CW: f32 = PW - 2.0 * MX;
const BOTTOM: f32 = PH - 24.0;

const GRAY_BG: [u8; 3] = [0xE4, 0xE4, 0xE4];
const DARK_BG: [u8; 3] = [0x9A, 0x9A, 0x9A];
const MUTED: [u8; 3] = [0x55, 0x58, 0x60];
const FS: f32 = 6.6;
const LH: f32 = 7.0;
/// line step inside table rows
const RS: f32 = 6.9;
/// space between sections
const GAP: f32 = 7.0;

// ---------- small drawing helpers ----------

fn tw(s: &str, size: f32, bold: bool) -> f32 {
    Pdf::width(s, size) * if bold { 1.05 } else { 1.0 }
}

fn font(bold: bool) -> Font {
    if bold {
        Font::Bold
    } else {
        Font::Regular
    }
}

fn tl(p: &mut Pdf, x: f32, y: f32, s: &str, bold: bool, size: f32, c: [u8; 3]) {
    p.text(x, y, s, font(bold), size, c, None);
}

/// Text centred in [x, x + w].
fn tc(p: &mut Pdf, x: f32, w: f32, y: f32, s: &str, bold: bool, size: f32, c: [u8; 3]) {
    let s = fit(s, w - 4.0, size);
    p.text(x + (w - tw(&s, size, bold)) / 2.0, y, &s, font(bold), size, c, None);
}

fn thick(p: &mut Pdf, x1: f32, x2: f32, y: f32) {
    p.rect(x1, y - 1.1, x2 - x1, 2.2, BLACK);
}

fn hline(p: &mut Pdf, x1: f32, x2: f32, y: f32) {
    p.line(x1, y, x2, y, BLACK, 0.5);
}

fn vline(p: &mut Pdf, x: f32, y1: f32, y2: f32) {
    p.line(x, y1, x, y2, BLACK, 0.5);
}

/// Vertical borders at every boundary in `xs` plus the bottom border of a row.
fn cells(p: &mut Pdf, xs: &[f32], y: f32, h: f32) {
    for x in xs {
        vline(p, *x, y, y + h);
    }
    hline(p, xs[0], *xs.last().unwrap(), y + h);
}

/// Column boundaries from widths, starting at `x0`.
fn bounds(x0: f32, widths: &[f32]) -> Vec<f32> {
    let mut xs = vec![x0];
    for w in widths {
        xs.push(xs.last().unwrap() + w);
    }
    xs
}

/// Wrapped lines, or none for empty text.
fn lines(text: &str, width: f32, size: f32) -> Vec<String> {
    if text.trim().is_empty() {
        Vec::new()
    } else {
        wrap(text, width, size)
    }
}

/// Name without a trailing "(role)", e.g. "Shinosuke (Astrada 1)" gives "Shinosuke".
fn bare_name(s: &str) -> &str {
    s.split(" (").next().unwrap_or(s).trim()
}

fn find_contact<'a>(m: &'a ProductionMeta, keys: &[&str]) -> Option<&'a Contact> {
    m.contacts.iter().find(|c| {
        let r = c.role.to_lowercase();
        keys.iter().any(|k| r.contains(k))
    })
}

fn phone_of(m: &ProductionMeta, name: &str) -> String {
    m.contacts.iter().find(|c| !name.is_empty() && c.name == name).map(|c| c.phone.clone()).unwrap_or_default()
}

// ---------- weather picture ----------

fn sun(p: &mut Pdf, cx: f32, cy: f32, r: f32, c: [u8; 3]) {
    p.fill_circle(cx, cy, r * 0.55, c);
    for i in 0..8 {
        let a = (i as f32 * 45.0).to_radians();
        p.seg(cx + r * 0.75 * a.cos(), cy - r * 0.75 * a.sin(), cx + r * a.cos(), cy - r * a.sin(), c, r * 0.13);
    }
}

fn cloud(p: &mut Pdf, cx: f32, cy: f32, k: f32, c: [u8; 3]) {
    p.fill_circle(cx - 7.0 * k, cy + 1.0 * k, 5.0 * k, c);
    p.fill_circle(cx - 1.0 * k, cy - 3.0 * k, 7.0 * k, c);
    p.fill_circle(cx + 6.5 * k, cy + 0.5 * k, 5.5 * k, c);
    p.fill_rrect(cx - 12.0 * k, cy + 0.5 * k, 24.0 * k, 6.5 * k, 3.2 * k, c);
}

const CLOUD_LIGHT: [u8; 3] = [0xC3, 0xCA, 0xD4];
const CLOUD_MID: [u8; 3] = [0x9C, 0xA5, 0xB2];
const CLOUD_DARK: [u8; 3] = [0x67, 0x70, 0x7E];
const RAIN_BLUE: [u8; 3] = [0x3B, 0x82, 0xC4];
const BOLT: [u8; 3] = [0xF5, 0xB7, 0x00];

/// Weather picture for a sky condition, about 36k points wide, centred on (cx, cy).
fn sky_icon(p: &mut Pdf, sky: Sky, cx: f32, cy: f32, k: f32, sun_c: [u8; 3]) {
    let drops = |p: &mut Pdf, xs: &[f32], top: f32, len: f32| {
        for x in xs {
            p.seg(cx + x * k, cy + top * k, cx + (x - 1.6) * k, cy + (top + len) * k, RAIN_BLUE, 1.7 * k);
        }
    };
    match sky {
        Sky::Clear => sun(p, cx, cy, 16.0 * k, sun_c),
        Sky::PartlyCloudy => {
            sun(p, cx - 5.0 * k, cy - 6.0 * k, 12.5 * k, sun_c);
            cloud(p, cx + 4.0 * k, cy + 3.5 * k, 0.9 * k, CLOUD_LIGHT);
        }
        Sky::Cloudy => {
            cloud(p, cx + 5.0 * k, cy - 5.0 * k, 0.72 * k, CLOUD_MID);
            cloud(p, cx - 2.0 * k, cy + 2.0 * k, 1.0 * k, CLOUD_LIGHT);
        }
        Sky::LightRain => {
            cloud(p, cx, cy - 5.0 * k, 1.0 * k, CLOUD_MID);
            drops(p, &[-6.0, 0.5, 7.0], 5.5, 5.0);
        }
        Sky::Rain => {
            cloud(p, cx, cy - 6.0 * k, 1.0 * k, CLOUD_DARK);
            drops(p, &[-9.0, -3.0, 3.0, 9.0], 4.0, 6.5);
            drops(p, &[-6.0, 0.0, 6.0], 12.0, 4.0);
        }
        Sky::Storm => {
            cloud(p, cx, cy - 7.0 * k, 1.0 * k, CLOUD_DARK);
            p.fill_poly(
                &[(cx + 1.5 * k, cy + 1.0 * k), (cx - 4.0 * k, cy + 9.5 * k), (cx - 0.5 * k, cy + 9.5 * k), (cx - 2.5 * k, cy + 16.0 * k), (cx + 5.0 * k, cy + 6.5 * k), (cx + 1.2 * k, cy + 6.5 * k), (cx + 3.5 * k, cy + 1.0 * k)],
                BOLT,
            );
            drops(p, &[-9.0, 10.0], 3.5, 6.0);
        }
        Sky::Fog => {
            cloud(p, cx, cy - 6.0 * k, 1.0 * k, CLOUD_LIGHT);
            for (dy, x0, x1) in [(4.5, -13.0, 11.0), (8.5, -10.0, 14.0), (12.5, -14.0, 8.0)] {
                p.seg(cx + x0 * k, cy + dy * k, cx + x1 * k, cy + dy * k, CLOUD_MID, 1.9 * k);
            }
        }
    }
}

/// (sun colour, temperature text colour) for the day's highest temperature.
fn temp_colors(t: Option<i64>) -> ([u8; 3], [u8; 3]) {
    match t {
        Some(t) if t >= 32 => ([0xF5, 0x6A, 0x1F], [0xC2, 0x41, 0x0C]),
        Some(t) if t >= 28 => ([0xF5, 0x9E, 0x0B], [0xA8, 0x55, 0x08]),
        Some(t) if t >= 22 => ([0xF2, 0xB8, 0x1E], [0x8A, 0x63, 0x04]),
        Some(_) => ([0xF4, 0xCC, 0x55], [0x2B, 0x6C, 0xB0]),
        None => ([0xF2, 0xB8, 0x1E], BLACK),
    }
}

fn sky_words(sky: Sky) -> &'static str {
    match sky {
        Sky::Clear => "Cerah",
        Sky::PartlyCloudy => "Cerah berawan",
        Sky::Cloudy => "Berawan",
        Sky::LightRain => "Hujan ringan",
        Sky::Rain => "Hujan",
        Sky::Storm => "Hujan petir",
        Sky::Fog => "Berkabut",
    }
}

// ---------- page state ----------

struct Page {
    pdf: Pdf,
    y: f32,
    k: usize,
    day_no: i64,
    project: String,
    printed: String,
}

impl Page {
    fn footer(&mut self) {
        let left = format!("{} · dibuat dengan HongScript · dicetak {} · jadwal bisa berubah sewaktu-waktu", COMPANY, self.printed);
        self.pdf.text(MX, PH - 12.0, &left, Font::Regular, 6.2, MUTED, None);
        let right = format!("{} · Hari {} · hal. {}", fit(&self.project, 150.0, 6.2), self.day_no, self.k);
        let w = tw(&right, 6.2, false);
        self.pdf.text(PW - MX - w, PH - 12.0, &right, Font::Regular, 6.2, MUTED, None);
    }

    /// Starts a continuation page when `h` more points do not fit. Returns true on a new page.
    fn need(&mut self, h: f32) -> bool {
        if self.y + h <= BOTTOM {
            return false;
        }
        self.pdf.new_page();
        self.k += 1;
        self.pdf.logo(MX, 16.0, 18.0);
        let title = format!("CALL SHEET · {} · HARI {} (LANJUTAN)", self.project.to_uppercase(), self.day_no);
        self.pdf.text(MX + 24.0, 29.0, &fit(&title, CW - 30.0, 9.0), Font::Bold, 9.0, BLACK, None);
        self.footer();
        self.y = 46.0;
        true
    }

    /// Gray title bar with a heavy rule on top, like the section headers of a printed call sheet.
    fn bar(&mut self, title: &str, centered: bool) {
        let (y, p) = (self.y, &mut self.pdf);
        thick(p, MX, PW - MX, y);
        p.rect(MX, y, CW, 11.0, GRAY_BG);
        cells(p, &[MX, PW - MX], y, 11.0);
        if centered {
            tc(p, MX, CW, y + 8.0, title, true, FS, BLACK);
        } else {
            tl(p, MX + 5.0, y + 8.0, title, true, FS, BLACK);
        }
        self.y += 11.0;
    }

    /// Column header row of a table.
    fn head(&mut self, xs: &[f32], labels: &[&str]) {
        let (y, p) = (self.y, &mut self.pdf);
        thick(p, xs[0], *xs.last().unwrap(), y);
        p.rect(xs[0], y, xs.last().unwrap() - xs[0], 11.0, GRAY_BG);
        for (i, l) in labels.iter().enumerate() {
            tc(p, xs[i], xs[i + 1] - xs[i], y + 8.0, l, true, 6.3, BLACK);
        }
        cells(p, xs, y, 11.0);
        self.y += 11.0;
    }

    /// Bordered box of plain text lines under a bar.
    fn text_box(&mut self, lines_: &[(String, bool)]) {
        let h = lines_.len().max(1) as f32 * LH + 4.5;
        self.need(h);
        let (y, p) = (self.y, &mut self.pdf);
        let mut ly = y + 7.6;
        for (l, bold) in lines_ {
            tl(p, MX + 5.0, ly, l, *bold, FS, BLACK);
            ly += LH;
        }
        cells(p, &[MX, PW - MX], y, h);
        self.y += h;
    }
}

// ---------- the call sheet ----------

/// Call sheet PDF: A4 pages per shoot day (or only `only_day`).
pub fn call_sheet(s: &Schedule, seg: &Segment, only_day: Option<i64>) -> Pdf {
    let m = &s.contents.meta;
    let days = plan_days(s, seg, m.crew_call_minutes());
    let mut pg = Page { pdf: Pdf::a4(), y: 0.0, k: 0, day_no: 0, project: s.name.clone(), printed: now_stamp() };
    let wanted: Vec<&DayCall> = days.iter().filter(|d| only_day.map(|n| n == d.shoot_day).unwrap_or(true)).collect();
    if wanted.is_empty() {
        pg.pdf.new_page();
        pg.k = 1;
        pg.pdf.logo(MX, 30.0, 36.0);
        pg.pdf.text(MX + 46.0, 53.0, COMPANY, Font::Bold, 14.0, BLACK, None);
        pg.pdf.text(MX, 110.0, "Belum ada hari syuting di jadwal ini.", Font::Bold, 12.0, BLACK, None);
        pg.pdf.text(MX, 128.0, "Tambahkan pembatas hari di stripboard, lalu buat call sheet lagi.", Font::Regular, 9.0, MUTED, None);
        pg.footer();
        return pg.pdf;
    }
    for d in wanted {
        let next = days.iter().find(|x| x.shoot_day > d.shoot_day);
        pg.pdf.new_page();
        pg.k = 1;
        pg.day_no = d.shoot_day;
        pg.footer();
        pg.y = 24.0;
        top_block(&mut pg, s, d);
        notes(&mut pg, s, d);
        scene_table(&mut pg, s, d);
        cast_table(&mut pg, s, d);
        transport(&mut pg, s, d);
        departments(&mut pg, s, d);
        crew_list(&mut pg, s, d);
        key_contacts(&mut pg, s);
        advance(&mut pg, next);
    }
    pg.pdf
}

/// Day elements: (category, element name, scenes) for every breakdown element of the day's scenes.
fn day_elements<'a>(s: &'a Schedule, d: &DayCall) -> Vec<(&'a Category, String, Vec<String>)> {
    let sheets = s.sheet_map();
    let mut out: Vec<(&Category, String, Vec<String>)> = Vec::new();
    for cat in s.sorted_categories() {
        if cat.code.is_some() || cat.hidden {
            continue;
        }
        for sid in &d.sheet_ids {
            let Some(sh) = sheets.get(sid.as_str()) else { continue };
            for (eid, on) in &sh.elements {
                let Some(e) = s.contents.element.get(eid) else { continue };
                if !on || e.category_id != cat.id {
                    continue;
                }
                match out.iter_mut().find(|i| i.0.id == cat.id && i.1 == e.name) {
                    Some(i) => {
                        if !i.2.contains(&sh.scenes) {
                            i.2.push(sh.scenes.clone());
                        }
                    }
                    None => out.push((cat, e.name.clone(), vec![sh.scenes.clone()])),
                }
            }
        }
    }
    out
}

fn top_block(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let m = &s.contents.meta;
    let dm = m.day(d.shoot_day);
    let (lw, cw) = (206.0, 160.0);
    let (lx, cx, rx, ex) = (MX, MX + lw, MX + lw + cw, PW - MX);
    let top = pg.y;

    // people with phones (left) and weather (right)
    let director = bare_name(&m.director).to_string();
    let pm = find_contact(m, &["production manager", "manajer produksi", "koordinator produksi", "production coordinator"]);
    let people: [(&str, String, String); 3] = [
        ("Director", director.clone(), find_contact(m, &["sutradara", "director"]).map(|c| c.phone.clone()).unwrap_or_else(|| phone_of(m, &director))),
        ("Producer", bare_name(&m.producer).to_string(), phone_of(m, bare_name(&m.producer))),
        ("Prod. Manager", pm.map(|c| c.name.clone()).unwrap_or_default(), pm.map(|c| c.phone.clone()).unwrap_or_default()),
    ];
    let ph = 18.0;
    let pxs = bounds(lx, &[58.0, 88.0, lw - 146.0]);
    {
        let p = &mut pg.pdf;
        thick(p, lx, ex, top);
        for (i, (label, name, phone)) in people.iter().enumerate() {
            let y = top + i as f32 * ph;
            tl(p, lx + 4.0, y + 11.5, label, true, FS, BLACK);
            tl(p, pxs[1] + 4.0, y + 11.5, &fit(name, 80.0, FS), false, FS, BLACK);
            tl(p, pxs[2] + 4.0, y + 11.5, &fit(phone, pxs[3] - pxs[2] - 6.0, FS), false, FS, BLACK);
            cells(p, &pxs, y, ph);
        }
    }
    let people_h = ph * 3.0;
    {
        let p = &mut pg.pdf;
        let hi = dm.temp_high.trim().parse::<i64>().ok().or_else(|| first_temp(&dm.weather));
        let lo = dm.temp_low.trim().parse::<i64>().ok();
        let (sun_c, temp_c) = temp_colors(hi);
        let sky = classify_sky(&dm.weather);
        tl(p, rx + 4.0, top + 9.0, "WEATHER", true, 5.8, MUTED);
        sky_icon(p, sky, rx + 26.0, top + 31.0, 0.78, sun_c);
        let tx = rx + 52.0;
        let room = ex - tx - 4.0;
        if let Some(h) = hi {
            let t = match lo {
                Some(l) => format!("{h}° / {l}°C"),
                None => format!("{h}°C"),
            };
            tl(p, tx, top + 17.0, &t, true, 11.0, temp_c);
        }
        let words = if dm.weather.trim().is_empty() { sky_words(sky).to_string() } else { dm.weather.clone() };
        tl(p, tx, top + 27.5, &fit(&words, room, 7.0), true, 7.0, BLACK);
        let rain_wind = [(!dm.rain.is_empty()).then(|| format!("Hujan {}", dm.rain)), (!dm.wind.is_empty()).then(|| format!("Angin {}", dm.wind))].into_iter().flatten().collect::<Vec<_>>().join(" · ");
        tl(p, tx, top + 37.0, &fit(&rain_wind, room, 6.2), false, 6.2, BLACK);
        let sun_t = [(!dm.sunrise.is_empty()).then(|| format!("Terbit {}", dm.sunrise)), (!dm.sunset.is_empty()).then(|| format!("Terbenam {}", dm.sunset))].into_iter().flatten().collect::<Vec<_>>().join(" · ");
        tl(p, tx, top + 46.0, &fit(&sun_t, room, 6.2), false, 6.2, BLACK);
        cells(p, &[rx, ex], top, people_h);
        thick(p, lx, cx, top + people_h);
        thick(p, rx, ex, top + people_h);
    }

    // info rows (left) and times (right) share row heights
    let dash = |t: Option<i64>| t.map(hm_dot).unwrap_or_else(|| "-".into());
    let left: [(&str, String); 6] = [
        ("Basecamp", m.basecamp.clone()),
        ("Crew Park", m.crew_parking.clone()),
        ("Prod. Office", m.production_office.clone()),
        ("Catering", m.catering.clone()),
        ("Walkie Ch.", m.walkie.clone()),
        ("Location", d.locations.join("; ")),
    ];
    let right: [(&str, String); 6] = [
        ("Crew Call", hm_dot(d.crew_call)),
        ("Shoot Call", hm_dot(d.roll)),
        ("Breakfast", hm_dot(d.crew_call - 30)),
        ("1st Meal", dash(d.lunch)),
        ("2nd Meal", dash(d.dinner)),
        ("Est. Wrap", hm_dot(d.wrap)),
    ];
    let lxs = [lx, lx + 58.0, cx];
    let rxs = [rx, rx + 62.0, ex];
    let mut y = top + people_h;
    for i in 0..6 {
        let l = lines(&left[i].1, lxs[2] - lxs[1] - 8.0, FS);
        let h = (l.len().max(1) as f32 * LH + 5.0).max(13.0);
        let p = &mut pg.pdf;
        tl(p, lx + 4.0, y + 8.8, left[i].0, true, FS, BLACK);
        for (j, t) in l.iter().enumerate() {
            tl(p, lxs[1] + 4.0, y + 8.8 + j as f32 * LH, t, false, FS, BLACK);
        }
        cells(p, &lxs, y, h);
        let big = i == 0;
        tl(p, rx + 4.0, y + 8.8, right[i].0, true, FS, BLACK);
        tl(p, rxs[1] + 4.0, y + 8.8 + if big { 0.6 } else { 0.0 }, &right[i].1, big, if big { 8.4 } else { FS + 0.4 }, BLACK);
        cells(p, &rxs, y, h);
        y += h;
    }

    // centre: logo, company, title, day, date
    {
        let p = &mut pg.pdf;
        cells(p, &[cx, rx], top, y - top);
        let title = wrap(&s.name, cw - 16.0, 15.0);
        let title = &title[..title.len().min(2)];
        let block = 30.0 + 13.0 + title.len() as f32 * 17.0 + 16.0 + 13.0 + 11.0;
        let mut cy = top + ((y - top) - block) / 2.0;
        p.logo(cx + cw / 2.0 - 13.0, cy, 26.0);
        cy += 38.0;
        tc(p, cx, cw, cy, COMPANY, true, 7.5, BLACK);
        cy += 4.0;
        for t in title {
            cy += 17.0;
            tc(p, cx, cw, cy, t, true, 15.0, BLACK);
        }
        cy += 16.0;
        tc(p, cx, cw, cy, &format!("Day {} of {}", d.shoot_day, d.total_days), false, 11.0, BLACK);
        cy += 13.0;
        tc(p, cx, cw, cy, &d.date.map(|x| tgl(x, Tgl::Panjang)).unwrap_or_else(|| "Tanggal belum diatur".into()), false, 9.0, BLACK);
        if !m.prod_number.is_empty() {
            cy += 11.0;
            tc(p, cx, cw, cy, &format!("No. Produksi {}", m.prod_number), false, 6.6, MUTED);
        }
    }

    // nearest hospital, full width
    let mut text = String::new();
    if !m.hospital.is_empty() {
        text += &m.hospital;
    }
    if !m.hospital_address.is_empty() {
        text += &format!(" · {}", m.hospital_address);
    }
    if !m.emergency.is_empty() {
        text += &format!("   |   Darurat: {}", m.emergency);
    }
    let label = "Nearest Hospital:";
    let lw_ = tw(label, FS, true) + 8.0;
    let l = lines(&text, CW - lw_ - 10.0, FS);
    let h = (l.len().max(1) as f32 * LH + 5.0).max(12.0);
    let p = &mut pg.pdf;
    p.rect(MX, y, CW, h, GRAY_BG);
    tl(p, MX + 4.0, y + 8.5, label, true, FS, BLACK);
    for (j, t) in l.iter().enumerate() {
        tl(p, MX + 4.0 + lw_, y + 8.5 + j as f32 * LH, t, false, FS, BLACK);
    }
    cells(p, &[MX, PW - MX], y, h);
    pg.y = y + h + GAP;
}

fn notes(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let m = &s.contents.meta;
    let dm = m.day(d.shoot_day);
    let mut out: Vec<(String, bool)> = Vec::new();
    for n in [dm.note.as_str(), m.note.as_str()] {
        for l in lines(n, CW - 12.0, FS) {
            out.push((l, false));
        }
    }
    if out.is_empty() {
        out.push(("-".into(), false));
    }
    pg.need(11.0 + out.len() as f32 * LH + 5.0);
    pg.bar("Important Notes:", true);
    pg.text_box(&out);
    pg.y += GAP;
}

fn scene_table(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let sheets = s.sheet_map();
    let fixed = 44.0 + 24.0 + 28.0 + 34.0 + 30.0 + 22.0 + 34.0 + 44.0 + 84.0 + 22.0 + 34.0;
    let flex = CW - fixed;
    let xs = bounds(MX, &[44.0, 24.0, 28.0, flex, 34.0, 30.0, 22.0, 34.0, 44.0, 84.0, 22.0, 34.0]);
    let labels = ["Time", "Sc.", "I/E", "Setting/Description", "D/N", "Pages", "8ths", "Duration", "Cast", "Location", "DD", "Unit"];
    pg.need(40.0);
    pg.head(&xs, &labels);
    let (mut eighths, mut minutes, mut n) = (0, 0, 0);
    for row in &d.rows {
        match row {
            CallRow::Note { start, end, text } => {
                let h = 11.0;
                if pg.need(h) {
                    pg.head(&xs, &labels);
                }
                let (y, p) = (pg.y, &mut pg.pdf);
                p.rect(xs[1], y, xs[12] - xs[1], h, GRAY_BG);
                tc(p, xs[0], xs[1] - xs[0], y + 7.8, &format!("{}–{}", hm_dot(*start), hm_dot(*end)), false, 6.0, BLACK);
                tc(p, xs[1], xs[12] - xs[1], y + 7.8, text, true, FS, BLACK);
                cells(p, &[xs[0], xs[1], xs[12]], y, h);
                pg.y += h;
            }
            CallRow::Scene { start, end, scene, synopsis, cast, set, notes, ie, dn_full, location, sheet_id, .. } => {
                let sh = sheets.get(sheet_id.as_str());
                let e8 = sh.map(|x| x.eighths).unwrap_or(0);
                let est = sh.map(|x| x.est_minutes_total()).unwrap_or(0);
                let dd = sh.map(|x| s.elem_name(&x.script_day)).unwrap_or_default();
                let dd: String = dd.chars().filter(|c| c.is_ascii_digit()).collect::<String>().parse::<u32>().map(|n| n.to_string()).unwrap_or(dd);
                let unit = sh.map(|x| s.elem_name(&x.unit)).unwrap_or_default().replace("Unit ", "");
                eighths += e8;
                minutes += est;
                n += 1;
                let desc_w = flex - 7.0;
                let set_l = lines(&set.to_uppercase(), desc_w, FS);
                let syn_l = lines(synopsis, desc_w, 6.3);
                let loc_l = lines(location, 84.0 - 7.0, 6.3);
                let note_l = lines(notes, 84.0 - 7.0, 6.0);
                let cast_l = lines(cast, 44.0 - 6.0, FS);
                let tall = (set_l.len() + syn_l.len()).max(loc_l.len() + note_l.len()).max(cast_l.len()).max(2);
                let h = tall as f32 * RS + 4.5;
                if pg.need(h) {
                    pg.head(&xs, &labels);
                }
                let (y, p) = (pg.y, &mut pg.pdf);
                let b = y + 7.6;
                tc(p, xs[0], 44.0, b, &hm_dot(*start), true, FS, BLACK);
                tc(p, xs[0], 44.0, b + RS, &format!("– {}", hm_dot(*end)), false, 6.0, MUTED);
                tc(p, xs[1], 24.0, b, scene, true, 7.0, BLACK);
                tc(p, xs[2], 28.0, b, ie, false, FS, BLACK);
                let mut ly = b;
                for l in &set_l {
                    tl(p, xs[3] + 3.5, ly, l, true, FS, BLACK);
                    ly += RS;
                }
                for l in &syn_l {
                    tl(p, xs[3] + 3.5, ly, l, false, 6.3, BLACK);
                    ly += RS;
                }
                tc(p, xs[4], 34.0, b, dn_full, false, FS, BLACK);
                tc(p, xs[5], 30.0, b, &fmt_eighths(e8), false, FS, BLACK);
                tc(p, xs[6], 22.0, b, &e8.to_string(), false, FS, BLACK);
                tc(p, xs[7], 34.0, b, &fmt_hm(est), false, FS, BLACK);
                for (j, l) in cast_l.iter().enumerate() {
                    tc(p, xs[8], 44.0, b + j as f32 * RS, l, false, FS, BLACK);
                }
                let mut ly = b;
                for l in &loc_l {
                    tl(p, xs[9] + 3.5, ly, l, false, 6.3, BLACK);
                    ly += RS;
                }
                for l in &note_l {
                    tl(p, xs[9] + 3.5, ly, l, false, 6.0, MUTED);
                    ly += RS;
                }
                tc(p, xs[10], 22.0, b, &dd, false, FS, BLACK);
                tc(p, xs[11], 34.0, b, &unit, false, FS, BLACK);
                cells(p, &xs, y, h);
                pg.y += h;
            }
        }
    }
    let h = 12.0;
    if pg.need(h) {
        pg.head(&xs, &labels);
    }
    let (y, p) = (pg.y, &mut pg.pdf);
    thick(p, MX, PW - MX, y);
    p.rect(xs[0], y, xs[5] - xs[0], h, GRAY_BG);
    tl(p, xs[0] + 4.0, y + 8.3, &format!("End of Day #{}  ·  {} scene", d.shoot_day, n), true, FS, BLACK);
    tc(p, xs[5], 30.0, y + 8.3, &fmt_total_pages(eighths), true, FS, BLACK);
    tc(p, xs[6], 22.0, y + 8.3, &eighths.to_string(), true, FS, BLACK);
    tc(p, xs[7], 34.0, y + 8.3, &fmt_hm(minutes), true, FS, BLACK);
    p.rect(xs[8], y, xs[12] - xs[8], h, DARK_BG);
    tc(p, xs[8], xs[12] - xs[8], y + 8.3, &format!("EST. WRAP {}", hm_dot(d.wrap)), true, FS, WHITE);
    cells(p, &[xs[0], xs[5], xs[6], xs[7], xs[8], xs[12]], y, h);
    pg.y += h + GAP;
}

fn cast_table(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let flex = CW - (18.0 + 84.0 + 86.0 + 26.0 + 30.0 + 32.0 + 30.0 + 34.0);
    let xs = bounds(MX, &[18.0, 84.0, 86.0, 26.0, 30.0, 32.0, 30.0, 34.0, flex]);
    let labels = ["#", "Character", "Artist", "SWF", "PU", "H/M/W", "Block", "Set Call", "Special Instructions, Misc."];
    pg.need(36.0);
    pg.head(&xs, &labels);
    let elems = day_elements(s, d);
    if d.cast.is_empty() {
        let (y, p) = (pg.y, &mut pg.pdf);
        tl(p, MX + 4.0, y + 8.5, "Tidak ada pemain hari ini.", false, FS, MUTED);
        cells(p, &[MX, PW - MX], y, 12.0);
        pg.y += 12.0 + GAP;
        return;
    }
    for c in &d.cast {
        let who = c.character.to_lowercase();
        let mut notes: Vec<String> = Vec::new();
        for (_, name, scenes) in &elems {
            if !name.to_lowercase().contains(&who) {
                continue;
            }
            let text = match name.split_once(':') {
                Some((head, rest)) if head.to_lowercase().trim() == who => rest.trim().to_string(),
                _ => name.clone(),
            };
            notes.push(format!("{} (Sc. {})", text, scenes.join(", ")));
        }
        let l = lines(&notes.join("; "), flex - 7.0, 6.3);
        let h = l.len().max(1) as f32 * RS + 4.5;
        if pg.need(h) {
            pg.head(&xs, &labels);
        }
        let (y, p) = (pg.y, &mut pg.pdf);
        let b = y + 7.6;
        tc(p, xs[0], 18.0, b, &c.id, true, FS, BLACK);
        tl(p, xs[1] + 4.0, b, &fit(&c.character, 78.0, FS), true, FS, BLACK);
        tl(p, xs[2] + 4.0, b, &fit(&c.actor, 80.0, FS), false, FS, BLACK);
        tc(p, xs[3], 26.0, b, c.stats, true, FS, BLACK);
        tc(p, xs[4], 30.0, b, &hm_dot(c.call - 30), false, FS, BLACK);
        tc(p, xs[5], 32.0, b, &hm_dot(c.call), false, FS, BLACK);
        tc(p, xs[6], 30.0, b, &hm_dot(c.on_set - 15), false, FS, BLACK);
        tc(p, xs[7], 34.0, b, &hm_dot(c.on_set), true, FS, BLACK);
        for (j, t) in l.iter().enumerate() {
            tl(p, xs[8] + 3.5, b + j as f32 * RS, t, false, 6.3, BLACK);
        }
        cells(p, &xs, y, h);
        pg.y += h;
    }
    pg.y += GAP;
}

fn transport(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let m = &s.contents.meta;
    let mut out: Vec<String> = Vec::new();
    let vehicles: Vec<String> = day_elements(s, d).into_iter().filter(|(c, _, _)| c.name == "Kendaraan").map(|(_, n, sc)| format!("{} (Sc. {})", n, sc.join(", "))).collect();
    if !vehicles.is_empty() {
        out.push(format!("Kendaraan adegan: {}", vehicles.join("; ")));
    }
    if !m.crew_parking.is_empty() {
        out.push(format!("Parkir kru: {}", m.crew_parking));
    }
    let pickups: Vec<String> = d.cast.iter().map(|c| format!("{} {}", if c.actor.is_empty() { &c.character } else { &c.actor }, hm_dot(c.call - 30))).collect();
    if !pickups.is_empty() {
        let from = if m.basecamp.is_empty() { String::new() } else { format!(" ke {}", m.basecamp.split(',').next().unwrap_or("").trim()) };
        out.push(format!("Jemput pemain{}: {}", from, pickups.join(", ")));
    }
    let drivers: Vec<String> = m.contacts.iter().filter(|c| c.dept.eq_ignore_ascii_case("transport") || c.role.to_lowercase().contains("transport") || c.role.to_lowercase().contains("driver")).map(|c| format!("{} {} {} (call {})", c.role, c.name, c.phone, hm_dot(c.call_at(d.crew_call)))).collect();
    if !drivers.is_empty() {
        out.push(format!("Kontak: {}", drivers.join(" · ")));
    }
    let wrapped: Vec<(String, bool)> = out.iter().flat_map(|l| lines(l, CW - 12.0, FS)).map(|l| (l, false)).collect();
    let wrapped = if wrapped.is_empty() { vec![("-".to_string(), false)] } else { wrapped };
    pg.need(11.0 + wrapped.len() as f32 * LH + 5.0);
    pg.bar("Transport Notes", false);
    pg.text_box(&wrapped);
    pg.y += GAP;
}

fn departments(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let mut groups: Vec<(String, Vec<String>)> = Vec::new();
    for (cat, name, scenes) in day_elements(s, d) {
        if cat.name == "Kendaraan" {
            continue;
        }
        let item = format!("{} (Sc. {})", name, scenes.join(", "));
        match groups.iter_mut().find(|g| g.0 == cat.name) {
            Some(g) => g.1.push(item),
            None => groups.push((cat.name.clone(), vec![item])),
        }
    }
    pg.need(11.0 + 20.0);
    pg.bar("Departmental Notes", false);
    if groups.is_empty() {
        pg.text_box(&[("-".into(), false)]);
        pg.y += GAP;
        return;
    }
    let half = CW / 2.0;
    let dept_w = 62.0;
    let note_w = half - dept_w - 7.0;
    for pair in groups.chunks(2) {
        let ls: Vec<Vec<String>> = pair.iter().map(|(_, items)| lines(&items.join("; "), note_w, 6.3)).collect();
        let h = ls.iter().map(|l| l.len()).max().unwrap_or(1) as f32 * RS + 4.5;
        pg.need(h);
        let (y, p) = (pg.y, &mut pg.pdf);
        for (i, (name, _)) in pair.iter().enumerate() {
            let x = MX + i as f32 * half;
            p.rect(x, y, dept_w, h, [0xF2, 0xF2, 0xF2]);
            tl(p, x + 4.0, y + 7.6, &fit(name, dept_w - 6.0, 6.3), true, 6.3, BLACK);
            for (j, t) in ls[i].iter().enumerate() {
                tl(p, x + dept_w + 3.5, y + 7.6 + j as f32 * RS, t, false, 6.3, BLACK);
            }
        }
        cells(p, &[MX, MX + dept_w, MX + half, MX + half + dept_w, PW - MX], y, h);
        pg.y += h;
    }
    pg.y += GAP;
}

fn crew_list(pg: &mut Page, s: &Schedule, d: &DayCall) {
    let m = &s.contents.meta;
    let mut groups: Vec<(String, Vec<&Contact>)> = Vec::new();
    for c in m.contacts.iter().filter(|c| !c.name.trim().is_empty() || !c.role.trim().is_empty()) {
        let dept = if c.dept.trim().is_empty() { "Kru".to_string() } else { c.dept.clone() };
        match groups.iter_mut().find(|g| g.0 == dept) {
            Some(g) => g.1.push(c),
            None => groups.push((dept, vec![c])),
        }
    }
    if groups.is_empty() {
        return;
    }
    const NC: usize = 4;
    let rh = 8.6;
    let total: usize = groups.iter().map(|g| g.1.len() + 1).sum();
    let target = total.div_ceil(NC);
    let mut cols: Vec<Vec<&(String, Vec<&Contact>)>> = vec![Vec::new(); NC];
    let mut ci = 0;
    let mut used = 0;
    for g in &groups {
        if ci < NC - 1 && used > 0 && used + g.1.len() + 1 > target + 1 {
            ci += 1;
            used = 0;
        }
        cols[ci].push(g);
        used += g.1.len() + 1;
    }
    let col_lines = cols.iter().map(|c| c.iter().map(|g| g.1.len() + 1).sum::<usize>()).max().unwrap_or(0);
    let h = col_lines as f32 * rh;
    pg.need(h + 4.0);
    let (top, p) = (pg.y, &mut pg.pdf);
    thick(p, MX, PW - MX, top);
    let cw = CW / NC as f32;
    for (i, col) in cols.iter().enumerate() {
        let x = MX + i as f32 * cw;
        let xs = [x, x + 54.0, x + cw - 26.0, x + cw];
        let mut y = top;
        for (dept, people) in col.iter() {
            p.rect(x, y, cw, rh, GRAY_BG);
            tl(p, x + 4.0, y + 6.3, dept, true, 6.0, BLACK);
            cells(p, &[x, x + cw], y, rh);
            y += rh;
            for c in people {
                tl(p, x + 3.5, y + 6.3, &fit(&c.role, 50.0, 5.9), false, 5.9, BLACK);
                tl(p, xs[1] + 3.0, y + 6.3, &fit(&c.name, xs[2] - xs[1] - 5.0, 5.9), false, 5.9, BLACK);
                tc(p, xs[2], 26.0, y + 6.3, &hm_dot(c.call_at(d.crew_call)), false, 5.9, BLACK);
                cells(p, &xs, y, rh);
                y += rh;
            }
        }
        if col.is_empty() {
            cells(p, &[x, x + cw], top, h);
        }
    }
    pg.y = top + h + GAP;
}

fn key_contacts(pg: &mut Page, s: &Schedule) {
    let m = &s.contents.meta;
    let roles: [(&str, &[&str], &str); 6] = [
        ("Director", &["sutradara", "director"], m.director.as_str()),
        ("1st AD", &["astrada 1", "1st ad"], m.first_ad.as_str()),
        ("DOP", &["dop", "penata kamera"], m.dop.as_str()),
        ("2nd AD", &["astrada 2", "2nd ad"], m.second_ad.as_str()),
        ("Transport Captain", &["kapten transport", "transport"], ""),
        ("Prod. Coordinator", &["koordinator produksi", "production coordinator", "production manager"], ""),
    ];
    let h = 30.0;
    pg.need(h + 2.0);
    let (y, p) = (pg.y, &mut pg.pdf);
    let w = CW / 6.0;
    thick(p, MX, PW - MX, y);
    for (i, (label, keys, fallback)) in roles.iter().enumerate() {
        let x = MX + i as f32 * w;
        let c = find_contact(m, keys);
        let name = c.map(|c| c.name.clone()).unwrap_or_else(|| bare_name(fallback).to_string());
        let phone = c.map(|c| c.phone.clone()).unwrap_or_else(|| phone_of(m, bare_name(fallback)));
        tc(p, x, w, y + 9.0, label, true, FS, BLACK);
        hline(p, x, x + w, y + 12.0);
        tc(p, x, w, y + 20.0, if name.is_empty() { "-" } else { &name }, false, FS, BLACK);
        tc(p, x, w, y + 27.0, &phone, false, 6.2, MUTED);
    }
    let xs: Vec<f32> = (0..=6).map(|i| MX + i as f32 * w).collect();
    cells(p, &xs, y, h);
    hline(p, MX, PW - MX, y);
    pg.y += h + GAP;
}

/// Next day's scenes, printed only when they fit on the current page.
fn advance(pg: &mut Page, next: Option<&DayCall>) {
    let Some(n) = next else { return };
    let scenes: Vec<&CallRow> = n.rows.iter().filter(|r| matches!(r, CallRow::Scene { .. })).collect();
    let h = 11.0 + 11.0 + scenes.len() as f32 * 11.0;
    if pg.y + h > BOTTOM {
        return;
    }
    let date = n.date.map(|x| tgl(x, Tgl::Sedang)).unwrap_or_default();
    pg.bar(&format!("Advance Schedule: Day {} · {} · Crew Call {}", n.shoot_day, date, hm_dot(n.crew_call)), false);
    let flex = CW - (24.0 + 28.0 + 40.0 + 30.0 + 50.0 + 130.0);
    let xs = bounds(MX, &[24.0, 28.0, flex, 40.0, 30.0, 50.0, 130.0]);
    let labels = ["Sc.", "I/E", "Setting/Description", "D/N", "Pages", "Cast", "Location"];
    {
        let (y, p) = (pg.y, &mut pg.pdf);
        p.rect(MX, y, CW, 11.0, GRAY_BG);
        for (i, l) in labels.iter().enumerate() {
            tc(p, xs[i], xs[i + 1] - xs[i], y + 8.0, l, true, 6.3, BLACK);
        }
        cells(p, &xs, y, 11.0);
        pg.y += 11.0;
    }
    for r in scenes {
        let CallRow::Scene { scene, set, synopsis, ie, dn_full, pages, cast, location, .. } = r else { continue };
        let (y, p) = (pg.y, &mut pg.pdf);
        let b = y + 7.8;
        tc(p, xs[0], 24.0, b, scene, true, FS, BLACK);
        tc(p, xs[1], 28.0, b, ie, false, FS, BLACK);
        let what = if synopsis.is_empty() { set.to_uppercase() } else { format!("{} · {}", set.to_uppercase(), synopsis) };
        tl(p, xs[2] + 3.5, b, &fit(&what, flex - 7.0, 6.3), false, 6.3, BLACK);
        tc(p, xs[3], 40.0, b, dn_full, false, FS, BLACK);
        tc(p, xs[4], 30.0, b, pages, false, FS, BLACK);
        tc(p, xs[5], 50.0, b, cast, false, FS, BLACK);
        tl(p, xs[6] + 3.5, b, &fit(location, 123.0, 6.3), false, 6.3, BLACK);
        cells(p, &xs, y, 11.0);
        pg.y += 11.0;
    }
}
