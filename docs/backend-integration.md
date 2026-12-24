# Kontrak Integrasi Backend (`hongscript` → `hongfilms-platform`)

**Acuan migrasi aktif · 23 Desember 2026** · [Alur Kerja](workflow.md) · [Tech Stack](techstack.md) · [Platform BE & DB](../../hongfilms-platform/docs/techstack.md)

Dokumen ini menjadi kontrak bersama antara frontend **HongScript** (repo ini, `desktop/`) dan backend terpusat **`hongfilms-platform`** (`api.hongfilms.com`, Hono + Drizzle ORM + Better Auth + PostgreSQL 17) agar folder warisan `hongscript/server/` dapat dipensiunkan secara bertahap tanpa memutus Web PWA maupun aplikasi native Tauri 2.

---

## Login macOS versi 0.1.1

Rilis web dan API di `script.hongfilms.com` harus mendukung login perangkat sebelum DMG dibagikan. Pada startup, migrasi Better Auth menambah tabel `deviceCode`. Periksa bahwa `GET /api/account` mengembalikan `desktopLogin: true`. Jalankan `pnpm --dir server exec node --test desktop.test.mjs` untuk menguji alur dengan database sementara.

Aplikasi meminta kode lewat `POST /api/auth/device/code` untuk `hongscript-macos`, lalu membuka `https://script.hongfilms.com/device` di browser sistem. Masuk dengan Google, ketik delapan karakter dari Mac sendiri dalam lima menit dan pilih **Izinkan akses**. Server memeriksa akun Google terverifikasi sebelum menukar kode perangkat sekali melalui `POST /api/auth/device/token`. Aplikasi menyimpan sesi terpisah di Keychain dan mengirimnya lewat Rust hanya ke endpoint yang diizinkan. Keluar dari aplikasi mencabut sesi tersebut. Menutup dialog menghentikan pemeriksaan kode.

Beranda menunjukkan daftar akun secara terpisah dari salinan lokal. Contoh serial hanya dibuat di perangkat saat diminta. Perintah `status` pada `POST /api/project` memeriksa revisi milik akun yang masuk sebelum sinkronisasi, tanpa mengirim isi proyek. Revisi 0 berarti belum ada salinan daring.

## Login dan proyek di HongFilms Platform lokal

[API HongFilms Platform](../../hongfilms-platform/apps/platform/README.md) melayani aplikasi melalui proksi `/api/` di dua port. Keduanya memakai akun Google dan satu database PostgreSQL. Sesi browser dan WebView berbeda.

1. Jalankan migrasi dan API dari repo platform. Gunakan `PUBLIC_ORIGIN=http://localhost:5174`, `PORT=18876` dan kredensial Google di server. Callback Google adalah `http://localhost:5174/api/auth/callback/google`.
2. Dari `desktop/`, jalankan `pnpm run dev:login` untuk halaman masuk di `http://localhost:5174`. Buka alamat ini dengan browser sistem.
3. Untuk pengembangan Web/Tauri di port 5173, aktifkan `HONGSCRIPT_PLATFORM_DEV=1` di `desktop/.env.local`. Jalankan `pnpm --dir desktop run dev:desktop` dari root. Klik **Masuk dengan Google** lalu pilih akun di browser sistem. Setelah Google menyelesaikan autentikasi, HongScript menerima sesi melalui cookie HttpOnly dan meminta fokus jendela kembali. Browser menampilkan petunjuk kembali di `/login-desktop.html` tanpa membuka sesi desktop di browser. Permintaan kedaluwarsa setelah lima menit. Tutup dialog di desktop untuk membatalkan. [Kontrak login desktop](../../hongfilms-platform/docs/hongscript-access.md) menjelaskan pertukaran tiket dan callback. Saat offline, aplikasi desktop tetap membuka ruang kerja lokal secara otomatis.
4. Proyek baru saat sudah masuk disinkronkan ke akun. Proyek lokal sebelumnya perlu persetujuan pemilik untuk pencadangan. Undangan `/akses/<id>` harus dibuka dengan akun penerima. Tautan localhost berlaku di komputer yang menjalankan server.

