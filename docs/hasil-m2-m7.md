# HongScript untuk astrada · Zona Merah

Uji teknis pada 19 Desember 2026, cabang `hafidz`. [PRD](prd.md) · [Roadmap](roadmap.md) · [Checklist](../tasks/todo.md)

## Coba satu revisi

1. Buka 29B di Modern. Panel kiri memakai warna arang solid. Garis merah menandai scene aktif. Classic mempertahankan warna strip produksi.
2. Periksa konflik rias Ning Narok. Rias 180 menit sejak 16.00 baru selesai 19.00. Blocking mulai 17.00 dan syuting 17.15. Bandingkan jam usulan dengan catatan mulai 13.00 di basecamp. Periksa juga perjalanan dan jemput sebelum menetapkan revisi.
3. Di Tanya, masukkan “Pindahkan hari 3 ke 30 Oktober 2026”. Tinjau usulan dan perhatikan blokir perjalanan. Coba tanggal kerja berikutnya dan baca dampak terhadap hari sesudahnya. Perubahan jadwal baru berlaku setelah konfirmasi. Urungkan di draf bila diperlukan.
4. Di Ekspor, bandingkan call sheet, continuity dan kebutuhan departemen. JSON di bagian berkas kerja juga memuat catatan privat. Jangan bagikan JSON sebagai call sheet. Browser menyimpan di IndexedDB per origin. Unduh JSON sebelum berganti domain atau perangkat, lalu buka salinannya di desktop.

## Halaman dan panel

- **Empat tab utama**: Breakdown, Call sheet, Continuity, dan Departemen (tersedia dalam preset Modern ber-sidebar solid `#191A1E` maupun Classic).
- **Menu produksi (16 tujuan)**: Proyek lokal (buat proyek baru, buka, impor, pulihkan), Urutan naskah, Tambah scene, Bank elemen lintas scene, Kalender, Stripboard, Bentrok, DOOD, Lembar set (pratinjau pembaca dan per divisi), Tim & kontak, Lintas unit, Log kamera, Sumber Tanya (TXT/MD/SRT), Arsip revisi, Ekspor (PDF/CSV/teks/JSON), dan Pilot.
- **Panel kanan Tanya HongScript**: tetap terbuka saat berpindah scene, mendukung pencarian lokal luring, aturan hitung jam dari draf aktif, pratinjau revisi jadwal, serta RAG hybrid (BGE-M3 + kata kunci) dan Qwen4 di Praktikan dengan persetujuan sumber dan verifikasi kutipan.

## Hasil dan batas bukti

| Tahap | Bukti teknis | Masih perlu dibuktikan |
|---|---|---|
| M2 | [20 uji domain termasuk regresi M3–M7, proyek baru, Lembar set dan RAG](../desktop/production/test.mjs) mencakup pemecahan scene, strip, jam kerja lintas tengah malam, konflik pemain, atribut per take, Ronin, 15 orang dan 23 hari-orang. [Uji laporan](../desktop/production/proof.mjs) mencocokkan tiga jenis dokumen pada A4 dan Letter, CSV dan teks. Catatan panjang berlanjut ke halaman berikutnya dan catatan pribadi tersaring. | Persetujuan isi oleh astrada, wardrobe dan makeup. |
| M3 | [Pratinjau dan arsip](../desktop/production/revisions.ts) menolak draf usang, operasi berulang, hari perjalanan dan publikasi saat ada bentrok. Simulasi 30 Oktober sebagai hari kerja hanya dipakai pada salinan uji. Perubahan jadwal tanggal saat ini hanya dapat dimundurkan ke hari kerja berikutnya atau lebih lambat. | Bandingkan dengan revisi asli PH. Tidak ada pengiriman pesan otomatis. |
| M4 | [Form observasi dan perhitungan](../desktop/production/pilot.ts) memasangkan tugas selesai per peserta. Data simulasi hanya ada di tes. | Belum ada peserta, waktu pembanding atau keputusan alih acuan. |
| M5 | [Uji tim terisolasi](../pilot/test-team.mjs) dengan JWT pengembangan Hong, SQLite, undangan, batas akses, dua antrean, konflik, pergantian akun dan pemulihan foto sintetis. Jalur undangan, persetujuan, catatan per divisi dan pencabutan akses juga diuji di PostgreSQL terpisah ([check-team.mjs](../server/check-team.mjs)) bersama tampilan **Lembar set** untuk pembaca dan tiap divisi. | Uji perangkat nyata, sinkronisasi kru dan pencabutan akses end-to-end. Layanan web hanya menampung salinan pribadi per akun. |
| M6 | Panel kanan **Tanya** selalu bisa dibuka berdampingan dengan editor, dilengkapi pemilih cakupan (scene, hari, proyek) dan pengelola **Sumber Tanya** (naskah, catatan, TXT/MD/SRT dengan penanda waktu). Pada [enam pertanyaan Indonesia–Jawa](uji-qwen4.json), pencarian kata menemukan scene pertama 6/6, embedding 5/6 dan Qwen4 dengan hybrid BGE-M3 + kata kunci mengembalikan kutipan terverifikasi 6/6. Hitungan jam selalu dibaca langsung dari draf aktif; jalur model memvalidasi kutipan terhadap sumber yang disetujui. | Sampel kecil dari proyek sendiri. Belum ada kunci jawaban kru, pengukuran penghematan waktu atau akurasi pengenalan suara. Hasil ini hanya untuk teks. |
| M7 | [Reservasi lintas unit dan relasi take](../desktop/production/units.ts) memakai ID stabil. [Excel](../scripts/worksheet.py) merekonsiliasi 16 scene dan menolak rumus, tipe salah serta ID asing. | Tautan kamera masih manual. Format Excel hanya templat sendiri untuk sinopsis dan catatan. Impor Movie Magic dan format PH belum tervalidasi. |

