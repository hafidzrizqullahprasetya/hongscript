# Checklist HongScript

[PRD dan kriteria penerimaan](../docs/prd.md) · [Roadmap](../docs/roadmap.md) · [Kontrak dan perintah uji](plan.md)

☐ berarti belum dikerjakan, ◐ bukti sebagian, dan ☑ lulus sesuai lingkup tugas. Untuk fungsi yang sudah ada, mulai dari uji regresi dan perbaiki selisih yang ditemukan. Setiap baris menyebut syarat awal, hasil, dan cara memeriksanya. Urutan merupakan rekomendasi pelaksanaan. Tanda — berarti tugas dapat dimulai dari bahan yang sudah ada.

## M0

**Observasi dan risiko awal · HS-01**

[Hasil teknis dan cara mengulang](../docs/m0/hasil.md) · [Lembar observasi PH](../docs/m0/observasi.md) · [Referensi Pinterest](../docs/m0/referensi-ui.md)

Tiga uji teknis lulus di Linux. Data contoh cukup untuk menguji alur lokal. M0-01 menunggu ekspor anonim dan M0-02 menunggu pengamatan satu revisi oleh astrada.

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ◐ M0-01 | MIG-01, UX-01 | — | Minta satu paket anonim dari mitra. Catat format, versi, perangkat, kolom wajib dan jalur ekspor yang bisa diulang. |
| ◐ M0-02 | UX-02, OUT-01 | M0-01 | Amati satu revisi dengan cara lama. Isi lembar waktu dan kesalahan pada [panduan pilot](../docs/migrasi-movie-magic.md#tolok-ukur-pilot). |
| ☑ M0-03 | CS-02, CON-01 | — | Bekukan contoh uji Zona Merah. Cocokkan 13.00, 16.00, 17.00, 17.15 dan tautan kaca L300 dari kode serta ekspor. |
| ☑ M0-04 | UX-01, LOC-01 | M0-03 | Bandingkan satu layar 29B pada egui dan percobaan Tauri. Rekam hasil buka, edit, navigasi, cetak dan paket sebelum memilih UI. |
| ☑ M0-05 | SYNC-01 | — | Uji simpan dan sinkronisasi satu data sintetis di desktop terisolasi. Catat batas dukungan atau alasan menahan jalur tulis bersama. |

- [ ] **HS-01** · Tim memiliki pembanding kerja lama, contoh uji, keputusan UI dan catatan risiko.

## M1

**Salinan lokal dan orientasi**

[Hasil dan tangkapan layar M1](../docs/m1/hasil.md) · Alur diuji dengan JSON Zona Merah. Validasi ekspor PH tetap mengikuti M0-01.

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ☑ M1-01 | LOC-01, BRK-01 | M0-04 | Buat salinan proyek dengan ID stabil dan versi skema. Matikan jaringan, edit dan buka ulang. |
| ☑ M1-02 | LOC-01, MIG-02 | M1-01 | Simulasikan kegagalan simpan. Pulihkan versi valid terakhir dan pastikan sumber asli identik. |
| ◐ M1-03 | MIG-01 | M0-01, M1-02 | Petakan satu format ekspor mitra. Periksa nomor 003, 3A dan scene bernomor sama di episode berbeda. |
| ☑ M1-04 | MIG-01, MIG-02 | M1-03 | Buat laporan rekonsiliasi. Tukar satu hubungan tanpa mengubah total. Uji batal, impor ulang dan file rusak. |
| ☑ M1-05 | UX-01 | M1-01 | Terapkan dua preset dari satu komponen. Ubah preset saat filter dan seleksi aktif. Bandingkan data sebelum dan sesudah. |
| ☑ M1-06 | UX-01, UX-02 | M1-05 | Petakan istilah dan pintasan. Cari DOOD, Boneyard, Day Break dan scene 29B dengan keyboard. |

- [ ] **Salinan aman** · Uji file mitra, kehilangan data nol, pemulihan dan navigasi lulus.

## M2

[Hasil uji dan batas rilis M2–M7](../docs/hasil-m2-m7.md) · Bukti teknis memakai contoh Zona Merah. Persetujuan PH dan uji perangkat nyata tetap terbuka.

**Satu hari · HS-02**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ☑ M2-01 | BRK-01, BRK-02 | M1-04, M1-06 | Sisipkan 3A dan 3B di tengah. Ganti nomor dan periksa total menit, ⅛ halaman serta relasi yang perlu ditinjau. |
| ☑ M2-02 | BRK-03, BRK-04 | M2-01 | Hubungkan kebutuhan per scene dan divisi. Ubah durasi 29B dan pastikan scene lain serta pemain bernama mirip tidak terpengaruh. |
| ◐ M2-03 | UX-02, BRK-04 | M2-02 | Buka rincian lewat nomor dan set. Periksa larangan lintas divisi, kategori kosong dan catatan privat. |
| ☑ M2-04 | SCH-01, SCH-03 | M2-01 | Uji susun strip, cadangan, kalender, DOOD dan ketersediaan. Cocokkan dengan acuan satu hari. |
| ☑ M2-05 | SCH-02 | M2-04 | Pisahkan hitung jam dari PDF. Uji persiapan 90 menit dan pengambilan 60 menit, jeda di tengah serta wrap 01.00 hari berikutnya. |
| ☑ M2-06 | CS-01, CS-02 | M0-03, M2-02, M2-05 | Tautkan pemain ke kebutuhan. Uji defisit 120 menit, jam terkunci, transport yang tertinggal dan duplikasi panggilan. |
| ☑ M2-07 | CON-01 | M2-02 | Tautkan atribut per subjek antarscene. Uji memar Ella dan keringat yang berubah tanpa menyalin semua rincian. |
| ☑ M2-08 | CON-02 | M2-07 | Simpan foto lokal dan pengamatan per take. Uji luka di shot 3 saat baru ada bukti shot 2. |
| ☑ M2-09 | DEP-01 | M2-02, M2-04 | Filter alat per hari dan departemen. Uji Ronin lintas tiga scene serta 15 orang unik dan 23 hari-orang. |
| ☑ M2-10 | OUT-01, CS-01 | M2-03, M2-06, M2-08, M2-09 | Gunakan satu hasil kalkulasi untuk pratinjau dan ekspor. Bandingkan nilai PDF, CSV dan teks. Pastikan catatan privat tidak muncul. |
| ☑ M2-11 | OUT-01 | M2-10 | Simpan templat kolom proyek. Uji cetak A4 dan Letter berisi catatan panjang, halaman lanjutan serta versi ringkas. |

- [ ] **HS-02** · Astrada dan dua departemen meninjau tiga keluaran dari satu hari yang sama.

## M3

**Dua hari dan revisi · HS-03**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ☑ M3-01 | REV-01 | M2-11 | Tampilkan 28 → 30 Oktober dan tahan penerapan karena hari perjalanan. Ulangi dengan tanggal tersedia pada salinan uji. Batal dan bandingkan isi proyek dengan kondisi awal. |
| ☑ M3-02 | REV-01, SCH-03, CON-01 | M3-01 | Pindah 29B ke hari 4. Periksa dua panggilan yang tetap membutuhkan Ning Narok di hari 3, acuan sementara dan jadwal esok di hari sebelumnya. |
| ☑ M3-03 | REV-02 | M3-02 | Terapkan satu transaksi, tampilkan penanda menetap dan uji urungkan. Tolak pratinjau dari versi usang dan operasi ganda. |
| ☑ M3-04 | REV-03, OUT-01 | M3-03 | Tetapkan revisi 1, ubah draf 2, buka ulang arsip 1. Uji koreksi versi terbit, blokir jam bentrok dan verifikasi tidak ada pesan yang terkirim. |
| ☑ M3-05 | CON-01, CON-02 | M3-04 | Rekam 3 sebelum 31 pada contoh L300. Bandingkan rencana dan hasil aktual dengan urutan cerita. |

- [ ] **HS-03** · Kedua hari konsisten, perubahan terbaca dan versi lama dapat dipulihkan.

## M4

**Pilot produksi · HS-04**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ◐ M4-01 | UX-01, UX-02, CS-01 | M0-02, M3-05 | Jalankan perbandingan draf dengan alat lama dan catat langkah yang masih perlu diajarkan. |
| ◐ M4-02 | CON-02, DEP-01, OUT-01 | M4-01 | Tim wardrobe dan makeup mencari acuan sendiri. Catat waktu, kesalahan, bantuan dan berkas yang dibuka. |
| ◐ M4-03 | MIG-02, REV-03 | M4-02 | Uji satu revisi penuh, pemulihan dan alih acuan resmi. Laporkan hasil per peserta, target, keputusan lanjut atau kembali ke pilot. |

- [ ] **HS-04** · Bandingkan dengan ambang pilot dan catat persetujuan PH sebelum peralihan.

## M5

**Pilot tim**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ☑ M5-01 | TEAM-01 | M4-03 | Uji identitas Hong di lingkungan lokal, undangan, nama dan divisi. Verifikasi undangan belum memberikan izin tulis. |
| ◐ M5-02 | TEAM-02 | M5-01 | Terapkan matriks peran yang disepakati. Coba akses silang dua proyek, edit divisi lain dan cabut anggota. |
| ◐ M5-03 | FIELD-01 | M5-02 | Buka revisi terakhir di HP dan iPad tanpa jaringan. Periksa waktu sinkronisasi, kontak, foto yang belum tersedia dan penolakan akses saat tersambung. |
| ☑ M5-04 | SYNC-01 | M0-05, M5-03 | Uji antrean dua perangkat, konflik bidang sama, kirim ulang dan logout. Buktikan akun B tidak mengirim pekerjaan akun A. |
| ◐ M5-05 | SYNC-01, FIELD-01 | M5-04 | Sinkronkan acuan foto dengan izin yang tepat. Pulihkan cadangan dan cocokkan tautan, versi dan batas akses. |

- [ ] **Pilot tim** · Uji akses, pemulihan dan konflik lolos sebelum perluasan penggunaan.

## M6

**Asisten dengan bukti dan kendali pengguna**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ◐ M6-01 | AI-01 | M5-05 | Susun pertanyaan uji terpisah dan kunci jawaban dari kru. Ukur pencarian kata dan hasil hitung tanpa model. |
| ◐ M6-02 | AI-01 | M6-01 | Bandingkan RAG dan pencarian langsung pada pertanyaan Indonesia–Jawa. Verifikasi kutipan, versi, sumber yang dicabut dan jawaban saat bukti tidak ada. |
| ◐ M6-03 | AI-02 | M1-06 | Uji panduan DOOD dan sisip 3A pada kedua preset. Pastikan tidak ada perubahan dokumen. |
| ◐ M6-04 | AI-03, REV-02 | M6-02, M6-03 | Jalankan perintah dan klik tanggal melalui pratinjau yang sama. Uji tanggal samar, instruksi dari dokumen, izin dicabut, batal dan urungkan. |
| ◐ M6-05 | AI-04 | M6-04 | Tampilkan dua sumber untuk kandidat karakter dan aturan warna. Ukur saran keliru dan periksa panggilan tetap utuh sampai pengguna memutuskan. |
| ◐ M6-06 | AI-01, AI-03 | M6-05 | Bandingkan waktu tugas pada HongScript manual dan dengan asisten. Catat sumber salah, tindakan tanpa izin dan keputusan aktivasi per fitur. |

- [ ] **Tanya HongScript** · Tetapkan kemampuan yang layak dipakai dan pertahankan bantuan manual bila hasilnya belum cukup.

## M7

**Pengembangan lanjutan**

| Tugas | PRD | Setelah | Hasil dan pemeriksaan |
|---|---|---|---|
| ☑ M7-01 | EXT-01, SCH-03 | M5-05 | Pesan alat dan aktor yang sama di dua unit. Pastikan konflik terlihat dari kedua papan dan waktu yang tidak tumpang tindih tetap sah. |
| ◐ M7-02 | EXT-01, CON-02 | M7-01 | Kaitkan take HongFilms dengan episode dan scene HongScript. Uji nomor berulang, perubahan nomor serta pembaca tanpa hak kamera. |
| ◐ M7-03 | MIG-01, MIG-02 | M4-03 | Pilih satu format lanjutan berdasar kebutuhan PH. Ulangi matriks rekonsiliasi dan pemulihan sebelum menawarkan format tersebut. |

- [ ] **Perluasan** · Catat batas dukungan dan bukti regresi masing-masing integrasi.
