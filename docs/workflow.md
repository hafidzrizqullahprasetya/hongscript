# Arsitektur & Alur Kerja HongScript (Kode Aktif)

**Acuan kode aktif · 22 Desember 2026** · [Tech Stack](techstack.md) · [Alur Branch](branches.md) · [Panduan Agent](../AGENTS.md)

Dokumen ini memetakan arsitektur, alur kerja pengguna, model data, laporan, asisten AI, privasi lapangan, dan pengujian HongScript sebagaimana berjalan di kode aktif saat ini (`src/`, `desktop/`, `desktop/src-tauri/`, `server/`, `scripts/`).

---

## Ringkasan Arsitektur Lintas Platform

Satu codebase UI React (`desktop/main.tsx` + `desktop/src/`) berjalan di atas dua runtime utama dan berbagi skema dokumen JSON versi `1` (`Schedule` + `contents.production`) dengan mesin inti Rust (`src/`).

```mermaid
flowchart TB
  UI["Frontend React 19 + Tailwind v4 + shadcn Base UI (desktop/src/features & components)"]
  DOM["Mesin Domain TypeScript (desktop/src/domain & domain/agent)"]
  BRIDGE["Jembatan Persistensi & Surface (desktop/src/lib/data.ts)"]

  UI --> DOM
  UI --> BRIDGE

  subgraph WEB["Web PWA (desktop/src/web/)"]
    IDB["IndexedDB 'hongscript-local' + localStorage"]
    PDFLIB["PDF Client (pdf-lib) & Excel (.xlsx)"]
    SW["Service Worker (offline.js)"]
  end

  subgraph TAURI["Tauri 2 Native (desktop/src-tauri/src/lib.rs)"]
    IPC["Tauri IPC Commands (11 command)"]
    RUST["Mesin Inti Rust (src/: model, project, review, schedule, pdf, callsheet, reports, davinci)"]
    FS["Atomic JSON + .bak/.draft (app_local_data_dir/projects/)"]
  end

  subgraph API["Backend Transisi (server/ -> menuju hongfilms-platform)"]
    AUTH["Better Auth (Google/Apple OAuth)"]
    PG["PostgreSQL 17 (workspace, chat_history, field_access)"]
    AI["AI & RAG Proxy (/api/hongfilms-ai, /api/ask, bge-m3 + qwen4)"]
  end

  BRIDGE -->|"Web (!native)"| WEB
  BRIDGE -->|"Desktop / iOS / Android (native)"| TAURI
  IPC --> RUST
  RUST --> FS
  UI -.->|"Online sync & AI (served)"| API
```

---

## 1. Alur Kerja Pengguna End-to-End

### 1.1 Gerbang Masuk, Beranda & Persiapan Proyek

1. **Gerbang Akun (`GoogleGate` di `desktop/src/features/home/Home.tsx`)**:
   - Pada web terkelola (`requireGoogle`), pengguna diminta masuk lewat Google OAuth (Better Auth) sebelum membuka ruang kerja; saat offline, identitas akun terakhir dibaca dari `hongscript.offline-account` agar draf lokal tetap bisa dibuka.
   - Pada Tauri 2 native (`served = false`), aplikasi langsung berjalan lokal tanpa gerbang login daring.
2. **Beranda (`Home.tsx`)**:
   - **Aksi utama**: `Buat proyek` (judul, zona waktu `WIB`/`WITA`/`WIT`, tanggal mulai opsional), `Buka proyek` (daftar proyek lokal + `Contoh serial` Zona Merah + impor cadangan `.json`/`.mmsj` + tab `Proyek akun` saat login + folder `Sampah` dengan pemulihan), dan `Alur kerja lengkap` (pembaca 17 bab `WorkflowReader.tsx`).
   - **Kartu `Urutan kerja kru`**: 6 tahap produksi (`Breakdown`, `Papan`, `Elemen`, `Kalender`, `DOOD`, `Laporan`) yang langsung membuka bab panduan terkait.
   - **Daftar `Proyek di perangkat ini`**: membuka salinan lokal atau memindahkan salinan non-aktif ke Sampah.
3. **Persiapan Proyek Kosong (`/proyek/<key>/persiapan`)**:
   - Proyek baru tanpa adegan ditandai `production.preparing = true` agar lolos validasi `has_breakdown` di Rust/TS.
   - Pengguna memilih `Ketik adegan` (`NewScene`) atau `Impor naskah` (`ScriptImport`), serta dapat mengganti judul langsung di tempat (`RecordActions`).

