# Teknologi HongScript

**Standar aktif · 22 Desember 2026** · [Alur Kerja](workflow.md) · [Alur Branch](branches.md) · [Platform BE & DB](../../hongfilms-platform/docs/techstack.md)

Dokumen ini menjadi acuan tunggal tech stack dan standarisasi UI HongScript untuk perombakan lintas platform (**Web PWA**, **Desktop Linux/macOS/Windows**, **iPadOS/iOS**, dan **Android**). Seluruh versi diverifikasi dari dokumentasi resmi via Context7 dan npm registry pada Desember 2026.

## Keputusan Arsitektur Utama

1. **Satu UI untuk semua perangkat via Tauri 2 + Web PWA**: frontend React + Vite di `desktop/` melayani Web PWA, Desktop, Android (`tauri android`), dan iOS/iPadOS (`tauri ios`, butuh macOS + Xcode saat build). Mesin inti Rust (`src/`: `model`, `project`, `review`, `schedule`, `reports`, `pdf`, `callsheet`, `davinci`, `sample`) dipakai langsung sebagai backend native Tauri 2.
2. **Backend & DB dipusatkan di `hongfilms-platform`**: autentikasi SSO (Better Auth), PostgreSQL 17 (Drizzle ORM), billing, file storage, dan proxy AI dipusatkan di repo saudara `hongfilms-platform` (All-in Dokploy).
3. **Online-capable + Offline Backup**: saat online, aplikasi membaca/menulis ke `api.hongfilms.com` lewat Hono RPC + TanStack Query. Saat offline, cache & draf disimpan secara lokal (IndexedDB di Web PWA, penyimpanan lokal/JSON di Tauri) sebagai backup yang disinkronkan kembali saat koneksi pulih.
4. **Runtime & TypeScript**. Gunakan [Node.js 26.15.1 LTS](https://nodejs.org/en/blog/release/v26.15.1), **pnpm 12.21.0**, `@types/node@26`, dan **TypeScript `~6.0.3`**. TypeScript tetap di 6.0.x karena `typescript-eslint@8.77.0` mensyaratkan `<6.1.0`.

   CI membaca [`.node-version`](../.node-version). Di `desktop/`, [`devEngines.runtime`](https://pnpm.io/package_json#devenginesruntime) mengunci versi Node untuk skrip pnpm. Saat menaikkan versi, selaraskan `desktop/package.json`, lockfile, dan image Node di Dockerfile web. Build web di Docker memakai `--no-runtime` karena image sudah menyediakan versi yang sesuai.

---

## Core Frontend & App Shell (`desktop/`)

| Layer | Paket & Versi Target | Peran & Sumber Resmi |
|---|---|---|
| **App Shell Multi-Platform** | `@tauri-apps/api@2.13.0`, `@tauri-apps/cli@2.13.1`, Rust edisi 2024 | Desktop (Linux/Mac/Win) + Mobile (iOS/iPadOS/Android) dengan `TAURI_DEV_HOST` di Vite. [Tauri Develop](https://tauri.app/develop/) |
| **Login macOS** | Rust `reqwest` 0.13 (JSON, rustls) dan `security-framework` 3 | Klien HTTPS untuk API HongScript dan penyimpanan sesi di Keychain. Plugin Device Authorization dan Bearer berasal dari Better Auth yang sudah terpasang. |
| **Framework & Bundler** | `react@19.3.1`, `react-dom@19.3.1`, `vite@8.4.5`, `@vitejs/plugin-react@6.3.1`, `typescript@~6.0.3` | Build cepat, kompatibel penuh dengan Tailwind v4 (`@tailwindcss/vite` mendukung Vite 5–8). |
| **Server State & Offline Backup** | `@tanstack/react-query@5.108.9`, `@tanstack/react-query-persist-client@5.108.9`, `idb-keyval@6.3.0` | Caching API + persistensi offline ke IndexedDB (`createIDBPersister`). [TanStack Persist](https://github.com/tanstack/query/blob/main/docs/framework/react/plugins/persistQueryClient.md) |
| **Client State & Kontrak** | `zustand@5.1.0`, `zod@4.6.7`, `hono/client` (`hc<AppType>`) | State UI lokal (panel, filter, pilihan aktif), validasi skema, dan klien RPC bertipe ke `hongfilms-platform`. [Hono RPC](https://hono.dev/docs/guides/rpc) |
| **AI Client (Kila)** | `@ai-sdk/react@4.0.212`, `ai@7.1.16` | Hook `useChat` + `DefaultChatTransport` dengan streaming teks & pratinjau tool call bertipe (`InferUITools`). [AI SDK Tools](https://github.com/vercel/ai/blob/main/content/cookbook/01-next/72-call-tools-multiple-steps.mdx) |
| **Naskah & Ekspor** | `pdfjs-dist@6.5.438`, `pdf-lib@1.17.1`, eksportir Rust `src/pdf.rs`, Python `openpyxl@3.1.5` (uji Excel) | Impor naskah PDF, cetak breakdown/call sheet/jadwal di Web & Tauri, serta round-trip Excel/CSV. |

---

## Standarisasi Pustaka UI (Hong UI)

Seluruh layar HongScript — Breakdown, Stripboard, Kalender, Elemen, Continuity, Laporan, Pengaturan, dan Tanya HongFilms — wajib memakai satu set komponen berikut agar tampilan, aksesibilitas keyboard, dan perilaku sentuh (HP/iPad/Desktop) seragam.

| Kebutuhan UI | Standar Resmi | Paket & Versi Target | Catatan & Sumber |
|---|---|---|---|
| **Styling & Animasi CSS** | Tailwind CSS v4 + `tw-animate-css` | `tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`, `tw-animate-css@1.5.0`, `clsx@2.1.1`, `tailwind-merge@3.7.3`, `class-variance-authority@0.7.1` | Memakai `@import "tailwindcss";` & `@import "tw-animate-css";` tanpa `tailwind.config.js`. [Tailwind v4 Vite](https://github.com/tailwindlabs/tailwindcss.com/blob/main/src/docs/upgrade-guide.mdx), [shadcn Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4) |
| **Komponen Dasar** *(Card, Button, Dialog, Drawer/Sheet, Tabs, Select, Combobox, Popover, Tooltip, Dropdown, Badge, Skeleton, Alert, Switch, Checkbox, Input, Textarea, Separator)* | **shadcn/ui (Base UI default)** | `@base-ui/react@1.10.0` | Base UI adalah primitif default `shadcn@latest init`; komponen disalin ke `src/components/ui/` agar mudah dikustomisasi. [shadcn Vite](https://ui.shadcn.com/docs/installation/vite) |
| **Ikon** | **Phosphor Icons** | `@phosphor-icons/react@2.1.10` | Dikonfigurasi langsung via `"iconLibrary": "phosphor"` di `components.json`; konsisten dengan HongLog. [shadcn CLI](https://ui.shadcn.com/docs/cli) |
| **Tabel & Data Grid** | shadcn/ui `Table` + TanStack Table + Virtual | `@tanstack/react-table@9.3.4`, `@tanstack/react-virtual@3.15.4` | Mendukung sorting, filter, seleksi banyak adegan, dan virtualisasi untuk naskah panjang. |
| **Form & Validasi** | shadcn/ui `Field` + React Hook Form + Zod | `react-hook-form@7.94.0`, `@hookform/resolvers@7.0.24`, `zod@4.6.7` | Pola resmi `<Field>` + `<Controller>` + `zodResolver`, memakai skema Zod yang sama dengan backend. [shadcn Forms](https://ui.shadcn.com/docs/forms/react-hook-form) |
| **Notifikasi / Toast** | **Sonner** | `sonner@2.0.8` | Menggantikan komponen Toast lama shadcn/ui yang deprecated; mendukung status simpan & aksi undo. [shadcn Sonner](https://ui.shadcn.com/docs/components/radix/sonner) |
| **Kalender & Date Picker** | shadcn/ui `Calendar` + `Date Picker` | `react-day-picker@10.0.3`, `date-fns@4.4.0` | Komposisi `<Popover />` + `<Calendar />`, dukung rentang hari syuting & lokal Indonesia (`date-fns/locale/id`). [shadcn Date Picker](https://ui.shadcn.com/docs/components/base/date-picker) |
| **Command Palette (`Ctrl+K`)** | shadcn/ui `Command` | `cmdk@1.1.1` | Pencarian adegan, lompat tab, dan aksi cepat keyboard. |
| **Drag & Drop (Stripboard)** | **dnd-kit** | `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0` | Stabil dengan dukungan keyboard + touch iPad/HP (`@dnd-kit/react` masih `0.5.x`, belum dipakai). |
| **Panel Split / Resizable** | shadcn/ui `Resizable` | `react-resizable-panels@4.27.7` | Membagi layar Breakdown, Tanya HongFilms, dan Pratinjau PDF secara fleksibel. |
| **Grafik & Rekap** | shadcn/ui `Chart` | `recharts@3.11.3` | Untuk ringkasan halaman/hari, estimasi durasi, dan statistik departemen. |
| **Animasi Interaksi** | **Motion** | `motion@15.0.3` | Dipakai seperlunya untuk transisi state yang memperjelas konteks; seragam dengan `hongfilms-landing`. |

---

## Identitas Visual & Tipografi

Di Linux, Tauri menggunakan PNG pertama dalam `bundle.icon` sebagai ikon jendela. Pertahankan `icons/128x128@2x.png` (256 × 256 px) di urutan pertama. HongScript memakai `gtk` 0.19 yang juga digunakan Tauri untuk menyediakan ikon 16, 24, 32, 48, 64, 96, 128 dan 256 px ke panel serta pemilih jendela. Setiap ukuran kecil dihitung langsung dari ikon 256 px saat aplikasi dibuka.

Pertahankan aset [app-icon.png](../assets/app-icon.png) dan palet inti HongScript sebagai CSS variables di Tailwind v4 (`@theme`):

| Fungsi | Nilai |
|---|---|
| Aksi utama & peringatan | `#D32F2F` dan `#B71C1C` |
| Kepala halaman & teks utama | `#14151B` dan `#1A1B22` |
| Permukaan baca & pemisah | `#F5F6F9`, `#FFFFFF`, `#E4E4EA` |
| Tipografi | Font sistem / IBM Plex Sans; **Cousine** (`assets/fonts/Cousine-Regular.ttf`, lisensi `OFL.txt`) untuk jam, nomor scene, dan timecode |

Prioritaskan kontras tema terang dan navigasi keyboard penuh; hindari efek kaca berlebihan pada permukaan baca utama. Pastikan build Docker web selalu menyertakan `assets/fonts/Cousine-Regular.ttf` dan `assets/fonts/OFL.txt` agar tidak menghasilkan 404 saat cache kosong.

## Suara dan pembaruan

- Linux menggunakan `arecord` dari alsa-utils dan `whisper-ctranslate2` 0.5.9 di PATH dengan model `small` yang sudah tersedia lokal. Perekaman dibatasi 15 detik. Berkas sementara dibersihkan saat perintah selesai. Browser yang mendukung SpeechRecognition memakai layanan suara browser.
- Desktop menggunakan `tauri-plugin-updater` 2.14.1. Saluran rilis bertanda tangan dikonfigurasi di `desktop/src-tauri/tauri.release.conf.json` (kunci publik minisign, endpoint HTTPS `https://github.com/hafidzrizqullahprasetya/hongscript/releases/latest/download/latest.json`, dan `bundle.createUpdaterArtifacts: true`). Override saat kompilasi tetap didukung lewat `HONGSCRIPT_UPDATE_URL` dan `HONGSCRIPT_UPDATE_PUBKEY`. Kunci privat disimpan di GitHub Actions secret `TAURI_SIGNING_PRIVATE_KEY`, dan tag `v*` menerbitkan paket `.dmg`, `.app.tar.gz`, `.sig`, serta `latest.json` lewat `.github/workflows/release.yml`. Paket dev tanpa saluran rilis tetap dapat dibuka.
- Pengaturan menyediakan pemeriksaan pembaruan. Desktop yang dikonfigurasi memeriksa dan memasang pembaruan saat aplikasi mulai sebelum editor dimuat. Web memakai service worker. Android dan iOS mengikuti pengaturan toko masing-masing.

### Dikte dan jaringan Mac

HongScript 0.1.4 mengompilasi adaptor AVFoundation dengan crate `cc` versi 1 dan menjalankan [Maleo Whisper Small ID Q8](https://huggingface.co/maleo-ai/whisper-small-id) khusus bahasa Indonesia melalui `whisper-rs` 0.16 khusus macOS 10.15 atau lebih baru. Build membutuhkan Xcode Command Line Tools, CMake dan curl. Konfigurasi Tauri macOS menjalankan `desktop/scripts/prepareVoice.ts` untuk mengunduh `ggml-small-id-q8_0.bin` (264 MB) dari revisi 37a5b9a0fa5739e8e859984dabca44337a45fa55 sekali, memeriksa SHA-256 dan menyertakan model beserta lisensi Apache 2.0 untuk Maleo dan MIT untuk Whisper dan whisper.cpp di Resources/models. Model diabaikan Git. `Info.plist` menjelaskan izin mikrofon. Jalur HTTPS native menginisialisasi provider rustls dengan fitur ring meskipun updater tidak terpasang.
