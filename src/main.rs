#![allow(dead_code)]

mod davinci;
mod model;
mod pdf;
mod project;
mod reports;
mod review;
mod sample;

#[cfg(test)]
mod m0_test;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 2 && args[1] == "--export-pdf" {
        let dir = std::path::PathBuf::from(&args[2]);
        std::fs::create_dir_all(&dir).expect("Gagal membuat folder ekspor");
        let s = if std::env::var("HONGSCRIPT_DEMO").as_deref() == Ok("zona") {
            sample::zona_merah()
        } else {
            sample::hongfilms_demo()
        };
        let mut boards: Vec<&model::Stripboard> = s.contents.stripboard.values().collect();
        boards.sort_by_key(|b| {
            !b.segments
                .iter()
                .any(|g| g.strips.iter().any(|x| x.is_day()))
        });
        if let Some(board) = boards.first()
            && let Some(seg) = board.segments.iter().find(|g| !g.is_boneyard())
        {
            std::fs::write(
                dir.join("Stripboard.pdf"),
                pdf::stripboard(&s, board, seg).finish(),
            )
            .expect("Gagal menulis hasil ekspor");
            std::fs::write(
                dir.join("Call Sheet.pdf"),
                pdf::call_sheet(&s, seg, None).finish(),
            )
            .expect("Gagal menulis hasil ekspor");
            std::fs::write(
                dir.join("DIT Log.pdf"),
                pdf::take_log(&s, &s.contents.takes).finish(),
            )
            .expect("Gagal menulis hasil ekspor");
            std::fs::write(dir.join("Rekap Breakdown.csv"), reports::breakdown_csv(&s))
                .expect("Gagal menulis rekap");
            std::fs::write(
                dir.join("DaVinci Takes.csv"),
                davinci::to_csv(&s.contents.takes),
            )
            .expect("Gagal menulis hasil ekspor");
            if let Some(d) = pdf::plan_days(&s, seg, s.contents.meta.crew_call_minutes()).first() {
                std::fs::write(dir.join("WhatsApp Hari 1.txt"), pdf::whatsapp_text(&s, d))
                    .expect("Gagal menulis hasil ekspor");
            }
            let cat = s
                .category_by_code("castMember")
                .map(|c| c.id.clone())
                .unwrap_or_default();
            for r in reports::Report::ALL {
                std::fs::write(
                    dir.join(format!("{}.pdf", r.title())),
                    pdf::report(r, &s, board, seg, &cat).finish(),
                )
                .expect("Gagal menulis hasil ekspor");
            }
        }
        return;
    }

    if args.len() > 2 && args[1] == "--write-demo" {
        let s = sample::zona_merah();
        match serde_json::to_string_pretty(&s) {
            Ok(text) => {
                if let Err(e) = std::fs::write(&args[2], text) {
                    eprintln!("gagal menulis {}: {e}", args[2]);
                }
            }
            Err(e) => eprintln!("{e}"),
        }
        return;
    }

    eprintln!(
        "HongScript CLI (UI desktop dijalankan lewat Tauri 2 di desktop/).\n\
         Penggunaan:\n  hongscript --export-pdf <folder>\n  hongscript --write-demo <berkas.json>"
    );
}
