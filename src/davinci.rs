//! DaVinci Resolve DIT CSV: the media pool metadata columns used on set.

use crate::model::Take;

/// Header exactly as Resolve writes it (the second "Good Take" is Resolve's flag column).
pub const HEADER: &str = "Camera,Lens,Reel Name,File Name,Episode #,Slate,Scene,Shot,Take,Shot Type,Good Take,Good Take,Description,Comments";

fn split(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut q = false;
    let mut it = line.chars().peekable();
    while let Some(c) = it.next() {
        match (c, q) {
            ('"', true) if it.peek() == Some(&'"') => {
                cur.push('"');
                it.next();
            }
            ('"', _) => q = !q,
            (',', false) => out.push(std::mem::take(&mut cur)),
            _ => cur.push(c),
        }
    }
    out.push(cur);
    out
}

fn esc(s: &str) -> String {
    if s.contains(',') || s.contains('"') || s.contains('\n') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

/// Reads a Resolve CSV; columns are matched by name so other column orders work too.
pub fn parse(text: &str) -> Vec<Take> {
    let text = text.trim_start_matches('\u{feff}');
    let mut lines = text.lines().filter(|l| !l.trim().is_empty());
    let Some(head) = lines.next() else { return vec![] };
    let cols: Vec<String> = split(head).into_iter().map(|c| c.trim().to_lowercase()).collect();
    let find = |name: &str| cols.iter().position(|c| c == name);
    let idx = |names: &[&str]| names.iter().find_map(|n| find(n));
    let (cam, lens, reel, file, ep, slate, scene, shot, take, st, good, desc, com) = (
        idx(&["camera", "camera #"]),
        idx(&["lens", "lens type"]),
        idx(&["reel name", "reel"]),
        idx(&["file name", "clip name"]),
        idx(&["episode #", "episode"]),
        idx(&["slate"]),
        idx(&["scene"]),
        idx(&["shot"]),
        idx(&["take"]),
        idx(&["shot type"]),
        idx(&["good take"]),
        idx(&["description"]),
        idx(&["comments"]),
    );
    let get = |r: &Vec<String>, i: Option<usize>| i.and_then(|i| r.get(i)).map(|v| v.trim().to_string()).unwrap_or_default();
    lines
        .map(split)
        .map(|r| Take {
            camera: get(&r, cam),
            lens: get(&r, lens),
            reel: get(&r, reel),
            file_name: get(&r, file),
            episode: get(&r, ep),
            slate: get(&r, slate),
            scene: get(&r, scene),
            shot: get(&r, shot),
            take: get(&r, take),
            shot_type: get(&r, st),
            good: get(&r, good).to_uppercase(),
            description: get(&r, desc),
            comments: get(&r, com),
        })
        .filter(|t| !t.file_name.is_empty() || !t.scene.is_empty())
        .collect()
}

/// Writes the CSV Resolve imports (UTF-8 with BOM).
pub fn to_csv(takes: &[Take]) -> String {
    let mut out = String::from("\u{feff}");
    out += HEADER;
    out += "\n";
    for t in takes {
        let flag = match t.good.as_str() {
            "NG" => "FALSE",
            "" => "",
            _ => "1",
        };
        let row = [&t.camera, &t.lens, &t.reel, &t.file_name, &t.episode, &t.slate, &t.scene, &t.shot, &t.take, &t.shot_type, &t.good, &flag.to_string(), &t.description, &t.comments];
        out += &row.iter().map(|v| esc(v)).collect::<Vec<_>>().join(",");
        out += "\n";
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip_resolve_csv() {
        let csv = "\u{feff}Camera,Lens,Reel Name,File Name,Episode #,Slate,Scene,Shot,Take,Shot Type,Good Take,Good Take,Description,Comments\nD,18,D170,D170C002_261028TA,4,1467,29C,2,2,TOP,YES,1,\"A, B\",BEST TAKE\n";
        let t = parse(csv);
        assert_eq!(t.len(), 1);
        assert_eq!(t[0].description, "A, B");
        assert_eq!(t[0].good, "YES");
        assert_eq!(parse(&to_csv(&t)), t);
    }

    /// Parses a real Resolve export when HONGSCRIPT_CSV points at one, and checks it survives a write and re-read.
    #[test]
    fn real_export_if_given() {
        let Ok(path) = std::env::var("HONGSCRIPT_CSV") else { return };
        let text = std::fs::read_to_string(path).unwrap();
        let takes = parse(&text);
        assert!(!takes.is_empty());
        assert_eq!(parse(&to_csv(&takes)), takes);
        eprintln!("parsed {} takes, first {:?}", takes.len(), takes[0]);
    }
}