## Tiga jalur sumber

Gunakan lockfile npm di [desktop](../desktop/package.json). Jalankan `npm ci` dan `npm run build` sebelum perintah paket native. Di mesin hub ganti npm dengan `~/.local/bin/npm-real`.

| Target | Perintah di desktop | Status |
|---|---|---|
| [Web](../desktop/src/web/index.ts) | `npm run web` untuk PWA, atau `npm run build && npm run preview:offline` untuk HTML mandiri | Chrome diuji dengan server dimatikan setelah cache siap. Gunakan localhost atau HTTPS untuk service worker. HTML mandiri tidak memakai backend. |
| [Desktop](../desktop/src/desktop/index.ts) | `npm run linux`, `npm run mac` atau `npm run windows` pada OS tujuan | Debian amd64 dibuka, diedit, disimpan dan dibuka ulang. Paket macOS dan Windows belum dibangun atau ditandatangani. |
| [iPad](../desktop/src/ipad/index.ts) | `npm run ipad:init` sekali, lalu `npm run ipad` di Mac dengan Xcode dan tim penandatanganan | Tata letak diuji di Chrome pada 768×1024 dan 1024×768. Build iOS dan uji perangkat asli masih terbuka. |

## Deployment

- Stack Dokploy `HongScript` terhubung langsung ke GitHub `main` (`sourceType: git`, `composePath: ./deploy/compose.yml`, `autoDeploy: true`). Saat webhook Dokploy dipasang di **GitHub Settings → Webhooks** repo `hongscript` (event `push`), setiap push/merge ke `main` otomatis membangun ulang `api` dan `web` lewat multi-stage [web.Dockerfile](../deploy/web.Dockerfile) dan [api.Dockerfile](../deploy/api.Dockerfile). Workflow [ci.yml](../.github/workflows/ci.yml) dan [deploy.yml](../.github/workflows/deploy.yml) juga sudah siap pakai bila GitHub Actions diaktifkan pada akun.
- Jalankan [prepare](../deploy/prepare.sh) dan [model](../deploy/model.sh) pada akun host yang memiliki akses SSH ke Praktikan. Simpan rahasia di luar Git.
- PostgreSQL 17 memakai volume sendiri (`data`). Nginx hanya mendengar di loopback host 8587. Untuk verifikasi lokal: `CHECK_ORIGIN=http://127.0.0.1:8587 node --test server/test.mjs`.
- Better Auth memakai database HongScript terpisah. Aktifkan OAuth hanya dengan pasangan GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET atau APPLE_CLIENT_ID dan APPLE_CLIENT_SECRET di oauth.env privat. Daftarkan callback HTTPS di /api/auth/callback/google atau /api/auth/callback/apple. Belum ada penyedia aktif, SSO HongFilms atau pengujian login produksi.
- Qwen4 di Praktikan memakai soket privat. Hanya tiga contoh tetap dari server yang terbuka tanpa akun. Tanya bebas ke model memerlukan akun dan persetujuan kutipan. Web demo menggunakan take simulasi dan kontak anonim.
- [Build portofolio](../deploy/landing/build.sh) membaca arsip sumber HongFilms pada revisi 7f423f9 dan menerapkan [perubahan untuk HongScript](../deploy/landing/site.patch) di direktori sementara. Repo saudara tetap utuh. Mode demo menyajikan /hongscript/ di port 8585. Bila subdomain sudah sehat, gunakan SCRIPT_ORIGIN=https://script.hongfilms.com saat membangun ulang agar tautan menuju layanan utama.
- Host masih perlu verifikasi Cloudflare untuk DNS dan tunnel script.hongfilms.com. Cek origin portofolio publik sebelum mengganti rute apa pun. Uji halaman langsung dan cek isi tab produk. HTTP 200 saja bisa berasal dari halaman fallback.

## Mengulang pengujian

Dari root, gunakan Node 24 atau lebih baru, Rust, utilitas Poppler dan Python dengan openpyxl 3.1.5.

```sh
cargo test --release --all-targets --locked
node --test desktop/production/test.mjs
bash scripts/check-m1.sh
node desktop/production/proof.mjs desktop/src-tauri/target/release/hongscript-desktop target/laporan
bash scripts/check-team.sh
bash scripts/check-rag.sh
python3 -B scripts/test_worksheet.py
```

Uji tim memerlukan repo HongFilms. Uji RAG memerlukan koneksi Praktikan. Sesuaikan lokasi biner jika CARGO_TARGET_DIR diubah.
