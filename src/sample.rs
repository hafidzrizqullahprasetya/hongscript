//! A new empty schedule with the standard categories and strip colour rules,
//! and a small made-up demo production to explore the app with.

use crate::model::*;

/// Standard breakdown categories (names, codes and colours as in the original's sample schedules).
const CATEGORIES: [(&str, Option<&str>, &str); 30] = [
    ("Hari Cerita", Some("scriptDay"), "#5C6BC0"),
    ("Set", Some("set"), "#3F7DD8"),
    ("Unit", Some("unit"), "#2F8FA8"),
    ("Lokasi", Some("location"), "#1E9C8A"),
    ("Sequence", Some("sequence"), "#4E9A55"),
    ("Int/Ext", Some("intExt"), "#5B6475"),
    ("Waktu", Some("dayNight"), "#5B6475"),
    ("Pemain", Some("castMember"), "#D32F2F"),
    ("Figuran", None, "#E0727A"),
    ("Stunt", None, "#B5473A"),
    ("Properti", None, "#2E9E6B"),
    ("Kostum", None, "#E3A008"),
    ("Makeup & Rambut", None, "#E8742A"),
    ("Efek Khusus", None, "#8A63D2"),
    ("VFX", None, "#6F55C4"),
    ("Efek Mekanis", None, "#9C7A3C"),
    ("Kendaraan", None, "#3B82C4"),
    ("Hewan", None, "#A0522D"),
    ("Pawang Hewan", None, "#7D4423"),
    ("Kamera", None, "#2D9CDB"),
    ("Alat Khusus", None, "#5D8AA8"),
    ("Suara", None, "#7E8CE0"),
    ("Musik", None, "#B05FC6"),
    ("Artistik", None, "#C2185B"),
    ("Set Dressing", None, "#D9629B"),
    ("Tanaman", None, "#5FA052"),
    ("Keamanan", None, "#7A8290"),
    ("Tenaga Tambahan", None, "#9AA1AC"),
    ("Lain-lain", None, "#A6895A"),
    ("Catatan", None, "#B8A04A"),
];

const INT_EXT: [&str; 5] = ["Int", "Ext", "Int/Ext", "Ext/Int", "Other"];
const DAY_NIGHT: [&str; 9] = ["Day", "Night", "Dawn", "Dusk", "Morning", "Evening", "Sunrise", "Sunset", "Other"];

/// Strip colour rule for (I/E, D/N) → (text key, background key), from the original's default rules.
fn rule_for(ie: &str, dn: &str) -> Option<(&'static str, &'static str)> {
    let group = match dn {
        "Day" => 0,
        "Dawn" | "Morning" | "Sunrise" => 1,
        "Dusk" | "Sunset" => 2,
        "Evening" | "Night" => 3,
        _ => return None,
    };
    let table: [(&str, &str); 4] = match ie {
        "Int" => [("color13", "color14"), ("color13", "color1"), ("color13", "color2"), ("color14", "color3")],
        "Ext" => [("color13", "color10"), ("color13", "color9"), ("color13", "color11"), ("color14", "color12")],
        "Int/Ext" | "Ext/Int" => [("color13", "color5"), ("color13", "color8"), ("color13", "color15"), ("color14", "color7")],
        _ => return None,
    };
    Some(table[group])
}

pub fn empty_schedule(name: &str) -> Schedule {
    let mut s = Schedule { schema_version: schema_version(), import_report: None, id: new_id(), kind: "schedule".into(), name: name.into(), contents: Contents::default() };
    for (i, (n, code, color)) in CATEGORIES.iter().enumerate() {
        let id = new_id();
        let is_cast = *code == Some("castMember");
        s.contents.category.insert(
            id.clone(),
            Category {
                id,
                name: n.to_string(),
                color: color.to_string(),
                code: code.map(|c| c.to_string()),
                sort_order: i as i64 + 1,
                allow_hold_days: is_cast,
                allow_drop: is_cast,
                min_drop_days: if is_cast { 10 } else { 1 },
                ..Default::default()
            },
        );
    }
    let ie_cat = s.category_by_code("intExt").unwrap().id.clone();
    let dn_cat = s.category_by_code("dayNight").unwrap().id.clone();
    let ie_ids: Vec<(String, &str)> = INT_EXT.iter().map(|n| (s.ensure_element(&ie_cat, n), *n)).collect();
    let dn_ids: Vec<(String, &str)> = DAY_NIGHT.iter().map(|n| (s.ensure_element(&dn_cat, n), *n)).collect();
    for (ie_id, ie) in &ie_ids {
        for (dn_id, dn) in &dn_ids {
            if let Some((c, bg)) = rule_for(ie, dn) {
                let id = new_id();
                s.contents.rules.insert(
                    id.clone(),
                    Rule { id, int_ext: ie_id.clone(), day_night: dn_id.clone(), color: c.into(), background_color: bg.into() },
                );
            }
        }
    }
    let bid = new_id();
    s.contents.breakdown.insert(bid.clone(), Breakdown { id: bid, name: "Default".into(), sheets: vec![] });
    let sb = new_id();
    let mut cal = Calendar::default();
    cal.days_off = DEFAULT_DAYS_OFF;
    s.contents.stripboard.insert(
        sb.clone(),
        Stripboard {
            id: sb,
            name: "Default Stripboard".into(),
            description: String::new(),
            segments: vec![
                Segment { id: new_id(), name: "Utama".into(), kind: "normal".into(), strips: vec![], calendar: cal.clone(), ..Default::default() },
                Segment { id: new_id(), name: "Cadangan".into(), kind: "boneyard".into(), strips: vec![], calendar: cal, ..Default::default() },
            ],
        },
    );
    s
}


struct HfScene {
    no: &'static str,
    ie: &'static str,
    loc: &'static str,
    dn: &'static str,
    desc: &'static str,
    pg: &'static str,
    shoot_day: usize,
    est: i64,
    cast: &'static [usize],
    props: &'static [&'static str],
    wardrobe: &'static str,
    makeup: &'static str,
    sfx: &'static str,
    cont: &'static str,
}

fn eighths_of(pg: &str) -> i64 {
    let mut total = 0;
    for part in pg.split_whitespace() {
        if let Some((n, d)) = part.split_once('/') {
            let (n, d) = (n.parse::<i64>().unwrap_or(0), d.parse::<i64>().unwrap_or(8).max(1));
            total += n * 8 / d;
        } else {
            total += part.parse::<i64>().unwrap_or(0) * 8;
        }
    }
    total
}

