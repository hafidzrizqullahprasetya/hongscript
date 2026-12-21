# Panduan pilot migrasi dari Movie Magic Scheduling

[PRD](prd.md) · [Roadmap](roadmap.md) · [Bukti rapat PH](diskusi-ph.md)

**Tujuan pilot** adalah membuktikan bahwa astrada bisa membawa pekerjaan lamanya ke HongScript, menemukan tindakan yang biasa dipakai dan kembali ke sumber bila perlu. Dokumen ini menjelaskan rancangan migrasi. Sebagian kontrol dan format masih harus dibangun.

## Mulai dari kebiasaan kerja

Pada versi sekarang, buka **Belajar dengan contoh** untuk membuat salinan Zona Merah dan mengikuti [panduan penjadwalan](ruang-jadwal.md). Di layar Di set, tersedia pilihan Classic dan Modern. Ikon folder menyediakan pilihan salin dan impor JSON. Tabel ini merangkum arah pengembangan kedua preset.

| Pilihan | Classic | Modern |
|---|---|---|
| Susunan | Daftar scene, lembar breakdown dan papan bisa berdampingan. Informasi lebih rapat. | Daftar scene dan detail aktif. Panel dampak atau asisten dibuka saat perlu. |
| Navigasi | Menu dan toolbar dengan perintah yang sering digunakan astrada berpengalaman | Pencarian perintah, aksi kontekstual, bantuan saat dibutuhkan |
| Interaksi | Pilih banyak strip, seret, pindah dengan keyboard, tampilkan pintasan | Aksi sama melalui menu, pencarian atau panel konteks |
| Yang disimpan | Preferensi pengguna, lebar panel, kolom dan urutan | Preferensi pengguna, panel yang dibuka dan kepadatan |

Keduanya memakai komponen, perhitungan dan dokumen yang sama. Perubahan preset tidak mengubah status simpan, seleksi, filter, posisi daftar, data, revisi atau undo. Uji pintasan di Mac dan Windows sebelum menyatakan cocok dengan kebiasaan pengguna. Jangan ambil aset, kode atau salinan tampilan produk lain.

## Kamus untuk astrada

| Istilah yang dicari | Tujuan HongScript | Tugas pengenalan |
|---|---|---|
| Breakdown Sheet | Breakdown Naskah | Temukan 29B, set, pemain, sinopsis, 1 3/8 halaman dan durasi |
| Element Manager | Bank Elemen | Cari tali ijuk dan buka 29A serta 29C |
| Stripboard | Papan Jadwal | Pindahkan strip dengan seret atau menu **Pindah ke hari** |
| Day Break | Tutup Hari | Lihat perubahan tanggal dan total halaman serta waktu |
| Boneyard | Cadangan | Pindahkan strip ke cadangan tanpa menghapus scene |
| Day Out of Days / DOOD | Rekap Hari Kerja | Periksa hari kerja dan hold pemain |
| Red Flags | Ketersediaan | Temukan bentrok dan buka scene penyebab |
| Reports | Laporan | Bandingkan jadwal ringkas, breakdown dan keluaran per departemen |

Pencarian perintah menerima istilah Inggris dan Indonesia. Sertakan legenda warna strip INT/EXT dan waktu dengan label teks yang bisa dibaca tanpa warna. Tampilkan ⅛ halaman terpisah dari durasi layar dan estimasi syuting. Panduan awal bersifat opsional dan bisa dibuka kembali tanpa asisten.

## Format dan janji kompatibilitas

| Bahan pengguna | Status pada versi yang diperiksa | Syarat sebelum ditawarkan |
|---|---|---|
| JSON proyek dan MMSJ dengan struktur yang cocok | Ada jalur buka lewat [pemuat proyek](../src/project.rs) | Verifikasi contoh dari versi sumber yang digunakan PH. Ekstensi saja tidak menjamin isi kompatibel. |
| CSV DaVinci Resolve | Jalur impor log take sudah ada | Pertahankan sebagai log kamera. Jangan menganggapnya jadwal atau rekap breakdown. |
| CSV jadwal dan ekspor resmi Movie Magic yang diizinkan | Kandidat jalur masuk awal dari mitra | Dapatkan contoh anonim, petakan kolom, uji pemisah, angka ⅛, karakter non-ASCII dan nomor berawalan nol. |
| Excel XLSX | Usulan lanjutan | Pilih sheet, petakan kolom, tampilkan nilai yang tak terbaca. Data formula tidak dieksekusi. |
| Final Draft FDX dan PDF naskah | FDX dasar dan PDF berbasis teks dapat ditinjau | Periksa pemisahan adegan, episode, heading, karakter yang berdialog dan adegan OMITTED. Naskah tidak memuat semua keputusan penjadwalan. PDF pindai perlu dibaca manual. |
| Proyek native `.mmsx` | Belum didukung langsung | Gunakan ekspor resmi yang dapat dibaca dan sudah diuji. Jika tidak tersedia, lanjutkan pada sumber lama. |

Catat format, versi, asal contoh, cakupan bidang dan kegagalan tiap pengujian. Gunakan hanya contoh yang diizinkan. Data asli PH, catatan pribadi dan kredensial tidak masuk Git.

## Pemeriksaan perpindahan

