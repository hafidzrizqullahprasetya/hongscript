# Tanya HongFilms di HongScript

Di web, masuk dengan Google. Pilih **Tanya HongFilms** di beranda atau di proyek. Pada layar selebar 1.100 piksel atau lebih, buka tab vertikal di tepi kanan proyek. Saat chat terbuka, tab itu disembunyikan dan kolom proyek menyesuaikan ruang yang tersisa. Tutup dengan tombol × atau Escape. Di layar yang lebih sempit, percakapan memenuhi layar. Pada ponsel, cari ikon bintang. Pilih contoh untuk mengisi kotak perintah. Sesuaikan isinya dan klik panah kirim. Gunakan Shift + Enter untuk menulis baris berikutnya.

## Mendampingi proyek aktif

- **Di papan ada apa?** atau **Ada apa aja di papan?** merangkum papan aktif, jumlah adegan terjadwal, estimasi, urutan tiap hari, cadangan, dan kendala langsung dari draf aktif tanpa memindahkan tab. **Lihat papan sekarang** membuka tab Papan sekaligus merangkum isinya.
- **Cek tanggal hari ini ada agenda apa** membaca kalender sesuai zona produksi. Agenda yang berlangsung beberapa hari dan batas ketersediaan (Red Flag) tetap muncul pada tanggal tanpa syuting. Lanjutkan dengan **kalau besok?** untuk memeriksa hari berikutnya.
- **Pindah ke tab Kalender** atau **Tolong bukain tab DOOD dong** memindahkan tab setelah memverifikasi tujuan pada DOM aktif. **Pindah tab** menampilkan daftar pilihan tab dan membersihkan pertanyaan begitu tab dipilih. Perintah mutasi seperti **Pindah adegan 1 ke hari 2** tetap diproses sebagai pratinjau perpindahan strip, bukan navigasi tab.

- **Ringkas proyek ini** menampilkan jumlah adegan, total estimasi, hari syuting, adegan yang belum dijadwalkan, cadangan dan kendala. Jika sedang meninjau usulan, ringkasan memakai draf usulan.
- **Ganti judul proyek jadi Senja** menyiapkan judul baru.
- **Ubah lokasi adegan ini jadi Bandung** mengikuti adegan yang dipilih. Bisa juga sebut nomor adegan. Gunakan kata **set** untuk tempat dalam cerita dan **lokasi** untuk lokasi syuting.
- **Ubah pemain adegan 2 jadi Nara dan Rani** mengganti seluruh daftar pemain adegan itu. Periksa nama lama dan baru sebelum menyetujui.
- **Ubah unit adegan 2 jadi B. Ubah sinopsis adegan 2 jadi Nara menemukan surat. Ubah durasi adegan 2 jadi 40 menit. Cek bentrok** menyiapkan beberapa perubahan sekaligus.

Pilih **Sesi baru** untuk memulai percakapan kosong dan **Riwayat** untuk membuka kembali percakapan lain. Sesi terpisah per akun dan proyek, termasuk sesi beranda. Setiap sesi menyimpan 20 tanya jawab terakhir. Pilih ikon tempat sampah dan **Ya, hapus sesi** untuk menghapus riwayat aktif. Isi proyek tetap tersimpan. Riwayat hanya memuat pesan, sehingga membuka chat lama tidak menjalankan ulang perintah atau memulihkan pratinjau. Jika kamu mengedit proyek secara manual saat meninjau usulan, buang usulan lama dan buat ulang dari draf terbaru. Gunakan **Urungkan** setelah menerapkan perubahan pada proyek terbuka.

Panel dan API menyaring topik umum seperti “1+1 berapa?”. Sapaan, bantuan aplikasi, pertanyaan produksi, dan isian untuk tugas yang tertunda tetap diterima. Pesan di luar topik tidak dipakai sebagai konteks AI. Pencocokan bahasa dapat keliru. Jika perlu, sebut tujuan dan fitur secara jelas.

## Menjalankan tugas dari panel