| Izin | Data dan tindakan |
|---|---|
| Pembaca | Membaca salinan dari revisi terbit untuk kru umum, satu divisi, atau seorang pemain. |
| Editor departemen | Membaca lembar divisi dan menyunting jumlah, kondisi, dan menit persiapan untuk kebutuhan divisinya pada draf aktif. |
| Editor proyek | Menyunting breakdown dan jadwal seluruh proyek. Server mengecualikan catatan pribadi, kontak dan arsip pemilik. |
| Pemilik | Menetapkan revisi, membuat dan menyetujui undangan, serta mencabut akses. |

`GET /api/account` menandai dukungan dengan `collaboration: true`. `POST /api/project` menangani daftar, baca dan simpan proyek milik akun. `POST /api/team` menangani undangan, status, baca dan simpan tim. Versi yang tertinggal ditolak dengan HTTP 409. Undangan memerlukan email terverifikasi serta persetujuan kedua pihak. Mencabut akses menghalangi permintaan berikutnya. Salinan yang sudah diunduh tidak bisa ditarik kembali.

### HongFilms Platform di dev

- Proyek terikat akun memakai aksi `status` saat dibuka dan `save` setelah penyimpanan lokal berhasil. Perubahan memakai nomor versi yang dibuka. Jika koneksi terputus, klien mencoba lagi saat online dan setiap 15 detik selama proyek terbuka. Konflik versi memerlukan peninjauan. Server hanya mengakui pengulangan permintaan yang isinya sama persis pada versi berikutnya.
- Kila memakai `POST /api/chat` untuk sesi pribadi per akun dan `POST /api/hongfilms-ai` (`mode: 'agent' | 'ask' | 'explain' | 'scenes'`) untuk inferensi multi-langkah. `GET /api/account` menandai dukungan agen dinamis melalui `agent: true`. Saat berpindah proyek, riwayat tetap terlihat, sedangkan konteks alat dan memori model dibatasi ke proyek aktif. Hanya proyek terhubung yang mengirim permintaan proyek ke platform.
- `POST /api/team` dengan aksi `inbox` menampilkan undangan. `prepare` menandai kebutuhan editor departemen secara terpisah dari penerbitan Call Sheet. Pemilik melihat jumlah siap di Tim produksi.
- `POST /api/messages` menyediakan daftar grup, 100 pesan terakhir dan pengiriman. Server memeriksa keanggotaan aktif saat membaca dan menulis. Anggota melihat riwayat grup proyek dan grup divisi sesuai undangan. Pesan grup tidak memberikan izin edit kepada Kila.

Lingkungan lokal menggunakan API TypeScript di `apps/platform`. Konfigurasi deploy produksi lama masih memerlukan `server/`. SSO lintas subdomain dan login native pada paket rilis belum dialihkan.

## 1. Kondisi Sekarang vs Target Arsitektur

```mermaid
flowchart LR
  subgraph NOW["Saat Ini (Transisi)"]
    FE1["Web PWA (script.hongfilms.com)"] -->|"Same-origin /api/* (nginx proxy)"| LEGACY["hongscript/server (app.mjs :8888)"]
    LEGACY --> PG1["Postgres lokal (compose.yml)"]
    TAURI1["Tauri 2 (Desktop/iOS/Android)"] -->|"served = false (lokal saja)"| LOCAL1["File JSON lokal"]
  end

  subgraph TARGET["Target (hongfilms-platform)"]
    FE2["Web PWA (script.hongfilms.com)"] -->|"VITE_API_BASE_URL + Cookie .hongfilms.com"| API["api.hongfilms.com (hongfilms-platform: Hono RPC + Better Auth)"]
    TAURI2["Tauri 2 (Desktop/iOS/Android)"] -->|"VITE_API_BASE_URL + Bearer/Session + Deep Link"| API
    FE2 -.->|"Backup offline"| IDB["IndexedDB (TanStack Query Persist + lokal)"]
    TAURI2 -.->|"Backup offline"| LOCAL2["Atomic JSON lokal (src/project.rs)"]
    API --> PG2["PostgreSQL 17 bersama (Drizzle ORM)"]
    API --> AI2["AI Proxy & RAG (Vercel AI SDK / Qwen / BGE-M3)"]
  end
```

