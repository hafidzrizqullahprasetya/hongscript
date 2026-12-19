# Roadmap HongScript

**Draf 19 Desember 2026** · [PRD](prd.md) · [Rencana teknis](../tasks/plan.md) · [Checklist pelaksanaan](../tasks/todo.md)

**[Hasil M2 sampai M7](hasil-m2-m7.md)** mencakup pengujian teknis, batas penerapan dan pekerjaan yang memerlukan mitra.

**M1 sudah diuji dengan [Zona Merah](m1/hasil.md).** [Tiga uji teknis](m0/hasil.md) sudah lulus di Linux. HS-01 masih terbuka. Bukti berikutnya adalah satu paket ekspor anonim, call sheet sebelum dan sesudah, serta durasi satu revisi oleh astrada. [Lembar observasi](m0/observasi.md) bisa dipakai saat mitra tersedia.

**Hasil pertama yang ingin dibuktikan** adalah astrada bisa menyiapkan satu hari dari salinan proyek lama, menemukan konflik jam pemain dan memperlihatkan kebutuhan tiap departemen tanpa menyalin ulang data. Tim tetap memakai jadwal lama sebagai acuan resmi selama pembandingan.

## Posisi saat ini

- **Tersedia** — aplikasi Rust lokal, [catatan PH](diskusi-ph.md), [audit alur saat ini](breakdown-astrada.md), [prototipe browser](prototipe/index.html) dan [41 pemeriksaan contoh](tanya-hongscript.md#cara-mengukur-kegunaan).
- **Belum dibuktikan** — kecocokan berkas mitra, migrasi penuh, waktu adaptasi, penghematan kerja, ketepatan RAG dan sinkronisasi beberapa kru dengan izin berbeda. Prototipe tidak menyimpan proyek produksi.
- **Urutan** — M0 sampai M4 membuktikan pilot lokal, M5 membuka pilot tim, M6 membatasi dan menguji asisten, M7 memperluas integrasi. Uji teknis M2–M7 menggunakan data contoh. Pilot produksi dan aktivasi layanan untuk kru masih terbuka. Jadwal kalender ditentukan setelah pemeriksaan format, perangkat dan kapasitas tim di M0.

| Tahap | Hasil yang dapat diperagakan | Bukti untuk maju |
|---|---|---|
| [M0](#m0) | Tim memahami cara mitra bekerja | Berkas contoh dan ukuran pembanding tersedia |
| [M1](#m1) | Proyek lama dibuka lewat salinan | Data dapat diverifikasi, disimpan dan dipulihkan |
| [M2](#m2) | Satu hari menghasilkan tiga keluaran | Astrada dan dua departemen menyetujui isi draf |
| [M3](#m3) | Revisi dua hari dapat dibatalkan | Dampak terjelaskan dan arsip tetap utuh |
| [M4](#m4) | Satu produksi diuji berdampingan | Angka pilot dan keputusan lanjut tercatat |
| [M5](#m5) | Kru membaca dan memperbarui sesuai divisi | Uji luring, konflik dan pencabutan akses lolos |
| [M6](#m6) | Asisten menjawab, memandu, lalu mengusulkan perubahan | Sumber terbukti, izin terjaga, perubahan bisa diurungkan |
| [M7](#m7) | Jadwal lintas unit dan integrasi log | Bentrok lintas unit dan tautan take dapat ditelusuri |

## M0

### Amati pekerjaan yang paling sering diulang

**Masuk** dengan catatan rapat dan data demo. Ikuti satu revisi dari perubahan awal sampai kru membaca versi terakhir. Ukur durasi, kesalahan, bantuan dan perpindahan antarberkas. Catat versi Movie Magic, bahasa, pintasan serta kolom wajib.

**Uji risiko lebih awal.** Buka satu ekspor resmi yang diizinkan pada salinan. Rekam perbedaan terhadap hasil asli. Bandingkan biaya mempertahankan egui dengan percobaan Tauri + React di 29B. Uji awal PowerSync di desktop terpisah agar kendalanya terlihat sebelum M5.

**Keputusan sementara.** Pertahankan egui dan inti Rust sebagai acuan alur lokal. Uji Tauri per layar sebelum memperluas migrasi. [Referensi UI untuk uji pengguna](m0/referensi-ui.md) memuat tugas dan ukuran keberhasilan.

**Lulus HS-01** bila contoh, daftar selisih, data pembanding dan pilihan jalur UI tersedia. Jika belum ada ekspor representatif, gunakan data sintetis untuk pengembangan. Klaim migrasi tetap ditahan. [Tugas M0](../tasks/todo.md#m0)

## M1

### Buka salinan dengan cara kerja yang familiar

**Uji lokal M1.** Desktop Tauri dan React memakai inti Rust serta pilihan Classic dan Modern. [Hasil dan batas pilot](m1/hasil.md) mencatat cakupan JSON dan uji pemulihan.

**Untuk validasi PH.** Buktikan buka–simpan–pulihkan secara offline dan kecocokan bidang pada sumber pilot. Mulai dari tipe berkas yang benar-benar dipakai mitra. Tawarkan Classic dan Modern, satu kamus perintah serta pilihan warna strip. Pertahankan jalur memakai versi lama.

**Lulus** bila file asli identik, hubungan yang salah terdeteksi meski jumlah baris sama, dan pergantian preset tidak memutus pekerjaan. Jika impor langsung tidak aman, jatuhkan pilihan ke ekspor terverifikasi atau input manual. [Tugas M1](../tasks/todo.md#m1) · [Panduan migrasi](migrasi-movie-magic.md)

## M2

### Dari satu breakdown ke satu hari kerja

**Sesudah M1.** Isi kebutuhan 29A–29C dan scene 2. Cari berdasarkan set atau episode, sisipkan bagian baru, periksa hubungan antaradegan, lalu susun satu hari. Bandingkan panggilan, lembar continuity dan daftar departemen terhadap salinan acuan. Periksa layar baca bersama wardrobe dan makeup.

**Lulus HS-02** bila kekurangan waktu rias 120 menit terlihat, jam terkunci bertahan, tali ijuk menaut kedua scene dan keluaran publik tidak memuat catatan internal. PDF dan teks harus sepakat pada nilai yang sama. [Tugas M2](../tasks/todo.md#m2)

## M3

### Perlihatkan dampak revisi sebelum menetapkan jadwal

**Sesudah M2.** Uji pindah seluruh hari, lalu satu strip lintas hari. Tunjukkan perbandingan, bagian yang tetap, dan siapa yang terdampak. Uji penolakan perubahan, penerapan, pemulihan, perubahan dari versi lama serta perbedaan draf dan versi yang dibagikan.

**Lulus HS-03** bila 29B bisa dipindahkan tanpa menghapus panggilan Ning Narok di hari lama. Tautan kaca L300 tetap benar saat syuting terbalik. Arsip revisi pertama dapat dibuka kembali. Satu jam panggilan keliru cukup untuk mengulang pengujian. [Tugas M3](../tasks/todo.md#m3)

## M4

### Uji lapangan sebelum mengalihkan pekerjaan resmi

**Sesudah M3.** Jalankan [empat langkah adopsi](migrasi-movie-magic.md#empat-langkah-adopsi) bersama mitra. Latihan pertama cukup dengan satu astrada dan dua departemen. Uji kelompok berikutnya mencatat ukuran sampel dan hasil per tugas. Pengguna harus bisa kembali ke sumber cadangan.

**Lulus HS-04** bila pengujian satu produksi mencapai [target pilot](migrasi-movie-magic.md#tolok-ukur-pilot), semua selisih kritis selesai dan PH menunjuk acuan resmi. Bila bukti belum cukup, lanjutkan pilot terbatas. M4 dapat dilakukan dengan ekspor lokal tanpa login, server atau model. [Tugas M4](../tasks/todo.md#m4)

## M5

### Bawa data ke HP dan iPad sesuai hak kru

**Sesudah pilot lokal dan persetujuan kebijakan keanggotaan.** Mulai dari akses baca, lalu suntingan departemen. Uji perpindahan akun, antrean saat jaringan putus, pembaruan foto, penolakan perubahan dari akun lama dan konflik antardua perangkat. Gunakan lingkungan lokal terlebih dahulu.

**Lulus** bila tidak ada akses silang akun, versi luring terlihat, perubahan yang ditolak bisa ditelusuri dan pemulihan server teruji. Jika sinkronisasi penulisan belum aman, batasi distribusi pada salinan baca yang disetujui. Deploy memerlukan keputusan terpisah. [Tugas M5](../tasks/todo.md#m5)

## M6

### Tanya HongScript dalam tiga tahap

1. **Ask.** Uji pertanyaan yang belum dipakai saat pengembangan. Bedakan jawaban hitungan, kutipan bahan dan kondisi tanpa bukti. Bandingkan pencarian kata dengan RAG.
2. **Guide.** Uji “DOOD di mana?” pada kedua preset tanpa meninggalkan pekerjaan aktif. Bantuan lokal bisa disiapkan sejak M1.
3. **Act.** Mulai dari satu tindakan pindah tanggal hari. Gunakan pratinjau yang sama dengan kalender. Jangan langsung menulis, menerbitkan atau mengirim. Setelah jalur itu aman, evaluasi saran karakter dan konflik kebutuhan.

**Lulus** bila pengguna bisa menunjukkan sumber, menjelaskan bagian yang berubah dan memulihkan revisi. Target tugas terbantu adalah penghematan median 25% dibanding HongScript manual. Bila RAG tidak menambah ketepatan, pertahankan pencarian langsung. Bila tindakan tidak aman, batasi asisten pada baca dan panduan. [Tugas M6](../tasks/todo.md#m6) · [Protokol uji](tanya-hongscript.md)

## M7

### Perluas sesuai bukti penggunaan

**Sesudah M5, dapat berjalan tanpa menunggu AI.** Uji dua unit yang memesan alat sama, penghubung ke HongFilms Log dan akses ke laporan kamera. Tambah pengimpor XLSX, FDX atau PDF sesuai permintaan yang paling sering menghambat pilot. Dukungan tiap format punya uji penerimaan sendiri.

**Lulus** per kemampuan jika konflik antarunit terlihat, ID tidak bertukar, format baru punya laporan rekonsiliasi dan alur sebelumnya tetap berjalan. Kebutuhan komersial dan pemisahan repo dievaluasi sesudah ada penggunaan nyata. [Tugas M7](../tasks/todo.md#m7)

## Keputusan yang masih terbuka

| Keputusan | Bukti yang perlu dibawa | Kapan diperlukan |
|---|---|---|
| Format pertama, platform pilot dan kolom PDF wajib | Contoh anonim, versi aplikasi sumber, perangkat peserta | Sebelum menutup M0 |
| Tauri atau melanjutkan egui | Perbandingan kesetaraan, keyboard, waktu buka dan paket | Sebelum migrasi UI di M1 |
| Penanggung jawab acuan continuity dan penerbit revisi | Contoh alur persetujuan PH | Sebelum M3 |
| Otoritas anggota, matriks peran, retensi foto, hosting dan cadangan | Uji konflik, kebijakan privasi dan biaya operasi | Sebelum pilot tim M5 |
| Model, bahan yang boleh diproses dan biaya | Hasil uji Indonesia–Jawa dan persetujuan per proyek | Sebelum mengaktifkan AI M6 |