- Tulis **Buat elemen baru**. Pilih salah satu contoh atau ketik **payung** di kotak pesan. Panel membuka Elemen dan menyorot Payung di kategori Properti. Nama yang sudah ada dalam kategori yang sama tidak dibuat lagi.
- Pindah ke Papan, lalu tulis **Lihat elemen tadi** atau **Tautkan itu ke adegan 1**. HongScript memeriksa ID terakhir di draf aktif. ID disimpan dalam sesi tab ini, terpisah per akun dan proyek. Jika item sudah diurungkan, pilih ulang.
- Coba **Buat agenda** → **Rapat kru** → **22 Desember 2026** atau **Ubah durasi** → **1** → **45 menit**. Ketik **Batal** untuk membuang pertanyaan yang tertunda. **Siapkan laporan** menanyakan jenis dan format.
- Untuk beberapa langkah sekaligus, tulis **Tambah properti Payung Biru lalu tautkan Payung Biru ke adegan 1 lalu cek bentrok dan siapkan PDF jadwal ringkas**. Panel menampilkan langkah yang berhasil di salinan draf. Jika salah satu langkah gagal, proyek tetap utuh.
- Untuk meminta model menentukan urutannya, coba **Kerjakan ini, tambahkan properti Payung Biru, tautkan ke adegan 1 lalu cek bentrok**. Setiap putaran memakai hasil validasi langkah sebelumnya. Tugas ini berhenti setelah enam langkah atau sembilan permintaan model, saat terjadi pengulangan, atau jika kamu memilih **Hentikan**.
- Berpindah tab dan menyembunyikan panel tetap mempertahankan percakapan. Jika panel tertutup, notifikasi dalam aplikasi bisa dipilih untuk membuka hasilnya. Biarkan halaman dan proyek yang sama terbuka selama tugas berjalan. Pertanyaan aktif dan usulan yang belum diterapkan perlu diulang setelah memuat ulang halaman.

Coba **Tambah agenda coba di kalender** → **22 Desember 2026**. Panel membuka tanggal itu dan mengusulkan nama **Kegiatan produksi** jika belum ada judul. Tulis **Nama rapat kru** untuk memperbaiki judul. Setelah membaca pratinjau, ketik **lanjutkan** atau pilih **Terapkan ke draf**. Persetujuan hanya berlaku untuk usulan aktif pada versi draf yang sama. Permintaan baru seperti **Tambah scene coba pake data contoh** tidak membawa agenda yang belum disetujui.

Pembuatan sederhana di katalog, kategori, unit tanpa penugasan, salinan papan, satu adegan dengan tempat yang sudah jelas, dan penambahan contoh adegan yang diminta langsung dapat masuk ke draf lokal. Contoh adegan masuk ke **Belum terjadwal**. Gunakan **Urungkan** untuk membatalkan. Revisi jadwal, penautan ke adegan, usulan cerita dan perubahan dari perencana bertahap ditampilkan untuk diperiksa. Pilih **Terapkan ke draf** untuk menyimpan. Periksa indikator simpan dan peringatan jika salinan akun belum sinkron.

## Coba satu produksi

Dari beranda, ketik perintah berikut.

> Buat proyek Senja di Glodok. Tambah adegan 1 di Halte Glodok, EXT, pagi, 60 menit, pemain Nara. Tambah adegan 2 di Kedai Ratih, INT, pagi, 45 menit, pemain Nara dan Bima. Jadwalkan mulai 12 Januari 2027, 6 jam per hari. Cek bentrok dan unduh PDF jadwal ringkas.

Periksa jam pertama 07.00, perpindahan set 30 menit dan jam kedua 08.30. Laporan dibuat dari draf. Jika browser menahan unduhan, klik nama PDF. **Siapkan PDF** hanya membuat lampiran. **Unduh PDF** juga memicu unduhan untuk satu berkas jika tidak ada kendala terdeteksi. Untuk beberapa format, tulis **siapkan PDF, Excel dan CSV** lalu klik tiap berkas yang ingin disimpan.

![Draf jadwal, pengecekan dan PDF](penjadwalan/hongfilms-ai.png)

Untuk merevisi sebelum menyetujui, ketik **Ubah durasi adegan 1 menjadi 80 menit** di percakapan yang sama. Cek apakah adegan kedua bergeser ke 08.50 dan isi PDF ikut berubah. Pilih **Simpan dan buka proyek** untuk menyimpan proyek baru. Untuk proyek yang sedang terbuka, pilih **Terapkan ke draf**. Perubahan langsung tersimpan di perangkat. Seluruh rangkaian perubahan dapat diurungkan sekaligus. Saat memuat ulang, panel mengambil kembali teks percakapan dari akun. Usulan yang belum diterapkan dan lampiran perlu dibuat ulang. Berkas yang sudah diunduh tetap ada di perangkat.

Untuk membuat tiga berkas dari laporan yang sama, ketik **Siapkan PDF, Excel dan CSV hari kerja**. Untuk laporan berbeda, sebutkan nama masing-masing, misalnya **Siapkan PDF hari kerja dan Excel urutan syuting**. Alur berantai seperti **Buka papan lalu ekspor PDF** → **Versi Excel juga** → **Unduh CSV** mengingat laporan terakhir sepanjang sesi (termasuk setelah muat ulang halaman) dan mengikuti laporan aktif saat berada di tab **Laporan**. Ketik **Ekspor laporan hari kerja** tanpa format untuk memilih PDF, Excel, atau CSV terlebih dahulu. **Siapkan** serta saran laporan dari model hanya membuat lampiran tanpa unduhan otomatis. Jika hanya perlu hari atau unit tertentu, atur filter di tab **Laporan**; ekspor cepat menolak filter parsial seperti **Unduh PDF hari 1** atau **Ekspor Excel unit B**, namun tetap mengizinkan **Unduh PDF semua unit**.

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

