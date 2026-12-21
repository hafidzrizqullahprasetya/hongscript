# QC menu produksi

Pengujian memakai proyek contoh dan profil browser sementara. Perubahan uji tidak menyentuh proyek pengguna.

Lihat [audit HongScript dan Movie Magic Scheduling](Audit-HongScript-Movie-Magic.html) untuk membandingkan tugas pengguna, mencari letak kontrol, membaca alur produksi dan melihat hasil pengujian. Buka berkas HTML di peramban. Pembanding Movie Magic mengacu pada [manual EP](https://mms-docs.ep.com/) dan [catatan rilis](https://mms-docs.ep.com/ReleaseNotes.html).

## Dari proyek kosong sampai laporan

- `check-first-steps.cjs` membuat satu adegan tanpa tanggal, membuka Buat Hari 1, membatalkan lalu menerapkan jadwal, mengecek tanggal, membaca arti kode hari kerja dan membuka laporan pada lebar 1.440, 390 dan 320 piksel.
- `check-scene-schedule.cjs` membandingkan jam di formulir dengan Papan, memeriksa elemen beberapa kategori dan menempatkan adegan 1A di urutan kedua naskah tetapi Hari 6 syuting. Urutan kedua panel diperiksa sebelum dan sesudah filter serta muat ulang.
- `check-strip-order.cjs` mengecek posisi strip dalam hari, pilihan arah berdasarkan jenis isian, dampak susun ulang, pratinjau dan hasil yang diterapkan.
- `CHECK_EXPORTS=1` pada `check-planning-qc.cjs` memeriksa hasil unduhan dan pergantian pesan setelah PDF, CSV dan Excel. Pratinjau cetak tetap tersedia bila pengguna ingin memilih printer.
- Untuk mengulangi pengujian Papan di WebKit, jalankan `CHECK_WEBKIT=1 node scripts/check-scene-schedule.cjs http://127.0.0.1:5199`. Variabel yang sama berlaku untuk `check-strip-order.cjs`, `check-calendar-sync.cjs` dan `check-frontend-layout.cjs`.

## Pemeriksaan per menu

| Menu | Bagian yang diperiksa | Pengujian |
|---|---|---|
| Papan | Pencarian dan filter, tampilan strip, panel pembanding, subpapan, adegan, banner, tutup hari, sortir, pindah tunggal dan jamak, cadangan, pembagian otomatis, pratinjau, alternatif dan pemulihan | `check-controls.cjs`, `check-records.cjs`, `check-tools.cjs`, `check-crew-flow.cjs`, tes domain |
| Breakdown | Pencarian dan navigasi adegan, tambah dan impor, edit dan hapus, kebutuhan, jumlah harian, pemakaian, durasi layar dan matahari, pembatalan dan pemulihan | `check-frontend.cjs`, `check-scene-flow.cjs`, `check-records.cjs`, `check-fields.cjs` |
| Kalender | Navigasi bulan dan tanggal aktif, filter elemen dan jenis, agenda, Red Flag, perubahan rentang, hari kerja dan pengecualian, kendala dan tautan ke adegan | `check-fields.cjs`, `check-records.cjs`, `check-planning-qc.cjs`, tes domain |
| DOOD | Kategori dan unit, urutan utama dan tambahan, kode, aturan hold dan lepas/panggil kembali, orientasi tabel, tanggal agenda dan batas, buka adegan dari sel | `check-controls.cjs`, `check-crew-flow.cjs`, `check-planning-qc.cjs`, tes domain |
| Laporan | Dua belas jenis laporan, rentang tanggal, filter kategori dan unit, pilihan pengelompokan, pratinjau dan unduhan CSV, Excel serta PDF | `check-controls.cjs`, `check-planning-qc.cjs` dengan `CHECK_EXPORTS=1`, tes PDF |

## Perbaikan yang diuji

- Pemilihan pemakaian dan kebutuhan dikelompokkan per kategori. Perubahan rincian tetap ada saat berpindah elemen. Agenda kalender mendukung pencarian dan pembukaan kategori.
- Panah pilihan berada di dalam kontrol. Filter unit dan pilihan subpapan ada di Lainnya. Pengaturan tampilan ada langsung di Papan, dengan pembagi panel yang dapat diseret atau diatur memakai papan ketik.
- `check-frontend-layout.cjs` memeriksa tujuh lebar layar pada Chromium dan WebKit, perubahan pengaturan, panel ponsel serta penyimpanan pemakaian lintas kategori.
- Urutan dan kode DOOD tersimpan di proyek saat berpindah menu dan memuat ulang.
- DOOD menampilkan tanggal batas ketersediaan di luar hari syuting, termasuk rentang lintas tahun. Laporan Ketersediaan mencakup agenda Tidak tersedia dan Red Flag.
- Aturan lepas dan panggil kembali berlaku untuk setiap jeda yang memenuhi batas, termasuk saat Hold dimatikan.
- Filter kalender berlaku pada panel tanggal dan tanda kendala untuk elemen terpilih. Agenda Tidak tersedia memerlukan elemen terkait.
- Pemindahan jamak mempertahankan urutan strip pada papan. Pemulihan alternatif lama dapat mengembalikan subpapan yang sudah tidak ada.
- Esc menutup bantuan yang baru dibuka di panel asisten tanpa menutup panel asisten.

Jalankan tes dari folder `hongscript` sesuai petunjuk di [panduan jadwal](ruang-jadwal.md). Pengujian ini mencakup versi web dan logika domain. Pengujian aplikasi desktop asli dan akun daring memerlukan lingkungan tersendiri.
