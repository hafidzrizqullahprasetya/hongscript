# HongScript

Aplikasi breakdown naskah, penjadwalan produksi film (stripboard), kalender syuting, DOOD, rekap departemen, laporan PDF/CSV/Excel, dan asisten AI **Tanya HongFilms** untuk astrada serta tim produksi.

Berjalan lintas **Web PWA**, **Desktop (Linux/macOS/Windows)**, **iPadOS/iOS**, dan **Android** dari satu codebase UI (`desktop/` + Tauri 2 + mesin inti Rust `src/`).

## Dokumentasi

- [Panduan kerja & perintah lengkap (AGENTS.md)](AGENTS.md)
- [Arsitektur & alur kerja kode aktif](docs/workflow.md)
- [Kontrak integrasi backend (`hongfilms-platform`)](docs/backend-integration.md)
- [Indeks dokumentasi (docs/)](docs/README.md)
- [Tech stack resmi](docs/techstack.md)
- [Alur branch & rilis](docs/branches.md)

## Menjalankan Secara Lokal

HongScript menggunakan **Node.js 26.15.1 LTS**, **pnpm 12.21.0**, dan **Rust** (edisi 2024).

Saat instalasi, pnpm menyiapkan Node.js untuk skrip di `desktop/` dan `server/`. Versi bawaan terminal bisa berbeda. Untuk menjalankan `node` langsung dari root repo, gunakan versi di [`.node-version`](.node-version).

```sh
# Instal dependensi frontend sekali di awal
pnpm --dir desktop install --frozen-lockfile
pnpm --dir desktop exec node --version  # v26.15.1

# Web PWA (browser di http://localhost:5173)
pnpm --dir desktop run dev

# Aplikasi Desktop native Tauri 2 (hot reload UI + auto rebuild Rust)
pnpm --dir desktop run dev:desktop

# Uji penuh (typecheck, 109 unit test domain/UI/PDF, dan build web)
pnpm --dir desktop run typecheck && pnpm --dir desktop run test && pnpm --dir desktop run web

# Uji mesin inti Rust & backend Tauri
cargo test --release --all-targets --locked
cargo test --release --locked --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml
```
