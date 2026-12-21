# Tanya HongFilms di HongScript

Di web, masuk dengan Google. Pilih **Tanya HongFilms** di beranda atau di proyek. Pada layar selebar 1.100 piksel atau lebih, panel kanan bisa tetap terbuka saat kamu mengedit. Di layar yang lebih sempit, percakapan memenuhi layar. Pada ponsel, cari ikon bintang. Pilih contoh untuk mengisi kotak perintah. Sesuaikan isinya dan klik panah kirim. Gunakan Shift + Enter untuk menulis baris berikutnya.

## Mendampingi proyek aktif

- **Ringkas proyek ini** menampilkan jumlah adegan, total estimasi, hari syuting, adegan yang belum dijadwalkan, cadangan dan kendala. Jika sedang meninjau usulan, ringkasan memakai draf usulan.
- **Ganti judul proyek jadi Senja** menyiapkan judul baru.
- **Ubah lokasi adegan ini jadi Bandung** mengikuti adegan yang dipilih. Bisa juga sebut nomor adegan. Gunakan kata **set** untuk tempat dalam cerita dan **lokasi** untuk lokasi syuting.
- **Ubah pemain adegan 2 jadi Nara dan Rani** mengganti seluruh daftar pemain adegan itu. Periksa nama lama dan baru sebelum menyetujui.
- **Ubah unit adegan 2 jadi B. Ubah sinopsis adegan 2 jadi Nara menemukan surat. Ubah durasi adegan 2 jadi 40 menit. Cek bentrok** menyiapkan beberapa perubahan sekaligus.

Akun menyimpan 20 tanya jawab terakhir secara terpisah untuk beranda dan setiap proyek. Jika kamu mengedit proyek secara manual saat meninjau usulan, buang usulan lama dan buat ulang dari draf terbaru. Gunakan **Urungkan** setelah menerapkan perubahan pada proyek terbuka.

Pesan yang dikirim melalui panel diproses oleh AI. Aplikasi memblokir perintah terlarang sebelum pengiriman. Hanya teks pesan dikirim ke model. Perhitungan dan ringkasan tetap memakai draf aktif. Jika koneksi AI gagal, pesan bisa dikirim ulang. Perubahan selalu melalui fungsi penyuntingan lokal dan persetujuan pengguna.

## Coba satu produksi

Dari beranda, ketik perintah berikut.

> Buat proyek Senja di Glodok. Tambah adegan 1 di Halte Glodok, EXT, pagi, 60 menit, pemain Nara. Tambah adegan 2 di Kedai Ratih, INT, pagi, 45 menit, pemain Nara dan Bima. Jadwalkan mulai 12 Januari 2027, 6 jam per hari. Cek bentrok dan unduh PDF jadwal ringkas.

Periksa jam pertama 07.00, perpindahan set 30 menit dan jam kedua 08.30. Laporan dibuat dari draf. Jika browser menahan unduhan, klik nama PDF. **Siapkan PDF** hanya membuat lampiran. **Unduh PDF** juga memicu unduhan untuk satu berkas jika tidak ada kendala terdeteksi. Untuk beberapa format, tulis **siapkan PDF, Excel dan CSV** lalu klik tiap berkas yang ingin disimpan.

![Draf jadwal, pengecekan dan PDF](penjadwalan/hongfilms-ai.png)

Untuk merevisi sebelum menyetujui, ketik **Ubah durasi adegan 1 menjadi 80 menit** di percakapan yang sama. Cek apakah adegan kedua bergeser ke 08.50 dan isi PDF ikut berubah. Pilih **Simpan dan buka proyek** untuk menyimpan proyek baru. Untuk proyek yang sedang terbuka, pilih **Terapkan ke draf**. Perubahan langsung tersimpan di perangkat. Seluruh rangkaian perubahan dapat diurungkan sekaligus. Saat memuat ulang, panel mengambil kembali teks percakapan dari akun. Usulan yang belum diterapkan dan lampiran perlu dibuat ulang. Berkas yang sudah diunduh tetap ada di perangkat.

Untuk membuat tiga berkas dari laporan yang sama, ketik **Siapkan PDF, Excel dan CSV hari kerja**. Untuk laporan berbeda, sebutkan nama masing-masing, misalnya **Siapkan PDF hari kerja dan Excel urutan syuting**. Jika hanya perlu hari atau unit tertentu, atur filter di tab **Laporan**. Ekspor cepat akan menolak permintaan seperti **Unduh PDF jadwal ringkas hari 1** agar seluruh jadwal tidak ikut terunduh.

Jika perintah ditolak, usulan dan lampiran sebelumnya tetap tersedia. Kamu bisa melanjutkan revisi atau memilih **Buang usulan dan mulai lagi**.

## Mulai dari ide

Masuk dengan Google, lalu kirim pesan lewat panel. Periksa pratinjau sebelum menyimpan.