### 1.2 Enam Layar Ruang Kerja Utama & Rute URL

Di dalam proyek aktif (`desktop/src/features/planner/Planner.tsx`), navigasi menampilkan 6 tab utama (urutan di `workspaceTabs` pada `ControlHelp.tsx`):

| Urutan | Tab | Slug URL (`routes.ts`) | Komponen Utama | Alur & Fitur Aktif |
|---|---|---|---|---|
| 1 | **Breakdown** | `/proyek/<key>/breakdown` | `BreakdownView.tsx`, `SceneInspector.tsx`, `Editor.tsx`, `ScriptImport.tsx` | Tampilan 3 kolom berurutan naskah: daftar adegan + pencarian + `Impor naskah`; inspektor adegan (sinopsis, set, lokasi, INT/EXT, waktu, halaman per-8, durasi syuting, `Edit`, `Salin`, `Pecah` menjadi 3 bagian, `Hapus adegan`); panel `Kebutuhan produksi` (`Tambah elemen`, `Jumlah & hitung harian`, `Detail pemakaian elemen`, `Info layar & cahaya`). |
| 2 | **Elemen** | `/proyek/<key>/elemen` | `ElementsView.tsx` | Katalog kategori & elemen: tambah/ubah/hapus kategori kustom, cari elemen, tautkan ke adegan aktif, edit nama/pemain/properti kustom, atur `Red Flag` ketersediaan, tautkan elemen pendamping (`Tautkan`), unggah foto referensi (JPG/PNG/WebP ≤ 1 MB), `Kelola ID` (kunci & urut ulang `boardId`), `Gabungkan elemen` lintas papan, hapus dengan cek integritas, dan daftar kemunculan adegan. |
| 3 | **Papan** | `/proyek/<key>/papan` | `StripboardView.tsx`, `Board.tsx`, `LanePanel.tsx`, `StripSortPreview.tsx` | Stripboard seret-dan-lepas + multi-seleksi: header hari syuting (`boardRows`), wadah `Belum terjadwal` & `Cadangan` (boneyard), banner jadwal & banner unit, filter pencarian/hari/unit, 4 mode tata letak (`Rincian`, `Kalender`, `Dua papan`, `Papan penuh`), 3 palet warna (`Warna lembut`, `Kontras`, `Monokrom`), mode ringkas 1 baris, 7 kolom yang bisa dipilih, pengurutan 1-3 aturan dengan pratinjau langsung (`StripSortPreview`), bagi hari otomatis (`menit`/`halaman`/`durasi layar`), papan alternatif, dan manajemen subpapan (`LanePanel`). |
| 4 | **Kalender** | `/proyek/<key>/kalender` | `CalendarPanel.tsx` | Grid kalender bulanan dengan seret-lepas strip ke tanggal syuting, filter jenis (`all`/`shoot`/`extra`/`alert`) & elemen, `Atur kalender` (tanggal mulai, bitmask hari libur mingguan, pengecualian `specialDays`: hari kerja/libur/perjalanan/tunda), `Tambah/Edit agenda` (`fitting`, `rehearsal`, `travel`, `meeting`, `unavailable`, `other` + warna + Red Flag), dan panel rincian hari terpilih (konflik, agenda, jadwal adegan bertanda waktu). |
| 5 | **DOOD** | `/proyek/<key>/dood` | `WorkView.tsx` | Matriks *Day Out of Days* per unit & kategori: urutan multi-kunci (`name`, `work`, `id`, `first` + 3 pemecah seri), kustomisasi kode (`S`/`W`/`F`), balik sumbu tabel (`Tanggal di kiri` / `Tanggal di atas`), klik sel langsung melompat ke adegan terkait di `Papan`, indikator konflik/tidak tersedia (`X`), dan modal `Aturan kerja` per elemen (`hold`, `drop`, `gap`). |
| 6 | **Laporan** | `/proyek/<key>/laporan` | `ReportView.tsx`, `Documents.tsx` | Pemilih 12 laporan perencanaan dengan filter rentang tanggal, unit, kategori, departemen, dan opsi khusus tiap laporan; pratinjau tabel HTML langsung; ekspor **PDF**, **Excel (`.xlsx`)**, **CSV**, dan **Pratinjau cetak** (web). |