/// "Senja di Kali Code", the HongScript demo production, as a schedule.
pub fn hongfilms_demo() -> Schedule {
    let mut s = empty_schedule("Senja di Kali Code");
    s.contents.meta = ProductionMeta {
        company: "HongFilms Industry".into(),
        prod_number: "HF-2026-04".into(),
        producer: "HongFilms Production".into(),
        director: "Rian Prasetya".into(),
        dop: "Dimas Anggara".into(),
        first_ad: "Shinosuke (Astrada 1)".into(),
        second_ad: "Astrada 2".into(),
        script_supervisor: "Chandra".into(),
        art_director: String::new(),
        sound: String::new(),
        hospital: "RS Bethesda Yogyakarta (0274-562225)".into(),
        basecamp: "Jl. Kali Code No. 12, Gondomanan, Yogyakarta".into(),
        weather: "Cerah Berawan 28°C · Sunset 17:38 WIB".into(),
        crew_call: "06:00".into(),
        note: "Crew call adalah jam seluruh kru wajib hadir di lokasi. Jaga kebersihan lokasi dan komunikasikan perubahan jadwal ke Astrada.".into(),
        crew_parking: "Parkiran Taman Pintar, lanjut jalan kaki 5 menit".into(),
        hospital_address: "Jl. Jend. Sudirman No. 70, Yogyakarta".into(),
        emergency: "112 Darurat · 119 Ambulans · 110 Polisi".into(),
        walkie: "Ch 1 Produksi · Ch 2 Kamera · Ch 3 Art".into(),
        contacts: vec![Contact { role: "Astrada 1".into(), name: "Shinosuke".into(), phone: "0812-0000-0201".into(), dept: "Penyutradaraan".into(), ..Default::default() }, Contact { role: "Location Manager".into(), name: "Gilang".into(), phone: "0812-0000-0202".into(), dept: "Lokasi".into(), call: "-1:00".into() }],
        days: [("2".to_string(), DayMeta { crew_call: "15:00".into(), weather: "Berawan".into(), temp_high: "29".into(), temp_low: "23".into(), rain: "30%".into(), sunset: "17:38".into(), note: "Syuting malam di gang kampung.".into(), ..Default::default() })].into_iter().collect(),
        ..Default::default()
    };
    let cast_cat = s.category_by_code("castMember").unwrap().id.clone();
    let cast = [("RAKA", "Reza Rahadian"), ("SARI", "Laura Basuki"), ("PAK JOKO", "Slamet Rahardjo"), ("DIMAS", "Chicco Kurniawan"), ("IBU WARNI", "Ratna Riantiarno")];
    let mut cast_ids = Vec::new();
    for (i, (name, actor)) in cast.iter().enumerate() {
        let id = s.ensure_element(&cast_cat, name);
        let e = s.contents.element.get_mut(&id).unwrap();
        e.board_id = (i + 1).to_string();
        e.properties.insert("actor".into(), serde_json::Value::String(actor.to_string()));
        cast_ids.push(id);
    }
    let scenes = [
        HfScene { no: "1", ie: "Int", loc: "Kamar Kos Raka", dn: "Day", desc: "Raka membaca surat lusuh di meja kerja, ragu untuk melangkah keluar.", pg: "1 2/8", shoot_day: 1, est: 90, cast: &[1], props: &["Surat lusuh", "Gelas kopi setengah", "Rokok kretek", "Korek api kayu"], wardrobe: "Raka: kemeja flanel biru, jeans pudar", makeup: "Wajah lelah, kantung mata", sfx: "", cont: "Surat di tangan KIRI. Rokok belum dinyalakan." },
        HfScene { no: "2", ie: "Int", loc: "Rumah Pak Joko - Ruang Tamu", dn: "Day", desc: "Pak Joko menyambut Raka dan menanyakan kabar Sari.", pg: "2 4/8", shoot_day: 1, est: 120, cast: &[1, 3], props: &["Teh panas 2 gelas", "Radio tua"], wardrobe: "Pak Joko: sarung + kaos putih", makeup: "", sfx: "Audio keroncong", cont: "Teh tinggal setengah di akhir scene." },
        HfScene { no: "3", ie: "Int", loc: "Rumah Pak Joko - Ruang Tamu", dn: "Day", desc: "Pak Joko menyerahkan foto lama; Raka terdiam.", pg: "1 6/8", shoot_day: 1, est: 75, cast: &[1, 3], props: &["Foto lama", "Teh panas 2 gelas"], wardrobe: "", makeup: "Mata Raka berkaca-kaca", sfx: "", cont: "Lanjutan Sc.2. Foto di tangan KANAN." },
        HfScene { no: "4", ie: "Ext", loc: "Gang Kampung", dn: "Night", desc: "Raka berjalan pulang, bertemu Dimas yang membawa motor.", pg: "1 1/8", shoot_day: 2, est: 90, cast: &[1, 4], props: &["Motor bebek", "Lampu senter"], wardrobe: "Raka: jaket kulit hitam. Dimas: hoodie abu-abu", makeup: "Raka: keringat tipis", sfx: "Asap tipis, angin", cont: "Ritsleting jaket terbuka. Motor mati di frame akhir." },
        HfScene { no: "5", ie: "Int", loc: "Kamar Kos Raka", dn: "Night", desc: "Raka membuka surat dan membacanya dalam diam.", pg: "1 3/8", shoot_day: 2, est: 60, cast: &[1], props: &["Surat lusuh", "Lampu meja", "Gelas kopi"], wardrobe: "Raka: kaos oblong putih", makeup: "", sfx: "", cont: "Surat sama dengan Sc.1 (lipatan 3)." },
        HfScene { no: "6", ie: "Ext", loc: "Pasar Beringharjo", dn: "Day", desc: "Sari menawar kain batik, Raka melihat dari kejauhan.", pg: "2", shoot_day: 3, est: 150, cast: &[1, 2, 5], props: &["Kain batik", "Tas anyaman", "Uang receh"], wardrobe: "Sari: kebaya hijau. Ibu Warni: daster batik", makeup: "Sari: make-up natural", sfx: "", cont: "Tas anyaman di bahu KANAN Sari." },
        HfScene { no: "7", ie: "Ext", loc: "Pasar Beringharjo", dn: "Day", desc: "Raka dan Sari saling bertatap, hening di tengah keramaian.", pg: "1 5/8", shoot_day: 3, est: 90, cast: &[1, 2], props: &["Kain batik", "Tas anyaman"], wardrobe: "", makeup: "", sfx: "", cont: "Lanjutan Sc.6. Kain batik sudah dilipat." },
        HfScene { no: "8", ie: "Int", loc: "Warung Angkringan", dn: "Night", desc: "Sari dan Raka mengobrol, akhirnya Sari membuka rahasianya.", pg: "3 2/8", shoot_day: 3, est: 180, cast: &[1, 2, 4], props: &["Nasi kucing", "Wedang jahe", "Lampu petromak"], wardrobe: "Sari: cardigan krem", makeup: "Sari: sedikit pucat", sfx: "Asap bakaran", cont: "Wedang jahe tinggal sepertiga di close-up." },
    ];
    let cat_of = |s: &Schedule, name: &str| s.contents.category.values().find(|c| c.name == name).unwrap().id.clone();
    let mut ids_by_day: Vec<Vec<String>> = vec![vec![]; 4];
    let mut all_ids = Vec::new();
    for sc in &scenes {
        let el = |s: &mut Schedule, code: &str, name: &str| -> String {
            let cat = s.category_by_code(code).unwrap().id.clone();
            s.ensure_element(&cat, name)
        };
        let eighths = eighths_of(sc.pg);
        let mut sheet = Sheet {
            id: new_id(),
            scenes: sc.no.into(),
            synopsis: sc.desc.into(),
            eighths,
            est_hours: sc.est / 60,
            est_minutes: sc.est % 60,
            screen_mins: eighths / 8,
            screen_secs: (eighths % 8) * 7,
            comments: sc.cont.into(),
            ..Default::default()
        };
        sheet.int_ext = el(&mut s, "intExt", sc.ie);
        sheet.day_night = el(&mut s, "dayNight", sc.dn);
        sheet.set = el(&mut s, "set", &sc.loc.to_uppercase());
        let place = sc.loc.split(" - ").next().unwrap_or(sc.loc);
        sheet.location = el(&mut s, "location", &format!("{}, Yogyakarta", place));
        sheet.unit = el(&mut s, "unit", "Unit Utama");
        sheet.script_day = el(&mut s, "scriptDay", if sc.no.parse::<i32>().unwrap_or(0) <= 5 { "Hari Cerita 1" } else { "Hari Cerita 2" });
        for c in sc.cast {
            sheet.elements.insert(cast_ids[*c - 1].clone(), true);
        }
        for p in sc.props {
            let cat = cat_of(&s, "Properti");
            let id = s.ensure_element(&cat, p);
            sheet.elements.insert(id, true);
        }
        for (cat_name, val) in [("Kostum", sc.wardrobe), ("Makeup & Rambut", sc.makeup), ("Efek Khusus", sc.sfx)] {
            if !val.is_empty() {
                let cat = cat_of(&s, cat_name);
                let id = s.ensure_element(&cat, val);
                sheet.elements.insert(id, true);
            }
        }
        if sc.shoot_day == 3 && sc.no != "8" {
            let cat = cat_of(&s, "Figuran");
            let id = s.ensure_element(&cat, "Figuran pasar (40 orang)");
            sheet.elements.insert(id, true);
        }
        let id = s.add_sheet(sheet);
        ids_by_day[sc.shoot_day].push(id.clone());
        all_ids.push(id);
    }
    let board = s.contents.stripboard.values_mut().next().unwrap();
    board.name = "Papan Utama".into();
    let seg = &mut board.segments[0];
    seg.name = "Utama".into();
    seg.calendar.prod_start = "20261102".into();
    seg.strips.clear();
    seg.strips.push(Strip::banner("MINGGU 1 - YOGYAKARTA"));
    for day in ids_by_day.iter().skip(1) {
        for id in day {
            seg.strips.push(Strip::breakdown(id));
        }
        seg.strips.push(Strip::day());
    }
    let cal = seg.calendar.clone();
    board.segments[1].calendar = cal.clone();
    let sb = new_id();
    s.contents.stripboard.insert(
        sb.clone(),
        Stripboard {
            id: sb,
            name: "Urutan Scene".into(),
            description: String::new(),
            segments: vec![
                Segment { id: new_id(), name: "Utama".into(), kind: "normal".into(), strips: all_ids.iter().map(|i| Strip::breakdown(i)).collect(), calendar: cal.clone(), ..Default::default() },
                Segment { id: new_id(), name: "Cadangan".into(), kind: "boneyard".into(), strips: vec![], calendar: cal, ..Default::default() },
            ],
        },
    );
    let t = |cam: &str, lens: &str, reel: &str, file: &str, ep: &str, slate: &str, scene: &str, shot: &str, take: &str, st: &str, good: &str, desc: &str, com: &str| Take {
        camera: cam.into(), lens: lens.into(), reel: reel.into(), file_name: file.into(), episode: ep.into(), slate: slate.into(), scene: scene.into(), shot: shot.into(), take: take.into(), shot_type: st.into(), good: good.into(), description: desc.into(), comments: com.into(),
    };
    s.contents.takes = vec![
        t("A", "35", "A001", "A001_C001", "", "1", "1", "1A", "1", "MS", "NG", "RAKA MEMBACA SURAT DI MEJA KERJA", "Boom mic masuk frame di awal"),
        t("A", "35", "A001", "A001_C002", "", "1", "1", "1A", "2", "MS", "CHOOSE", "RAKA MEMBACA SURAT DI MEJA KERJA", "Ekspresi bagus, sedikit miss focus"),
        t("A", "35", "A001", "A001_C003", "", "1", "1", "1A", "3", "MS", "YES", "RAKA MEMBACA SURAT DI MEJA KERJA", "BEST TAKE. Continuity surat aman"),
        t("A", "50", "A002", "A002_C001", "", "2", "2", "2A", "1", "2-SHOT", "YES", "PAK JOKO MENYAMBUT RAKA DI RUANG TAMU", "Dialog lancar, natural"),
    ];
    s.normalize();
    s
}