> Buat proyek Peron Terakhir. Buatkan 2 adegan tentang Nara mencari Bima di stasiun tua, 45 menit per adegan. Jadwalkan mulai 12 Januari 2027. Cek bentrok dan siapkan PDF jadwal ringkas.

Periksa nama tokoh, tempat, tindakan dan kesinambungan adegan. Isi yang dihasilkan bersifat usulan. Jika ada rincian wajib, masukkan sendiri. Durasi awal 60 menit, panjang satu halaman, zona WIB dan target 360 menit per hari dipakai jika tidak ditentukan. Untuk zona lain, akhiri judul proyek dengan WITA atau WIT. Jam dihitung oleh mesin jadwal HongScript.

- Gunakan satu sampai delapan adegan hasil penulisan per permintaan, maksimal 20 langkah dan enam lampiran. Gunakan titik, baris baru atau kata “lalu” untuk memisahkan perintah. Maksimal 2.400 karakter.
- Saat proyek sudah terbuka, mulai langsung dengan adegan atau revisi. Penjadwalan menambahkan adegan yang belum terjadwal. Pakai Papan untuk menyusun ulang tanggal yang sudah ada.
- Nama, nomor ganda, tanggal dan instruksi yang tidak didukung perlu dikoreksi. Draf aktif tidak diganti jika langkah gagal. Ekspor cepat memakai semua unit pada papan aktif dan kategori pemain untuk laporan terkait. Untuk pilihan lebih terperinci, buka Laporan.
- AI tidak menghapus proyek, menerbitkan jadwal, atau mengirim berkas ke kru. Jangan sertakan informasi pribadi di perintah. Untuk bantuan, coba “Apa fungsi halaman ini?” atau “Kenapa ada fitur Banner?”.

## Pengoperasian layanan web untuk pengelola

Layanan inferensi bersifat opsional. Compose mendeteksi koneksi privat Qwen saat API mulai. Langkah berikut hanya untuk pengelola yang memilih menjalankan mesin inferensi tersendiri. Profil Compose `hongfilms-ai` menjalankan llama.cpp di jaringan internal tanpa port publik. API memerlukan sesi Better Auth, origin aplikasi, JSON yang diizinkan dan persetujuan pemrosesan. Hanya teks pertanyaan atau gagasan yang diketik dan jumlah adegan yang diteruskan. Model tidak menerima objek proyek, data kontak, arsip atau kolom catatan pribadi dari aplikasi. Jawaban divalidasi dan diperlakukan sebagai data. Teks hasil generatif tidak pernah dijalankan sebagai instruksi sistem. Teks pesan dan jawaban disimpan di PostgreSQL per akun Google dan proyek. Riwayat ini tidak dikirim ulang ke model atau dicantumkan di laporan.

1. Siapkan mesin Linux untuk inferensi. Batas awal layanan 3 CPU dan 3 GiB RAM. Sediakan ruang untuk aplikasi dan basis data secara terpisah. Jalankan pemasangan sebagai pengguna pemilik berkas di server. Paket dan SHA-256 sudah ditetapkan dalam [skrip pemasangan](../deploy/install-hongfilms-ai.sh).
2. Atur variabel di layanan Compose yang sama seperti di bawah. Jika direktori model berbeda dari bawaan, gunakan path absolut yang sama pada pemasangan dan Compose. Variabel profil dan pengaktifan perlu diatur pada tingkat Compose, di luar berkas OAuth.
3. Validasi kemudian jalankan melalui jalur rilis normal. Tidak perlu memasukkan kunci API AI atau membagikan port 8080. Login dan basis data tetap memakai rahasia layanan yang sudah ada.

```sh
export HONGFILMS_AI_DIR="$HOME/.local/share/hongscript/ai"
export HONGFILMS_AI_ENGINE=qwen
export HONGFILMS_AI_ENABLED=1
export COMPOSE_PROFILES=hongfilms-ai
bash deploy/install-hongfilms-ai.sh
docker compose -f deploy/compose.yml config --quiet
```

Sesudah layanan aktif, uji lewat akun QA dan proyek fiktif. Periksa pembatalan, penolakan tanpa akun dan izin, kemampuan membuka PDF, serta waktu respons pada mesin tujuan. Pada satu instans, hanya satu generasi diproses dalam satu waktu. Batas awal per akun sepuluh permintaan per menit. Saat penuh, layanan memberi respons 429 agar pengguna bisa mencoba lagi. Batas waktu inferensi server 65 detik. Akses tersedia untuk akun yang masuk, belum ada pemeriksaan paket langganan. Pengelola membayar sumber daya komputasi dan penyimpanan. Ukur beban nyata sebelum menambah pengguna. Untuk mematikan inferensi, setel `HONGFILMS_AI_ENABLED=0`, keluarkan profil dari konfigurasi, lalu rilis ulang.

## Mesin dan lisensi