**Query string rute web (`desktop/src/domain/routes.ts` & `useAddress.ts`)**:
- `adegan=<sceneId>`, `tanggal=YYYY-MM-DD`, `acara=<eventKey>`, `banner=<stripId>`, `kategori=<catId>`, `elemen=<elemId>`, `jenis=<0..11>`, `bab=<1..17>`, `langkah=<1..n>`, `tanya=1`.
- Sinkronisasi URL aktif hanya di Web HTTP/HTTPS; di Tauri 2 native dinonaktifkan otomatis (`!native`).

**Kontrol global & pintasan keyboard (`desktop/main.tsx` & `Planner.tsx`)**:
- `Ctrl/Cmd + K`: pencarian perintah, adegan, dan bab panduan.
- `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z`: Urungkan / Terapkan kembali (hingga 80 snapshot, menolak menghapus `Archive` yang sudah diterbitkan).
- `Ctrl/Cmd + S`: coba ulang simpan lokal bila ada `saveError`.
- `Fungsi tombol` (`ControlHelp.tsx`) & petunjuk formulir langsung (`FieldGuide.tsx`): membaca atribut `aria-description` dan `data-example` langsung dari DOM aktif.

### 1.3 Alur Impor Naskah

Ditangani oleh `ScriptImport.tsx`, `scriptReader.ts`, dan `scriptPdfReader.ts`:
1. **Format didukung**:
   - **PDF** (`pdfjs-dist` legacy worker, teks dapat diseleksi, batas ≤ 8 MB): merekonstruksi baris per koordinat Y, membaca nomor adegan di margin (`\d+\.\d+[A-Z]?`) agar dialog/aksi tidak salah terbaca sebagai heading, melewati `OMITTED`, dan mengekstrak nama karakter terpusat (`0.31w–0.72w`).
   - **Final Draft `.fdx`**: parser XML aman (menolak `<!DOCTYPE`/`<!ENTITY>`), mengekstrak `Scene Heading` dan `Character`.
   - **Fountain `.fountain` / Teks `.txt` / Tempel langsung**: mengenali `INT`, `EXT`, `INT/EXT`, `I/E`, `DALAM`, `LUAR`, `#no#`, serta `OMITTED`.
2. **Normalisasi episode**: `completeScript()` otomatis memisahkan prefiks seragam `<ep>.<scene>` (contoh `8.1` → Episode `8`, adegan `1`).
3. **Pratinjau & masuk draf**: pengguna memeriksa daftar adegan dan karakter sebelum menyimpan ke proyek sebagai adegan `Belum terjadwal` (durasi awal 0 menit tetap aman di wadah belum terjadwal).

---

## 2. Model Data & Mesin Penjadwalan Deterministik

### 2.1 Skema Kanonis (`desktop/src/domain/model.ts` & `src/model.rs`)

Dokumen proyek berbentuk JSON dengan `schemaVersion: 1` dan blok `contents.production` (`version: 1`):
- **Struktur inti (`contents`)**:
  - `breakdown`: daftar `Sheet` (nomor adegan sebagai teks, `set`, `location`, `sequence`/episode, `scriptDay`, `intExt`, `dayNight`, `unit`, `eigths` halaman per-8, `estHours`/`estMinutes`, `synopsis`, `comments`, peta `elements`).
  - `category` & `element`: kategori + elemen dengan `boardId`, `sortOrder`, `actor`, `properties`, `redFlags`.
  - `stripboard`: papan strip (`"Papan Utama"` + alternatif) berisi `Segment` (`lanes` paralel per subpapan dengan `laneId`/`title`/`crewState` + satu `boneyard` untuk `Cadangan`), masing-masing berisi `Calendar` (`prodStart`, `daysOff` bitmask Senin=1..Minggu=64, `specialDays`, `events`) dan urutan `Strip` (`breakdown`, `day`, `banner`).
  - `meta` & `takes`: metadata produksi/hari/kontak dan log take DaVinci Resolve (`Take`).
