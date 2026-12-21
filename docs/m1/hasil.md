# M1 · Salinan lokal dan orientasi astrada

19 Desember 2026 · Branch **hafidz** · [Checklist](../../tasks/todo.md#m1) · [Roadmap](../roadmap.md#m1) · [Teknologi](../techstack.md)

**Lingkup pengujian** memakai HongScript 0.1.0, Linux x86_64 dan JSON Zona Merah. Ada 16 scene, 30 kategori, 99 elemen, 206 tautan dari scene, 2 papan, 39 strip, 5 batas hari dan 17 take. Satu salinan tambahan untuk uji nomor berisi 19 scene. Validasi ekspor PH masih terbuka.

## Coba di desktop

1. Saat pertama dijalankan, aplikasi membuat salinan Zona Merah lokal dan memilih 29B. Klik ikon folder untuk membuat salinan baru atau memeriksa JSON HongScript. Periksa jumlah dan selisih. **Batal** mempertahankan proyek aktif.
2. Cari **29** di panel kiri. Pindah antara **Classic** dan **Modern**. Nomor, set, hasil filter dan scene aktif harus tetap sama. **Ctrl+K** atau **Cmd+K** membuka pencarian di proyek aktif. Coba DOOD, Boneyard, Day Break, Legenda strip dan 29B. Gunakan panah, Enter dan Esc.
3. Buka **Edit scene**. Ubah sinopsis dan catatan, lalu tekan **Terapkan**. Gunakan tombol urungkan dan ulangi. Tekan **Simpan** atau **Ctrl+S** untuk menyimpan. Draf desktop mulai ditulis setelah Terapkan. Isi yang masih di formulir belum disimpan.
4. Buka **Ekspor** untuk menulis breakdown PDF, call sheet PDF, rekap CSV atau proyek JSON ke folder unduhan. Periksa nomor 29B dan sinopsis pada PDF. Jam panggil masih mengikuti mesin lama. Gunakan hasil sebagai draf uji.
5. Buka ikon folder dan pilih **Buka cadangan**. Aplikasi membuka hasil sebagai salinan baru. Bila sesi terhenti sesudah draf ditulis, pilih **Pulihkan draf** saat membuka kembali. Salinan lama tetap tersedia.

## Acuan visual

| Modern · bawaan | Classic · strip produksi |
|---|---|
| [![Modern, 29B](modern.png)](modern.png) | [![Classic, 29B](classic.png)](classic.png) |

Kedua preset memakai [komponen yang sama](../../desktop/Scenes.tsx). **Modern** mengikuti [prototipe awal](../prototipe/index.html) dan [riset antarmuka](../m0/referensi-ui.md). Pertahankan gradasi merah pada kepala scene. Efek timbul halus menandai tombol dan tab yang bisa ditekan. Lekukan skala waktu dan penanda blocking membantu membaca batas persiapan. Kartu scene aktif memakai garis merah dan status seleksi. Tabel dan isi laporan tetap datar. **Classic** memakai warna INT/EXT dan waktu cerita sesuai proyek, dengan susunan lebih rapat. Preferensi tampilan disimpan per perangkat, terpisah dari JSON.

## Bukti per tugas

| Tugas | Pengujian dan hasil |
|---|---|
| M1-01 · LOC-01, BRK-01 | [Penyimpanan](../../src/project.rs) menerima JSON lama tanpa versi, menulis skema 1 dan menolak versi lain. Di [desktop](../../desktop/src-tauri/src/lib.rs), perubahan 29B menjadi 003 mempertahankan ID, elemen, jam 17.15 dan hubungan take episode 4. Duplikat 29C ditolak. |
| M1-02 · LOC-01, MIG-02 | Simpan ulang membuat satu cadangan sebelumnya. [Uji gagal simpan](../../src/m1_test.rs) menghalangi pembuatan cadangan dan memeriksa byte asli. Draf dan cadangan dapat dibuka terpisah saat file utama rusak. |
| M1-03 · MIG-01 | [Pemetaan](../../src/review.rs) menjaga nomor sebagai teks, sequence sebagai episode, eigths sebagai unit 1/8 dan ID sumber sebagai tautan. 003, 3A dan dua nomor 3 di episode berbeda tetap terpisah. Pemetaan otomatis ini khusus JSON HongScript. |
| M1-04 · MIG-01, MIG-02 | Pembanding menemukan pertukaran elemen walau total sama. Ia menolak bidang asing, referensi putus, duplikat dan file rusak. Mengimpor ulang membuat salinan terpisah tanpa menambahkan baris ke proyek aktif. Ringkasan impor ikut tersimpan. |
| M1-05 · UX-01 | Uji [tampilan](../../desktop/main.tsx) di Chrome dan [tes egui](../../src/m1_test.rs) mempertahankan filter 29, seleksi 29B, perubahan dan undo. Tampilan WebView diperiksa pada 1380 × 868 dan 960 × 640. |
| M1-06 · UX-01, UX-02 | Pencarian menerima nomor, episode, set dan pemain. DOOD membuka rekap kerja. Boneyard menuju cadangan. Day Break menunjukkan batas hari yang tersedia. Pemilihan perintah tidak menulis jadwal. |

## Cara mengulang

Dari root gunakan Rust edisi 2024 dan lingkungan Tauri 2 Linux dengan WebKitGTK, GTK 3, Node.js 24, pnpm 12.21.0 dan alat pembuat paket Debian. Skrip menjalankan tes Rust, pemeriksaan TypeScript, Vite, tes Rust desktop, pembuatan paket Linux dan pratinjau HTML.

```sh
(cd desktop && pnpm install --frozen-lockfile)
scripts/check-m1.sh
```

Paket berada di `desktop/src-tauri/target/release/bundle/deb` bila memakai lokasi target bawaan. Untuk mencoba tanpa instalasi, jalankan `desktop/src-tauri/target/release/hongscript-desktop`. Versi browser `desktop/dist/HongScript.html` memuat data contoh, menyimpan saat pengguna menekan Simpan jika browser mengizinkan penyimpanan lokal dan mencetak lewat browser. Impor, pemulihan dan penulis PDF Rust digunakan oleh paket desktop.

**Hasil verifikasi** mencakup 35 tes aplikasi Rust utama dan 15 tes desktop, dengan beberapa tes modul yang sama di kedua suite. Pada paket yang diekstrak, edit 29B menghasilkan draf. Simpan menghasilkan cadangan. Teks revisi terbaca di PDF dan membuka cadangan mengembalikan sinopsis semula pada salinan terpisah.

## Batas pilot

- Desktop Tauri menyediakan editor nomor, sinopsis dan catatan continuity. Gunakan editor egui untuk pengelolaan lengkap elemen dan susunan strip. Jalur **Buka salinan proyek** di egui melindungi sumber. **Buka proyek atau CSV DaVinci** tetap merupakan jalur lama yang dapat menyimpan ke proyek yang dibuka.
- JSON masih menjadi penyimpanan proyek lokal. Pembuatan salinan baru membutuhkan sistem berkas yang mendukung hard link. Simpan proyek di penyimpanan lokal. Dua penulis bersamaan, SQLite proyek, sinkronisasi tim, macOS dan Windows belum diuji.
- Konflik prostetik 29B dihitung dari teks kasus contoh dan jam panggil lama. Continuity mengusulkan scene terkait dari nama elemen yang sama. Konfirmasi kondisi dan aturan durasi terstruktur masuk M2. Tanya menggunakan pencarian lokal terbatas. RAG dan agen penulis belum aktif.
- Validasi PH dan waktu adaptasi tetap mengikuti [lembar observasi](../m0/observasi.md). M1 tidak menjanjikan dukungan .mmsx atau kelengkapan ekspor dari versi Movie Magic tertentu.
