# HongScript

Aplikasi breakdown naskah, penjadwalan produksi film, continuity, rekap departemen, laporan PDF/CSV/Excel, dan asisten RAG **Tanya HongScript** untuk astrada dan tim produksi.

## Struktur Proyek

| Folder | Isi |
|---|---|
| `src/` | Mesin inti Rust (`model`, `project`, `review`, `schedule`, `pdf`, `app`) |
| `desktop/` | Aplikasi Tauri + React + TypeScript (Desktop Linux/Mac/Windows, Web PWA, iPad) & logika domain `desktop/production/` |
| `server/` | Server API Better Auth + PostgreSQL 17, kontrol akses divisi (`team.mjs`), RAG hybrid BGE-M3 + Qwen4 (`rag.mjs`, `qwen.mjs`, `local.mjs`) |
| `pilot/` | Simulasi sinkronisasi tim multi-perangkat (SQLite + JWT) dan evaluasi RAG |
| `scripts/` | Skrip verifikasi M1, tim/divisi, RAG, dan round-trip Excel (`worksheet.py`) |
| `deploy/` | Dockerfile web & API, `compose.yml` Dokploy, build portofolio landing |
| `docs/` & `tasks/` | PRD, roadmap M0–M7, techstack, laporan uji, checklist |

## Alur Branch & Commit

Mulai dari `origin/dev`. PR fitur menuju `dev`, lalu PR rilis dari `dev` ke `main` (produksi). Lihat [alur branch](docs/branches.md).

- Buat branch **per fitur**, bukan per nama anggota:
  - `feat/<fitur>` · `fix/<masalah>` · `docs/<topik>` · `chore/<tugas>`
- Gunakan Conventional Commits bahasa Indonesia (`feat(scope): ...`, `fix(scope): ...`, `docs(scope): ...`, `test(scope): ...`) tanpa atribusi AI.
- Pastikan seluruh pengujian area terdampak lulus sebelum commit/PR, dan perbarui `docs/` pada commit yang sama bila perilaku/kontrak berubah.

## Perintah Uji Utama

```sh
# 1. Mesin inti Rust
cargo test --release --all-targets --locked

# 2. Domain produksi, RAG lokal, dan typecheck frontend
node --test desktop/production/test.mjs
(cd desktop && pnpm exec tsc --noEmit && pnpm run web)

# 3. Tauri Rust backend
cargo test --release --locked --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml

# 4. Excel worksheet round-trip (butuh openpyxl 3.1.5)
python3 -B scripts/test_worksheet.py

# 5. API & akses tim PostgreSQL (memerlukan Docker/PostgreSQL)
bash scripts/check-field.sh
```

> Gunakan Node.js 24 dan pnpm 12.21.0. Jalankan `pnpm install --frozen-lockfile` di setiap paket yang diuji.

## Kontrak Penting

- **Offline-first & aman**: perubahan selalu lewat salinan lokal/draf; catatan pribadi (`private`) tidak boleh masuk dokumen publik, ekspor call sheet, atau pencarian AI.
- **Kendali pengguna di AI**: perubahan jadwal lewat Tanya wajib melalui pratinjau & konfirmasi; hitungan jam kerja/panggilan selalu dihitung deterministik dari draf aktif; kutipan RAG diverifikasi terhadap sumber yang disetujui.
- **Dependensi & rahasia**: catat dependensi baru di `docs/techstack.md`; jangan pernah commit `.env`, `oauth.env`, token, atau kunci privat.

## CI/CD & Auto-Deploy Dokploy

- **Auto-Deploy Dokploy langsung dari `main`**: stack `HongScript` di Dokploy memakai sumber Git (`https://github.com/hafidzrizqullahprasetya/hongscript.git`, branch `main`, compose `./deploy/compose.yml`, `autoDeploy: true`) dengan multi-stage Dockerfile (`deploy/web.Dockerfile`, `deploy/api.Dockerfile`). Cukup pasang **Webhook URL** dari Dokploy di **GitHub Repo → Settings → Webhooks** (event `push`) agar setiap merge/push ke `main` langsung memicu build & deploy otomatis.
- **GitHub Actions** (`.github/workflows/ci.yml` dan `.github/workflows/deploy.yml`): sudah siap jalan otomatis pada PR/push ke `main` begitu GitHub Actions aktif pada akun.
