# Pilihan formulir dan simpan otomatis

Perubahan yang sudah diterapkan pada proyek, termasuk urungkan dan ulangi, masuk antrean simpan lokal di perangkat ini. Periksa status di bilah atas atau menu proyek sebelum menutup halaman. Isian yang masih dalam pratinjau belum mengubah draf. Jika penyimpanan gagal, gunakan coba lagi atau unduh cadangan.

Pilihan tunggal memakai tampilan HongScript dengan `base-select` jika tersedia. Pada browser yang mendukung Popover API saja, daftar pilihan tetap memakai nilai, label, validasi, kelompok, dan opsi nonaktif dari elemen formulir asli. Browser lama tanpa kedua kemampuan itu tetap memakai pilihan sistem. Gunakan panah, Home/End, Enter, dan Escape untuk memilih atau membatalkan.

## Uji

Jalankan `node scripts/check-autosave.cjs http://localhost:5173/` dengan Playwright. Gunakan `CHECK_CHROME=1` untuk Chrome terpasang atau `CHECK_WEBKIT=1` untuk WebKit. Uji memakai profil sementara dan contoh serial. Cakupannya meliputi pilihan keyboard, subpapan, muat ulang, tampilan ponsel, kegagalan simpan, cadangan, coba lagi, urungkan, ulangi, dan pemulihan.