1. **Lindungi sumber.** Catat versi dan waktu ekspor, buat salinan terpisah dan bandingkan berkas asli sebelum dan sesudah pengujian. Pilih satu jadwal yang menjadi acuan resmi selama pilot.
2. **Tinjau pemetaan.** Tampilkan contoh nilai sumber di samping kolom tujuan. Cocokkan identitas lewat ID sumber bila tersedia. Nomor tampilan saja tidak cukup. Tunjukkan konflik nomor antar-episode dan nama pemain mirip.
3. **Bandingkan.** Untuk setiap jenis data, laporkan total sumber, berhasil, belum dipetakan, duplikat dan gagal. Setiap baris mempunyai satu status akhir. Laporkan pula referensi putus untuk relasi yang tidak bisa dipastikan. Kolom yang tidak ada pada ekspor diberi status *tidak tersedia*, bukan angka nol.
4. **Periksa makna.** Cocokkan urutan strip, batas hari, cadangan, jam terkunci, hari libur, halaman, elemen per scene, ID karakter, take, warna dan kategori khusus. Kesamaan jumlah tidak membuktikan hubungan benar.
5. **Simpan salinan.** Jangan tetapkan jadwal final bila ada selisih kritis. Simpan laporan bersama draf, tutup aplikasi, buka ulang, lalu ulangi perbandingan. Impor ulang sumber yang sama menawarkan salinan baru atau batal. Hindari penggabungan otomatis.
6. **Pulihkan bila gagal.** Batalkan sebelum menyimpan atau buka cadangan terakhir sesudah menyimpan. Pertahankan laporan selisih. Bila pekerjaan berjalan di dua alat, rekonsiliasi perubahan manual terhadap revisi acuan sebelum menerbitkan. Tidak ada klaim sinkronisasi dua arah dengan Movie Magic.

**Contoh uji sintetis.** Sumber berisi 128 scene, 34 karakter, 18 lokasi, 25 hari dan 426 elemen. Ubah hubungan satu elemen dari 29A ke 29B tanpa mengubah jumlah. Pilot harus menangkap ketidaksesuaian tersebut. Ulangi dengan satu kategori tak dikenal, dua scene bernomor sama di episode berbeda dan satu file terpotong.

## Empat langkah adopsi

| Langkah | Acuan kerja | Kapan tim boleh maju |
|---|---|---|
| 1. Bandingkan call sheet | Jadwal lama tetap resmi. HongScript menghitung satu hari sebagai draf pembanding. | Astrada dapat menjelaskan semua selisih panggilan, durasi dan lokasi. |
| 2. Libatkan departemen | Bagikan lembar terpilih yang sudah disetujui. Pilot lokal memakai ekspor. Akses perangkat bersama menyusul setelah izin diuji. | Wardrobe dan makeup menemukan kebutuhan dan acuan tanpa meminta ulang berkas ke astrada. |
| 3. Bedah revisi baru | Astrada mengerjakan satu revisi breakdown di HongScript dengan cadangan versi lama. | Sisip 3A, ubah nomor, pindah 29B dan pulihkan revisi tanpa kehilangan tautan. |
| 4. Alihkan jadwal resmi | Tetapkan tanggal peralihan, penanggung jawab, revisi terakhir dan jalur pemulihan. Arsipkan jadwal lama sebagai referensi. | PH menyetujui hasil uji satu produksi dan hanya ada satu jadwal yang diumumkan sebagai acuan. |

## Tolok ukur pilot

Semua angka berikut adalah **target usulan**. Catat hasil aktual dan ukuran sampel secara terpisah. Mulai observasi dengan satu astrada dan dua departemen. Untuk menilai target persentase, usulkan minimal sepuluh astrada berpengalaman dan tampilkan juga pecahan mentah seperti 9/10. Hasil kelompok kecil tetap bersifat awal.

| Ukuran | Cara mengukur | Sasaran |
|---|---|---|
| Adaptasi | Median waktu dari membuka contoh sampai menemukan breakdown, memindahkan strip dan membuka DOOD | Maksimal 30 menit |
| Breakdown mandiri | Astrada yang mengisi scene lengkap dan memeriksa hasil tanpa arahan fasilitator / seluruh peserta astrada | Minimal 90% |
| Jadwal mandiri | Astrada yang menyusun satu hari, menutup hari dan menghasilkan draf benar tanpa arahan / seluruh peserta astrada | Minimal 90% |
| Waktu administrasi | Untuk setiap peserta, ukur 1 − waktu aktif HongScript / waktu aktif cara lama pada tugas sepadan. Ambil median penghematan. | Minimal 30% untuk keseluruhan alur |
| Integritas | Bandingkan nilai dan hubungan dari sumber, hasil simpan, hasil buka ulang dan cadangan | Nol kehilangan atau perubahan diam-diam |
| Revisi | Hitung jam/tanggal baru yang salah, data lintas izin, serta perubahan AI tanpa persetujuan | Nol per kategori |

Gunakan dua kasus sama sulit dan tukar urutan alat antarpeserta. Catat pengetikan ulang, berkas yang dibuka, koreksi, bantuan, dan waktu menunggu kru secara terpisah. Nilai kegagalan menyelesaikan tugas di metrik keberhasilan. Jangan menganggap waktu gagal sebagai penghematan. [Uji asisten](tanya-hongscript.md#cara-mengukur-kegunaan) punya target terpisah 25% pada tugas terbantu dengan pembanding HongScript manual, bukan keseluruhan migrasi.

**Format pencatatan per sesi**

| Kode peserta | Peran | Tugas dan alat | Waktu aktif | Input ulang | Bantuan | Selisih dan penyebab | Lulus | Tindakan berikut |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |
