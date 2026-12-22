# HongScript

Aplikasi breakdown naskah, penjadwalan produksi film, continuity, rekap departemen, laporan PDF/CSV/Excel, dan asisten AI **Tanya HongFilms** untuk astrada dan tim produksi — berjalan lintas **Web PWA**, **Desktop (Linux/macOS/Windows)**, **iPadOS/iOS**, dan **Android** dari satu codebase UI.

## Arsitektur & Relasi Repo

- **Frontend & App Shell (repo ini)**: `desktop/` (React + Vite + Tailwind CSS v4 + shadcn/ui Base UI) dibungkus **Tauri 2** (`desktop/src-tauri/`) + mesin inti Rust (`src/`) untuk kalkulasi jadwal dan ekspor PDF native. UI desktop lama **`egui`/`eframe` dihapus/dipensiunkan**.
- **Backend & Database bersama (`../hongfilms-platform`)**: seluruh autentikasi SSO (Better Auth), PostgreSQL 17 (Drizzle ORM), billing, storage berkas, dan proxy AI dipusatkan di repo **`hongfilms-platform`** (Dokploy + Docker Compose) agar reusable lintas HongScript, HongLog (`log.hongfilms.com`), dan Landing (`hongfilms.com`).
- **Transisi**: folder `server/` di repo ini bersifat warisan dan dipensiunkan bertahap setelah endpoint `workspace`, `chat_history`, `field_access`, dan AI pindah penuh ke `hongfilms-platform`.
- **Mode kerja data**: **online-capable** ke `api.hongfilms.com` (Hono RPC + TanStack Query) dengan **offline sebagai backup lokal** (IndexedDB di Web PWA, penyimpanan lokal/JSON di Tauri) agar draf tetap aman saat tidak ada sinyal di lokasi syuting.

## Tech Stack Standar (Terverifikasi Desember 2026)

> Gunakan **Node.js 24 LTS**, **pnpm 12.21.0**, dan **TypeScript `~6.0.3`** *(dikunci di 6.0.x sampai `typescript-eslint` mendukung TS 7)*. Detail lengkap & sumber resmi ada di [docs/techstack.md](docs/techstack.md).

| Layer | Pustaka Standar |
|---|---|
| **App Shell** | Tauri 2 (`@tauri-apps/api`, `@tauri-apps/cli`) untuk Desktop, iOS/iPadOS, Android + Web PWA; Rust edisi 2024 (tanpa `egui`/`eframe`) |
| **Core UI** | React 19 + Vite 8 (`@vitejs/plugin-react`) + Tailwind CSS 4 (`@tailwindcss/vite`) + `tw-animate-css` |
| **Komponen Dasar** | **shadcn/ui (Base UI default, `@base-ui/react`)** untuk Card, Button, Dialog, Drawer/Sheet, Tabs, Select, Combobox, Popover, Tooltip, Dropdown, Badge, Skeleton, Alert, Switch, Checkbox, Input, Separator |
| **Ikon** | Phosphor Icons (`@phosphor-icons/react`, `iconLibrary: "phosphor"` di `components.json`) |
| **Tabel & Daftar Panjang** | shadcn/ui `Table` + **TanStack Table v9** (`@tanstack/react-table`) + **TanStack Virtual v3** (`@tanstack/react-virtual`) |
| **Form & Validasi** | shadcn/ui `Field` + **React Hook Form** (`react-hook-form`, `@hookform/resolvers`) + **Zod v4** |
| **Notifikasi / Toast** | **Sonner** (`sonner` via `shadcn add sonner`) |
| **Kalender & Date Picker** | shadcn/ui `Calendar` & `Date Picker` (**React DayPicker v10** + **`date-fns` v4**) |
| **Command Palette** | shadcn/ui `Command` (**`cmdk`**) untuk pencarian `Ctrl+K` / `Cmd+K` |
| **Drag & Drop** | **dnd-kit** (`@dnd-kit/core` + `@dnd-kit/sortable`) untuk stripboard & urutan adegan/hari |
| **Panel Split & Grafik** | shadcn/ui `Resizable` (`react-resizable-panels`), shadcn/ui `Chart` (`recharts`), dan `motion` seperlunya |
| **Server State & Offline Backup** | **TanStack Query v5** + `@tanstack/react-query-persist-client` + `idb-keyval` (IndexedDB), `zustand` (UI state lokal), Hono RPC (`hc<AppType>`) |
| **AI Client** | **Vercel AI SDK** (`@ai-sdk/react` `useChat` + `DefaultChatTransport`) ke `hongfilms-platform` |
| **Dokumen & Naskah** | `pdfjs-dist` (baca naskah PDF), `pdf-lib` (PDF web), eksportir Rust (Tauri), CSV/Excel |