### Hal yang Harus Diubah Saat Memutus `hongscript/server/`

| Area | Kondisi Kode Aktif (`hongscript`) | Target di `hongfilms-platform` |
|---|---|---|
| **Base URL API** | Hardcode relative `/api/...` di [Account.tsx](../desktop/src/features/account/Account.tsx) & [agentSession.ts](../desktop/src/domain/agent/agentSession.ts) | Satu klien terpusat membaca `import.meta.env.VITE_API_BASE_URL` (contoh `https://api.hongfilms.com`), memakai Hono RPC (`hc<AppType>`) + TanStack Query v5 |
| **Koneksi Tauri 2** | `served = !native && http(s):` menonaktifkan login & cloud sync di Desktop/iOS/Android | Aktifkan mode online untuk Web dan Tauri bila `VITE_API_BASE_URL` tersedia; gunakan OAuth via browser sistem + deep link callback (`hongscript://auth/callback`) dan token sesi aman |
| **Auth & Cookie Web** | Cookie same-origin (`cookiePrefix: 'hongscript'`), `credentials: 'same-origin'` | Better Auth SSO lintas subdomain (`domain: '.hongfilms.com'`, `HttpOnly`, `Secure`, `SameSite=Lax`) + `credentials: 'include'` |
| **CORS & `trustedOrigins`** | Hanya menerima `PUBLIC_ORIGIN` tunggal (`https://script.hongfilms.com`) | Izinkan origin resmi: `https://script.hongfilms.com`, `http://localhost:5173`, `tauri://localhost`, `http://tauri.localhost` |
| **CSP Nginx Web** | `connect-src 'self'` di [deploy/web.conf](../deploy/web.conf) dan proxy `/api/` ke `api:8888` | Perluas `connect-src 'self' https://api.hongfilms.com` (serta host storage bila ada unggah berkas) dan hapus blok proxy internal `api:8888` setelah migrasi selesai |
| **AI Client** | `POST /api/hongfilms-ai` custom JSON + `POST /api/ask` | Streaming via `@ai-sdk/react` (`useChat` + `DefaultChatTransport`) sambil mempertahankan batas privasi dan verifikasi tool-call di klien |

---

## 2. Kontrak Endpoint Baseline (Wajib Ada Sebelum `server/` Dihapus)

Seluruh endpoint di bawah berasal dari implementasi aktif `server/app.mjs`, `server/workspace.mjs`, `server/team.mjs`, `server/hongAI.mjs`, `server/qwenChat.mjs`, `server/rag.mjs`, dan `server/qwen.mjs`.

