//! HongScript: a screenwriting app for Indonesian film crews.
#![allow(dead_code)]

mod app;
mod editor;
mod export;
mod i18n;
mod layout;
mod model;
mod template;
mod xml;

use eframe::egui;
use std::path::PathBuf;

fn main() -> eframe::Result<()> {
    let mut args = std::env::args().skip(1);
    let mut shot: Option<PathBuf> = None;
    let mut open: Option<PathBuf> = None;
    while let Some(a) = args.next() {
        if a == "--screenshot" {
            shot = args.next().map(PathBuf::from);
        } else if a == "--view" {
            args.next();
        } else if !a.starts_with("--") {
            open = Some(PathBuf::from(a));
        }
    }

    let mut viewport = egui::ViewportBuilder::default()
        .with_title("HongScript")
        .with_inner_size([1280.0, 820.0])
        .with_min_inner_size([760.0, 480.0]);
    if shot.is_some() {
        // open without taking focus from whatever the person is doing
        viewport = viewport.with_active(false);
        #[cfg(target_os = "windows")]
        {
            viewport = viewport.with_window_level(egui::WindowLevel::AlwaysOnBottom);
        }
    }
    #[allow(unused_mut)]
    let mut options = eframe::NativeOptions { viewport, ..Default::default() };
    #[cfg(target_os = "macos")]
    if shot.is_some() {
        options.event_loop_builder = Some(Box::new(|b| {
            use winit::platform::macos::EventLoopBuilderExtMacOS;
            b.with_activate_ignoring_other_apps(false);
        }));
    }
    eframe::run_native("HongScript", options, Box::new(move |cc| Ok(Box::new(app::App::new(cc, open, shot)))))
}

#[cfg(test)]
mod roundtrip {
    //! Opens real files on this computer (read-only) and checks that saving them
    //! again keeps every part. Skipped when the files are not there.
    use crate::model::Document;
    use crate::xml;

    fn samples() -> Vec<std::path::PathBuf> {
        let mut out = Vec::new();
        let mut stack = vec![std::path::PathBuf::from("/tmp/fd-dmg")];
        while let Some(d) = stack.pop() {
            let Ok(rd) = std::fs::read_dir(&d) else { continue };
            for e in rd.flatten() {
                let p = e.path();
                if p.is_dir() {
                    stack.push(p);
                } else if matches!(p.extension().and_then(|x| x.to_str()), Some("fdx" | "fdxt")) {
                    out.push(p);
                }
            }
        }
        for n in ["fd-Outline.xml", "fd-Script.xml", "fd-shoot.xml", "fd-screenplay-stripped.xml"] {
            let p = std::path::PathBuf::from("/tmp").join(n);
            if p.exists() {
                out.push(p);
            }
        }
        out.sort();
        out
    }

    #[test]
    fn unchanged_files_come_back_the_same() {
        let files = samples();
        let mut failed = Vec::new();
        for p in &files {
            let src = String::from_utf8_lossy(&std::fs::read(p).unwrap()).to_string();
            let doc = match Document::from_fdx(&src) {
                Ok(d) => d,
                Err(e) => {
                    failed.push(format!("{}: open: {e}", p.display()));
                    continue;
                }
            };
            let out = doc.to_fdx();
            let a = xml::parse(&src).unwrap();
            let b = xml::parse(&out).unwrap();
            if let Err(e) = xml::same_content(&a.root, &b.root) {
                failed.push(format!("{}: {e}", p.display()));
            }
            // saving twice gives the same bytes
            let again = Document::from_fdx(&out).unwrap().to_fdx();
            if again != out {
                failed.push(format!("{}: second save differs", p.display()));
            }
        }
        let identical = files
            .iter()
            .filter(|p| {
                let src = String::from_utf8_lossy(&std::fs::read(p).unwrap()).to_string();
                Document::from_fdx(&src).map(|d| d.to_fdx().trim_end() == src.trim_end()).unwrap_or(false)
            })
            .count();
        eprintln!("checked {} files, {} byte-identical", files.len(), identical);
        assert!(failed.is_empty(), "{}", failed.join("\n"));
    }

