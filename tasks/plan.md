# Rencana teknis HongScript

[PRD](../docs/prd.md) · [Roadmap produk](../docs/roadmap.md) · [Tugas dan dependensi](todo.md) · [Teknologi](../docs/techstack.md)

## Peta kemampuan

| Modul | Tanggung jawab | Bergantung pada |
|---|---|---|
| project | Identitas proyek, versi, simpan lokal, cadangan | — |
| import | Pemetaan dan rekonsiliasi sumber | project |
| breakdown | Scene, subjek dan kebutuhan per pemakaian | project |
| workspace | Preset, pencarian, pintasan dan mode baca | breakdown |
| schedule | Strip, hari syuting, tanggal, jam, DOOD dan konflik | breakdown |
| continuity | Acuan dan kondisi aktual per subjek | breakdown |
| outputs | Rencana panggilan, daftar departemen, lembar continuity | schedule, continuity |
| revisions | Perbandingan, penerapan, arsip dan pemulihan | outputs |
| identity | Akun, anggota, divisi, izin | project |
| sync | Salinan perangkat, antrean, konflik dan foto | identity, revisions |
| assistant | Pencarian, bantuan dan usulan perubahan | workspace, identity, revisions |
| integrations | Multiunit dan hubungan ke log kamera | sync |

Implementasi awal mengikuti urutan tugas di [checklist](todo.md). Tabel ini menggambarkan ketergantungan data, sedangkan roadmap menentukan kapan kemampuan siap diujikan kepada pengguna. Gunakan data sintetis untuk menguji paket UI, pencarian, kalender dan konflik tanpa harus menunggu akses data PH.

## Kontrak yang perlu dibuktikan

- **Identitas.** ID proyek, episode, scene, strip, hari, karakter, pemakaian elemen, pengamatan dan revisi tetap stabil. Nomor tampilan, urutan, tanggal serta nama dapat berubah. Simpan ID asal saat impor dan relasi induk saat scene dipecah.
- **Jam.** Pisahkan tanggal produksi, zona waktu, menit relatif terhadap hari kerja dan hari cerita. Simpan waktu terkunci beserta sumbernya. Jam 01.00 setelah syuting malam memiliki penanda hari berikutnya. Nilai kosong berarti belum diketahui.
- **Satu perhitungan.** Pindahkan logika waktu dari pembuat PDF ke fungsi domain dengan uji pembanding. UI, PDF, ringkasan dan asisten mengambil hasil yang sama. Selisih hitungan yang disengaja memiliki contoh sebelum dan sesudah.
- **Revisi.** Masukan tindakan mencakup proyek, cakupan, ID operasi, versi dasar, pelaku dan parameter. Keluaran pratinjau berisi nilai lama dan usulan, daftar entitas terdampak, konflik, serta keluaran yang harus dibuat ulang. Terapkan hanya pada versi yang diperiksa. Pengiriman ulang operasi identik tidak menggandakan perubahan.
- **Luring.** Bedakan draf perangkat, revisi yang diterima server dan versi yang sudah dibagikan. Tampilkan status perubahan tertunda. Ketika token atau izin kedaluwarsa, tahan antrean sampai ada pemeriksaan ulang. Jangan mencampur dua akun.
- **Asisten.** Batasi tindakan yang tersedia berdasarkan peran. Pisahkan alat baca dari alat pengubah data. Mesin jadwal memvalidasi setiap usulan. Tautan sumber menampilkan versi yang dirujuk dan memeriksa ulang hak pengguna saat dibuka.

## Lokasi dan cara verifikasi

| Area | Lokasi saat ini | Cara memeriksa |
|---|---|---|
| Data, waktu, papan | [model.rs](../src/model.rs), [pdf.rs](../src/pdf.rs), [sample.rs](../src/sample.rs) | Unit test Rust untuk contoh normal, data hilang, urutan terbalik dan lintas tengah malam |
| Interaksi desktop | [app.rs](../src/app.rs), [ui_test.rs](../src/ui_test.rs) | Skenario keyboard, seleksi, perubahan preset, batal dan simpan ulang |
| Keluaran | [callsheet.rs](../src/callsheet.rs), [reports.rs](../src/reports.rs), [breakdown.rs](../src/pdf/breakdown.rs) | Bandingkan nilai, halaman lanjutan dan pembatasan catatan |
| Prototipe | [index.html](../docs/prototipe/index.html), [uji.html](../docs/prototipe/uji.html) | Pemeriksaan Chrome CDP di tab latar serta pemeriksaan manual alur PH |
| Layanan bersama | Repo HongFilms, `apps/api`, `apps/sync`, `apps/mobile` | Uji kontrak, dua akun dan dua perangkat setelah pekerjaan lintas repo disetujui |

Perintah dari root HongScript untuk membangun ulang bukti aplikasi jika kode berubah. Gunakan folder ekspor baru.

```sh
cargo test --release --all-targets --locked
cargo build --release --locked
HONGSCRIPT_DEMO=zona cargo run --release --locked -- --export-pdf target/pilot-zona
python3 -m http.server 8716 --bind 127.0.0.1
```

Buka [uji browser lokal](http://localhost:8716/docs/prototipe/uji.html). Untuk perubahan HongFilms, ikuti `AGENTS.md` dan `HANDOFF.md` repo tersebut dan jalankan pemeriksaan tipe, lint dan tes setiap aplikasi terdampak sesuai skripnya.

## Penutupan tugas

Catat ID tugas, ID PRD, versi aplikasi, contoh yang dipakai, hasil nyata dan selisih yang tersisa. Ubah status hanya sesudah bukti tersedia. Perbarui dokumentasi yang perilakunya berubah. Pertahankan data PH di luar Git. Bila suatu percobaan gagal, catat hasilnya dan gunakan jalur cadangan di roadmap. Jangan mengubah keputusan pemilik atau menyalakan infrastruktur eksternal melalui tugas dokumentasi.