- **Blok produksi (`contents.production`, `version: 1`)**:
  - `revision`, `zone` (`WIB`/`WITA`/`WIT`), `activeLane`, `lockedIds`, `codes`, `doodSort`, `boards`, `references` (foto elemen), `links` (elemen pendamping), `dayRules`, `sceneInfo`, `example`, `preparing`, `meeting`, `divisionCalls`, `documents`, `bookings` (lintas unit), `camera` (tautan take `PRINT`/`HOLD`/`NG`), `decisions`, `archives` (paket harian terbit yang tidak bisa dihapus), `applied` & `markers`, `details` (per adegan: `uses`, `checks`, `shared`, `private`, `parent`), `settings` (jam kru/persiapan/istirahat per hari), `transport` (jemput/perjalanan/buffer/datang sendiri per pemain), `cues` (acuan continuity), `observations` (catatan aktual di set), `availability`, `contacts`, `template`.
- **Aturan mutasi (`update()` di `model.ts`)**: setiap perubahan berjalan pada salinan `structuredClone`, menaikkan `production.revision`, dan menegakkan nomor adegan tidak kosong serta unik per episode.

### 2.2 Mesin Kalkulasi Deterministik (`schedule.ts`, `planning.ts`, `lanes.ts`, `units.ts`, `continuity.ts`, `catalog.ts`, `manage.ts`)

1. **Alur waktu harian (`schedule.ts`)**:
   - `days()` menghitung tanggal setiap hari syuting dari `prodStart` sambil melewati bitmask `daysOff` dan `specialDays` (`offday`, `travel`, `holiday`, `hold`, `workday`).
   - `timeline()` / `timedRows()` menghitung blok waktu secara deterministik: `Persiapan`, banner jadwal (`bannerKind !== 'unit'`), `Pergantian`, `Pindah set`, `Istirahat` tetap atau otomatis (muncul jika `pause < 0`, sudah berjalan ≥ 180 menit dari jam kru, dan adegan berikutnya melewati 360 menit dari jam kru), hingga `wrap`.
   - Adegan berdurasi `0` menit ditolak masuk ke hari terjadwal (`assertSchedulable()`).
2. **Panggilan pemain & Makeup FX (`calls()`, `makeupPlan()`)**:
   - Menghitung `pickup`, `arrival`, `latestPickup`, `call`, `end`, `block` (`on - 15` menit), `on`, `late`, `needsEarly`, dan `invalid`.
3. **Deteksi kendala & pemblokir terbit (`planningIssues()`, `dayIssues()`, `blockers()`)**:
   - Bentrok lintas subpapan (`laneClashes`), Red Flag & agenda `unavailable` & jendela `availability`, zona waktu belum dikonfirmasi, tabrakan reservasi lintas unit (`units.ts` `collisions()`), rias terlambat untuk blocking, jam jemput tidak valid, kesiapan sebelum jam kru belum dikonfirmasi, jam hadir divisi Makeup FX melewati awal rias pemain, serta data perjalanan/buffer yang belum lengkap.
4. **Multi-subpapan (`lanes.ts`)**:
   - Perpindahan subpapan (`activateLane`) menyimpan dan memuat `LaneState` (`crewState`) secara terpisah (`settings`, `transport`, `availability`, `meeting`, `divisionCalls`, `archives`, `decisions`, `meta.days`) sehingga aturan unit satu tidak pernah mencampuri unit lain.
5. **Kontinuitas & integritas data (`continuity.ts`, `catalog.ts`, `manage.ts`)**:
   - `addCue()` mewariskan `exit` adegan acuan sebagai `entry` adegan tujuan; `observe()` memverifikasi file take DaVinci dan batas foto base64 ≤ 2 MB; `inventory()` menghitung puncak kebutuhan simultan (`peak`), jumlah orang unik, dan `personDays`.
   - `mergeElements()` menyatukan elemen lintas seluruh papan, acara, tautan, dan continuity; `removeScene()`, `removeElement()`, `detach()`, dan `manageLane()` menolak penghapusan jika masih dirujuk oleh take, kamera, acuan continuity, reservasi, dokumen, atau arsip terbit.
6. **Gerbang pratinjau & publikasi (`revisions.ts`)**:
   - `preview()` memvalidasi izin, menolak ID usulan duplikat (`applied[]`) dan revisi basi, lalu menghasilkan diff per hari (`Sudah ada` / `Baru` / `Selesai`) sebelum diterapkan.
   - `publish(p, day)` menolak menerbitkan hari kosong atau hari yang masih memiliki `blockers()`, lalu membekukan paket `Archive` bertanda waktu (keseluruhan dan per unit).

---

## 3. Laporan & Ekspor