## Struktur Proyek

| Folder | Isi |
|---|---|
| `src/` | Mesin inti Rust (`model`, `project`, `review`, `schedule`, `pdf`) — tanpa UI `egui` |
| `desktop/` | Frontend multi-platform (Web PWA + Tauri 2 Desktop/iOS/iPad/Android): `src/domain/`, `src/features/`, `src/components/ui/`, `src/styles/`, `src-tauri/` |
| `server/` | *(Warisan / transisi)* API lokal lama sebelum migrasi penuh ke `hongfilms-platform` |
| `scripts/` | Skrip uji round-trip Excel (`worksheet.py`, `test_worksheet.py`) |
| `deploy/` | Dockerfile web/api & konfigurasi Dokploy (`compose.yml`) |
| `docs/` | Dokumentasi aktif: [techstack](docs/techstack.md), [alur branch](docs/branches.md), [referensi UI & sampel](docs/references/README.md) |

## Alur Branch & Commit

Mulai dari `origin/dev`. Nama dan cakupan branch kerja bebas (boleh satu branch besar untuk banyak perubahan sekaligus), arahkan PR ke `dev`, lalu rilis lewat PR `dev` ke `main` (produksi). Lihat [alur branch](docs/branches.md).

- Gunakan Conventional Commits bahasa Indonesia (`feat(scope): ...`, `fix(scope): ...`, `docs(scope): ...`, `test(scope): ...`) tanpa atribusi AI.
- Pastikan seluruh pengujian area terdampak lulus sebelum commit/PR, dan perbarui `docs/` pada commit yang sama bila perilaku/kontrak berubah.

## Perintah Dev, Debug, Build & Uji

> Jalankan `pnpm --dir desktop install --frozen-lockfile` sekali sebelum mulai. Semua perintah di bawah dijalankan dari root repo.

### 1. Dev & Live Reload

```sh
# Web PWA di browser (paling cepat untuk rombak UI + cek responsif HP/iPad/Desktop di DevTools)
pnpm --dir desktop run dev

# Desktop Tauri 2 (Linux / macOS / Windows — hot reload Vite + backend Rust + WebView DevTools)
pnpm --dir desktop run dev:desktop

# Android Emulator / HP Android via USB (butuh Android SDK + NDK + Rust android targets)
pnpm --dir desktop run android:init   # sekali saat setup awal
pnpm --dir desktop run dev:android

# iOS / iPadOS Simulator atau iPad fisik (butuh macOS + Xcode)
pnpm --dir desktop run ios:init       # sekali saat setup awal
pnpm --dir desktop run dev:ios
```

### 2. Panduan Debugging per Platform

