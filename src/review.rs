//! A strict, read-only preview of a single HongScript JSON export.
use crate::{model::*, project, sample};
use serde_json::Value;
use std::path::PathBuf;
use std::{collections::HashSet, fs, path::Path};

pub(crate) struct Review {
    pub(crate) source: Option<(PathBuf, Vec<u8>)>,
    raw: Value,
    pub(crate) project: Schedule,
    pub(crate) summary: Vec<String>,
    pub(crate) issues: Vec<String>,
}

// Inspect the source as JSON as well as Schedule. The legacy reader defaults missing
// fields and coerces types, so comparing only two Schedule objects can hide data loss.
fn differences(a: &Value, b: &Value, path: &str, issues: &mut Vec<String>) {
    match (a, b) {
        (Value::Object(a), Value::Object(b)) => {
            for (key, val) in a {
                let next = format!("{path}.{key}");
                if let Some(mapped) = b.get(key) {
                    differences(val, mapped, &next, issues)
                } else {
                    issues.push(format!("Tidak terpetakan · {next}"));
                }
            }
        }
        (Value::Array(a), Value::Array(b)) => {
            if a.len() != b.len() {
                issues.push(format!("Jumlah baris berubah · {path}"));
            }
            for (i, (x, y)) in a.iter().zip(b).enumerate() {
                differences(x, y, &format!("{path}[{}]", i + 1), issues);
            }
        }
        _ if a != b => issues.push(format!("Nilai berubah · {path}")),
        _ => {}
    }
}

pub(crate) fn episode(name: &str) -> &str {
    name.strip_prefix("Episode ").unwrap_or(name).trim()
}

fn inspect(s: &Schedule, issues: &mut Vec<String>) -> Vec<String> {
    let c = &s.contents;
    let mut ids = HashSet::new();
    let mut numbers = HashSet::new();
    let mut duplicates = 0;
    let mut failed = 0;
    let mut valid = 0;
    let mut links = 0;
    if s.kind != "schedule" || s.id.is_empty() || s.name.trim().is_empty() || c.breakdown.len() != 1
    {
        issues.push("Perlu nama, ID proyek dan tepat satu breakdown HongScript.".into());
    }
    for (id, b) in &c.breakdown {
        if b.id != *id || id.is_empty() {
            issues.push("ID breakdown tidak cocok.".into());
        }
        for (i, sh) in b.sheets.iter().enumerate() {
            let ep = s.elem_name(&sh.sequence);
            let key = format!("Baris {} · {} / {}", i + 1, ep, sh.scenes);
            let unique_id = ids.insert(&sh.id);
            let unique_no =
                numbers.insert((episode(&ep).to_lowercase(), sh.scenes.trim().to_lowercase()));
            if !unique_id || !unique_no {
                duplicates += 1;
                issues.push(format!("{key} · ID atau nomor ganda dalam episode"));
                continue;
            }
            let before = issues.len();
            if sh.id.trim().is_empty()
                || sh.scenes.trim().is_empty()
                || sh.eighths < 0
                || sh.est_hours < 0
                || !(0..60).contains(&sh.est_minutes)
            {
                issues.push(format!(
                    "{key} · ID, nomor, panjang atau estimasi tidak valid"
                ));
            }
            for el in Schedule::sheet_element_ids(sh) {
                links += 1;
                if !c.element.contains_key(&el) {
                    issues.push(format!("{key} · elemen hilang {el}"));
                }
            }
            if before == issues.len() {
                valid += 1
            } else {
                failed += 1
            }
        }
    }
    for (id, cat) in &c.category {
        if id.is_empty() || cat.id != *id {
            issues.push(format!("ID kategori tidak cocok · {id}"));
        }
    }
    for (id, e) in &c.element {
        if id.is_empty() || e.id != *id || !c.category.contains_key(&e.category_id) {
            issues.push(format!("ID atau kategori elemen putus · {}", e.name));
        }
    }
    for rule in c.rules.values() {
        if !c.element.contains_key(&rule.int_ext) || !c.element.contains_key(&rule.day_night) {
            issues.push(format!("Aturan warna tanpa elemen · {}", rule.id));
        }
    }
    for f in c.redflag.values() {
        if !c.element.contains_key(&f.element_id) {
            issues.push(format!("Ketersediaan tanpa elemen · {}", f.id));
        }
    }
    let mut strips = 0;
    let mut days = 0;
    for (id, board) in &c.stripboard {
        if board.id != *id || id.is_empty() {
            issues.push(format!("ID papan tidak cocok · {}", board.name));
        }
        let mut seen = HashSet::new();
        for seg in &board.segments {
            for ev in &seg.calendar.events {
                if ev.elements.iter().any(|id| !c.element.contains_key(id)) {
                    issues.push(format!("Agenda tanpa elemen · {}", ev.note));
                }
            }
            for st in &seg.strips {
                strips += 1;
                days += usize::from(st.is_day());
                if st.id.is_empty()
                    || !seen.insert(&st.id)
                    || (st.is_breakdown() && !ids.contains(&st.sheet))
                {
                    issues.push(format!(
                        "Strip ganda atau scene hilang · {} / {}",
                        board.name, st.id
                    ));
                }
            }
        }
    }
    for t in &c.takes {
        if !t.scene.is_empty()
            && !numbers.contains(&(
                episode(&t.episode).to_lowercase(),
                t.scene.trim().to_lowercase(),
            ))
        {
            issues.push(format!(
                "Take tanpa scene · {} / {} / {}",
                t.episode, t.scene, t.file_name
            ));
        }
    }
    vec![
        format!(
            "{} scene    ·    {valid} valid    ·    {duplicates} duplikat    ·    {failed} gagal",
            valid + duplicates + failed
        ),
        format!(
            "{} kategori    ·    {} elemen    ·    {links} tautan scene",
            c.category.len(),
            c.element.len()
        ),
        format!(
            "{} papan    ·    {strips} strip    ·    {days} batas hari    ·    {} take",
            c.stripboard.len(),
            c.takes.len()
        ),
    ]
}