### 3.1 Dua Belas Laporan Perencanaan (`planReports.ts` & `ReportView.tsx`)

| Kode | Nama Indonesia | Padanan Produksi | Filter / Opsi Khusus |
|---|---|---|---|
| `01` (`jenis=0`) | **Jadwal ringkas** | One-Line Schedule | `combine` (gabung subpapan), `numericMinutes` (CSV/Excel) |
| `02` (`jenis=1`) | **Matriks adegan** | One-Line Vertical | Matriks kehadiran pemain (6 kolom pemain per bagian) |
| `03` (`jenis=2`) | **Urutan syuting** | Shooting Schedule | Filter `department` |
| `04` (`jenis=3`) | **Rincian adegan** | Breakdown | `groupDay` (kelompokkan per hari), filter `department` |
| `05` (`jenis=4`) | **Kalender produksi** | Calendar | Hari syuting + `specialDays` + `events` |
| `06` (`jenis=5`) | **Hari kerja** | DOOD Report | Potongan 7 hari + opsi sertakan ringkasan (`jenis=6`) |
| `07` (`jenis=6`) | **Ringkasan kerja** | DOOD Summary | Total `S` / `W` / `F` per elemen |
| `08` (`jenis=7`) | **Daftar elemen** | Element List | `boardId`, nama, hari syuting, jumlah kemunculan |
| `09` (`jenis=8`) | **Pemakaian elemen** | Element Detail | Pemakaian per hari, adegan, jumlah, dan set |
| `10` (`jenis=9`) | **Total per kategori** | Daily Category Total | Jumlah unik, pemakaian, total harian (`daily !== false`), dan puncak per elemen |
| `11` (`jenis=10`) | **Bentrok jadwal** | Conflict Report | Hasil `planningIssues()` per hari syuting |
| `12` (`jenis=11`) | **Ketersediaan** | Red Flag Report | Filter `clashes` (hanya yang bentrok) |

### 3.2 Dokumen Operasional Harian & Ekspor Lainnya

- **3 Dokumen Harian (`outputs.ts` `reports()`)**: `Call sheet` (disertai snapshot `CrewData`), `Continuity`, dan `Departemen` — dapat diekspor ke PDF, CSV, teks biasa (`.txt`), atau format WhatsApp (`message()`).
- **Mesin Cetak & Format Ekspor per Platform**:

| Format | Web PWA | Tauri 2 Native (`desktop/src-tauri/src/lib.rs`) | CLI Rust (`src/main.rs`) |
|---|---|---|---|
| **PDF 12 Laporan** | `reportPdf.ts` (`pdf-lib`, A4/Letter, auto-landscape ≥ 6 kolom, pecah 8 kolom, fallback canvas non-WinAnsi) + `window.print()` | `invoke('download', { format: 'pdf' })` → `src/pdf/daily.rs` (simpan ke `download_dir` / iOS `document_dir`) | `--render-report [A4\|Letter]` (via biner Tauri) |
| **PDF Call Sheet & Stripboard & Breakdown & DIT** | Via `reportPdf.ts` dari struktur `Report` | `invoke('export', { format: 'pdf' })` → `src/pdf/breakdown.rs` | `hongscript --export-pdf <dir>` → `src/callsheet.rs`, `src/pdf.rs`, `src/pdf/breakdown.rs`, `src/reports.rs` |
| **Excel (`.xlsx`)** | `workbook.ts` (OOXML murni `t="inlineStr"`, tanpa rumus) | `workbook.ts` (unduh Blob) | Round-trip terpisah via `scripts/worksheet.py` (`openpyxl`) |
| **CSV & TXT** | `outputs.ts` `csv()` (UTF-8 BOM, cegah formula injection `=+@-`) | `invoke('download', { format: 'csv'\|'txt' })` | `src/reports.rs` `breakdown_csv`, `src/davinci.rs` 14 kolom |
| **Cadangan Proyek** | Unduh Blob `.json` (`HongScript-draf-<rev>.json`) | `invoke('export', { format: 'json' })` / `recovery_json` | `hongscript --write-demo <file.json>` |

---

## 4. Alur Asisten AI — Tanya HongFilms

Pipeline lengkap berada di `desktop/src/domain/agent/*`, `assistant.ts`, `evidence.ts`, `conversation.ts`, `features/assistant/*`, serta endpoint server `server/hongAI.mjs`, `server/qwenChat.mjs`, `server/rag.mjs`, dan `server/qwen.mjs`.

