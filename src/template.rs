//! HongScript's own starting documents. Nothing here is taken from Final Draft's
//! templates: the element measurements are the common screenplay standard and
//! the word lists, revision names, tag categories and sample text are our own.

use crate::model::{self, color_to_fd, default_specs, Document, Para};
use crate::xml::{self, Element, Node, XmlDocument};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Film,
    Sinetron,
    Blank,
}

fn list(name: &str, item: &str, values: &[&str], sep: Option<&str>) -> Element {
    let mut e = Element::new(name);
    if let Some(s) = sep {
        e.set_attr("Separator", s);
    }
    for v in values {
        let mut c = Element::new(item);
        c.set_text(v);
        e.children.push(Node::Element(c));
    }
    e
}

pub const TIMES: &[&str] = &[
    "PAGI", "SIANG", "SORE", "MALAM", "SUBUH", "SENJA", "DINI HARI", "KEMUDIAN", "BERSAMAAN", "LANJUTAN", "DAY", "NIGHT", "MORNING", "EVENING", "CONTINUOUS", "LATER",
];
pub const INTROS: &[&str] = &["INT", "EXT", "INT/EXT"];
pub const TRANSITIONS: &[&str] = &[
    "CUT TO:", "FADE IN:", "FADE OUT.", "DISSOLVE TO:", "SMASH CUT TO:", "MATCH CUT TO:", "JUMP CUT TO:", "FADE TO BLACK.", "INTERCUT:", "POTONG KE:", "KEMBALI KE:",
];
pub const EXTENSIONS: &[&str] = &["(V.O.)", "(O.S.)", "(CONT'D)", "(LANJ.)", "(SUARA)", "(TELEPON)", "(TEKS)"];

/// Revision colours in the usual production order (white pages first).
pub const REVISIONS: &[(&str, [u8; 3])] = &[
    ("Revisi Biru", [198, 225, 250]),
    ("Revisi Merah Muda", [250, 205, 215]),
    ("Revisi Kuning", [252, 248, 170]),
    ("Revisi Hijau", [205, 245, 205]),
    ("Revisi Emas", [245, 205, 90]),
    ("Revisi Krem", [248, 232, 170]),
    ("Revisi Salem", [245, 180, 150]),
    ("Revisi Ceri", [245, 165, 180]),
    ("Revisi Cokelat Muda", [240, 225, 190]),
    ("Revisi Putih ke-2", [255, 255, 255]),
];

/// Production breakdown categories (our own list and colours).
pub const TAG_CATEGORIES: &[(&str, [u8; 3])] = &[
    ("Pemeran", [214, 48, 49]),
    ("Figuran", [225, 112, 85]),
    ("Stunt", [253, 121, 168]),
    ("Kendaraan", [9, 132, 227]),
    ("Properti", [108, 92, 231]),
    ("Efek Khusus", [0, 184, 148]),
    ("Kostum", [232, 67, 147]),
    ("Tata Rias & Rambut", [250, 177, 160]),
    ("Hewan", [139, 94, 60]),
    ("Musik", [0, 206, 201]),
    ("Suara", [116, 185, 255]),
    ("Set Dressing", [162, 155, 254]),
    ("Efek Visual (VFX)", [85, 239, 196]),
    ("Kamera & Alat Khusus", [99, 110, 114]),
    ("Lokasi", [253, 203, 110]),
    ("Catatan", [178, 190, 195]),
];