impl Review {
    pub(crate) fn read(path: Option<PathBuf>) -> Result<Self, String> {
        let bytes = match &path {
            Some(p) => fs::read(p).map_err(|e| format!("Gagal membaca sumber. {e}"))?,
            None => serde_json::to_vec(&sample::zona_merah()).map_err(|e| e.to_string())?,
        };
        Self::parse(bytes, path)
    }

    pub(crate) fn parse(bytes: Vec<u8>, path: Option<PathBuf>) -> Result<Self, String> {
        let raw: Value = serde_json::from_slice(&bytes).map_err(|e| format!("JSON rusak. {e}"))?;
        let mut project: Schedule =
            serde_json::from_slice(&bytes).map_err(|e| format!("Berkas tidak sesuai. {e}"))?;
        if project.schema_version != schema_version() {
            return Err("Versi skema belum didukung.".into());
        }
        let mut issues = vec![];
        for key in ["breakdown", "category", "element", "stripboard", "takes"] {
            if raw["contents"].get(key).is_none() {
                issues.push(format!("Data tidak tersedia · {key}"));
            }
        }
        let summary = inspect(&project, &mut issues);
        project.normalize();
        let mapped = serde_json::to_value(&project).map_err(|e| e.to_string())?;
        differences(&raw, &mapped, "proyek", &mut issues);
        let source = path.map(|p| (p, bytes));
        Ok(Self {
            source,
            raw,
            project,
            summary,
            issues,
        })
    }

