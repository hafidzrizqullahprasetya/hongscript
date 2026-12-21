# HongScript

Di beranda, pilih tahap di **Urutan kerja kru** atau baca [alur kerja lengkap](docs/ruang-jadwal.md). Selama bekerja, pilih **Fungsi tombol** atau ikon **?** untuk mencari kegunaan tombol dan kolom pada layar saat ini. Pilih hasilnya untuk menyorot letaknya tanpa menjalankan tindakan.

Saat mengisi formulir produksi, pilih kolom untuk membaca fungsi dan contoh di bawah judul. Klik tanda panah pada petunjuk untuk meringkasnya. Di Kalender, setiap bulan hanya menampilkan tanggal dan agenda bulan tersebut.

HongScript membantu astrada membedah naskah, menyusun jadwal syuting dan memeriksa ketersediaan pemain.

## Panduan bergambar

Buka [Panduan semua fitur](docs/HongScript-Panduan-Semua-Fitur.html) setelah mengunduh berkas HTML. Panduan berjalan luring dan memuat gambar interaktif, pencarian, latihan, serta aplikasi latihan yang dapat diunduh. Fitur akun daring ditampilkan sebagai simulasi.

Periksa isi paket dengan `node scripts/check-panduan-bergambar.mjs`.

## Mulai menyusun jadwal

Pilih **Buat proyek**, lalu **Ketik adegan** atau **Impor naskah**. Buka **Panduan** untuk memilih petunjuk saat bekerja. [Panduan penjadwalan](docs/ruang-jadwal.md) membahas keenam tab dan 12 laporan. **Buka proyek → Contoh serial** membuka salinan Zona Merah.

Pilih **Tanya HongFilms** untuk membuat beberapa adegan, menjadwalkan syuting, memeriksa kendala dan mengunduh PDF dari satu perintah. Baca [contoh, privasi dan pemasangan server](docs/hongfilms-ai.md).

## Menjalankan aplikasi

Gunakan Node.js 24 dan pnpm 12.21.0. Setiap paket punya `pnpm-lock.yaml` sendiri. Untuk API, jalankan `pnpm --dir server install --frozen-lockfile` dari root.

Di `desktop/`, jalankan `pnpm install --frozen-lockfile`, lalu `pnpm run web` untuk web atau `pnpm run build` diikuti `pnpm run linux` untuk Linux. Perintah `pnpm run preview:offline` sesudah `pnpm run build` menghasilkan HTML mandiri. Jalankan build web terpisah sesudahnya karena Vite membersihkan direktori keluaran.

Gunakan **Ctrl+K** atau **Cmd+K** untuk mencari adegan, perintah atau petunjuk. Gunakan **Menu proyek → Cadangkan proyek** untuk menyimpan JSON privat.

## Arsip pengembangan

[Hasil M1](docs/m1/hasil.md), [hasil M2–M7](docs/hasil-m2-m7.md) dan [uji alur kru](docs/alur-kru.md) merekam versi terdahulu. Antarmuka penjadwalan saat ini tidak menyediakan menu kru, continuity, asisten tanya jawab atau uji lapangan. Data proyek lama dipertahankan dalam berkas kerja.

### Editor Rust egui

Buka **Menu proyek** untuk membuat proyek, membuka jadwal JSON atau MMSJ, atau mengimpor CSV DaVinci Resolve. Aplikasi menampilkan proyek contoh saat pertama dibuka. Simpan proyek dengan Cmd+S.

## Dokumen produk

Mulai dari [PRD HongScript](docs/prd.md) dan [roadmap M0–M7](docs/roadmap.md). Rencana pilot menguji salinan proyek lama sebelum mengalihkan jadwal resmi.

