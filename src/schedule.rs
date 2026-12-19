//! Legacy schedule used by the native editor and M0 parity tests.
use crate::model::*;
pub enum CallRow {
    Note {
        start: i64,
        end: i64,
        text: String,
    },
    Scene {
        start: i64,
        end: i64,
        scene: String,
        synopsis: String,
        cast: String,
        set: String,
        dn: String,
        pages: String,
        notes: String,
        ie: String,
        dn_full: String,
        location: String,
        sheet_id: String,
    },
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
            groups.push((
                inf.shoot_day.unwrap_or(groups.len() as i64 + 1),
                inf.date,
                std::mem::take(&mut cur),
            ));
        }
    }
    let cast_cat = s
        .category_by_code("castMember")
        .map(|c| c.id.clone())
        .unwrap_or_default();
    let cast_of = |sh: &Sheet| -> Vec<String> {
        sh.elements
            .keys()
            .filter(|id| {
                s.contents
                    .element
                    .get(*id)
                    .map(|e| e.category_id == cast_cat)
                    .unwrap_or(false)
            })
            .cloned()
            .collect()
    };
    let day_cast: Vec<std::collections::BTreeSet<String>> = groups
        .iter()
        .map(|g| g.2.iter().flat_map(|sh| cast_of(sh)).collect())
        .collect();
    let total_days = groups.len();
    let mut out = Vec::new();
    for (di, (shoot_day, date, sheets)) in groups.iter().enumerate() {
        // a day may have its own crew call (night shoots); the argument is the production-wide one
        let crew_call = s
            .contents
            .meta
            .days
            .get(&shoot_day.to_string())
            .and_then(|d| parse_hm(&d.crew_call))
            .unwrap_or(crew_call);
        let mut rows = Vec::new();
        let mut t = crew_call;
        let first_sc = sheets
            .first()
            .map(|sh| sh.scenes.clone())
            .unwrap_or_default();
        rows.push(CallRow::Note {
            start: t,
            end: t + 60,
            text: format!("PERSIAPAN SCENE {}", first_sc),
        });
        t += 60;
        let roll = t;
        let (mut lunch, mut dinner): (Option<i64>, Option<i64>) = (None, None);
        let mut last_set = sheets
            .first()
            .map(|sh| s.elem_name(&sh.set))
            .unwrap_or_default();
        let mut first_on_set: std::collections::BTreeMap<String, i64> =
            std::collections::BTreeMap::new();
        let mut locations: Vec<String> = Vec::new();
        let meal_name = |at: i64| {
            let h = at.rem_euclid(24 * 60) / 60;
            if (11..15).contains(&h) {
                "ISHOMA (ISTIRAHAT, SHOLAT, MAKAN)"
            } else if (17..22).contains(&h) {
                "MAKAN MALAM"
            } else {
                "ISTIRAHAT MAKAN"
            }
        };
        for (i, sh) in sheets.iter().enumerate() {
            let set = s.elem_name(&sh.set);
            let loc = if sh.location.is_empty() {
                set.clone()
            } else {
                s.elem_name(&sh.location)
            };
            if !locations.contains(&loc) {
                locations.push(loc.clone());
            }
            if i > 0 && set != last_set {
                rows.push(CallRow::Note {
                    start: t,
                    end: t + 30,
                    text: format!(
                        "PINDAH & SET UP: {} (SC. {})",
                        set.to_uppercase(),
                        sh.scenes
                    ),
                });
                t += 30;
            }
            let dur = sh.est_minutes_total().max(15);
            // a meal before the 6-hour mark from crew call, a second one 6 hours after the first
            if lunch.is_none() && t - crew_call >= 3 * 60 && t + dur - crew_call > 6 * 60 {
                rows.push(CallRow::Note {
                    start: t,
                    end: t + 60,
                    text: meal_name(t).into(),
                });
                lunch = Some(t);
                t += 60;
            } else if let (Some(l), None) = (lunch, dinner) {
                if t + dur - (l + 60) > 6 * 60 {
                    rows.push(CallRow::Note {
                        start: t,
                        end: t + 30,
                        text: meal_name(t).into(),
                    });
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
                dn: dn_full
                    .chars()
                    .next()
                    .map(|c| c.to_string())
                    .unwrap_or_default(),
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
                    actor: e
                        .properties
                        .get("actor")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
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