- Pilihan awal `qwen` memakai [Qwen3.5 0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) dengan lisensi Apache 2.0 dan [kuantisasi Unsloth](https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF).
- Pilihan `deepseek` memakai [DeepSeek R1 Distill Qwen 1.5B](https://huggingface.co/deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B) beserta [kuantisasi Bartowski](https://huggingface.co/bartowski/DeepSeek-R1-Distill-Qwen-1.5B-GGUF). Perhatikan lisensi MIT dan asal model Qwen2.5. Pada pengujian bahasa Indonesia, varian kecil ini kadang mengganti nama tokoh atau mengulang adegan. Uji kembali sebelum menawarkannya. Pilih mesin yang sama di skrip dan Compose.
- Runtime [llama.cpp](https://github.com/ggml-org/llama.cpp) berlisensi MIT. Bobot dan runtime tidak dimasukkan ke berkas web atau Git. Pertahankan pemberitahuan lisensi yang berlaku jika mendistribusikan ulang komponen.

## Akses fitur dan Qwen di server

Ketik **Daftar fitur** pada proyek yang sudah memiliki adegan. Gunakan **Buka** disusul nama tab, alat, atau laporan. Misalnya **Buka Tambah agenda**, **Buka Atur unit**, **Buka DOOD**, atau **Buka Laporan Jadwal ringkas**. Gunakan **Buka Pemakaian elemen** untuk formulir adegan aktif dan **Buka laporan Pemakaian elemen** untuk rekap. Sebagian alat memerlukan pilihan elemen yang sesuai. Periksa formulir sebelum menyimpan. Perubahan yang diterapkan tersimpan otomatis di perangkat, termasuk setelah Urungkan dan Ulangi.

Compose menggunakan `HONGFILMS_AI_ENABLED=socket` secara bawaan. API memakai koneksi privat HongScript ke `runtime/model.sock` dan rahasia `secrets/qwen` yang sudah terpasang. Tidak perlu membuka port baru. API memeriksa sesi dan keterkaitan akun Google. Tanpa socket atau kunci saat mulai, panel menampilkan status koneksi dan tombol coba lagi. Gunakan `0` untuk menonaktifkan atau `1` untuk memakai profil inferensi Compose yang dijelaskan di atas.

## Qwen untuk debugging di Mac

Simpan variabel `HONGFILMS_QWEN_KEY` di `server/.env` dengan izin file 600. Jalankan `pnpm --dir desktop run dev:qwen` dari root, lalu buka [HongScript lokal](http://localhost:5174/). Server pengembangan hanya menerima permintaan dari origin tersebut. Kunci model hanya digunakan di proses server. Jalur ini tidak mengubah konfigurasi produksi.

Kirim pesan untuk memproses teks perintah melalui model `qwen4-35b-a3b` di `http://127.0.0.1:8082/v1/chat/completions`. Port lokal bisa meneruskan instruksi ke mesin lain. Hindari memasukkan teks rahasia. Endpoint pengembangan ini hanya untuk localhost.

Coba “Lokasi scene 1 tolong diganti ke Stasiun Solo ya”. Model bisa mengusulkan satu instruksi revisi tiap pesan. HongScript memeriksa format perintah lalu membangun pratinjau di perangkat. Tidak ada akses langsung dari model ke berkas, basis data, arsip atau catatan pribadi. Angka jadwal dihitung dari dokumen di perangkat. Jika model tidak tersedia, hilangkan centang dan gunakan perintah terstruktur.

## Uji pengembangan

Dari akar repo, jalankan `pnpm --dir desktop test`, `pnpm --dir desktop run web`, lalu `pnpm --dir desktop run preview:offline`. Untuk uji lokal, tempatkan model dan runtime di luar repo, gunakan `HS_INFERENCE_FILE` dan `HS_INFERENCE_BIN` untuk path GGUF dan llama-completion. Jalankan `node scripts/hongfilms-ai.mjs` dan buka [pratinjau lokal](http://127.0.0.1:5197/ai). Ini hanya untuk pengembang. Untuk uji peramban, sediakan Playwright kemudian jalankan `HS_INFER=1 node scripts/check-hongfilms-ai.cjs`. Periksa alur masuk dan kegagalan layanan memakai `node scripts/check-chat-google.cjs http://localhost:5186/` pada preview Vite. Uji tersebut menyimulasikan akun dan respons model. Gunakan `CHECK_WEBKIT=1` untuk WebKit.

## Pemeriksaan image sebelum rilis

Jalankan `docker build -f deploy/api.Dockerfile .` dari root. Setiap modul server baru yang disalin oleh Dockerfile perlu dicantumkan di `deploy/api.Dockerfile.dockerignore`, termasuk `server/qwenChat.mjs`. Verifikasi modul dapat diimpor tanpa kunci saat build. Kunci dan soket hanya dipasang ketika kontainer dijalankan.
