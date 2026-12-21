# Teknologi HongScript

**Usulan desain · 19 Desember 2026** · [PRD](prd.md) · [Roadmap](roadmap.md) · [Rencana validasi](../tasks/plan.md)

## Paket JavaScript

Gunakan Node.js 24 dan pnpm 12.21.0. Direktori `desktop/`, `server/` dan `spikes/m0/` masing-masing memakai `pnpm-lock.yaml`. Jalankan `pnpm install --frozen-lockfile` di paket yang diperlukan. Skrip `scripts/check-team.sh` dan `deploy/landing/build.sh` masih menggunakan npm untuk arsip eksternal monorepo lama yang memiliki `package-lock.json`.

Pada CI HongFilms, pemasangan paket hanya membaca manifest dan lockfile sebelum direktori node_modules dipindahkan ke lingkungan tanpa jaringan. Desktop memakai `verifyDepsBeforeRun: warn` agar perbedaan pengaturan `allowBuilds` tetap terlihat tanpa memicu instalasi kedua saat build offline. Instalasi awal tetap memakai `--frozen-lockfile`.

## Font web

Build Docker menyertakan `assets/fonts/Cousine-Regular.ttf` agar Vite dapat menyematkan font ke CSS. Lisensinya tersedia di `/assets/fonts/OFL.txt`. Untuk memeriksa rilis, buka Breakdown di browser dengan cache kosong dan pastikan Cousine dimuat tanpa respons 404.

## Titik awal

| Lingkungan | Yang ditemukan | Yang belum terbukti |
|---|---|---|
| Laporan web HongScript | [pdf-lib 1.17.1](../desktop/package.json) disertakan dalam bundel web dan HTML mandiri. | Menulis PDF dari kolom pratinjau tanpa mengunggah naskah. Menggunakan Helvetica dan kanvas lokal untuk teks yang tidak tersedia di WinAnsi. Desktop Tauri tetap memakai eksportir Rust. |
| HongFilms AI | [Perintah lokal](../desktop/production/agentPlan.ts) dan [penulisan cerita](../server/hongAI.mjs) opsional dengan llama.cpp, Qwen3.5 0.8B atau DeepSeek R1 Distill Qwen 1.5B. | [Aktivasi dan lisensi](hongfilms-ai.md). Uji kapasitas dan mutu naskah di lingkungan tujuan sebelum peluncuran. |
| Desktop HongScript | [Rust edisi 2024 dan eframe/egui 0.37](../Cargo.toml), serde, chrono, UUID, dialog berkas, ekspor PDF/CSV. [Mesin jadwal](../src/model.rs) dan [hitung hari](../src/schedule.rs) sudah ada. | UI Tauri tersedia untuk pilot. Proyek desktop memakai JSON lokal. Sinkronisasi tim diuji terpisah. |
| Prototipe | [HTML, CSS dan JavaScript](prototipe/index.html) menggunakan ikon dan font lokal. [Uji browser](prototipe/uji.html) memeriksa 41 perilaku. | Pencarian berbasis aturan, catatan sementara dan satu hari contoh. Belum terhubung ke model atau proyek desktop. |
| Repo saudara HongFilms | `apps/api` memakai Hono, Better Auth, Workers dan D1. `apps/sync` memakai Node, Hono, PostgreSQL 17 dan PowerSync. `apps/mobile` memakai Expo, React Native, SQLite dan Drizzle. | Keberadaan kode lokal tidak menjamin layanan siap produksi atau dukungan desktop. Lihat `docs/build-api.md`, `docs/build-sync.md` dan `HANDOFF.md` di repo tersebut. |

## Pilihan yang perlu divalidasi

Pertahankan mesin Rust dan jalur buka proyek lama sampai ada bukti kesetaraan. Evaluasi biaya migrasi memakai satu alur nyata, yaitu membuka 29B, memperbaiki jam, menyimpan dan mencetak. Jika tampilan baru belum memenuhi kebutuhan, lanjutkan pilot melalui egui.