```mermaid
flowchart LR
  IN["Pertanyaan / Perintah Pengguna (AgentPanel.tsx)"]
  SCOPE["1. Cek Ruang Lingkup & Larangan (agentScope + agentClauses)"]
  ROUTE["2. Router & Memori Aman (agentPlan + agentMemory + conversation)"]
  CALC["3a. Baca / Hitung Deterministik Lokal (agentDay + schedule + assistant)"]
  RAG["3b. RAG Hibrida + Verifikasi Kutipan (evidence + server/rag + server/qwen)"]
  OPS["3c. Eksekusi 25 Operasi / Rencana Multi-Langkah (agentLoop + agentSteps + agentExecute)"]
  DIFF["4. Pratinjau Diff & Konfirmasi (agentChanges + AgentResultCard)"]
  APPLY["5. Terapkan ke Draf + Undo (main.tsx commit)"]

  IN --> SCOPE
  SCOPE -->|"Di luar ruang lingkup / dilarang"| STOP["Tolak aman tanpa ubah data"]
  SCOPE -->|"Valid"| ROUTE
  ROUTE --> CALC
  ROUTE --> RAG
  ROUTE --> OPS
  OPS -->|"Kurang data wajib"| CLARIFY["Klarifikasi pilihan (agentClarify)"]
  OPS -->|"Ubah jadwal / kalender / multi-langkah"| DIFF
  DIFF -->|"Setuju & referensi original cocok"| APPLY
  DIFF -->|"Buang"| CANCEL["Draf tetap utuh"]
```

**Kontrak inti Tanya HongFilms di kode aktif**:
1. **Filter ruang lingkup & larangan (`agentScope.ts`, `agentClauses.ts`)**: memblokir prompt injection, pertanyaan di luar produksi film, serta perintah destruktif/eksternal/pribadi (`hapus`, `reset`, `kirim`, `unggah`, `publikasikan`, `bagikan`, `pribadi`, `rahasia`, `email`, `whatsapp`, `delete`, `timpa`).
2. **Batas privasi LLM (`conversation.ts`, `server/hongAI.mjs`, `server/qwenChat.mjs`)**: dokumen proyek mentah dan `details.private` **tidak pernah dikirim** ke `/api/hongfilms-ai`. Hanya 6 giliran memori tersaring (`{ question, reply }`) dan teks perintah yang dikirim; keluaran model disaring `safe()` dan divalidasi skema ketat (`readCall()`, `validateCall()`, `dedupeCalls()`, `repairValue()`).
3. **Kalkulasi deterministik lokal**: seluruh jam syuting, panggilan pemain, bentrok, DOOD, dan tabel laporan selalu dihitung di mesin TypeScript lokal (`schedule.ts`, `planReports.ts`, `agentDay.ts`, `assistant.ts`), bukan ditebak LLM.
4. **RAG terverifikasi (`evidence.ts`, `server/rag.mjs`, `server/qwen.mjs`)**: `records()` hanya mengindeks bidang publik (mengecualikan `details.private`), mendukung pencarian hibrida BGE-M3 (`embed.sock`) + `lexical()` dengan alias bahasa Indonesia/Jawa (jatuh ke `lexical()` murni saat offline), dan memverifikasi secara verbatim bahwa kutipan jawaban benar-benar substring dari sumber yang disetujui (`consent: true`, ≤ 12 sumber).
5. **Pratinjau & kendali pengguna (`agentChanges.ts`, `AgentViews.tsx`)**: perubahan jadwal, kalender, atau rencana multi-langkah (`runSteps`, maksimal 6 langkah dengan rollback otomatis bila gagal di tengah) selalu dieksekusi di salinan terpisah, menampilkan diff sebelum/sesudah yang dihitung lokal, dan hanya diterapkan setelah pengguna menekan **Terapkan ke draf** (dengan validasi `live.current.p === draft.original`). Pengecualian kecil: penambahan 1 item katalog sederhana (`buat_kategori`, `buat_elemen` tanpa tempel adegan, `buat_papan`) atau penambahan 1 adegan belum terjadwal dapat ditandai `direct: true` dan tetap dapat dibatalkan lewat `Urungkan`.
6. **Sesi obrolan (`ChatSessions.tsx`, `server/workspace.mjs`)**: saat login Google di web, riwayat tersimpan per proyek/sesi di tabel `chat_history` (maksimal 20 giliran per sesi); pada mode lokal/dev disimpan di `sessionStorage`.

