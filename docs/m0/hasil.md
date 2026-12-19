# HongScript M0 · Uji awal untuk astrada

19 Desember 2026 · Branch `hafidz` · [Checklist](../../tasks/todo.md#m0) · [Observasi PH](observasi.md) · [Referensi Pinterest](referensi-ui.md)

**Tiga dari lima tugas lulus di Linux. HS-01 masih terbuka.** HongScript bisa menyimpan revisi contoh 29B, membuat PDF dan mereplikasi satu proyek sintetis di lingkungan terpisah. Belum ada berkas ekspor mitra atau hasil pengamatan revisi oleh astrada. Kecocokan impor Movie Magic dan penghematan waktu belum terukur.

| Tugas | Status | Bukti atau batas |
|---|---|---|
| M0-01 · Sumber migrasi | Sebagian | Tersedia contoh JSON, CSV dan PDF dari generator sendiri. Format, versi, perangkat dan jalur ekspor PH belum diketahui. |
| M0-02 · Cara kerja lama | Sebagian | Papan dan wawancara menjelaskan pekerjaan berulang. [Lembar observasi](observasi.md) memisahkan durasi kerja, tunggu, bantuan dan salah input. |
| M0-03 · Kasus acuan | Lulus | [Uji Rust](../../src/m0_test.rs) dan [pembanding ekspor](../../spikes/m0/verify.py) memeriksa jam, tanggal, kendaraan serta catatan lintas episode. |
| M0-04 · Pilihan UI | Lulus untuk Linux | Dua jalur membuka 29B, mengedit sinopsis, berpindah ke 29C, kembali, menyimpan, membaca ulang dan menghasilkan PDF. |
| M0-05 · Sinkronisasi | Lulus untuk satu identitas | Dua percobaan terpisah. Setiap kali SQLite B menerima proyek dan peran pemilik melalui server. PostgreSQL memuat tepat satu proyek uji. |

## Risiko yang terlihat pada 29B

- **Pemain kekurangan dua jam.** Hari syuting 3 jatuh pada 28 Oktober 2026. Catatan prostetik meminta mulai pukul 13.00. Call sheet lama memanggil Ning Narok pukul 16.00 untuk blocking pukul 17.00 dan on set pukul 17.15. Rias tiga jam yang dimulai pukul 16.00 selesai pukul 19.00. Mulai pukul 13.00 menyisakan satu jam sebelum blocking. M0 merekam kesalahan lama agar M2-06 dapat menguji perbaikannya beserta transport dan jam terkunci.
- **Kaca L300 harus tetap retak.** Episode 4 scene 31 dan episode 5 scene 3 memakai ID kendaraan yang sama. Keterangan kondisi masih berupa teks. Dalam uji terpisah, menonaktifkan tautan kendaraan pada scene 3 menghasilkan kegagalan pembanding JSON walau jumlah scene tetap 16. M2-07 perlu menghubungkan kondisi per atribut.
- **30 Oktober adalah hari perjalanan.** Demo browser satu hari membolehkan 28 → 30 Oktober. Kalender lengkap menandai tanggal tujuan sebagai `travel`. Untuk M3-01 dan M6-04, uji penolakan pada kalender lengkap lalu uji perubahan dengan kalender yang menyediakan tanggal tersebut. Klik dan Tanya harus memperlihatkan alasan yang sama.

## Perbandingan desktop

| Pemeriksaan | egui | Tauri 2 dan React |
|---|---|---|
| Cakupan | Aplikasi Rust utama | Eksperimen terpisah. 29A dan 29C hanya dapat dibaca, sinopsis 29B dapat diubah |
| Buka dan sunting | Tes memilih ID awal melalui state, mengetik di bidang Sinopsis dan memakai tombol navigasi | Formulir WebView dibuka di 29B. Otomasi mengirim input dan menekan tombol navigasi |
| Simpan dan baca ulang | Tombol Simpan, baca ulang berkas demo, cek penanda serta 16 scene | Perintah Rust menulis salinan, lalu formulir membaca ulang nilai tersimpan |
| Ekspor | Dialog breakdown dibuka dan dibatalkan, pembuat PDF scene diuji langsung. CLI menghasilkan rekap dan call sheet penuh | Mesin Rust yang sama menulis PDF hari 3 dan rekap penuh sebelum serta sesudah edit |
| Distribusi | Biner lokal hasil Cargo release | Paket Debian amd64 diekstrak dan dijalankan di Xvfb tanpa instalasi sistem |

**Keputusan untuk M1.** Pertahankan egui sebagai acuan alur lokal dan gunakan kembali inti Rust. Tauri layak diuji per layar untuk preset Modern. Formulir terbatas sudah dapat memakai mesin PDF dan penyimpanan yang sama. Memindahkan seluruh aplikasi sekarang akan menambah pekerjaan untuk pintasan, tabel besar, dialog berkas dan pengemasan lintas platform. Sebelum mengganti antarmuka, periksa kesetaraan fungsi, pemulihan proyek, cetak, navigasi keyboard dan perangkat nyata mitra.

| egui · alur lengkap | Tauri · formulir uji |
|---|---|
| [![29B pada egui](egui-29b.png)](egui-29b.png) | [![29B pada Tauri](tauri-29b.png)](tauri-29b.png) |

**Hasil pemeriksaan.** Aplikasi utama lulus 29 tes. Paket percobaan lulus 12 tes dari modul Rust yang juga dipakai aplikasi utama. Rekap sebelum edit cocok dengan ekspor aplikasi utama. Perbandingan penuh JSON dan CSV menemukan satu perubahan pada sinopsis episode 4 scene 29B dengan penanda `M0-29B.`. Tetap ada 16 scene, 30 kategori, 99 elemen dan 17 take. Pemeriksaan teks PDF mencakup penanda, jam dan catatan acuan. Tata letak setiap halaman dan printer fisik belum diuji.

Lima pengamatan sampai jendela pertama terlihat memberi median 559 ms untuk egui dan 557 ms untuk Tauri. Pengukuran Xvfb dengan xdotool terlalu kasar untuk menyimpulkan perbedaan itu. Profil optimasi dan isi layar juga berbeda. Waktu sampai siap bekerja perlu diukur terpisah bersama pengguna.

## Uji PowerSync

[Percobaan desktop](../../spikes/m0/sync.ts) menulis satu proyek saat luring, menutup SQLite A, lalu membukanya kembali. Setelah tersambung, API tulis menerima transaksi. SQLite B yang kosong menerima judul dan keanggotaan `owner` dari server tanpa penulisan lokal. Pemeriksaan SQL di PostgreSQL mengonfirmasi jumlah baris.

- WebView Linux memakai `tauri://localhost`, PowerSync Web 2.7.0, Common 2.5.0 dan `IDBBatchAtomicVFS` dalam satu tab.
- [Skrip lokal](../../spikes/m0/probe-sync.sh) memakai salinan `apps/sync` HongFilms dari `acc7cbf`, PostgreSQL 17, PowerSync Service 1.28.3 dan identitas pengembangan. Port lokal 55439, 18580, 18581 dan 18582. Stack dan volume sekali pakai dihapus setelah uji.
- Belum diuji dengan akun Better Auth produksi, dua perangkat fisik, hak akses lintas divisi, edit serentak, data breakdown lengkap atau pencabutan sesi. Jalur tulis bersama masih ditahan sampai M5.

## Mengulang dari root HongScript

Lingkungan uji Linux Mint 22.3 x86_64, Rust 1.98.1, WebKitGTK 2.52.6, GTK 3, Tauri 2.13.1 dan React 19. Instalasi lokal memerlukan toolchain Tauri Linux, Node dan npm, Python 3, Poppler, dpkg-deb, Xvfb dan xauth. Gunakan npm asli lewat `NPM_BIN` jika npm di mesin dialihkan.

```sh
spikes/m0/check-desktop.sh
cargo test --manifest-path spikes/m0/src-tauri/Cargo.toml --release --features custom-protocol --locked -j 3
```

Skrip memeriksa Rust, TypeScript, build Vite, paket Debian, alur WebView dan ekspor. Hasil berada di `target/m0/check.*/summary.json` dan subfolder `hongscript-m0-*`. Jalankan `spikes/m0/src-tauri/target/release/hongscript-m0` tanpa opsi untuk mencoba formulir pada salinan contoh baru.

Untuk M0-05, jalankan sesudah build desktop. Siapkan Docker Compose dengan citra lokal yang dirujuk skrip dan repo HongFilms di sebelah HongScript atau tentukan `HONGFILMS_REPO`. Skrip menggunakan HEAD repo itu dan tidak mengunduh citra saat berjalan.

```sh
DOCKER_BIN=/usr/bin/docker spikes/m0/probe-sync.sh
```

Kriteria selesai untuk HS-01 tetap mengikuti [roadmap](../roadmap.md#m0). Simpan bahan PH berizin di luar Git dan catat hasil anonim.