/// New project from a DaVinci Resolve take CSV: one breakdown sheet per scene found in the takes,
/// in the order the scenes first appear. Set, cast and page length stay empty for the user to fill.
pub fn from_davinci(name: &str, takes: Vec<Take>) -> Schedule {
    let mut s = empty_schedule(name);
    let mut ids = Vec::new();
    let mut seen: Vec<String> = Vec::new();
    for t in &takes {
        let sc = t.scene.trim();
        if sc.is_empty() || seen.iter().any(|x| x == sc) {
            continue;
        }
        seen.push(sc.to_string());
        let sheet = Sheet { id: new_id(), scenes: sc.to_string(), synopsis: t.description.clone(), ..Default::default() };
        ids.push(sheet.id.clone());
        s.breakdown_mut().sheets.push(sheet);
    }
    if let Some(board) = s.contents.stripboard.values_mut().next() {
        board.name = "Papan Utama".into();
        if let Some(seg) = board.segments.iter_mut().find(|g| !g.is_boneyard()) {
            seg.name = "Utama".into();
            seg.strips = ids.iter().map(|i| Strip::breakdown(i)).collect();
        }
    }
    s.contents.takes = takes;
    s
}

struct ZmScene {
    no: &'static str,
    ep: &'static str,
    ie: &'static str,
    set: &'static str,
    loc: &'static str,
    dn: &'static str,
    desc: &'static str,
    pg: &'static str,
    /// shoot day 1..=5; 0 = not scheduled yet; 9 = cut, parked in the reserve segment
    day: usize,
    est: i64,
    cast: &'static [usize],
    /// (category name, element name)
    els: &'static [(&'static str, &'static str)],
    note: &'static str,
}