Layanan inferensi bersifat opsional. Compose mendeteksi koneksi privat Qwen saat API mulai. Langkah berikut hanya untuk pengelola yang memilih menjalankan mesin inferensi tersendiri. Profil Compose `hongfilms-ai` menjalankan llama.cpp di jaringan internal tanpa port publik. API memerlukan sesi Better Auth, origin aplikasi, JSON yang diizinkan dan persetujuan pemrosesan. Qwen menerima pesan saat ini, jumlah adegan bila diperlukan, dan konteks hingga enam giliran sebelumnya di proyek yang sama. Konteks memuat pesan pengguna serta cuplikan jawaban model atau ringkasan tindakan. Hasil pembacaan proyek tidak ikut dikirim. Model tidak menerima objek proyek, data kontak, arsip atau kolom catatan pribadi dari aplikasi. Jawaban divalidasi dan diperlakukan sebagai data. Teks hasil generatif tidak pernah dijalankan sebagai instruksi sistem. Teks pesan dan jawaban disimpan di PostgreSQL per akun Google dan proyek. Saat riwayat akun dimuat ulang, hanya pertanyaan terdahulu yang dipakai untuk konteks. Riwayat tidak dicantumkan di laporan.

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

Coba “Lokasi scene 1 tolong diganti ke Stasiun Solo ya”. Model bisa mengusulkan revisi dan rangkaian tindakan. HongScript memeriksa format perintah lalu membangun pratinjau di perangkat. Tidak ada akses langsung dari model ke berkas, basis data, arsip atau catatan pribadi. Angka jadwal dihitung dari dokumen di perangkat. Jika model tidak tersedia, periksa koneksi melalui panel.

Untuk memisahkan pengujian, jalankan profil Google di port 5174 sesuai [panduan akun](akun-workspace.md). Untuk mencoba Qwen tanpa akun dengan proyek contoh di penyimpanan terpisah, jalankan `HONGSCRIPT_DEV_PORT=5175 pnpm --dir desktop run dev:qwen`. Uji dengan `node scripts/check-chat-preview.cjs http://localhost:5175` dan `node scripts/check-routes.cjs http://localhost:5175/`.

Pola pengisian jawaban per pertanyaan, validasi dan perbaikan argumen panggilan alat (normalisasi huruf/alias serta deduplikasi panggilan identik), batas loop bertahap, serta penyaringan konteks sesi diadaptasi dari Hermes Agent (`approval/clarify_batch.py`, `agent/turn_tool_validation.py`, `agent/conversation_loop.py`, `agent/memory_context.py`, [lisensi MIT](licenses/hermes-agent.txt)). Memori kerja sesi (`SessionMemory`) selalu divalidasi ulang terhadap draf aktif sehingga elemen atau adegan yang sudah diurungkan atau dihapus otomatis dibersihkan. HongScript memeriksa operasi yang diizinkan di aplikasi; model tidak menjalankan perintah terminal atau mengakses basis data.

## Uji pengembangan