pub fn new_document(kind: Kind, sample: bool) -> Document {
    let mut root = Element::with_attrs("FinalDraft", &[("DocumentType", "Script"), ("Template", "No"), ("Version", "6")]);
    let paras: Vec<Para> = match (kind, sample) {
        (_, true) => sample_paras(),
        (Kind::Blank, false) => vec![Para::new("General", "")],
        _ => vec![Para::new("Scene Heading", "")],
    };
    let mut content = Element::new("Content");
    for p in &paras {
        content.children.push(Node::Element(model::para_to_xml(p)));
    }
    root.children.push(Node::Element(content));

    let mut hf = Element::with_attrs("HeaderAndFooter", &[("FooterFirstPage", "Yes"), ("FooterVisible", "No"), ("HeaderFirstPage", "No"), ("HeaderVisible", "Yes"), ("StartingPage", "1")]);
    let mut header = Element::new("Header");
    let mut hp = Element::with_attrs(
        "Paragraph",
        &[("Alignment", "Right"), ("FirstIndent", "0.00"), ("Leading", "Regular"), ("LeftIndent", "1.25"), ("RightIndent", "-1.00"), ("SpaceBefore", "0"), ("Spacing", "1"), ("StartsNewPage", "No")],
    );
    hp.children.push(Node::Element(Element::with_attrs("DynamicLabel", &[("Font", model::FONT_NAME), ("Size", "12"), ("Style", ""), ("Type", "Page #")])));
    let mut dot = Element::with_attrs("Text", &[("Font", model::FONT_NAME), ("Size", "12"), ("Style", "")]);
    dot.set_text(".");
    hp.children.push(Node::Element(dot));
    header.children.push(Node::Element(hp));
    hf.children.push(Node::Element(header));
    hf.children.push(Node::Element(Element::new("Footer")));
    root.children.push(Node::Element(hf));

    let mut pl = Element::with_attrs(
        "PageLayout",
        &[("BottomMargin", "72"), ("BreakDialogueAndActionAtSentences", "Yes"), ("DocumentLeading", "Normal"), ("FooterMargin", "36"), ("HeaderMargin", "36"), ("TopMargin", "72"), ("UsesSmartQuotes", "Yes")],
    );
    pl.children.push(Node::Element(Element::with_attrs("PageSize", &[("Height", "11.00"), ("Width", "8.50")])));
    root.children.push(Node::Element(pl));

    let doc_tmp = XmlDocument { declaration: String::new(), root: Element::new("x") };
    let _ = doc_tmp;
    let mut specs = default_specs();
    if kind == Kind::Sinetron {
        // Sinetron / FTV scripts: acts start on a new page and scene headings are underlined
        for s in specs.iter_mut() {
            if s.name == "Scene Heading" {
                s.style.underline = true;
            }
        }
    }
    let mut tmp = Document::from_fdx(&xml::serialize(&XmlDocument { declaration: decl(), root: root.clone() })).expect("template");
    tmp.specs = specs;
    tmp.write_specs();
    root = tmp.xml.root.clone();

    let mut st = Element::new("SmartType");
    st.children.push(Node::Element(Element::new("Characters")));
    st.children.push(Node::Element(list("Extensions", "Extension", EXTENSIONS, None)));
    st.children.push(Node::Element(list("SceneIntros", "SceneIntro", INTROS, Some(". "))));
    st.children.push(Node::Element(Element::new("Locations")));
    st.children.push(Node::Element(list("TimesOfDay", "TimeOfDay", TIMES, Some(" - "))));
    st.children.push(Node::Element(list("Transitions", "Transition", TRANSITIONS, None)));
    root.children.push(Node::Element(st));

    let mut mc = Element::new("MoresAndContinueds");
    mc.children.push(Node::Element(Element::with_attrs("FontSpec", &[("AdornmentStyle", "0"), ("Font", model::FONT_NAME), ("RevisionID", "0"), ("Size", "12"), ("Style", "")])));
    mc.children.push(Node::Element(Element::with_attrs(
        "DialogueBreaks",
        &[("AutomaticCharacterContinueds", "Yes"), ("BottomOfPage", "Yes"), ("DialogueBottom", "(MORE)"), ("DialogueTop", "(CONT'D)"), ("TopOfNext", "Yes")],
    )));
    mc.children.push(Node::Element(Element::with_attrs(
        "SceneBreaks",
        &[("ContinuedNumber", "No"), ("SceneBottom", "(CONTINUED)"), ("SceneBottomOfPage", "No"), ("SceneTop", "CONTINUED:"), ("SceneTopOfNext", "No")],
    )));
    root.children.push(Node::Element(mc));

    let mut rev = Element::with_attrs("Revisions", &[("ActiveSet", "1"), ("Location", "7.75"), ("RevisionMode", "No"), ("RevisionsShown", "Active"), ("ShowPageColor", "No")]);
    for (i, (name, c)) in REVISIONS.iter().enumerate() {
        rev.children.push(Node::Element(Element::with_attrs(
            "Revision",
            &[("FullRevision", "No"), ("ID", &(i + 1).to_string()), ("Mark", "*"), ("Name", name), ("PageColor", &color_to_fd(*c)), ("Style", "")],
        )));
    }
    root.children.push(Node::Element(rev));

    let mut sn = Element::with_attrs("SceneNumberOptions", &[("LeftLocation", "0.75"), ("NumberScheme", "1A"), ("RightLocation", "7.38"), ("ShowNumbersOnLeft", "Yes"), ("ShowNumbersOnRight", "Yes")]);
    sn.children.push(Node::Element(Element::with_attrs("FontSpec", &[("AdornmentStyle", "0"), ("Font", model::FONT_NAME), ("RevisionID", "0"), ("Size", "12"), ("Style", "")])));
    root.children.push(Node::Element(sn));

    let mut td = Element::new("TagData");
    let mut cats = Element::new("TagCategories");
    for (i, (name, c)) in TAG_CATEGORIES.iter().enumerate() {
        cats.children.push(Node::Element(Element::with_attrs(
            "TagCategory",
            &[("Color", &color_to_fd(*c)), ("Id", &model::new_id()), ("Name", name), ("Number", &(i + 1).to_string()), ("Style", "Bold")],
        )));
    }
    td.children.push(Node::Element(cats));
    td.children.push(Node::Element(Element::new("TagDefinitions")));
    root.children.push(Node::Element(td));

    let mut tp = Element::new("TitlePage");
    let mut tpc = Element::new("Content");
    for p in title_paras(if sample { "SENJA DI PELABUHAN" } else { "JUDUL NASKAH" }, if sample { "Nama Penulis" } else { "Nama Penulis" }) {
        tpc.children.push(Node::Element(model::para_to_xml(&p)));
    }
    tp.children.push(Node::Element(tpc));
    root.children.push(Node::Element(tp));

    let mut tl = Element::new("TargetScriptLength");
    tl.set_text(if kind == Kind::Sinetron { "60" } else { "120" });
    root.children.push(Node::Element(tl));
    root.children.push(Node::Element(Element::new("ScriptNotes")));
    root.children.push(Node::Element(Element::new("ListItems")));

    let mut doc = Document::from_fdx(&xml::serialize(&XmlDocument { declaration: decl(), root })).expect("template parses");
    if sample {
        sample_extras(&mut doc);
    }
    doc
}