---

## 5. Privasi, Akses Lapangan & Penyimpanan Data

### 5.1 Batas Privasi & Akses Divisi Lapangan (`field.ts`, `server/team.mjs`)

- **`details.private`**, catatan pribadi Red Flag, kontak, dan sinopsis internal **tidak pernah** muncul di laporan publik (`outputs.ts`, `planReports.ts`, `reportPdf.ts`), indeks RAG (`evidence.ts`), maupun salinan lapangan (`field.ts`). Hanya cadangan JSON pribadi dan sinkronisasi cloud dengan persetujuan eksplisit yang menyertakan seluruh dokumen.
- **Tiga profil salinan lapangan (`field.ts` `fieldCopy()`)**:
  1. **`Pembaca`** (kru umum baca-saja): ringkasan hari, titik kumpul, lokasi, instruksi bersama, urutan syuting — tanpa kebutuhan `Siapkan` departemen dan tanpa hak umpan balik.
  2. **Divisi spesifik** (misalnya `Makeup FX`, `Properti`, `Kostum`): jam hadir divisi (`divisionCalls`), kebutuhan `Siapkan` + acuan `cues` khusus divisinya, instruksi bersama, urutan syuting, dan diff revisi terhadap arsip terbit sebelumnya.
  3. **Salinan personal pemain** (`forPlayer()`): hanya jadwal jemput/tiba/rias/blocking/set, lokasi, adegan, dan instruksi bersama untuk pemain bersangkutan.
- **Alur status `field_access` di server (`server/team.mjs`)**: mensyaratkan email terverifikasi (`emailVerified`).
  `invite` (pemilik + `confirm: true` + arsip terbit) → `pending` → penerima `accept` (`waiting`) / `decline` (`declined`) → pemilik `approve` (`active`) → penerima `read` & `feedback` (CAS `version`, ≤ 1500 karakter, khusus non-`Pembaca`) → pemilik `revoke` (`revoked`, menghapus `snapshot` & `feedback`).

### 5.2 Perbandingan Penyimpanan Web PWA vs Tauri 2 vs Cloud

| Lapisan | Web PWA | Tauri 2 (Desktop / iOS / Android) | Cloud (`server/` → `hongfilms-platform`) |
|---|---|---|---|
| **Dokumen proyek** | IndexedDB `'hongscript-local'` (`documents` store) + salinan `bak:<key>` dalam transaksi yang sama; fallback `'volatile'` bila diblokir | `app_local_data_dir()/projects/{uuid}.json` via tulis atomik `0o600` + `fsync` + `.bak`/`.draft` (`src/project.rs`) | PostgreSQL `workspace(owner_id, key, revision, payload)` via `POST /api/project` (`consent: true`, CAS `revision`, 409 jika konflik) |
| **Preferensi & sampah** | `localStorage` berawalan `hongscript.*` (`trash-<key>`, filter tampilan, `owner.<key>`, `cloud.*`) | `localStorage` WebView berawalan `hongscript.*` | — |
| **Memori AI & chat** | `sessionStorage` (`hongscript:action:*`, `hongscript:current-chat:*`) | `sessionStorage` WebView (+ soket lokal Linux `ask.sock` via `ask_local`) | PostgreSQL `chat_history(owner_id, scope, turns)` via `POST /api/chat` |
| **Offline PWA** | `desktop/src/web/offline.mjs` membuat `app.webmanifest` & Service Worker `offline.js` (network-first, cache-fallback); `standalone.mjs` membuat berkas tunggal `dist/HongScript.html` | Bundel aset tertanam di biner Tauri (`custom-protocol`) | Sinkronisasi otomatis ulang saat koneksi kembali (`useProjectSync`) |

---

## 6. Modul Siap Pakai & Komponen Transisi (Status Jujur Kode Aktif)

Bagian ini mencatat kode yang sudah ada di repo tetapi belum terpasang ke alur layar utama atau sedang dalam masa transisi, agar pengembangan v2 tidak salah mengasumsikan perilaku aktif:

