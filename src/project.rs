//! Versioned local project files. Stage writes in the destination directory.
use crate::model::*;
use std::{collections::HashMap, path::PathBuf};
use std::{
    fs,
    io::{self, Write},
    path::Path,
};

pub(crate) fn encode(s: &Schedule) -> io::Result<Vec<u8>> {
    let mut out = s.clone();
    // store computed dates like the original files do
    let sheets_owned: Vec<Sheet> = out
        .breakdown()
        .map(|b| b.sheets.clone())
        .unwrap_or_default();
    let sheets: HashMap<&str, &Sheet> = sheets_owned.iter().map(|s| (s.id.as_str(), s)).collect();
    for b in out.contents.stripboard.values_mut() {
        for seg in &mut b.segments {
            let info = compute_segment(seg, &sheets);
            for (st, inf) in seg.strips.iter_mut().zip(info) {
                st.date = inf.date.map(fmt_ymd);
                st.shoot_day = inf.shoot_day;
            }
        }
    }

    Ok(serde_json::to_vec_pretty(&out)?)
}

// A link publishes a complete, closed file only if the new name is still free.
// For an existing project rename replaces the previous file atomically.
pub(crate) fn publish(path: &Path, bytes: &[u8], fresh: bool) -> io::Result<()> {
    let temp = path.with_file_name(format!(".hongscript-{}.tmp", new_id()));
    let mut opts = fs::OpenOptions::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    let mut file = opts.write(true).create_new(true).open(&temp)?;
    let result = (|| {
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        if fresh {
            fs::hard_link(&temp, path)
        } else {
            fs::rename(&temp, path)
        }
    })();
    let _ = fs::remove_file(&temp);
    result?;
    #[cfg(unix)]
    fs::File::open(
        path.parent()
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or(Path::new(".")),
    )?
    .sync_all()?;
    Ok(())
}

pub(crate) fn save(path: &Path, s: &Schedule, fresh: bool) -> io::Result<()> {
    let bytes = encode(s)?;
    if !fresh {
        let original = fs::read(path)?;
        check_owner(&original, &s.id)?;
        sidecar(path, "bak", &original, &s.id)?;
    }
    publish(path, &bytes, fresh).map_err(|e| {
        if e.kind() == io::ErrorKind::AlreadyExists {
            io::Error::new(
                e.kind(),
                "Nama sudah dipakai. Pilih nama baru agar sumber tetap utuh.",
            )
        } else {
            e
        }
    })
}

pub(crate) fn companion(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(format!(".{suffix}"));
    PathBuf::from(name)
}

pub(crate) fn check_owner(data: &[u8], id: &str) -> io::Result<()> {
    let old: Schedule = serde_json::from_slice(data)?;
    if old.schema_version != schema_version() || old.id != id || old.contents.breakdown.is_empty() {
        return Err(io::Error::other(
            "Proyek di disk berbeda atau rusak. Simpan dengan nama baru.",
        ));
    }
    Ok(())
}
pub(crate) fn sidecar(path: &Path, kind: &str, data: &[u8], id: &str) -> io::Result<()> {
    let dest = companion(path, kind);
    let fresh = !dest.try_exists()?;
    if !fresh {
        check_owner(&fs::read(&dest)?, id)?;
    }
    publish(&dest, data, fresh)
}

pub(crate) fn recovery_file(p: &Path) -> bool {
    p.extension().is_some_and(|e| e == "draft" || e == "bak")
}

#[cfg(test)]
mod tests {
    use super::load_project as load_file;
    use super::*;
    use crate::sample;
    #[test]
    fn m1_copy_roundtrip_keeps_ids_and_rejects_overwrite() {
        let dir = std::env::temp_dir().join(new_id());
        fs::create_dir(&dir).unwrap();
        let src = dir.join("source.json");
        let dest = dir.join("copy.json");
        let mut legacy = serde_json::to_value(sample::zona_merah()).unwrap();
        legacy.as_object_mut().unwrap().remove("schemaVersion");
        let original = serde_json::to_vec(&legacy).unwrap();
        fs::write(&src, &original).unwrap();
        let mut s = load_file(&src).unwrap();
        assert!(save(&src, &s, true).is_err());
        save(&dest, &s, true).unwrap();
        let id = s.breakdown().unwrap().sheets[0].id.clone();
        s.sheet_mut(&id).unwrap().synopsis = "Revisi offline".into();
        save(&dest, &s, false).unwrap();
        let back = load_file(&dest).unwrap();
        assert_eq!(back.id, s.id);
        assert_eq!(back.sheet(&id).unwrap().synopsis, "Revisi offline");
        assert_eq!(encode(&back).unwrap(), encode(&s).unwrap());
        assert_eq!(fs::read(&src).unwrap(), original);
        legacy["schemaVersion"] = 999.into();
        fs::write(&src, legacy.to_string()).unwrap();
        assert!(load_file(&src).is_err());
        fs::remove_dir_all(dir).unwrap();
    }
}

pub(crate) fn load_project(p: &Path) -> Result<Schedule, String> {
    decode(p, &fs::read_to_string(p).map_err(|e| e.to_string())?)
}
pub(crate) fn decode(p: &Path, text: &str) -> Result<Schedule, String> {
    let mut s: Schedule =
        serde_json::from_str(text).map_err(|e| format!("Bukan file proyek HongScript ({e})"))?;
    if s.schema_version != schema_version() {
        return Err(format!("Versi skema {} belum didukung.", s.schema_version));
    }
    if s.contents.category.is_empty() && s.contents.breakdown.is_empty() {
        return Err("File ini tidak berisi jadwal.".into());
    }
    if s.name.is_empty() {
        s.name = p
            .file_stem()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
    }
    s.normalize();
    Ok(s)
}