| Domain | Endpoint Lama (`server/`) | Tujuan & Aturan Wajib | Target Modul `hongfilms-platform` |
|---|---|---|---|
| **Kesehatan** | `GET /api/health` | Cek koneksi PostgreSQL (`SELECT 1`), kembalikan status `{ ok, storage, auth, providers }` | `GET /health` atau `GET /api/health` |
| **Autentikasi SSO** | `* /api/auth/*` | Handler Better Auth (Google & Apple OAuth, callback, session, sign-out, rate limit 60 req/60s) | Better Auth bersama lintas HongScript & HongLog |
| **Profil & Kemampuan Akun** | `GET /api/account` | Kembalikan `{ providers, name, email, account, ai, googleAccount }` tanpa cache (`Cache-Control: no-store`); `googleAccount` dicek dari tabel `"account"` (`providerId = 'google'`) | `GET /api/hongscript/account` atau endpoint sesi platform |
| **Sinkronisasi Proyek** | `POST /api/project` (`action`: `list`, `read`, `save`) | Batas body 8 MB. `list` hanya mengembalikan metadata (`key`, `name` ≤ 160 char, `revision`, `updated`), tanpa `payload`. `save` wajib `consent: true`, `payload.type === 'schedule'`, `key === payload.id`, dan optimistic concurrency (`revision === 0` insert / `revision = $rev` update → **409 Conflict** bila versi server lebih baru). | REST / Hono RPC `/api/hongscript/projects` (`GET`, `GET /:key`, `PUT /:key`) |
| **Riwayat Chat AI** | `POST /api/chat` (`action`: `list`, `read`, `append`, `delete`) | Wajib `googleAccount`. Batas body 40 KB. `scope` berpola `home` atau `project-<id>`, `session` opsional UUID. `append` membatasi `question` ≤ 2400 char, `answer` ≤ 6000 char, validasi `destination` terhadap `agentTools.destinations`, simpan maksimal 20 giliran terbaru per sesi. `delete` wajib `confirm: true`. | `/api/hongscript/chats` |
| **Akses Divisi Lapangan** | `POST /api/team` (`action`: `list`, `invite`, `accept`, `decline`, `approve`, `revoke`, `read`, `feedback`) | Wajib `user.emailVerified`. `invite` wajib `confirm: true` dan arsip terbit sudah ada di `workspace`; snapshot dihitung lewat `fieldCopy()` (tanpa `details.private`, kontak, maupun sinopsis). `feedback` khusus `division <> 'Pembaca'`, ≤ 1500 char, CAS `version` → **409 Conflict**. `revoke` mengosongkan `snapshot = '[]'` & `feedback = ''`. | `/api/hongscript/field-access` |
| **Tanya HongFilms (Agent)** | `POST /api/hongfilms-ai` | Wajib `googleAccount` + `consent: true`, batas body 13 KB, rate limit 10 req/menit/user. Mode `ask`, `scenes` (1-8 adegan), `explain`. Tidak pernah menerima dokumen proyek mentah maupun `details.private`. | `/api/hongscript/ai/chat` (AI SDK streaming / structured tools) |
| **RAG Kutipan & Contoh** | `POST /api/ask`, `POST /api/example` | `/api/ask` wajib login + `consent: true` + ≤ 12 sumber yang disetujui; mengembalikan kutipan terverifikasi verbatim substring. `/api/example` hanya menerima indeks integer pertanyaan tetap (tidak menerima prompt mentah anonim). | `/api/hongscript/ai/ask` |

---

## 3. Skema Data PostgreSQL 17 (Kontrak Kepemilikan & Konkurensi)

Tabel yang wajib dimigrasikan ke skema Drizzle ORM di `hongfilms-platform`:

1. **Tabel Better Auth bersama**: `"user"`, `"account"`, `"session"`, `"verification"` (dipakai lintas produk HongFilms; kolom `emailVerified` wajib tetap ada untuk `field_access`).
2. **`workspace`** *(proyek tersimpan)*:
   - Kunci utama komposit `(owner_id, key)`, FK `owner_id -> user.id ON DELETE CASCADE`.
   - Kolom: `revision integer NOT NULL`, `payload jsonb NOT NULL`, `updated timestamptz DEFAULT now()`.
   - Invarian: setiap mutasi memeriksa kecocokan `owner_id` dari sesi (bukan percaya mentah ke body) dan `revision` CAS agar tidak menimpa revisi lebih baru.
3. **`chat_history`** *(transkrip obrolan UI)*:
   - Kunci utama komposit `(owner_id, scope)`, FK `owner_id -> user.id ON DELETE CASCADE`.
   - Kolom: `turns jsonb NOT NULL` (maksimal 20 item per sesi; terpisah dari input inferensi dan dokumen terbit).