    pub(crate) fn write(&self, dest: &Path) -> Result<(), String> {
        if !self.issues.is_empty() {
            return Err("Periksa selisih sebelum membuat salinan.".into());
        }
        if let Some((p, bytes)) = &self.source {
            if fs::read(p).as_ref().ok() != Some(bytes) {
                return Err("Sumber berubah. Buka ulang pratinjau.".into());
            }
        }
        let mut copy = self.project.clone();
        copy.import_report = Some(ImportReport {
            source_id: copy.id.clone(),
            source_name: copy.name.clone(),
            summary: self.summary.clone(),
        });
        // Preserve source IDs, order and optional computed fields verbatim on import.
        let data = serde_json::to_vec_pretty(&copy).map_err(|e| e.to_string())?;
        let roundtrip: Schedule = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
        let mut issues = vec![];
        let mut mapped = serde_json::to_value(&roundtrip).map_err(|e| e.to_string())?;
        // Only compare project data. The import report describes this particular copy.
        if let Some(previous) = self.raw.get("importReport") {
            mapped["importReport"] = previous.clone();
        }
        differences(&self.raw, &mapped, "salinan", &mut issues);
        if !issues.is_empty() {
            return Err(issues.join(", "));
        }
        project::publish(dest, &data, true).map_err(|e| {
            if e.kind() == std::io::ErrorKind::AlreadyExists {
                "Nama sudah dipakai. Pilih nama salinan baru.".into()
            } else {
                format!("Gagal membuat salinan. {e}")
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::load_project as load_file;
    #[test]
    fn lane_crew_and_banner_survive_save_backup_and_reopen() {
        let dir = std::env::temp_dir().join(new_id());
        fs::create_dir(&dir).unwrap();
        let file = dir.join("project.json");
        let sample = sample::zona_merah();
        project::save(&file, &sample, true).unwrap();
        let mut source = serde_json::to_value(&sample).unwrap();
        let board = sample.contents.stripboard.keys().next().unwrap();
        let lane = serde_json::json!({
            "laneId": "unit-2", "title": "Unit 2", "type": "normal",
            "crewState": {"settings": {}, "archives": [], "metaDays": {"1":{"note":"Drone"}}},
            "calendar": {"prodStart":"20261026","daysOff":96,"specialDays":{},"events":[
                {"id":"brief", "type":"meeting", "startDate":"20261026","endDate":"20261026",
                 "note":"Rapat", "eventName":"", "color":"", "elements":[], "divisions":["Kamera"]}
            ]},
            "strips": [
                {"id":"move","type":"banner","text":"Pindah","bannerKind":"schedule","duration":30},
                {"id":"unit","type":"banner","text":"Tim","bannerKind":"unit","duration":0}
            ]
        });
        let segments = &mut source["contents"]["stripboard"][board]["segments"];
        segments.as_array_mut().unwrap().push(lane.clone());
        let review = Review::parse(serde_json::to_vec(&source).unwrap(), None).unwrap();
        assert!(review.issues.is_empty(), "{:?}", review.issues);
        project::save(&file, &review.project, false).unwrap();
        let reopened = load_file(&file).unwrap();
        project::save(&file, &reopened, false).unwrap();
        for path in [file.clone(), project::companion(&file, "bak")] {
            let saved = Review::read(Some(path)).unwrap();
            assert!(saved.issues.is_empty(), "{:?}", saved.issues);
            let value = serde_json::to_value(saved.project).unwrap();
            let last = value["contents"]["stripboard"][board]["segments"]
                .as_array().unwrap().last().unwrap();
            for key in ["laneId", "title", "crewState", "calendar", "strips"] {
                assert_eq!(last[key], lane[key]);
            }
        }
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn m1_review_episodes_reimport_and_mismatches() {
        let dir = std::env::temp_dir().join(new_id());
        fs::create_dir(&dir).unwrap();
        let src = dir.join("sumber.json");
        let dst = dir.join("hasil.json");
        let mut s = sample::zona_merah();
        let sample = s
            .breakdown()
            .unwrap()
            .sheets
            .iter()
            .find(|sh| sh.scenes == "29B")
            .unwrap()
            .clone();
        for n in ["003", "3A", "3"] {
            s.add_sheet(Sheet {
                id: new_id(),
                scenes: n.into(),
                ..sample.clone()
            });
        }
        let original = serde_json::to_vec(&s).unwrap();
        fs::write(&src, &original).unwrap();
        let mut review = Review::read(Some(src.clone())).unwrap();
        assert!(review.issues.is_empty(), "{:?}", review.issues);
        assert!(review.write(&src).is_err());
        review.write(&dst).unwrap();
        assert!(review.write(&dst).is_err());
        let back = load_file(&dst).unwrap();
        assert_eq!(back.import_report.as_ref().unwrap().source_id, s.id);
        assert_eq!(
            s.breakdown().unwrap().sheets,
            back.breakdown().unwrap().sheets
        );
        assert_eq!(
            back.breakdown()
                .unwrap()
                .sheets
                .iter()
                .filter(|sh| sh.scenes == "3")
                .count(),
            2
        );
        assert_eq!(original, fs::read(&src).unwrap());
        let mut altered = s.clone();
        let sheets = &mut altered.breakdown_mut().sheets;
        let (left, right) = sheets.split_at_mut(1);
        std::mem::swap(&mut left[0].elements, &mut right[0].elements);
        let mut issues = vec![];
        differences(
            &serde_json::to_value(&s).unwrap(),
            &serde_json::to_value(&altered).unwrap(),
            "proyek",
            &mut issues,
        );
        assert!(issues.iter().any(|i| i.contains(".elements.")));
        review.project = altered;
        assert!(review.write(&dir.join("damaged.json")).is_err());
        review.project = s.clone();
        let mut broken = serde_json::to_value(&s).unwrap();
        broken["foo"] = 1.into();
        let sh = broken["contents"]["breakdown"]
            .as_object_mut()
            .unwrap()
            .values_mut()
            .next()
            .unwrap()
            .get_mut("sheets")
            .unwrap();
        sh[0]["elements"]["missing"] = true.into();
        sh[2] = sh[1].clone();
        fs::write(&src, broken.to_string()).unwrap();
        let bad = Review::read(Some(src.clone())).unwrap();
        for key in ["ganda", "elemen hilang", "foo"] {
            assert!(bad.issues.iter().any(|i| i.contains(key)));
        }
        let new_dest = dir.join("test.json");
        assert!(bad.write(&new_dest).is_err());
        assert!(review.write(&new_dest).is_err());
        assert!(!new_dest.exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