- **Web PWA (`http://localhost:5173`)**: buka **Chrome / Edge DevTools (`F12`)** untuk DOM, Console, Network, Application → IndexedDB (offline backup), dan **Device Toolbar (`Ctrl+Shift+M`)** untuk simulasi ukuran layar iPhone, Android, dan iPad.
- **Desktop Tauri 2 (`dev:desktop`)**:
  - **Frontend / WebView**: klik kanan di jendela aplikasi → **Inspect Element** (atau `Ctrl+Shift+I` di Linux/Windows, `Cmd+Option+I` di macOS).
  - **Backend Rust**: log `println!`/`eprintln!` tampil langsung di terminal `tauri dev`. Untuk log lebih detail & stack trace, jalankan:
    ```sh
    RUST_LOG=debug RUST_BACKTRACE=1 pnpm --dir desktop run dev:desktop
    ```
- **Android (`dev:android`)**:
  - **WebView**: buka **`chrome://inspect/#devices`** di Chrome desktop, lalu klik **inspect** pada target WebView HongScript.
  - **Rust / Native log**: jalankan `adb logcat | grep -i -E "hongscript|tauri|rust"`.
- **iOS / iPadOS (`dev:ios`, di macOS)**:
  - **WebView**: aktifkan *Settings → Safari → Advanced → Web Inspector* di perangkat, lalu buka **Safari macOS → Develop → [Perangkat/Simulator] → HongScript**.
  - **Rust / Native log**: pantau langsung di console **Xcode** atau terminal `tauri ios dev`.

### 3. Build Produksi

```sh
# Web PWA (uji PDF + typecheck + Vite build + paket offline)
pnpm --dir desktop run web

# Pratinjau HTML mandiri offline (jalankan setelah build web)
pnpm --dir desktop run preview:offline

# Desktop Tauri 2 (jalankan pada OS target masing-masing atau via GitHub Actions)
pnpm --dir desktop run linux          # .deb (Linux)
pnpm --dir desktop run mac            # .app & .dmg (macOS)
pnpm --dir desktop run windows        # NSIS .exe (Windows)

# Mobile Tauri 2
pnpm --dir desktop run android        # .apk / .aab (Android)
pnpm --dir desktop run ios            # .ipa (iOS / iPadOS, di macOS)
```

### 4. Perintah Uji Utama

```sh
# 1. Typecheck, uji domain/frontend, dan build web
pnpm --dir desktop run typecheck && pnpm --dir desktop run test && pnpm --dir desktop run web

# 2. Mesin inti Rust
cargo test --release --all-targets --locked

# 3. Tauri Rust backend
cargo test --release --locked --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml

# 4. Excel worksheet round-trip (butuh openpyxl 3.1.5)
python3 -B scripts/test_worksheet.py
```

## Kontrak Penting

- **Standarisasi UI**: jangan menambah pustaka komponen UI lain (misal MUI, Ant Design, Radix manual, Bootstrap) di luar tabel **Tech Stack Standar** di atas. Semua komponen baru mengikuti shadcn/ui (Base UI) + Tailwind CSS v4 + Phosphor Icons.
- **Offline backup & privasi**: selalu simpan draf lokal sebagai backup; catatan pribadi (`private`) tidak boleh masuk dokumen publik, ekspor call sheet, atau konteks pencarian AI.
- **Kendali pengguna di AI**: perubahan jadwal lewat Tanya HongFilms wajib melalui pratinjau & konfirmasi; hitungan jam kerja/panggilan selalu dihitung deterministik dari data aktif; kutipan RAG diverifikasi terhadap sumber yang disetujui.
- **Dependensi & rahasia**: catat dependensi baru di [docs/techstack.md](docs/techstack.md); jangan pernah commit `.env`, `oauth.env`, token, atau kunci privat.

## CI/CD & Auto-Deploy Dokploy

- **Auto-Deploy Dokploy langsung dari `main`**: stack `HongScript` di Dokploy memakai sumber Git (`https://github.com/hafidzrizqullahprasetya/hongscript.git`, branch `main`, compose `./deploy/compose.yml`, `autoDeploy: true`).
- **GitHub Actions** (`.github/workflows/ci.yml`, `.github/workflows/branches.yml`, `.github/workflows/deploy.yml`): memvalidasi build, pengujian, dan rilis ke `main` dari `dev`.
