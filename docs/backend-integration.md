# Integrasi HongScript dengan HongFilms Platform

Web dan Mac produksi memakai API Hono di `hongfilms-platform/apps/platform`. Nginx meneruskan `/api/` di `script.hongfilms.com` ke container Platform pada port 8888. Database PostgreSQL tetap memakai volume HongScript yang sama dengan skema `platform` dan `hongscript`. Data pengembangan di port 5174 terpisah.

## Login macOS

Periksa `GET /api/account` untuk memastikan `desktopLogin`, `chat`, `collaboration`, `agent` dan `ai` aktif. Tes integrasi akun, sesi perangkat, riwayat dan pesan grup berada di `apps/platform/test` di repo Platform.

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

### Kontrak bersama

- Proyek terikat akun memakai aksi `status` saat dibuka dan `save` setelah penyimpanan lokal berhasil. Perubahan memakai nomor versi yang dibuka. Jika koneksi terputus, klien mencoba lagi saat online dan setiap 15 detik selama proyek terbuka. Konflik versi memerlukan peninjauan. Server hanya mengakui pengulangan permintaan yang isinya sama persis pada versi berikutnya.
- Kila memakai `POST /api/chat` untuk sesi pribadi per akun dan `POST /api/hongfilms-ai` (`mode: 'agent' | 'ask' | 'explain' | 'scenes'`) untuk inferensi multi-langkah. `GET /api/account` menandai dukungan agen dinamis melalui `agent: true`. Saat berpindah proyek, riwayat tetap terlihat, sedangkan konteks alat dan memori model dibatasi ke proyek aktif. Hanya proyek terhubung yang mengirim permintaan proyek ke platform.
- `POST /api/team` dengan aksi `inbox` menampilkan undangan. `prepare` menandai kebutuhan editor departemen secara terpisah dari penerbitan Call Sheet. Pemilik melihat jumlah siap di Tim produksi.
- `POST /api/messages` menyediakan daftar grup, 100 pesan terakhir dan pengiriman. Server memeriksa keanggotaan aktif saat membaca dan menulis. Anggota melihat riwayat grup proyek dan grup divisi sesuai undangan. Pesan grup tidak memberikan izin edit kepada Kila.


## Rilis API

Bangun image di host Dokploy dari commit Platform yang sudah lulus CI. Gunakan tag yang sama dengan `deploy/compose.yml` dan pastikan image tersedia sebelum merilis web.

```sh
cd ../hongfilms-platform
git archive 6370436:apps/platform | docker build -t hongfilms-platform:6370436 -
```

Untuk perpindahan awal saja, ikuti `apps/platform/README.md`. Uji pemulihan backup di database terpisah dan hentikan penulisan API lama selama impor. Pertahankan rahasia autentikasi dan prefix cookie agar sesi Mac maupun browser tetap valid. Periksa bahwa `GET /api/health` melaporkan `service: hongfilms-platform`. Setelah ada penulisan ke skema baru, rekonsiliasi sebelum pemulihan ke skema sebelumnya.

## Dikte Kila

Mulai versi 0.1.4, AVFoundation menangkap suara di Mac dan Maleo Whisper Small ID mengenali bahasa Indonesia secara lokal. Audio berada di memori selama sesi dan tidak dikirim ke Apple atau Platform. Teks sementara hanya muncul di kolom perintah. Hasil akhir masuk satu kali ke alur Kila, termasuk pemeriksaan perintah sensitif dan pratinjau perubahan. Di macOS sejak 0.1.5, Kila Live memulai giliran baru setelah respons, mempertahankan panel saat navigasi dan membuang hasil terlambat setelah jeda atau pembatalan. Menutup Kila membatalkan sesi mikrofon. Browser yang mendukung Web Speech memakai hasil sementara dan final. Linux memakai Whisper lokal.
