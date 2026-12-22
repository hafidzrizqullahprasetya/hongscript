//! Uji regresi inti Rust untuk jadwal, kalender, dan continuity Zona Merah.
use crate::model::{day_status, fmt_ymd, parse_ymd};
use crate::{pdf, sample};

#[test]
fn m0_zona_calendar_calls_and_continuity() {
    let project = sample::zona_merah();
    let board = project
        .contents
        .stripboard
        .values()
        .find(|b| b.name == "Papan Utama")
        .unwrap();
    let seg = board.segments.iter().find(|s| !s.is_boneyard()).unwrap();
    let meta = &project.contents.meta;
    let days = pdf::plan_days(&project, seg, meta.crew_call_minutes());
    let day = days.iter().find(|d| d.shoot_day == 3).unwrap();
    assert_eq!(fmt_ymd(day.date.unwrap()), "20261028");
    let target = parse_ymd("20261030").unwrap();
    assert_eq!(day_status(&seg.calendar, target).as_deref(), Some("travel"));
    assert!(days.iter().all(|d| d.date != Some(target)));
    let cast = day
        .cast
        .iter()
        .find(|c| c.character == "NING NAROK")
        .unwrap();
    let artist = meta
        .contacts
        .iter()
        .find(|c| c.role == "Prostetik")
        .unwrap();
    let reference = artist.call_at(day.crew_call);
    let block = cast.on_set - 15;
    assert!(meta.day(3).note.contains("mulai 13.00 di basecamp"));
    assert_eq!((reference, cast.on_set, block), (780, 1035, 1020));
    let scene = |ep: &str, no: &str| {
        project
            .breakdown()
            .unwrap()
            .sheets
            .iter()
            .find(|s| project.elem_name(&s.sequence) == ep && s.scenes == no)
            .unwrap()
    };
    let fx = scene("Episode 4", "29B");
    assert!(
        fx.elements
            .iter()
            .any(|(id, on)| *on && project.elem_name(id).contains("prostetik mayit (3 jam)"))
    );
    assert!(fx.comments.contains("sebelum 17.00"));
    assert_eq!(cast.call, 960);
    assert_eq!(cast.call + 180 - block, 120);
    assert_eq!(block - (reference + 180), 60);

    let first = scene("Episode 4", "31");
    let next = scene("Episode 5", "3");
    let vehicle = project
        .contents
        .element
        .values()
        .find(|e| e.name == "Pick-up L300 (picture car)")
        .unwrap();
    assert_eq!(first.elements.get(&vehicle.id), Some(&true));
    assert_eq!(next.elements.get(&vehicle.id), Some(&true));
    assert!(first.comments.contains("Kaca depan retak sejak scene ini"));
    assert!(next.comments.contains("Lanjutan Sc.31: kaca depan retak"));
    assert!(!next.comments.contains("miring"));

    let doc = pdf::breakdown(
        &project,
        pdf::BreakdownOptions {
            selected: Some(&fx.id),
            ..Default::default()
        },
    )
    .finish();
    assert!(doc.starts_with(b"%PDF-"));
}