| Bagian | Kandidat | Mengapa dipilih dan apa yang diuji |
|---|---|---|
| Desktop | Tauri 2, React, TypeScript, Vite | Manfaatkan desain prototipe dan fungsi Rust yang ada. Bandingkan waktu buka, keyboard, dialog, cetak dan paket Mac/Windows. [Panduan frontend Tauri](https://v2.tauri.app/start/frontend/) |
| Hong UI | Tailwind CSS 4, shadcn/ui berbasis Base UI, Phosphor, Motion bila perlu | Komponen milik proyek dengan label dan fokus yang dapat diuji. Gunakan animasi hanya untuk memperjelas perpindahan keadaan. [Pilihan komponen](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default) |
| Lembar dan papan | TanStack Table, TanStack Virtual, dnd-kit, React DayPicker dan timeline khusus | Uji seleksi banyak strip, pencarian, drag, menu pindah dan keyboard pada proyek besar. [TanStack Table](https://tanstack.com/table/v8/docs/overview) |
| Formulir dan keadaan | React Hook Form, Zod, Zustand, TanStack Query | Validasi input dan kontrak. Simpan pilihan UI secara lokal. Data proyek memiliki satu jalur tulis. Tambahkan pustaka hanya saat kebutuhannya terbukti. |
| Naskah dan keluaran | Tiptap untuk penandaan bila diperlukan, PDF.js untuk baca PDF, eksportir Rust yang ada | Uji heading, nomor scene dan ⅛ halaman. Pertahankan ekspor PDF dan CSV dengan data yang sama seperti layar. |
| Perangkat | SQLite lewat repository Rust pada desktop. SQLite dan Drizzle sesuai fondasi HongFilms di mobile. | Buktikan pemulihan draf tanpa jaringan dan migrasi bolak-balik lewat cadangan. Hindari dua penulis independen pada file SQLite. |
| Hong Auth | Better Auth melalui `apps/api`, Cloudflare Workers dan D1 | Pakai identitas HongFilms dan login Google/Apple yang berlaku. Uji alur masuk desktop, logout dan pergantian pengguna. Mode lokal tidak memerlukan login. |
| Hong BE dan Hong DB | Perluasan API tulis Hono + TypeScript di Node.js dan PostgreSQL 17 melalui `apps/sync` | Petakan proyek, anggota, scene, hari, shot dan take yang sudah ada. Uji transaksi perubahan, versi dan hak per divisi sebelum membuat tabel baru. |
| Sinkronisasi dan berkas | PowerSync sebagai kandidat, Cloudflare R2 untuk foto, lampiran dan dokumen bila disetujui | Uji pengiriman ulang, konflik, akses dicabut dan cadangan. Simpan metadata serta hubungan foto di database. Uji PowerSync dengan Tauri secara terpisah. |
| Hong AI | AI SDK, streaming SSE, alat dengan input tervalidasi, pencarian teks PostgreSQL, evaluasi pgvector dan BGE-M3 | Bandingkan pencarian kata dengan pencarian gabungan memakai pertanyaan Indonesia dan Jawa. Tambah indeks semantik jika hasilnya lebih baik. |
| Model dan suara | Model lokal pada perangkat atau Praktikan untuk pengujian yang disetujui. Faster Whisper Large v3/Turbo untuk transkripsi. DeepSeek melalui proxy bila cloud dipilih. | Verifikasi istilah produksi, campur kode, biaya dan latensi. Beri tahu jenis data serta pemroses sebelum opt-in, jangan menyimpan kunci penyedia di klien. |
| Layanan sekitar | Admin dan billing HongFilms, Midtrans dan RevenueCat bila ada paket berbayar | Tunda integrasi sampai pemilik menentukan paket, harga dan hak pengguna. Tidak dibutuhkan untuk membuktikan pilot. |

## Batas sistem

- **Saat bekerja sendiri**, UI membaca dan menulis melalui layanan proyek Rust. SQLite lokal menjadi sumber proyek di perangkat. Impor menghasilkan salinan dengan versi skema. JSON/MMSJ yang kompatibel tetap bisa dibaca.
- **Saat berkolaborasi**, usulannya PostgreSQL menyimpan revisi bersama yang diterima server. Perangkat menyimpan salinan kerja dan antrean. API tulis memeriksa ID operasi, revisi dasar dan hak. Konflik eksplisit kembali ke pengguna. Penentuan sumber tunggal izin anggota antara D1 dan Postgres masih menunggu keputusan pemilik.
- **Saat memakai AI**, pertanyaan disaring berdasarkan proyek dan izin sebelum pencarian. Hasil pencarian memberi bukti. Alat penjadwalan menghitung usulan. Satu jalur pratinjau dan transaksi melayani klik manual serta chat. Dokumentasi bantuan dan data produksi menggunakan indeks serta batas akses terpisah.
- **Pembagian kode** memakai nama Hong BE, Hong DB, Hong Auth, Hong Storage, Hong AI dan Hong UI sebagai tanggung jawab. Repo terpisah seperti `hong-be`, `hong-db`, `hong-ai` atau `hong-ui` baru dipertimbangkan saat siklus rilis dan kepemilikan memerlukannya. HongLog tetap referensi.

## Bahasa visual

Pakai [ikon asli](../assets/app-icon.png) dan warna dari [aplikasi](../src/app.rs#L24-L36). Gradasi merah gelap hanya pada kepala scene atau hari. Bidang baca solid. Teks, ikon dan nilai lama–baru menandai perubahan tanpa mengandalkan warna, efek kaca atau kursor buatan.

| Fungsi | Nilai |
|---|---|
| Aksi dan peringatan | `#D32F2F` dan `#B71C1C` |
| Kepala halaman dan teks | `#14151B` dan `#1A1B22` |
| Bidang baca dan pemisah | `#F5F6F9`, `#FFFFFF`, `#E4E4EA` |
| Tipografi | Font sistem, opsi IBM Plex Sans lintas perangkat, Cousine untuk jam dan timecode |

Gunakan SceneStrip, BreakdownEditor, ContinuityCompare, ProductionTimeline, ChangePreview dan HongAssistant sebagai nama kerja komponen. Classic dan Modern memakai komponen yang sama. Prioritaskan kontras tema terang dan pengalaman keyboard. Uji tema gelap dengan warna strip produksi sebelum merilisnya.

Versi yang sudah digunakan dicatat per tahap di bawah. Catat hasil uji, versi yang dipilih dan alasan di dokumen ini sebelum pemasangan pada produk. Perubahan lintas repo mengikuti aturan repo tujuan, termasuk pencatatan dependensi HongFilms dan izin pemilik untuk infrastruktur baru.

## Eksperimen M0 terisolasi

`spikes/m0` memakai Tauri 2 dan tauri-build untuk mengukur paket desktop, React dan React DOM dengan Vite untuk menguji satu formulir 29B, serta SDK PowerSync Web untuk menguji SQLite dalam WebView. TypeScript dan tipe React hanya dipakai saat build. SDK dan CLI Tauri menghubungkan formulir dengan perintah Rust. Dependensi Rust untuk format proyek dan ekspor mengikuti aplikasi utama. Lockfile percobaan terpisah dari produk. Tidak ada adopsi teknologi tersirat dari hasil satu percobaan Linux.

[Hasil M0 di Linux](m0/hasil.md) mencatat versi, paket dan batas pengujian. Pertahankan egui untuk jalur lokal sampai navigasi, pemulihan dan keluaran Tauri setara di perangkat sasaran. PowerSync lulus untuk satu proyek sintetis dengan identitas pengembangan. Uji izin beberapa kru, konflik dan pemutusan sesi tetap di M5.

## Desktop M1

`desktop/` memakai Tauri 2, React 19.3.1, TypeScript 6.0.3 dan Vite 7.3.8. Komponen interaktif memakai `@base-ui/react` 1.10.0 untuk toggle eksklusif, tab dan dialog dengan fokus keyboard. Ikon Phosphor memakai `@phosphor-icons/react` 2.1.10. CSS lokal meneruskan desain prototipe dengan aset HongScript. Model, pemeriksaan salinan dan pembuat PDF Rust dipakai bersama aplikasi egui. Tidak ada layanan jaringan atau ketergantungan akun untuk M1.

## Jalur lokal M2 sampai M7

Domain TypeScript memakai data proyek Rust dan satu kumpulan tabel untuk ekspor. PDF tetap memakai penulis Rust. Uji tim M5 mengambil salinan sementara devAuth dan verifier dari repo HongFilms dengan dependensi yang sudah dikunci di apps/sync (jose, Hono dan server Node). Node 24+ menyediakan server uji HTTP dan SQLite lokal. Tidak ada kredensial produksi atau deployment. Alat rekonsiliasi Excel uji M7 menggunakan Python 3 dan openpyxl 3.1.5 dalam lingkungan virtual lokal. Kebutuhan format PH belum terkonfirmasi.

## Web dan layanan Dokploy

Backend Node memakai Better Auth 1.7 dengan pool pg 8 dan PostgreSQL 17 terisolasi. Sesi browser pada origin aplikasi, penyedia sosial hanya bila tersedia. Paket kerja bersifat pribadi per akun. Dokploy memuat rahasia dari lokasi di luar repo. Qwen4 di Praktikan hanya dapat diakses melalui perantara lokal dan kanal SSH, dengan persetujuan pengguna terautentikasi. Tiga contoh publik memakai pertanyaan dan data tetap dari server. [Hasil dan konfigurasi](hasil-m2-m7.md).
