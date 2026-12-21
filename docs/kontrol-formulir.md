# Pilihan formulir dan simpan otomatis

Perubahan yang sudah diterapkan pada proyek, termasuk urungkan dan ulangi, masuk antrean simpan lokal di perangkat ini. Periksa status di bilah atas atau menu proyek sebelum menutup halaman. Isian yang masih dalam pratinjau belum mengubah draf. Jika penyimpanan gagal, gunakan coba lagi atau unduh cadangan.

Pilihan tunggal memakai tampilan HongScript dengan `base-select` jika tersedia. Pada browser yang mendukung Popover API saja, daftar pilihan tetap memakai nilai, label, validasi, kelompok, dan opsi nonaktif dari elemen formulir asli. Browser lama tanpa kedua kemampuan itu tetap memakai pilihan sistem. Gunakan panah, Home/End, Enter, dan Escape untuk memilih atau membatalkan.

## Uji

Jalankan `node scripts/check-autosave.cjs http://localhost:5173/` dengan Playwright. Gunakan `CHECK_CHROME=1` untuk Chrome terpasang atau `CHECK_WEBKIT=1` untuk WebKit. Uji memakai profil sementara dan contoh serial. Cakupannya meliputi pilihan keyboard, subpapan, muat ulang, tampilan ponsel, kegagalan simpan, cadangan, coba lagi, urungkan, ulangi, dan pemulihan.

## Simpan otomatis ke akun

Masuk dengan Google di web. Proyek baru, contoh dan hasil impor tersimpan di perangkat lalu dikirim ke akun pemilik, termasuk foto dan catatan pribadi. Periksa status **Tersimpan di akun** sebelum berpindah perangkat. Dari perangkat lain pilih **Buka proyek** lalu pilih salinan di akun. Membuka salinan membuat draf perangkat terpisah dengan nomor versi yang sama. Perubahan pada draf aktif tersimpan otomatis, termasuk setelah urungkan dan ulangi.

Untuk proyek lama yang hanya ada di perangkat, buka **Ruang kerja** dan konfirmasikan cadangan pertama. Tindakan ini mengaktifkan simpan otomatis untuk salinan tersebut. Saat offline, draf yang sudah terhubung tetap disimpan di perangkat. Jika simpan akun belum berhasil, buka kembali draf saat tersambung dan pilih **Coba lagi**. Proyek akun yang lebih baru tidak ditimpa. Buka versi akun secara terpisah untuk membandingkan.

Sesi verifikasi menggunakan PostgreSQL sementara lewat `server/check-team.mjs`. Uji browser memakai `CHECK_CHROME=1 node scripts/check-chat-google.cjs http://localhost:5188/` di preview build. Uji ini memakai API simulasi untuk memeriksa login, pemulihan chat, revisi dan konflik.