Dari akar repo, jalankan `pnpm --dir desktop test`, `pnpm --dir desktop run web`, lalu `pnpm --dir desktop run preview:offline`. Untuk uji lokal, tempatkan model dan runtime di luar repo, gunakan `HS_INFERENCE_FILE` dan `HS_INFERENCE_BIN` untuk path GGUF dan llama-completion. Jalankan `node scripts/hongfilms-ai.mjs` dan buka [pratinjau lokal](http://127.0.0.1:5197/ai). Ini hanya untuk pengembang. Untuk uji peramban, sediakan Playwright kemudian jalankan `HS_INFER=1 node scripts/check-hongfilms-ai.cjs`. Periksa alur masuk dan kegagalan layanan memakai `node scripts/check-chat-google.cjs http://localhost:5186/` pada preview Vite. Uji tersebut menyimulasikan akun dan respons model. Gunakan `CHECK_WEBKIT=1` untuk WebKit.

## Pemeriksaan image sebelum rilis

Jalankan `docker build -f deploy/api.Dockerfile .` dari root. Setiap modul server baru yang disalin oleh Dockerfile perlu dicantumkan di `deploy/api.Dockerfile.dockerignore`, termasuk `server/qwenChat.mjs`. Verifikasi modul dapat diimpor tanpa kunci saat build. Kunci dan soket hanya dipasang ketika kontainer dijalankan.

## Panel percakapan dan pratinjau interaktif

Ketik **Bisa di breakdown hari ini ada apa aja?** atau **Breakdown hari ke-3**. Asisten membaca jadwal dari papan aktif, termasuk draf yang masih ditinjau. Hari ini mengikuti zona produksi. Jika belum diatur, aplikasi memakai tanggal perangkat. Bila tidak ada syuting hari ini, jadwal adegan yang dipilih ditampilkan terpisah dengan tanggal aslinya. Jam kru, estimasi selesai, waktu adegan, lokasi, unit dan pemain dihitung di perangkat.

Selama tugas berjalan, panel menampilkan jejak langkah yang dijalankan (membuka tab, memeriksa kalender, menyiapkan pratinjau) disertai skeleton loading pada kartu jawaban hingga respons selesai divalidasi. Pilih **Hentikan** untuk membatalkan proses dan memutus permintaan jaringan lewat `AbortSignal`. Saat panel memeriksa akun atau memuat riwayat sesi, skeleton loading tampil sampai data siap. Panel memverifikasi tujuan DOM nyata untuk 6 tab, 41 formulir (`data-tool`), dan 12 laporan (desktop dan picker seluler) sebelum melaporkan hasil; saat membuka formulir, panel melaporkan bahwa formulir terbuka untuk dilengkapi, bukan bahwa tindakan sudah tersimpan. Panel menampilkan teks bertahap setelah respons diterima dan divalidasi. Pilih **Tampilkan jawaban lengkap** untuk melewati animasi. Daftar pilihan dan formulir muncul setelah teksnya. Saat Kurangi Gerakan aktif, animasi skeleton dan transisi disederhanakan tanpa kursor berkedip. Riwayat tidak diketik ulang.

Coba **Ubah lokasi adegan 1 jadi Pasar Solo. Ubah unit adegan 1 jadi Unit B.** Buka **Pratinjau isian** untuk mengikuti sorotan di salinan formulir. Pakai panah untuk meninjau nilai lama dan baru, atau putar ulang. Di ponsel pratinjau berada di dalam percakapan. Pilih **Terapkan ke draf** untuk menyimpan atau **Buang usulan dan mulai lagi** untuk membatalkan. Tindakan ini tidak memberi model akses ke layar atau aplikasi lain.

Ketik **Coba kamu bisa tambah scene?** untuk langsung mengisi nomor, durasi dan tempat dalam chat. Tekan Enter dari kolom tempat atau pilih **Tambahkan adegan**. Adegan masuk ke bagian belum terjadwal. Untuk langsung menyiapkan draf dengan rincian, ketik **Tambah scene di Pasar Solo, 45 menit, pemain Nara**.

Daftar operasi produksi di `desktop/production/agentActions.ts` dipakai bersama oleh API dan editor. Sebanyak 25 operasi mencakup katalog, relasi dan jumlah elemen, unit, papan, subpapan, strip, banner, perubahan kalender, agenda, batas ketersediaan, pengaturan DOOD, informasi tambahan, duplikasi, pemecahan adegan serta cari dan ganti. HongScript memeriksa isian wajib dan memanggil fungsi domain untuk mengubah salinan draf. Perintah terstruktur mendukung hingga delapan langkah yang memakai operasi ini dalam satu rangkaian.

Alat pembacaan, penulisan adegan, revisi dan laporan tetap tersedia. Perintah **Buka** langsung menuju enam tab, 41 alat atau 12 laporan sesuai pilihan. Beberapa fitur seperti impor naskah, foto acuan, pemilihan berkas, akses akun, dan pengaturan tampilan memerlukan interaksi manual. Model tidak punya akses ke aplikasi lain.

### Melanjutkan percakapan

Di localhost dengan Qwen, 20 tanya jawab terakhir disimpan per proyek selama tab yang sama masih dibuka. Beranda memiliki riwayat terpisah. Qwen menerima paling banyak enam giliran, masing-masing maksimal 400 karakter pertanyaan dan 480 karakter balasan. Data pada formulir yang belum dikirim tidak disertakan. Draf yang belum diterapkan tetap perlu dibuat ulang setelah memuat ulang halaman.

- Setelah **Halo bisa tambah scene?**, tulis **Coba lu tambahkan langsung berapa gitu**. Jika jumlahnya diserahkan ke asisten, dua contoh disiapkan tanpa mengubah hari syuting.
- **Format isinya apa aja?** menjelaskan isian adegan dalam konteks tersebut. **Ubah durasi yang kedua jadi 35 menit** merevisi contoh kedua. Permintaan contoh yang sama mempertahankan pratinjau. **Tambah dua lagi** menyiapkan dua tambahan.
- Setelah **Siapkan PDF jadwal ringkas**, tulis **Versi Excel juga**. Setelah **Breakdown hari 2**, tulis **Kalau hari 3?**. Setelah menanyakan fungsi DOOD, tulis **Buka yang tadi**.