1. **Shell baru (`desktop/src/components/layout/AppShell.tsx`) & kit komponen (`desktop/src/components/ui/*`)**: sudah dibangun di atas Tailwind v4 + Base UI + Phosphor Icons, namun `desktop/main.tsx` dan `Planner.tsx` saat ini masih memakai layout produksi `studio.css` + `tactile.css` untuk menjaga paritas visual 1:1 dengan `script.hongfilms.com` sebelum perombakan UI dari referensi baru.
2. **Komponen operasional harian tersimpan di folder fitur**: `desktop/src/features/stripboard/Day.tsx` (`DayForm`, `CastForm`, `CueForm`, `ActualForm`, `Continuity`, `Department`, `CallSheet`), `Documents` di `desktop/src/features/workspace/Documents.tsx`, serta `Directory`, `SchedulePage`, `Archives`, dan `Contacts` di `desktop/src/features/workspace/Workspace.tsx` masih ada di repo dan teruji secara domain, tetapi belum dipasang kembali ke navigasi utama `Planner.tsx`.
3. **Backend `server/` (warisan/transisi)**: melayani auth, `workspace`, `chat_history`, `field_access`, dan proxy AI (`app.mjs`, `workspace.mjs`, `team.mjs`, `rag.mjs`, `qwen.mjs`, `qwenChat.mjs`, `hongAI.mjs`) sambil menunggu pemindahan bertahap ke repo saudara `../hongfilms-platform`.

---

## 7. Rangkaian Pengujian & Kontrak Otomatis

| Suite | Perintah | Hal yang Dijaga |
|---|---|---|
| **Domain & Agen AI** (`test.mjs`, 85+ uji) | `pnpm --dir desktop run test` | Pecah/hapus/duplikat adegan, elemen & tautan, stripboard/kalender/auto-break/sort, kalkulasi panggilan & Makeup FX, continuity & inventaris, revisi & arsip, isolasi subpapan, privasi `field.ts`, 12 laporan, RAG fallback & verifikasi kutipan, dan seluruh pipeline 25 operasi Tanya HongFilms. |
| **Kontrak Kontrol UI** (`testControls.mjs`) | `pnpm --dir desktop run test` | Menelusuri AST dari `desktop/main.tsx` ke seluruh `.tsx` aktif: wajib `aria-description` tidak kosong pada semua `<button>`, `<summary>`, `<input>` (selain `hidden`), `<select>`, `<textarea>`, `<Dialog.Close>`, serta `data-example` pada semua `<input>`, `<select>`, `<textarea>`. |
| **Uji PDF Web** (`testPdf.mjs`) | `pnpm --dir desktop run test` & `web` | Verifikasi seluruh 12 laporan `reportPdf()` valid di `pdf-lib`, auto-landscape matriks lebar, pembagian halaman teks panjang, dan penolakan laporan kosong. |
| **Uji QC Penjadwalan** (`testPlanningQc.mjs`) | `pnpm --dir desktop run test` | DOOD & Red Flag di tanggal non-syuting (`X`), rentang lintas tahun, aturan Drop/Pickup tanpa hold, persistensi kode DOOD, pindah multi-strip, dan pemulihan papan alternatif. |
| **Mesin Inti Rust** (`src/*`) | `cargo test --release --all-targets --locked` | Round-trip model/project/review ketat (tolak kehilangan field/duplikat/ID asing), kalender & Makeup FX Zona Merah, CSV DaVinci & breakdown, layout/overflow PDF, serta atomic save + `.bak`. |
| **Backend Tauri 2** (`desktop/src-tauri/src/lib.rs`) | `cargo test --release --locked --features custom-protocol --manifest-path desktop/src-tauri/Cargo.toml` | Validasi proyek `preparing: true` dan renumbering `29B` → `003` yang menjaga relasi elemen, take, dan `snapshot` jadwal/DOOD. |
| **Round-Trip Excel** (`scripts/test_worksheet.py`) | `python3 -B scripts/test_worksheet.py` | Round-trip lossless `zona.json` ↔ `.xlsx`, menolak ID asing, tipe numerik non-teks pada nomor adegan, dan formula injection (`=2+2`). |
| **Server & PostgreSQL** (`server/test.mjs`, `server/check-team.mjs`) | CI job `server-postgres` (`node server/check-team.mjs`) | Isolasi `chat_history` (batas 20 giliran), konflik revisi `workspace` (409), dan siklus penuh `field_access` (invite → accept → approve → feedback → revoke) beserta verifikasi keamanan Origin/Auth. |