fn decl() -> String {
    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\" ?>".into()
}

pub fn title_paras(title: &str, author: &str) -> Vec<Para> {
    let mk = |text: &str, align: &str| {
        let mut p = Para::new("General", text);
        p.attrs = vec![
            ("Alignment".into(), align.into()),
            ("FirstIndent".into(), "0.00".into()),
            ("Leading".into(), "Regular".into()),
            ("LeftIndent".into(), "1.00".into()),
            ("RightIndent".into(), "7.50".into()),
            ("SpaceBefore".into(), "0".into()),
            ("Spacing".into(), "1".into()),
            ("StartsNewPage".into(), "No".into()),
        ];
        p
    };
    let mut v = Vec::new();
    for _ in 0..18 {
        v.push(mk("", "Left"));
    }
    let mut t = mk(title, "Center");
    if let Some(r) = t.runs.first_mut() {
        r.set_attr("Style", "Underline+AllCaps");
    }
    v.push(t);
    v.push(mk("", "Center"));
    v.push(mk("", "Center"));
    v.push(mk("ditulis oleh", "Center"));
    v.push(mk("", "Center"));
    v.push(mk(author, "Center"));
    for _ in 0..24 {
        v.push(mk("", "Left"));
    }
    v.push(mk("Alamat / Email", "Left"));
    v.push(mk("Nomor Telepon", "Left"));
    v
}