    #[test]
    fn edited_files_keep_everything_else() {
        for p in samples() {
            let src = String::from_utf8_lossy(&std::fs::read(&p).unwrap()).to_string();
            let mut doc = Document::from_fdx(&src).unwrap();
            if doc.paras.is_empty() {
                continue;
            }
            let notes = doc.notes.len();
            let beats = doc.beats.len();
            let defs = doc.tag_defs.len();
            doc.paras[0].insert(0, "HONG ", 0, &[]);
            doc.edited = true;
            let out = doc.to_fdx();
            let back = Document::from_fdx(&out).unwrap();
            assert!(back.paras[0].text().starts_with("HONG "), "{}", p.display());
            assert_eq!(back.paras.len(), doc.paras.len(), "{}", p.display());
            assert_eq!(back.notes.len(), notes, "{}", p.display());
            assert_eq!(back.beats.len(), beats, "{}", p.display());
            assert_eq!(back.tag_defs.len(), defs, "{}", p.display());
            // the parts HongScript does not edit are untouched
            let a = xml::parse(&src).unwrap();
            let b = xml::parse(&out).unwrap();
            for name in ["ElementSettings", "PageLayout", "HeaderAndFooter", "Revisions", "TagData", "MoresAndContinueds", "Cast", "SplitState", "Macros", "Actors", "Camera", "TextState", "DisplayBoards"] {
                if let (Some(x), Some(y)) = (a.root.child(name), b.root.child(name)) {
                    if name == "DisplayBoards" || name == "TagData" {
                        continue;
                    }
                    xml::same_content(x, y).unwrap_or_else(|e| panic!("{} {name}: {e}", p.display()));
                }
            }
        }
    }

    #[test]
    fn fountain_round_trip() {
        let doc = crate::template::new_document(crate::template::Kind::Film, true);
        let f = crate::export::to_fountain(&doc);
        let back = crate::export::document_from_fountain(&f);
        let kinds = |d: &Document| d.paras.iter().filter(|p| !p.text().trim().is_empty()).map(|p| (p.kind().to_string(), p.text())).collect::<Vec<_>>();
        assert_eq!(kinds(&back), kinds(&doc));
    }

    #[test]
    fn sample_pdf_is_valid() {
        let doc = crate::template::new_document(crate::template::Kind::Film, true);
        let lay = crate::layout::compute(&doc);
        let pdf = crate::export::to_pdf(&doc, &lay, true);
        assert!(pdf.starts_with(b"%PDF-1.4"));
        assert!(pdf.ends_with(b"%%EOF\n"));
    }
}

#[cfg(test)]
#[test]
#[ignore]
fn write_roundtrip_copy() {
    let src = std::fs::read_to_string("/tmp/fd-shoot.xml").unwrap();
    let out = crate::model::Document::from_fdx(&src).unwrap().to_fdx();
    std::fs::write(concat!(env!("CARGO_MANIFEST_DIR"), "/target/rt-shoot.fdx"), out).unwrap();
}


#[cfg(test)]
#[test]
#[ignore]
fn compare_scene_pages_with_samples() {
    // Final Draft stores the page and length it computed for every scene; compare ours.
    for p in ["/tmp/fd-shoot.xml", "/tmp/fd-Script.xml", "/tmp/fd-dmg/Final Draft 13.app/Contents/Resources/TV/BBC Screenplay for TV.fdxt", "/tmp/fd-dmg/Final Draft 13.app/Contents/Resources/Script/Screenplay for Beginners.fdxt", "/tmp/fd-dmg/Final Draft 13.app/Contents/Resources/TV/Single-Cam Teleplay.fdxt"] {
        let Ok(src) = std::fs::read_to_string(p) else { continue };
        let mut doc = crate::model::Document::from_fdx(&src).unwrap();
        if std::env::var("HS_NO_OUTLINE").is_ok() {
            let d2 = doc.clone();
            doc.paras.retain(|q| !matches!(crate::layout::para_spec(&d2, q).paginate_as.as_str(), "Outline" | "Outline Body"));
        }
        let lay = crate::layout::compute(&doc);
        let (mut n, mut page_ok, mut len_ok, mut len_close) = (0, 0, 0, 0);
        for &(h, page, e) in &lay.scenes {
            let Some(sp) = doc.paras[h].scene_props() else { continue };
            let (Some(fp), Some(fl)) = (sp.attr("Page"), sp.attr("Length")) else { continue };
            n += 1;
            if fp == page.to_string() {
                page_ok += 1;
            }
            if std::env::var("HS_DEBUG").is_ok() && p.contains("shoot") {
                eprintln!("  {} theirs p{fp} {fl} | ours p{page} {}", doc.paras[h].text(), crate::model::eighths_text(e));
            }
            let ours = crate::model::eighths_text(e);
            let parse = |s: &str| -> i64 { s.split_whitespace().map(|t| if let Some((a, b)) = t.split_once('/') { a.parse::<i64>().unwrap_or(0) * 8 / b.parse::<i64>().unwrap_or(8) } else { t.parse::<i64>().unwrap_or(0) * 8 }).sum() };
            if ours == fl {
                len_ok += 1;
            }
            if (parse(&ours) - parse(fl)).abs() <= 1 {
                len_close += 1;
            }
        }
        eprintln!("{p}: scenes {n}, page same {page_ok}, length same {len_ok}, length within 1/8 {len_close}, pages ours {}", lay.pages.len());
    }
}