/// "Zona Merah Season 2", episodes 4 and 5: a fuller demo that exercises every page.
/// Scenes 29C and 2 carry the real takes from the DaVinci export of 28 Oct 2026; the rest is made up.
pub fn zona_merah() -> Schedule {
    let mut s = empty_schedule("Zona Merah Season 2");
    s.contents.meta = ProductionMeta {
        company: "Hong Film Industry".into(),
        prod_number: "HFI-ZM-S2".into(),
        script_draft: String::new(),
        breakdown_by: String::new(),
        producer: "Hong Film Industry".into(),
        director: "Arif Santoso".into(),
        dop: "Galih Pratama".into(),
        first_ad: "Shinosuke (Astrada 1)".into(),
        second_ad: "Melati (Astrada 2)".into(),
        script_supervisor: "Chandra".into(),
        art_director: "Yudha Wirawan".into(),
        sound: "Bayu Nugroho".into(),
        hospital: "RSUD Ciawi, Bogor (IGD 24 jam)".into(),
        basecamp: "Balai Desa Sukamaju, Megamendung, Bogor".into(),
        weather: "Hujan ringan sore 24°C · Sunset 17:51 WIB".into(),
        crew_call: "05:30".into(),
        note: "Lokasi hutan tanpa sinyal: semua kru wajib ikut briefing keselamatan 15 menit setelah crew call. Adegan api dan stunt hanya diambil setelah koordinator stunt memberi aba-aba.".into(),
        production_office: "Posko produksi, ruang belakang Balai Desa Sukamaju".into(),
        crew_parking: "Lapangan Desa Sukamaju, 200 m dari balai desa".into(),
        hospital_address: "Jl. Raya Puncak, Bendungan, Ciawi, Bogor".into(),
        emergency: "112 Darurat · 119 Ambulans · 110 Polisi · 113 Pemadam".into(),
        walkie: "Ch 1 Produksi · Ch 2 Kamera · Ch 3 Lighting & Grip · Ch 4 Art · Ch 5 Transport".into(),
        catering: "Katering Bu Imas: sarapan di basecamp, makan di lokasi".into(),
        contacts: [
            ("Produksi", "Line Producer", "Rina Hapsari", "0812-0000-0101", ""),
            ("Produksi", "Production Manager", "Dodi Kurnia", "0812-0000-0102", ""),
            ("Produksi", "Koordinator Produksi", "Sari Wulandari", "0812-0000-0109", ""),
            ("Produksi", "Unit Manager", "Fajar Ramadhan", "0812-0000-0110", "-1:00"),
            ("Penyutradaraan", "Sutradara", "Arif Santoso", "0812-0000-0111", ""),
            ("Penyutradaraan", "Astrada 1", "Shinosuke", "0812-0000-0103", "-0:30"),
            ("Penyutradaraan", "Astrada 2", "Melati", "0812-0000-0104", "-1:00"),
            ("Penyutradaraan", "Pencatat Skrip", "Chandra", "0812-0000-0112", ""),
            ("Kamera", "DOP", "Galih Pratama", "0812-0000-0113", ""),
            ("Kamera", "Operator Kamera", "Rizky Maulana", "0812-0000-0114", "-0:30"),
            ("Kamera", "1st AC / Fokus", "Dimas Prakoso", "0812-0000-0115", "-0:30"),
            ("Kamera", "DIT", "Yoga Pradipta", "0812-0000-0116", "-0:30"),
            ("Lighting & Grip", "Gaffer", "Teguh Santosa", "0812-0000-0117", "-1:00"),
            ("Lighting & Grip", "Key Grip", "Wawan Setiadi", "0812-0000-0118", "-1:00"),
            ("Lighting & Grip", "Operator Genset", "Darto", "0812-0000-0119", "-1:30"),
            ("Suara", "Sound Mixer", "Bayu Nugroho", "0812-0000-0120", ""),
            ("Suara", "Boom Operator", "Andi Firmansyah", "0812-0000-0121", ""),
            ("Artistik", "Penata Artistik", "Yudha Wirawan", "0812-0000-0122", "-1:00"),
            ("Artistik", "Properti", "Lukman Hakim", "0812-0000-0123", "-1:00"),
            ("Artistik", "Set Dresser", "Nanda Putri", "0812-0000-0124", "-1:00"),
            ("Kostum", "Penata Kostum", "Intan Permata", "0812-0000-0125", "-1:30"),
            ("Kostum", "Wardrobe", "Siti Rahma", "0812-0000-0126", "-1:30"),
            ("Makeup & Rambut", "Key Makeup", "Dewi Anggraini", "0812-0000-0127", "-1:30"),
            ("Makeup & Rambut", "Prostetik", "Reza Firdaus", "0812-0000-0128", "-2:00"),
            ("Lokasi", "Location Manager", "Ujang Saputra", "0812-0000-0105", "-1:00"),
            ("Lokasi", "Lokasi PA", "Cecep Hidayat", "0812-0000-0129", "-1:00"),
            ("Transport", "Kapten Transport", "Asep Rohman", "0812-0000-0108", "-1:30"),
            ("Transport", "Driver Kru", "Mamat Suherman", "0812-0000-0130", "-1:30"),
            ("Keselamatan", "Koordinator Stunt", "Bagus Laksono", "0812-0000-0106", ""),
            ("Keselamatan", "Medis on set", "Ns. Fitri Amelia", "0812-0000-0107", ""),
            ("Keselamatan", "Linmas Desa", "Engkos Kosasih", "0812-0000-0131", "-0:30"),
            ("Katering", "Katering", "Imas Masitoh", "0812-0000-0132", "-1:00"),
        ]
        .into_iter()
        .map(|(dept, role, name, phone, call)| Contact { role: role.into(), name: name.into(), phone: phone.into(), dept: dept.into(), call: call.into() })
        .collect(),
        days: [
            ("1", "05:30", "Cerah berawan", "27", "19", "20%", "8 km/j", "05:38", "17:51", "Sc.1 diambil sebelum 06.30. Mesin kabut siap 05.45 di jalan setapak."),
            ("2", "05:30", "Cerah", "31", "21", "10%", "12 km/j", "05:38", "17:51", "Picture car dan derek siap di tepi sungai 08.00. Stunt driver briefing dengan koordinator stunt."),
            ("3", "15:00", "Hujan ringan sore", "24", "19", "60%", "10 km/j", "05:37", "17:51", "Syuting malam. Prostetik Ning Narok mulai 13.00 di basecamp. Jauhkan api dupa dari prostetik."),
            ("4", "16:00", "Hujan disertai petir", "23", "18", "85%", "18 km/j", "05:37", "17:52", "Kalau ada petir, syuting di makam berhenti sampai 30 menit setelah petir terakhir. Siapkan 3 set kostum basah Risang."),
            ("5", "04:30", "Berkabut pagi", "21", "15", "30%", "6 km/j", "05:36", "17:52", "Pindah ke Gunung Mas: bus kru berangkat 03.45 dari basecamp. Drone terbang setelah kabut tipis."),
        ]
        .into_iter()
        .map(|(n, call, w, hi, lo, rain, wind, rise, set, note)| {
            (n.to_string(), DayMeta { crew_call: call.into(), weather: w.into(), temp_high: hi.into(), temp_low: lo.into(), rain: rain.into(), wind: wind.into(), sunrise: rise.into(), sunset: set.into(), note: note.into() })
        })
        .collect(),
    };
    let cast_cat = s.category_by_code("castMember").unwrap().id.clone();
    let cast = [
        ("ELLA", "Nadia Kirana"),
        ("TESSI", "Ayu Prameswari"),
        ("ADI", "Bima Mahendra"),
        ("RISANG", "Raka Aditya"),
        ("NING NAROK", "Sekar Ayuningtyas"),
        ("PAK KADES", "Hendro Wibisono"),
        ("MBAH SURIP", "Darsono"),
    ];
    let mut cast_ids = Vec::new();
    for (i, (name, actor)) in cast.iter().enumerate() {
        let id = s.ensure_element(&cast_cat, name);
        let e = s.contents.element.get_mut(&id).unwrap();
        e.board_id = (i + 1).to_string();
        e.properties.insert("actor".into(), serde_json::Value::String(actor.to_string()));
        cast_ids.push(id);
    }
    let scenes = [
        ZmScene { no: "1", ep: "Episode 5", ie: "Ext", set: "Jalan Setapak Desa", loc: "Kebun Teh Gunung Mas", dn: "Dawn", desc: "Ella dan Risang menembus kabut pagi menuju batas hutan.", pg: "6/8", day: 1, est: 60, cast: &[1, 4], els: &[("Kamera", "Drone (izin terbang sudah ada)"), ("Efek Khusus", "Mesin kabut 2 unit"), ("Tanaman", "Rumpun bambu di batas hutan")], note: "Ambil sebelum matahari naik, maksimal 06.30." },
        ZmScene { no: "27", ep: "Episode 4", ie: "Int", set: "Balai Desa - Ruang Rapat", loc: "Balai Desa Sukamaju", dn: "Day", desc: "Pak Kades melarang rombongan masuk hutan larangan yang disebut warga zona merah.", pg: "2 3/8", day: 1, est: 120, cast: &[1, 2, 3, 6], els: &[("Figuran", "Warga desa (15 orang)"), ("Properti", "Peta desa lusuh"), ("Properti", "Kopi tubruk 4 gelas"), ("Kostum", "Pak Kades: batik coklat, peci"), ("Set Dressing", "Foto presiden & bendera di dinding")], note: "Peta dilipat empat, dipegang Ella di akhir scene." },
        ZmScene { no: "28", ep: "Episode 4", ie: "Ext", set: "Halaman Balai Desa", loc: "Balai Desa Sukamaju", dn: "Dusk", desc: "Risang datang dengan motor trail dan menawarkan diri jadi penunjuk jalan.", pg: "1 4/8", day: 1, est: 90, cast: &[1, 4], els: &[("Kendaraan", "Motor trail Risang"), ("Kostum", "Risang: jaket parasut hijau"), ("Kamera", "Slider 1 m"), ("Suara", "Wild track jangkrik")], note: "Helm Risang di setang KIRI. Lampu motor menyala." },
        ZmScene { no: "30", ep: "Episode 4", ie: "Ext", set: "Hutan Larangan", loc: "Hutan Pinus Megamendung", dn: "Day", desc: "Adi tersesat dan anjing pelacak warga menemukan jejak darah.", pg: "1 6/8", day: 2, est: 120, cast: &[3], els: &[("Hewan", "Anjing pelacak (2 ekor)"), ("Pawang Hewan", "Pawang anjing Pak Ujang"), ("Makeup & Rambut", "Adi: luka gores pipi kiri"), ("Properti", "Senter kepala"), ("Keamanan", "Linmas desa 2 orang")], note: "Luka gores muncul mulai shot 3." },
        ZmScene { no: "31", ep: "Episode 4", ie: "Ext", set: "Tepi Sungai Cisampay", loc: "Hutan Pinus Megamendung", dn: "Day", desc: "Mobil pick-up rombongan terperosok ke tepi sungai.", pg: "1 2/8", day: 2, est: 150, cast: &[1, 2, 3], els: &[("Kendaraan", "Pick-up L300 (picture car)"), ("Efek Mekanis", "Winch & tali penarik mobil"), ("Stunt", "Stunt driver"), ("Tenaga Tambahan", "Derek cadangan")], note: "Mobil miring ke KANAN. Kaca depan retak sejak scene ini." },
        ZmScene { no: "3", ep: "Episode 5", ie: "Int/Ext", set: "Pick-up L300 - Jalan Hutan", loc: "Hutan Pinus Megamendung", dn: "Evening", desc: "Dalam perjalanan pulang, Tessi melihat sosok perempuan di spion.", pg: "1", day: 2, est: 90, cast: &[1, 2, 5], els: &[("Kendaraan", "Pick-up L300 (picture car)"), ("Kamera", "Car mount"), ("VFX", "Pantulan sosok di spion")], note: "Lanjutan Sc.31: kaca depan retak." },
        ZmScene { no: "29A", ep: "Episode 4", ie: "Int", set: "Rumah Ning Narok - Kamar", loc: "Rumah Panggung Kampung Cibulao", dn: "Night", desc: "Ella terbangun dalam keadaan terikat di kursi.", pg: "1 1/8", day: 3, est: 75, cast: &[1], els: &[("Properti", "Tali ijuk"), ("Properti", "Kursi kayu tua"), ("Makeup & Rambut", "Ella: memar pergelangan tangan")], note: "Tali dua lilitan, simpul di belakang kursi." },
        ZmScene { no: "29B", ep: "Episode 4", ie: "Int", set: "Rumah Ning Narok - Kamar", loc: "Rumah Panggung Kampung Cibulao", dn: "Night", desc: "Ning Narok bangkit dari tempat tidur sebagai mayit.", pg: "1 3/8", day: 3, est: 105, cast: &[1, 5], els: &[("Makeup & Rambut", "Ning Narok: prostetik mayit (3 jam)"), ("Stunt", "Wire bangkit dari ranjang"), ("VFX", "Mata putih Ning Narok"), ("Musik", "Playback tembang Sunda")], note: "Prostetik harus siap sebelum 17.00." },
        ZmScene { no: "29C", ep: "Episode 4", ie: "Int", set: "Rumah Ning Narok - Kamar", loc: "Rumah Panggung Kampung Cibulao", dn: "Night", desc: "Ella yang sedang terikat, Ning Narok di tempat tidur; Tessi membuka ikatan Ella.", pg: "2 1/8", day: 3, est: 150, cast: &[1, 2, 3, 5], els: &[("Properti", "Tali ijuk"), ("Properti", "Pisau lipat Tessi"), ("Suara", "Suara Adi dari luar (off-screen)")], note: "Pisau di tangan KANAN Tessi. Ella dengar suara Adi di take 2." },
        ZmScene { no: "2", ep: "Episode 5", ie: "Ext", set: "Hutan Larangan", loc: "Hutan Pinus Megamendung", dn: "Night", desc: "Ning Narok menabrak kayu dan mengejar Risang.", pg: "1 5/8", day: 3, est: 120, cast: &[4, 5], els: &[("Stunt", "Stunt double Ning Narok"), ("Efek Mekanis", "Batang kayu breakaway"), ("Kamera", "GoPro di batang kayu"), ("VFX", "Hapus GoPro di frame")], note: "GoPro terlihat di take 2: perlu dihapus di CG." },
        ZmScene { no: "4", ep: "Episode 5", ie: "Int", set: "Rumah Mbah Surip", loc: "Rumah Panggung Kampung Cibulao", dn: "Night", desc: "Mbah Surip memimpin ritual tolak bala, Adi memaksa ikut masuk.", pg: "2 6/8", day: 4, est: 180, cast: &[1, 3, 7], els: &[("Set Dressing", "Sesajen & dupa"), ("Tanaman", "Kembang tujuh rupa"), ("Musik", "Gamelan live 4 pemain"), ("Efek Khusus", "Asap dupa tebal"), ("Artistik", "Lukisan Nyi Roro di dinding")], note: "Dupa dinyalakan ulang tiap take, panjang dupa dijaga." },
        ZmScene { no: "5", ep: "Episode 5", ie: "Ext", set: "Kuburan Desa", loc: "Makam Desa Sukamaju", dn: "Night", desc: "Risang terjatuh ke liang kubur saat hujan deras.", pg: "1 7/8", day: 4, est: 165, cast: &[1, 4, 5], els: &[("Stunt", "Risang jatuh ke liang (matras)"), ("Efek Mekanis", "Rain tower 2 unit"), ("Alat Khusus", "Crane jib 6 m"), ("Keamanan", "Linmas & izin makam"), ("Tenaga Tambahan", "Genset 20 kVA"), ("Lain-lain", "Doa bersama sebelum syuting di makam")], note: "Kostum basah: siapkan 3 set kostum Risang." },
        ZmScene { no: "6", ep: "Episode 5", ie: "Ext", set: "Bukit Batas Hutan", loc: "Kebun Teh Gunung Mas", dn: "Sunrise", desc: "Ella sendirian menatap hutan dari atas bukit, zona merah di belakangnya.", pg: "7/8", day: 5, est: 60, cast: &[1], els: &[("Kamera", "Drone (izin terbang sudah ada)"), ("Kostum", "Ella: jaket kotor bekas lumpur")], note: "Lumpur di jaket sama dengan Sc.5." },
        ZmScene { no: "7", ep: "Episode 5", ie: "Int", set: "Puskesmas - Ruang Rawat", loc: "Puskesmas Megamendung", dn: "Day", desc: "Adi dirawat; Tessi menemukan kalung Ning Narok di saku Adi.", pg: "1 4/8", day: 5, est: 90, cast: &[2, 3], els: &[("Properti", "Kalung manik merah"), ("Properti", "Infus & tiang infus"), ("Makeup & Rambut", "Adi: perban kepala"), ("Catatan", "Syuting di luar jam besuk (izin puskesmas)")], note: "Kalung di saku KIRI celana Adi." },
        ZmScene { no: "8", ep: "Episode 5", ie: "Int", set: "Balai Desa - Ruang Rapat", loc: "Balai Desa Sukamaju", dn: "Day", desc: "Warga menuntut rombongan pergi dari desa. Naskah masih direvisi.", pg: "1 2/8", day: 0, est: 90, cast: &[1, 2, 6], els: &[("Figuran", "Warga desa (15 orang)")], note: "Menunggu naskah revisi 3." },
        ZmScene { no: "32", ep: "Episode 4", ie: "Ext", set: "Pasar Malam Desa", loc: "Lapangan Desa Sukamaju", dn: "Night", desc: "Tessi membeli jimat di pasar malam. Dipotong dari naskah revisi 2.", pg: "1", day: 9, est: 120, cast: &[2], els: &[("Figuran", "Pengunjung pasar malam (30 orang)")], note: "Dipotong, disimpan di Cadangan." },
    ];
    let cat_of = |s: &Schedule, name: &str| s.contents.category.values().find(|c| c.name == name).unwrap().id.clone();
    let mut by_day: Vec<Vec<String>> = vec![vec![]; 10];
    let mut script_order = Vec::new();
    for sc in &scenes {
        let el = |s: &mut Schedule, code: &str, name: &str| -> String {
            let cat = s.category_by_code(code).unwrap().id.clone();
            s.ensure_element(&cat, name)
        };
        let eighths = eighths_of(sc.pg);
        let mut sheet = Sheet {
            id: new_id(),
            scenes: sc.no.into(),
            synopsis: sc.desc.into(),
            eighths,
            est_hours: sc.est / 60,
            est_minutes: sc.est % 60,
            screen_mins: eighths / 8,
            screen_secs: (eighths % 8) * 7,
            comments: sc.note.into(),
            ..Default::default()
        };
        sheet.int_ext = el(&mut s, "intExt", sc.ie);
        sheet.day_night = el(&mut s, "dayNight", sc.dn);
        sheet.set = el(&mut s, "set", &sc.set.to_uppercase());
        sheet.location = el(&mut s, "location", &format!("{}, Bogor", sc.loc));
        sheet.unit = el(&mut s, "unit", if sc.no == "1" || sc.no == "6" { "Unit 2 (drone)" } else { "Unit Utama" });
        sheet.sequence = el(&mut s, "sequence", sc.ep);
        sheet.script_day = el(&mut s, "scriptDay", if sc.ep == "Episode 4" { "Hari Cerita 7" } else { "Hari Cerita 8" });
        for c in sc.cast {
            sheet.elements.insert(cast_ids[*c - 1].clone(), true);
        }
        for (cat_name, val) in sc.els {
            let cat = cat_of(&s, cat_name);
            let id = s.ensure_element(&cat, val);
            sheet.elements.insert(id, true);
        }
        let id = s.add_sheet(sheet);
        by_day[sc.day].push(id.clone());
        script_order.push(id);
    }

    // Shoot days: Mon 26 Oct to Thu 29 Oct, Friday is a travel day, then Monday 2 Nov.
    let mut cal = Calendar::default();
    cal.prod_start = "20261026".into();
    cal.days_off = DEFAULT_DAYS_OFF;
    cal.special_days.insert("20261030".into(), "travel".into());
    let ev = |kind: &str, from: &str, to: &str, note: &str, els: Vec<String>| Event { id: new_id(), start_date: from.into(), end_date: to.into(), note: note.into(), kind: kind.into(), event_name: String::new(), color: String::new(), elements: els, divisions: None };
    cal.events = vec![
        ev("fitting", "20261021", "20261021", "Fitting kostum & tes prostetik Ning Narok", vec![cast_ids[0].clone(), cast_ids[4].clone()]),
        ev("rehearsal", "20261022", "20261022", "Reading naskah Ep 4-5 bersama sutradara", cast_ids[..5].to_vec()),
        ev("cameratest", "20261023", "20261023", "Tes kamera malam & lensa 18 mm di rumah panggung", vec![]),
        ev("travel", "20261025", "20261025", "Kru dan pemain berangkat ke Megamendung", cast_ids[..5].to_vec()),
        ev("unavailable", "20261102", "20261102", "Pak Kades: syuting FTV lain", vec![cast_ids[5].clone()]),
    ];

    let board = s.contents.stripboard.values_mut().next().unwrap();
    board.name = "Papan Utama".into();
    let seg = &mut board.segments[0];
    seg.name = "Utama".into();
    seg.calendar = cal.clone();
    seg.strips.clear();
    seg.strips.push(Strip::banner("MINGGU 1 - DESA SUKAMAJU, MEGAMENDUNG"));
    for day in 1..=5 {
        if day == 5 {
            seg.strips.push(Strip::banner("MINGGU 2 - PINDAH KE GUNUNG MAS"));
        }
        for id in &by_day[day] {
            seg.strips.push(Strip::breakdown(id));
        }
        seg.strips.push(Strip::day());
    }
    for id in &by_day[0] {
        seg.strips.push(Strip::breakdown(id));
    }
    board.segments[1].calendar = cal.clone();
    board.segments[1].strips = by_day[9].iter().map(|i| Strip::breakdown(i)).collect();
    let sb = new_id();
    s.contents.stripboard.insert(
        sb.clone(),
        Stripboard {
            id: sb,
            name: "Urutan Naskah".into(),
            description: "Semua scene menurut urutan naskah, tanpa hari syuting.".into(),
            segments: vec![
                Segment { id: new_id(), name: "Utama".into(), kind: "normal".into(), strips: script_order.iter().map(|i| Strip::breakdown(i)).collect(), calendar: cal.clone(), ..Default::default() },
                Segment { id: new_id(), name: "Cadangan".into(), kind: "boneyard".into(), strips: vec![], calendar: cal, ..Default::default() },
            ],
        },
    );

    // Red flags: Adi is booked elsewhere on Thursday (clashes with Sc.4), Tessi is away after wrap (no clash).
    let flag = |el: &String, kind: &str, from: &str, to: &str, note: &str| RedFlag { id: new_id(), note: note.into(), start_date: from.into(), end_date: to.into(), element_id: el.clone(), flag_type: kind.into(), color: String::new() };
    for f in [
        flag(&cast_ids[2], "unavailable", "20261029", "20261029", "Bima ada jadwal syuting iklan"),
        flag(&cast_ids[1], "unavailable", "20261103", "20261106", "Ayu cuti keluarga"),
        flag(&cast_ids[4], "fitting", "20261027", "20261027", "Fitting ulang prostetik sore hari"),
    ] {
        s.contents.redflag.insert(f.id.clone(), f);
    }

    let t = |cam: &str, lens: &str, reel: &str, file: &str, ep: &str, slate: &str, scene: &str, shot: &str, take: &str, st: &str, good: &str, desc: &str, com: &str| Take {
        camera: cam.into(), lens: lens.into(), reel: reel.into(), file_name: file.into(), episode: ep.into(), slate: slate.into(), scene: scene.into(), shot: shot.into(), take: take.into(), shot_type: st.into(), good: good.into(), description: desc.into(), comments: com.into(),
    };
    s.contents.takes = vec![
        t("A", "35", "A161", "A161C001_261026K2", "4", "1401", "27", "1", "1", "WS", "NG", "PAK KADES MELARANG ROMBONGAN MASUK HUTAN", "Figuran lihat kamera"),
        t("A", "35", "A161", "A161C002_261026K8", "4", "1402", "27", "1", "2", "WS", "YES", "PAK KADES MELARANG ROMBONGAN MASUK HUTAN", ""),
        t("B", "85", "B161", "B161C001_261026M1", "4", "1403", "27", "3", "1", "CU", "CHOOSE", "REAKSI ELLA SAAT MENDENGAR KATA ZONA MERAH", "Fokus sedikit telat di awal"),
        t("A", "24", "A161", "A161C006_261026R4", "4", "1410", "28", "1", "1", "WS", "YES", "RISANG DATANG DENGAN MOTOR TRAIL", "Matahari pas golden hour"),
        t("D", "18", "D161", "D161C002_261026DR", "5", "1415", "1", "1", "1", "DRONE", "YES", "ELLA DAN RISANG MENEMBUS KABUT", "Kabut tipis, aman"),
        t("A", "35", "A162", "A162C003_261027H1", "4", "1430", "30", "2", "1", "MS", "NG", "ANJING PELACAK MENEMUKAN JEJAK DARAH", "Anjing keluar jalur"),
        t("A", "35", "A162", "A162C004_261027H2", "4", "1431", "30", "2", "2", "MS", "YES", "ANJING PELACAK MENEMUKAN JEJAK DARAH", "BEST TAKE"),
        t("B", "24", "B162", "B162C002_261027S5", "4", "1440", "31", "1", "1", "WS", "YES", "PICK-UP TERPEROSOK KE TEPI SUNGAI", "Stunt aman, satu kesempatan"),
        t("A", "50", "A163", "A163C001_261028E3", "4", "1455", "29A", "1", "1", "MS", "YES", "ELLA TERBANGUN TERIKAT DI KURSI", ""),
        t("A", "35", "A163", "A163C004_261028N7", "4", "1460", "29B", "2", "1", "MS", "CHOOSE", "NING NAROK BANGKIT DARI TEMPAT TIDUR", "Wire terlihat sedikit, cek di CG"),
        t("D", "18", "D170", "D170C001_261028PP", "4", "1466", "29C", "2", "1", "TOP", "NG", "ELLA YANG SEDANG TERIKAT, NING NAROK YANG SUDAH BERUBAH JADI MAYIT DI TEMPAT TIDUR, IN TESSI MEMBUKA IKATAN ELLA", ""),
        t("D", "18", "D170", "D170C002_261028TA", "4", "1467", "29C", "2", "2", "TOP", "YES", "ELLA YANG SEDANG TERIKAT, NING NAROK DI TEMPAT TIDUR, IN TESSI BUKA IKATAN, ELLA DENGAR SUARA ADI", "BEST TAKE"),
        t("D", "75", "D170", "D170C003_261028Z0", "4", "1468", "29C", "4", "1", "MS", "YES", "HANDHELD DARI ELLA, IN TESSI CAM FOLLOW", ""),
        t("D", "47", "D170", "D170C004_261028HV", "4", "1469", "29C", "6", "1", "MS", "CHOOSE", "HANDHELD ELLA MENDEKAT , INGIN MEMUKUL NING NAROK DI TAHAN TESSI KEMUDIAN PERGI", ""),
        t("D", "47", "D170", "D170C005_2610282S", "4", "1470", "29C", "6", "2", "MS", "YES", "HANDHELD ELLA MENDEKAT , INGIN MEMUKUL NING NAROK DI TAHAN TESSI KEMUDIAN PERGI", ""),
        t("D", "47", "D172", "D172C001_261028CY", "5", "1482", "2", "2", "1", "MCU", "NG", "NING NAROK MENABRAK KAYU DAN MENGEJAR RISANG", ""),
        t("D", "47", "D172", "D172C002_261028T1", "5", "1483", "2", "2", "2", "MCU", "YES", "NING NAROK MENABRAK KAYU DAN MENGEJAR RISANG", "CG HILANG KAN GOPRO"),
    ];
    s.normalize();
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The Zona Merah demo must show every state the app can display.
    #[test]
    fn zona_merah_covers_every_condition() {
        let s = zona_merah();
        let sheets = s.breakdown().unwrap().sheets.clone();
        assert_eq!(sheets.len(), 16);
        // every breakdown category except the header ones holds at least one element on a scene
        let used: std::collections::BTreeSet<String> = sheets.iter().flat_map(|sh| sh.elements.keys().filter_map(|id| s.contents.element.get(id)).map(|e| e.category_id.clone())).collect();
        for c in s.contents.category.values() {
            if c.code.is_none() {
                assert!(used.contains(&c.id), "kategori {} belum dipakai", c.name);
            }
        }
        // every I/E and most D/N variants appear
        let dn: std::collections::BTreeSet<String> = sheets.iter().map(|sh| s.elem_name(&sh.day_night)).collect();
        for want in ["Day", "Night", "Dawn", "Dusk", "Evening", "Sunrise"] {
            assert!(dn.contains(want), "waktu {want} belum ada");
        }
        let ie: std::collections::BTreeSet<String> = sheets.iter().map(|sh| s.elem_name(&sh.int_ext)).collect();
        assert!(ie.contains("Int") && ie.contains("Ext") && ie.contains("Int/Ext"));
        // stripboard: banners, five days, an unscheduled scene after the last day, one scene in the reserve
        let board = s.contents.stripboard.values().find(|b| b.name == "Papan Utama").unwrap();
        let main = board.segments.iter().find(|g| !g.is_boneyard()).unwrap();
        assert_eq!(main.strips.iter().filter(|x| x.is_banner()).count(), 2);
        assert_eq!(main.strips.iter().filter(|x| x.is_day()).count(), 5);
        assert!(main.strips.last().unwrap().is_breakdown(), "scene belum terjadwal di akhir");
        assert_eq!(board.segments.iter().find(|g| g.is_boneyard()).unwrap().strips.len(), 1);
        assert_eq!(main.calendar.special_days.get("20261030").map(|v| v.as_str()), Some("travel"));
        // dates land on the days the real takes were shot (28 Oct = day 3)
        let info = compute_segment(main, &s.sheet_map());
        let sc29c = main.strips.iter().zip(&info).find(|(st, _)| s.sheet_map().get(st.sheet.as_str()).is_some_and(|sh| sh.scenes == "29C")).unwrap().1;
        assert_eq!(sc29c.date.map(fmt_ymd).as_deref(), Some("20261028"));
        // calendar events of every kind, red flags with exactly one clash
        let kinds: std::collections::BTreeSet<&str> = main.calendar.events.iter().map(|e| e.kind.as_str()).collect();
        for k in ["fitting", "rehearsal", "cameratest", "travel", "unavailable"] {
            assert!(kinds.contains(k), "agenda {k} belum ada");
        }
        assert_eq!(crate::reports::conflicts(&s, main).len(), 1);
        // takes: all three statuses, each linked to a scene that exists, real slates kept
        for st in ["YES", "NG", "CHOOSE"] {
            assert!(s.contents.takes.iter().any(|t| t.good == st), "status {st} belum ada");
        }
        for t in &s.contents.takes {
            assert!(sheets.iter().any(|sh| sh.scenes == t.scene), "take {} menunjuk scene {} yang tidak ada", t.slate, t.scene);
        }
        assert!(s.contents.takes.iter().any(|t| t.slate == "1483" && t.comments == "CG HILANG KAN GOPRO"));
        // production info complete
        let m = &s.contents.meta;
        for (k, v) in [("company", &m.company), ("producer", &m.producer), ("director", &m.director), ("dop", &m.dop), ("first_ad", &m.first_ad), ("second_ad", &m.second_ad), ("script_supervisor", &m.script_supervisor), ("art_director", &m.art_director), ("sound", &m.sound), ("hospital", &m.hospital), ("basecamp", &m.basecamp), ("weather", &m.weather), ("note", &m.note)] {
            assert!(!v.is_empty(), "info produksi {k} kosong");
        }
        // round-trips through the project file format
        let back: Schedule = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.breakdown().unwrap().sheets.len(), 16);
    }
}