fn sample_paras() -> Vec<Para> {
    let s = |k: &str, t: &str| Para::new(k, t);
    let mut v = vec![
        s("Transition", "FADE IN:"),
        s("Scene Heading", "EXT. PELABUHAN SUNDA KELAPA - SENJA"),
        s("Action", "Kapal-kapal kayu bersandar berjajar. Langit jingga memantul di air yang tenang. Para kuli angkut menurunkan karung terakhir hari itu."),
        s("Action", "RANI (28), juru kamera dengan tas ransel penuh lensa, berlari kecil menyusuri dermaga sambil memeriksa ponselnya."),
        s("Character", "RANI"),
        s("Parenthetical", "(terengah)"),
        s("Dialogue", "Pak Darto! Tunggu sebentar, Pak!"),
        s("Action", "PAK DARTO (60), nakhoda tua berkulit legam, menoleh dari atas geladak. Ia tersenyum lebar."),
        s("Character", "PAK DARTO"),
        s("Dialogue", "Telat lima menit lagi, kapalku sudah di tengah laut, Nak."),
        s("Character", "RANI"),
        s("Dialogue", "Saya cuma butuh satu adegan matahari tenggelam dari atas kapal. Satu saja. Sutradara sudah menunggu gambarnya sejak kemarin."),
        s("Action", "Pak Darto mengulurkan tangan. Rani meraihnya dan melompat ke geladak."),
        s("Transition", "CUT TO:"),
        s("Scene Heading", "INT. KABIN KAPAL - MALAM"),
        s("Action", "Lampu minyak bergoyang pelan. Rani memutar ulang rekaman di layar kameranya. Wajahnya berseri."),
        s("Character", "RANI"),
        s("Dialogue", "Lihat, Pak. Warnanya sempurna."),
        s("Character", "PAK DARTO"),
        s("Dialogue", "Laut ini tidak pernah sama dua kali. Besok kau harus datang lagi."),
    ];
    v[2].runs = vec![model::Run::plain("Kapal-kapal kayu bersandar berjajar. Langit jingga memantul di air yang tenang. Para kuli angkut menurunkan karung terakhir hari itu.")];
    v
}

fn sample_extras(doc: &mut Document) {
    // scene titles and summaries for the index cards
    let scenes = doc.scenes();
    if let Some(&h) = scenes.first() {
        doc.paras[h].scene_props_mut().set_attr("Title", "Mengejar kapal");
        doc.paras[h].set_scene_summary("Rani nyaris tertinggal kapal Pak Darto.");
    }
    if let Some(&h) = scenes.get(1) {
        doc.paras[h].scene_props_mut().set_attr("Title", "Gambar yang sempurna");
        doc.paras[h].set_scene_summary("Rani mendapat gambar senja yang ia cari.");
    }
    doc.remember_smart_words();
    let mut beat = Element::with_attrs("ListItem", &[("Id", &model::new_id()), ("Title", "Rani butuh gambar senja"), ("Type", "Beat")]);
    let mut c = Element::new("Content");
    model::set_rich_text(&mut c, "Tujuan tokoh utama jelas sejak awal.", "Arial");
    beat.children.push(Node::Element(c));
    doc.beats.push(model::Beat { el: beat, pos: [40.0, 40.0], size: [240.0, 100.0], item: None });
    let mut beat2 = Element::with_attrs("ListItem", &[("Color", &color_to_fd([252, 230, 160])), ("Id", &model::new_id()), ("Title", "Bertemu Pak Darto"), ("Type", "Beat")]);
    let mut c2 = Element::new("Content");
    model::set_rich_text(&mut c2, "Mentor yang keras tapi hangat.", "Arial");
    beat2.children.push(Node::Element(c2));
    doc.beats.push(model::Beat { el: beat2, pos: [320.0, 40.0], size: [240.0, 100.0], item: None });
}