4. **`field_access`** *(distribusi jadwal divisi lapangan)*:
   - PK `id text`, `UNIQUE(owner_id, project, archive, recipient)`, FK `owner_id` & `member_id -> user.id ON DELETE CASCADE`.
   - Kolom: `project`, `archive`, `label`, `recipient`, `division`, `state` (`pending` | `waiting` | `declined` | `active` | `revoked`), `snapshot jsonb`, `feedback text`, `version int`, `created timestamptz`.

---

## 4. Kontrak Error, Keamanan & Mode Offline

- **Kode status HTTP konsisten**:
  - `400` payload/skema tidak valid
  - `401` sesi habis/belum masuk (FE memicu event `hongscript-session` agar UI menyegarkan status akun tanpa membuang draf lokal)
  - `403` akun tidak berhak (misal belum login Google untuk AI, email belum terverifikasi untuk `field_access`, atau origin tidak sah)
  - `404` proyek/salinan tidak ditemukan
  - `409` konflik revisi (`workspace.revision` atau `field_access.version`) atau akun aktif berubah — FE wajib menawarkan `Buka salinan akun` tanpa menimpa draf lokal
  - `413` berkas melebihi batas ukuran (FE mengarahkan simpan cadangan JSON lokal)
  - `429` rate limit / antrean AI penuh
  - `503` layanan tidak tersedia (data lokal tetap dapat dipakai penuh)
- **Aturan Offline-First Backup**:
  - Setiap perubahan pengguna **selalu** ditulis lebih dulu ke penyimpanan lokal (IndexedDB `hongscript-local` di Web PWA atau file atomik `src/project.rs` di Tauri), baru disinkronkan asinkron ke `api.hongfilms.com`.
  - Kegagalan jaringan tidak boleh memblokir edit, undo/redo, atau ekspor PDF/CSV/Excel lokal.
- **Batas Privasi Mutlak**:
  - `details.private`, foto referensi lokal tanpa persetujuan, dan catatan Red Flag pribadi tidak boleh dikirim ke endpoint AI maupun tersimpan di `field_access.snapshot`.

---

## 5. Rencana Ekstensi Kontrak v2 (Diisi Setelah Bedah Referensi)

Area API baru yang disiapkan untuk fase rombak v2 di `hongfilms-platform` (akan dikunci skema lengkapnya setelah analisis referensi UI & sampel produksi):
- **Notifikasi produksi**: daftar notifikasi perubahan jadwal/revisi/undangan & status terbaca (`notif`).
- **Pesan & diskusi kru per adegan/hari**: kanal komunikasi tim produksi & lampiran (`messages`).
- **Object storage berkas**: unggah naskah PDF, foto continuity, dan lampiran referensi lewat presigned URL agar `payload` JSON `workspace` tetap ringan.
- **Ekspor & arsip terpusat**: penyimpanan PDF Call Sheet / DOOD / Master Breakdown per versi terbit untuk distribusi kru.

---

## 6. Checklist Pensiunkan `hongscript/server/`

Folder `server/` dan layanan `db`/`api` di [deploy/compose.yml](../deploy/compose.yml) baru boleh dihapus setelah seluruh syarat berikut terpenuhi:
- [ ] Seluruh endpoint baseline pada Bagian 2 aktif dan lolos uji integrasi di `hongfilms-platform` (`api.hongfilms.com`).
- [ ] Migrasi data PostgreSQL (`user`/`account`, `workspace`, `chat_history`, `field_access`) terverifikasi tanpa kehilangan revisi.
- [ ] Klien FE di `desktop/` sudah beralih ke `VITE_API_BASE_URL` (Hono RPC + TanStack Query + Better Auth client) dan teruji di **Web PWA** maupun **Tauri 2 Desktop/Mobile**.
- [ ] [deploy/web.conf](../deploy/web.conf) sudah mengizinkan `connect-src` ke `api.hongfilms.com` dan tidak lagi mem-proxy `/api/` ke container lokal.
- [ ] Job CI `server-postgres` di [.github/workflows/ci.yml](../.github/workflows/ci.yml) dipindahkan ke CI repo `hongfilms-platform`.