- [Hasil M0](docs/m0/hasil.md) mencakup uji 29B di Linux, sinkronisasi terisolasi, [referensi Pinterest](docs/m0/referensi-ui.md) dan [lembar observasi mitra](docs/m0/observasi.md).
- [Arsip migrasi dari Movie Magic](docs/migrasi-movie-magic.md) memuat preset Classic dan Modern, format impor serta tolok ukur adaptasi.
- [Pilihan teknologi](docs/techstack.md) membedakan stack saat ini dari usulan desktop, layanan HongFilms dan AI.
- [Rencana teknis](tasks/plan.md) dan [checklist pengerjaan](tasks/todo.md) menghubungkan kebutuhan produk ke tugas dan cara verifikasi.

## Prototipe untuk astrada

Buka [prototipe Zona Merah](docs/prototipe/index.html) di browser dari salinan lokal. Coba **Tanya HongScript** dan ketik “Pindahkan hari 3 ke 30 Oktober”. Prototipe menggunakan data contoh selama tab terbuka. Di kalender lengkap Zona Merah, 30 Oktober adalah hari perjalanan. Simulasi satu hari ini belum memeriksa benturan tersebut. Aplikasi Rust dan proyek tersimpan tetap terpisah.

[Diskusi PH](docs/diskusi-ph.md) · [Breakdown dan referensi UI](docs/breakdown-astrada.md) · [Asisten dan evaluasi](docs/tanya-hongscript.md)

## Breakdown dan ekspor

1. Di **Breakdown Naskah**, pilih **+ Scene Baru**. Isi nomor scene, set, waktu, lokasi, halaman naskah, estimasi, dan sinopsis. Tambahkan pemain serta kebutuhan tiap departemen.
2. Di **Menu proyek → Info produksi**, isi nomor produksi, draf dan tanggal naskah, serta nama penyusun breakdown.
3. Pilih **Ekspor breakdown…** untuk satu scene atau seluruh proyek. Pilih A4 atau Letter, orientasi tegak atau mendatar, dan margin 5–35 mm. Tentukan apakah kategori kosong dan catatan continuity ikut dicetak. Gunakan **Pratinjau** untuk memeriksa hasil sebelum menyimpan PDF.
4. Pilih **Rekap CSV…** untuk daftar semua scene dengan satu kolom per departemen. Panjang dinyatakan sebagai jumlah unit seperdelapan halaman. Misalnya, 10 berarti 1 2/8 halaman.

Setiap scene dimulai di halaman baru. Bila isi panjang, lembar lanjutan mengulang judul produksi dan nomor scene. Struktur lembar mengacu pada [contoh My First Job in Film](https://community.myfirstjobinfilm.com/paperwork/script-breakdown.pdf) dan [panduan StudioBinder](https://s.studiobinder.com/wp-content/uploads/2021/09/A-Filmmakers-Guide-to-Script-Breakdowns-E-Book-StudioBinder.pdf).

Pilihan kertas, orientasi, dan margin tersedia juga pada call sheet, papan jadwal, log DIT, dan laporan. Tabel pada dokumen tersebut diperkecil atau diperbesar secara proporsional. Margin tambahan dihitung dari tepi tata letak asli.

## Pengembangan

Gunakan Rust edisi 2024 dan Cargo. Jalankan dari direktori proyek.

```sh
cargo run --release --locked
cargo test --release --all-targets --locked
cargo run --release --locked -- --export-pdf target/contoh
```

Untuk membuka proyek dari Terminal, tambahkan lokasi berkas setelah `--`. Gunakan `HONGSCRIPT_DEMO=zona` saat mengekspor untuk menguji contoh Zona Merah.

## Paket Mac

```sh
./scripts/package-macos.sh --local
```

Hasilnya ada di `target/HongScript.app` dan `target/HongScript.dmg`. Paket lokal memakai tanda tangan ad hoc. Untuk distribusi, siapkan identitas Developer ID Application dan profil notarytool di Keychain, lalu jalankan `./scripts/package-macos.sh --notarize` dengan variabel `DEVELOPER_ID_APPLICATION` dan `NOTARY_PROFILE`. Lihat [panduan notarisasi Apple](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).

Panduan [masuk dengan Google dan ruang kerja](docs/akun-workspace.md).
