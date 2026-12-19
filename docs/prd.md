# PRD HongScript untuk astrada dan kru produksi

**Versi 0.1 · Draf produk · 19 Desember 2026**

[Roadmap](roadmap.md) · [Migrasi dari Movie Magic](migrasi-movie-magic.md) · [Teknologi](techstack.md) · [Daftar tugas](../tasks/todo.md)

## Keputusan produk

Astrada memasukkan kebutuhan sekali di breakdown. Dari situ tim memperoleh **call sheet**, **acuan continuity**, dan **daftar kebutuhan per departemen**. Saat jadwal berubah, astrada dapat menunjukkan siapa yang terdampak, apa yang berubah dan versi mana yang masih berlaku.

Uji pertama memakai salinan satu hari syuting. Astrada tetap bisa bekerja di alat lamanya sambil membandingkan hasil. HongScript layak mengambil alih jadwal setelah data, jam panggil dan revisinya bisa dipertanggungjawabkan bersama kru.

### Bukti dan batasnya

- [Diskusi PH 16 Desember](diskusi-ph.md) dan [papan tulis](riset/brakdown.jpeg) menjadi sumber kebutuhan. Pada 19:31–19:51 peserta menyebut tiga keluaran. Pada 25:28 mereka membahas dua pintu masuk untuk membaca data, yaitu **Scene** dan **Call sheet**. Daftar departemen bisa dibuka dari keduanya.
- [Audit Zona Merah](breakdown-astrada.md#kasus-zona-merah) memperlihatkan risiko konkret. Tabel pemain mengalokasikan rias pukul 16.00, sedangkan catatan meminta 13.00. Dengan prostetik 180 menit dan blocking 17.00, kekurangannya 120 menit.
- [Aplikasi Rust](../README.md) sudah memiliki editor, elemen, papan, kalender, DOOD, cek ketersediaan, laporan, PDF dan log take. [Prototipe browser](prototipe/index.html) menyimulasikan empat scene dalam satu hari. Data simulasi hilang saat halaman dimuat ulang.
- Preset Classic dan Modern, pilihan teknologi, target metrik dan urutan rilis merupakan usulan untuk diuji. Pemeriksaan prototipe belum membuktikan kemudahan migrasi di produksi nyata.

## Pengguna dan tanggung jawab

| Pengguna | Keputusan atau pekerjaan | Hak yang diusulkan pada proyek bersama |
|---|---|---|
| Pemilik proyek / PH | Menentukan siapa yang boleh melihat dan mengubah data | Mengelola anggota, divisi, peran, akses data dan kebijakan AI |
| Astrada | Membuat breakdown, menyusun strip, memeriksa bentrok, menetapkan revisi | Mengedit rencana dan menetapkan keluaran sesuai mandat pemilik |
| Penanggung jawab departemen | Memastikan kebutuhan, jumlah, durasi dan tampilan siap | Mengedit bagian divisinya, mengusulkan koreksi ke astrada |
| Pencatat continuity | Menetapkan kondisi aktual dan take acuan | Mengisi pengamatan serta sumber sesuai penugasan |
| Kru, pemain dan produser pembaca | Mengetahui panggilan atau persiapan yang relevan | Membaca revisi yang diizinkan, tanpa akses otomatis ke seluruh kontak atau naskah |

Pemilik dapat merangkap astrada. Nama jabatan tidak otomatis memberi izin. Di mode lokal, satu operator mengelola salinannya. Matriks izin layanan bersama perlu disepakati dengan pemilik HongFilms sebelum implementasi lintas aplikasi.

## Alur utama

1. **Mulai** dengan proyek baru, contoh Zona Merah atau salinan ekspor lama. Pilih Classic atau Modern. Lihat hasil pemetaan sebelum menyimpan.
2. **Bedah naskah** menurut urutan cerita. Catat kebutuhan scene, kaitkan elemen yang sudah ada dan periksa bagian yang belum ditinjau.
3. **Susun hari** menurut urutan syuting. Pilih scene, waktu mulai dan estimasi dari kru. Hitung persiapan, perpindahan, istirahat dan waktu siap setiap pemain.
4. **Terbitkan revisi** setelah membandingkan nilai lama dan baru. Periksa keluaran untuk tiap penerima sebelum mencetak atau menyalin teks.
5. **Di set**, kru membuka nomor scene atau hari, melihat kebutuhan dan acuan. Pencatat menyimpan hasil aktual terpisah dari rencana.
6. **Ketika ada perubahan**, astrada meninjau kedua hari, mempertahankan keputusan manual yang masih berlaku, lalu membatalkan atau menerapkan perubahan. Versi yang sudah dibagikan tetap bisa dibuka.

## Lingkup dan prioritas

| Tahap | Hasil yang harus dapat dipakai | Batas |
|---|---|---|
| P0 · Pilot lokal | Buka salinan proyek, dua preset, breakdown, jadwal, tiga keluaran, revisi dan pemulihan. Satu operator, desktop, tanpa jaringan. | Satu unit aktif per pengujian. Data unit lain dipertahankan dan ditandai bila belum dapat direkonsiliasi. |
| P1 · Pilot tim | Akun bersama, divisi, akses per proyek, baca di HP/iPad, foto, sinkronisasi dan penyelesaian konflik. | Uji terbatas setelah otorisasi, isolasi data dan pemulihan terbukti. |
| P2 · Asisten dan perluasan | Tanya berbukti, panduan migrasi, tindakan terkontrol, validasi multiunit dan integrasi kamera. | Tiap kemampuan diaktifkan sendiri setelah lolos uji. Fitur inti tetap berjalan tanpa AI. |

### P0 · Pindah dari alat lama

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| MIG-01 | Impor aman dan terukur | Pilih sumber → petakan kolom → periksa selisih → buat salinan. File asli tetap sama. Field tak terpetakan, baris gagal, referensi putus dan duplikat ditunjukkan sebelum persetujuan. |
| MIG-02 | Pemulihan | Dapat membatalkan impor, mencoba lagi tanpa penggandaan, membuka kembali hasil dan memulihkan cadangan. Berkas rusak tidak mengganti proyek aktif. |
| UX-01 | Classic dan Modern | Pindah preset mempertahankan scene aktif, filter, data dan riwayat. Istilah, warna strip, satuan ⅛, pintasan dan jalur menu dapat ditemukan di kedua preset. |
| UX-02 | Akses cepat dari set | Cari 29B berdasarkan nomor, episode, set atau pemain. Hasil menampilkan set di samping nomor. Mode baca menampilkan sinopsis, halaman, waktu, larangan, kru terkait dan tautan acuan tanpa membuka editor. |
| LOC-01 | Proyek offline | Membuat, menyimpan, mengedit dan mengekspor tanpa login atau jaringan. Setelah tutup paksa, pengguna dapat membuka simpanan terakhir dan melihat opsi pemulihan draf. |

Format masuk, strategi pindah, pembanding hasil dan prosedur kembali ke alat lama dirinci di [panduan migrasi](migrasi-movie-magic.md).

### P0 · Breakdown dan elemen

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| BRK-01 | Identitas scene | ID stabil terpisah dari nomor tampilan. Episode 4 scene 3 dan episode 5 scene 3 tetap terpisah. Ganti nomor tanpa memutus tautan elemen, strip, continuity atau take. |
| BRK-02 | Sisip dan pecah | Pecah 3 menjadi 3, 3A dan 3B di tengah daftar. Tinjau set, halaman, menit, pemain dan acuan tiap bagian. Jika total berubah, tampilkan selisih. Batal memulihkan susunan awal. |
| BRK-03 | Elemen per pemakaian | Gunakan ID elemen bersama dengan jumlah, pemakai, durasi, kondisi dan divisi per scene. Mengubah lama rias 29B tidak mengubah scene lain. Adi dan Aditya tidak bertukar instruksi. |
| BRK-04 | Pemeriksaan departemen | Bedakan belum diperiksa, tidak diperlukan dan sudah diisi. Tampilkan instruksi bersama seperti larangan hijau untuk green screen. Catatan pribadi tidak muncul di keluaran umum. |

**Sebelas kelompok dari papan** mencakup naskah, makeup, makeup FX, wardrobe, lokasi, cast, extras, art, special equipment, koreografi dan catatan. Naskah mencatat episode, nomor, INT/EXT, siang/malam, hari cerita, set, halaman, sinopsis dan estimasi. Pisahkan tempat cerita dari alamat syuting, pemain dari karakter, dan kebutuhan alat dari efek. Pertahankan kategori khusus milik produksi. Lihat [pemetaan bidang](breakdown-astrada.md#papan-tulis-mitra).

### P0 · Jadwal dan tiga keluaran

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| SCH-01 | Stripboard dan kalender | Urutan naskah tetap saat strip dipindah. Pindah dengan seret, keyboard atau menu. Day Break menghitung hari. Boneyard dan scene setelah batas terakhir tidak masuk panggilan. Jadwal menghormati hari libur dan pengecualian kalender. |
| SCH-02 | Waktu kerja yang bisa dijelaskan | Astrada menetapkan estimasi. Tambahkan persiapan, perpindahan, istirahat, pergantian dan wrap lintas tengah malam. Istirahat di tengah pengambilan membagi blok tanpa mengurangi menit kerja atau menghitung pemain dua kali. |
| SCH-03 | Ketersediaan dan DOOD | Cocokkan pemain serta alat dengan kalender dan jam tersedia. Tampilkan baris penyebab dengan tautan ke scene. Rekap hari kerja, hold, drop dan pickup sesuai aturan proyek. Data belum diketahui ditandai. |
| CS-01 | Call sheet per hari dan unit | Dari pilihan scene, estimasi dan waktu mulai, tarik lokasi, sinopsis, pemain, extras, alat, kontak yang diizinkan dan instruksi. Pisahkan jemput, tiba, rias/kostum, blocking dan siap di set. |
| CS-02 | Hitung mundur pemain | Pada 29B tunjukkan defisit 120 menit. Memilih 13.00 menyelesaikan rias pukul 16.00. Tandai jam jemput lama 15.30 dan perjalanan yang belum dipastikan. Hormati jam terkunci ketika menghitung ulang. |
| CON-01 | Acuan lintas scene | Tautkan departemen, subjek, atribut, kondisi masuk, titik perubahan dan kondisi keluar. Di L300 wariskan retak kaca dari episode 4 scene 31 ke episode 5 scene 3 hanya untuk atribut itu. Urutan syuting terbalik tidak mengubah arah hubungan. |
| CON-02 | Rencana dan aktual | Foto lokal, catatan, pencatat, waktu dan take aktual tidak menimpa acuan yang disetujui. Untuk luka Adi di shot 3, take bagus di shot 2 tidak membuktikan kondisi sesudahnya. Hasil belum direkam diberi status jelas. |
| DEP-01 | Daftar per departemen | Filter per hari, unit atau seluruh proyek. Satu Ronin menaut ke 4, 8 dan 13. Bedakan pemakaian, kebutuhan bersamaan dan jumlah unik. Bila delapan dari 15 figuran kembali, hasilnya 15 orang dan 23 hari-orang. Tanpa kepastian identitas, jumlah unik belum diketahui. |
| OUT-01 | Keluaran konsisten | Pratinjau dan cetak PDF A4/Letter dengan kolom serta urutan tersimpan. Daftar departemen tersedia sebagai CSV. Teks WhatsApp dan PDF memakai revisi, tanggal dan jam yang sama. Salin teks tidak menandai pesan terkirim. |

### P0 · Perubahan yang terlihat

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| REV-01 | Tinjau sebelum menyimpan tindakan berdampak luas | Kalender, pemindahan strip dan usulan asisten menampilkan nilai lama → baru, hari terdampak, pemain, lokasi, keluaran, risiko dan hal yang tetap. Menutup atau membatalkan pratinjau tidak mengubah proyek. |
| REV-02 | Terapkan dan periksa | Saat diterapkan, seluruh perubahan draf berhasil bersama atau gagal bersama. Tautan membawa pengguna ke bidang yang ditandai. Penanda bertahan hingga selesai ditinjau. Pengguna dapat urungkan dengan pemeriksaan versi. |
| REV-03 | Terbitkan terpisah | Simpan versi yang pernah ditetapkan beserta waktu, pelaku dan cakupan. Revisi berikutnya berupa draf. Bentrok jam yang belum diselesaikan menghalangi penetapan final. Mengurungkan versi terbit membuat revisi koreksi dan mempertahankan arsip. |

**Uji pembeda.** Pada kalender lengkap, uji pemindahan hari 3 dari 28 ke 30 Oktober. [Uji M0](m0/hasil.md) menemukan bahwa 30 Oktober adalah hari perjalanan. Tampilkan benturan dan tahan penerapan. Ulangi pada salinan uji dengan tanggal tujuan tersedia. Tanggal pada jadwal, call sheet dan daftar departemen harus berubah bersama. Hari cerita tetap. Sebaliknya, saat hanya 29B dipindah ke hari 4, Ning Narok masih dipanggil hari 3 untuk 29C dan episode 5 scene 2. Periksa jam tetap, acuan, kedua hari dan ringkasan hari berikutnya pada dokumen lain. Tidak ada kursor simulasi.

### P1 · Kolaborasi di set

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| TEAM-01 | Akun Hong dan persetujuan | Masuk lewat Google atau Apple sesuai platform. Undangan membawa nama dan divisi. Sebelum disetujui, akses maksimal sebatas bacaan yang diizinkan. Penolakan dan pencabutan berlaku juga pada API, pencarian dan foto. |
| TEAM-02 | Batas tiap divisi | Wardrobe hanya menyunting wilayahnya. Pembaca tidak bisa menetapkan revisi. Uji dua proyek dengan nomor scene identik. Tidak ada data lintas proyek muncul di hasil atau lokasi berkas. |
| SYNC-01 | Luring dan konflik | Dua perangkat mengedit salinan saat terputus. Setelah terhubung, perubahan berbeda tetap ada. Konflik pada bidang sama tampil untuk diputuskan, percobaan ulang tidak menggandakan revisi. Logout mengisolasi data dan antrean akun lama. |
| FIELD-01 | HP dan iPad | Buka scene dan call sheet terakhir yang diizinkan saat sinyal hilang. Tampilkan versi serta umur salinan. Foto yang belum diunduh ditandai. Saat tersambung, periksa ulang akses sebelum mengirim perubahan atau memuat foto. |

### P2 · Tanya HongScript dan integrasi

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| AI-01 | Ask | Panel di kanan atas mengikuti scene atau hari, dengan pilihan seluruh proyek. Data jam diambil langsung. Jawaban atas naskah, catatan dan transkrip yang diizinkan menyertakan sumber, revisi dan lokasi. Jika bukti kurang, tanyakan atau nyatakan tidak ditemukan. |
| AI-02 | Guide | Pertanyaan “DOOD di mana?” dan “cara sisip 3A?” membuka bantuan yang sesuai preset, menyorot kontrol tujuan dan mempertahankan pekerjaan aktif. Tidak ada perubahan proyek. |
| AI-03 | Act | Mulai dari pindah tanggal satu hari. Gunakan pratinjau REV-01. Tolak tanggal mustahil, minta rincian tanggal ambigu, validasi ulang versi dan izin sebelum menerapkan. Instruksi di dalam dokumen tidak memicu tindakan. |
| AI-04 | Saran berbukti | Untuk karakter yang mungkin tetap hadir, tampilkan dua bagian naskah terkait. Untuk larangan warna, tunjukkan aturan dan data kostum. Pemilik keputusan dapat menerima, menolak atau menunda. |
| EXT-01 | Lintas unit dan modul | Uji perebutan aktor atau alat pada dua unit. Hubungkan scene ke laporan kamera dan log DIT melalui ID stabil dengan hak akses. Bentrok tidak boleh hilang saat pengguna mengganti papan. |

AI membantu administrasi dan analisis bahan produksi yang diizinkan. Pembuatan shot, storyboard atau mood board tidak termasuk. Pemrosesan cloud memerlukan persetujuan per proyek. AI tidak menentukan estimasi atas nama kru atau mengirim revisi ke orang lain. Lihat [alur dan evaluasi asisten](tanya-hongscript.md).

## Keputusan rilis

Pilot lokal lulus setelah MIG-01 sampai REV-03 pada kelompok P0 memenuhi skenario di atas dan [uji migrasi](migrasi-movie-magic.md#tolok-ukur-pilot) mencapai target. Pilot tim dan asisten masing-masing memiliki pemeriksaan tambahan di [roadmap](roadmap.md). Jika ada kehilangan data, jam salah, kebocoran akses atau perubahan tanpa persetujuan, hentikan perluasan dan kembali ke revisi yang sudah diverifikasi.

**Ditunda** hingga bukti kebutuhan tersedia adalah impor naskah otomatis penuh, penyuntingan naskah kreatif, penyusunan jadwal otomatis, distribusi pesan massal, billing khusus HongScript dan pemisahan layanan menjadi repo baru. Kompatibilitas penuh dengan berkas proyek native Movie Magic belum dijanjikan.
