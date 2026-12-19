# Dari proyek baru ke lembar kru

Di HongScript web dan antarmuka Tauri, pilih **Buat proyek**, **Buka proyek** atau **Coba proyek contoh**. Pilihan terakhir membuat salinan Zona Merah untuk latihan. Proyek yang sudah disimpan dapat dilanjutkan dari adegan atau jadwal terakhir.

## Menyusun jadwal pertama

1. Isi judul dan periksa zona produksi. Tanggal syuting boleh menyusul. Jika belum ada adegan, pilih **Ketik adegan** atau **Nanti saja**.
2. Isi nomor, misalnya 3A, dan tempat dalam cerita. Isi alamat syuting secara terpisah. Bagian halaman memakai kelipatan 1/8. Nomor yang sama boleh muncul pada episode yang berbeda.
3. Pilih **Masukkan ke jadwal** pada adegan yang belum terjadwal. Periksa tanggal, tinjau Hari 1 lalu terapkan ke draf. **Papan jadwal** juga tersedia lewat pencarian Stripboard.
4. Pilih **Di set**, kemudian buka **Hari** di ponsel atau **Call sheet** di desktop. Periksa kendala dan data yang belum dikonfirmasi. Gunakan **Jam kerja & kontak** untuk mengatur titik kumpul dan jam divisi sesuai informasi dari produksi.

## Latihan dengan data contoh

<img src="alur-kru/hari.png" width="245" alt="Hari 3 dengan kendala rias"> <img src="alur-kru/rias.png" width="245" alt="Simulasi rias dan jemput"> <img src="alur-kru/kru.png" width="245" alt="Pratinjau draf Makeup FX">

- Buka Hari 3, adegan 29B. Rias selama 180 menit mulai pukul 16.00 akan selesai dua jam setelah blocking pukul 17.00. **Coba mulai 13.00** memberi sisa satu jam sebelum blocking. Jemput 15.30 harus ditinjau.
- Masukkan 45 menit perjalanan dan 15 menit persiapan. Batas jemput menjadi 12.00. Batalkan untuk kembali tanpa mengubah jadwal.
- Di **Papan jadwal**, tinjau perpindahan 29B ke akhir Hari 4. Periksa adegan yang maju, pemain yang tetap dibutuhkan, kendala lama dan perjalanan Jumat. Jam 00.45 jatuh pada 30 Oktober meskipun masih dalam Hari 4. Batalkan simulasi.
- Ulangi perbaikan panggilan. Konfirmasi kesiapan tim lebih awal hanya jika sudah diperiksa. Simpan ke draf. **Urungkan** dan **Ulangi** berlaku untuk perubahan draf.
- Tetapkan revisi Hari 3 sesudah kendala pemblokir selesai. Penetapan mencakup semua unit di hari itu. Nomor revisi mengikuti urutan draf proyek. Tekan **Simpan** untuk menulis proyek beserta arsip terbaru.

## Memeriksa penerima

**Lihat lembar kru** membuka pilihan versi, penerima dan unit jika tersedia. Periksa kembali jam, titik kumpul serta penerima sebelum menyalin. Waktu rias dan jam hadir divisi dicatat terpisah. Kolom kosong tetap menunggu konfirmasi. Lembar pribadi mengikuti pemain yang dipilih dan hanya tersedia untuk salinan lokal. Pilih semua unit untuk melihat seluruh adegan orang tersebut.

Semua keluaran kru menggunakan proyeksi yang sama. Pratinjau, teks, salinan WhatsApp dan cetak/PDF menandai draf untuk ditinjau. **Salin WhatsApp** hanya menyalin teks. Jika browser menolak akses papan klip, salin secara manual. Periksa teks instruksi bersama yang Anda tulis sebelum dibagikan. Penerima salinan statis perlu meminta revisi terbaru dari produksi.

## Kompatibilitas dan pemulihan

Format JSON proyek tetap versi 1. Di `contents.production`, penanda `preparing` mengizinkan proyek tanpa adegan. `example`, `zone`, `divisionCalls`, `meeting` dan rincian transportasi bersifat opsional. Waktu memakai menit relatif terhadap tengah malam tanggal produksi. Nilai perjalanan kosong berbeda dari nol. Periksa zona proyek lama di Jam kerja sebelum penetapan. Jam lama tetap dipertahankan.

Arsip baru menyimpan laporan saat penetapan, termasuk data untuk membentuk lembar per unit dan penerima. Pembandingan memakai revisi sebelumnya pada hari dan unit yang sesuai. Arsip lama tetap dibaca dari kolom yang tersedia. Informasi yang hilang tidak diambil dari draf aktif.

Gunakan **Cadangkan proyek** untuk mengunduh JSON lengkap. Simpan secara privat karena berkas ini dapat berisi foto, kontak dan catatan internal. Di **Proyek → Buka berkas cadangan (.json)** periksa ringkasan, kemudian pilih **Buat salinan baru**. Jika penyimpanan gagal, pertahankan tab aktif dan unduh JSON sebelum menutupnya. Salinan pemulihan tersedia dari daftar proyek bila ada draf atau cadangan lokal.

## Verifikasi

Jalankan `node --test desktop/production/test.mjs`, `npm --prefix desktop run web` dan perintah Rust serta Excel di panduan kontribusi. Jalankan `node server/check-team.mjs` hanya pada PostgreSQL uji dengan `PGDATABASE=hongscript_test`. Periksa juga fokus setelah menutup Tanya, nomor adegan panjang, penolakan clipboard dan kebocoran penanda privat di seluruh halaman cetak. Uji teknis perlu dilengkapi pengamatan kru pada perangkat lapangan.
