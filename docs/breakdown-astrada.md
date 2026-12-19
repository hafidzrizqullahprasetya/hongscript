# HongScript untuk astrada

## Satu breakdown untuk call sheet, continuity dan kebutuhan departemen

**Draf diskusi mitra · 19 Desember 2026**

[Foto papan tulis](riset/brakdown.jpeg) · [Kasus Zona Merah](#kasus-zona-merah) · [Desain layar](#desain-layar) · [Uji bersama mitra](#uji-bersama-mitra)

**Begitu satu scene pindah hari, siapa harus datang lebih awal dan kondisi apa yang harus sama saat kamera berputar?** Itulah pertanyaan yang sebaiknya bisa dijawab astrada langsung dari breakdown.

Contohnya ada di proyek demo HongScript. Untuk scene 29B, catatan produksi meminta prostetik dimulai pukul **13.00**. Tabel pemain memberi waktu masuk rias **16.00**. Keduanya bisa dibaca kru dalam satu call sheet. Usulan pertama adalah memperlihatkan selisih itu saat astrada masih menyusun jadwal, memungkinkan astrada mengoreksi jam panggil, lalu memakai hasil yang sama di PDF dan WhatsApp.

> **Pembaruan setelah transkripsi.** Percakapan 19:31–19:51 memperjelas hasil ketiga, yaitu **daftar kebutuhan per departemen**. Lihat [catatan diskusi PH dengan penanda waktu](diskusi-ph.md), [prototipe interaktif](prototipe/index.html) serta [Tanya HongScript dan hasil evaluasi](tanya-hongscript.md). Rancangan interaksi di bawah adalah usulan untuk diuji.

### Tiga cara membaca satu breakdown

**Daftar departemen** menjawab kebutuhan apa yang digunakan di mana. Mulai dari departemen, pilih elemen, lalu buka semua scene pemakai. Contoh rapat adalah Ronin di 4, 8 dan 13. Untuk dua keluaran lainnya, perbedaan paling penting ada pada urutan.

| | Call sheet | Continuity |
|---|---|---|
| Pertanyaan | Besok siapa datang, ke mana, jam berapa, membawa apa? | Saat adegan dimulai dan berakhir, apa yang harus tampak sama atau berubah? |
| Urutan utama | Hari syuting → unit → waktu → scene | Episode → hari cerita → urutan adegan → momen dalam adegan |
| Sumber | Breakdown, jadwal, ketersediaan, durasi persiapan dan keputusan astrada | Breakdown, hubungan antaradegan dan pengamatan kru di set |
| Sebelum syuting | Draf panggilan, lokasi, urutan kerja, instruksi per departemen | Lembar rencana berisi kondisi masuk, perubahan, kondisi keluar dan hal yang belum diketahui |
| Sesudah syuting | Salinan revisi yang dipakai kru tetap bisa dibuka | Catatan aktual dan take acuan melengkapi rencana untuk syuting berikutnya |

Satu scene bisa punya rencana continuity sejak naskah dibedah. Jam panggilan membutuhkan hari syuting. Kondisi aktual membutuhkan orang yang melihat hasil di set. Ketiga tahap ini perlu terlihat jelas agar kolom kosong tidak dibaca sebagai persetujuan.

## Papan tulis mitra

Urutan mengikuti [foto asli `brakdown.jpeg`](riset/brakdown.jpeg). Ejaan dirapikan seperlunya. Kolom pertama memuat bacaan papan. Dua kolom lainnya memetakan bacaan itu ke [kategori proyek baru](../src/sample.rs#L7-L38) dan usulan cara kerja. Contoh isian di sini hanya ilustrasi.

| No. | Tulisan di papan | Padanan HongScript sekarang | Yang perlu bisa dicatat astrada |
|---|---|---|---|
| 01 | Naskah → scene, day/night | Breakdown Naskah, Waktu, Hari Cerita | Nomor seperti 29B, episode, INT/EXT, set, siang/malam, hari cerita, halaman dalam ⅛, sinopsis dan estimasi. Simpan sumber draf. |
| 02 | Makeup | Makeup & Rambut | Siapa, tampilan dasar, tahap perubahan, durasi dan siapa yang menyiapkan. Contoh rambut Ella dari kering menjadi basah. |
| 03 | Makeup FX | Contoh prostetik masih masuk Makeup & Rambut | Pisahkan kebutuhan prostetik, luka, tahap luka dan durasi pasang atau reset. Hubungkan dengan karakter. |
| 04 | Wardrobe | Kostum | Kode kostum, pemakai, kondisi masuk/keluar, duplikat dan waktu ganti. Satu baju bisa punya versi bersih dan kotor. |
| 05 | Location | Lokasi dan Set | Pisahkan tempat dalam cerita dari alamat syuting, titik kumpul dan jam akses. Beberapa set bisa berada di satu alamat. |
| 06 | Cast | Pemain | Karakter, pemeran, ID pemain, hadir fisik atau hanya suara, waktu siap, bentrok dan panggilan khusus. |
| 07 | Extras | Figuran | Kelompok, jumlah orang, kostum dan jam kumpul. Bedakan rombongan yang dipakai ulang dari tambahan orang. |
| 08 | Art | Artistik, Properti, Set Dressing | Barang atau bagian set, jumlah, posisi awal/akhir, pemakai dan kebutuhan reset. Pertahankan rincian subkategori. |
| 09 | Special EQ | Alat Khusus | Peralatan khusus seperti Ronin, disebut sekitar 21:56. Catat unit, operator, jam tersedia dan durasi pemasangan. |
| 10 | Koreo | Ada Stunt, belum ada kategori bawaan Koreo | Tim koreografi dibahas sekitar 64:43. Catat gerakan, peserta, penanggung jawab dan slot latihan. Konfirmasi apakah mencakup tari, laga atau keduanya. |
| 11 | Note | Catatan, komentar scene dan catatan harian | Bedakan catatan internal, instruksi untuk kru dan catatan continuity. Tampilkan penerima sebelum ekspor. |

**Sisi kanan papan** menjadi tiga keluaran. Mulai dari [Laporan](../src/reports.rs#L6-L28) untuk daftar departemen. Tambahkan tautan elemen ke scene, penyaringan per hari dan pilihan kolom untuk hasil cetak.

## Kasus Zona Merah

### 1. Jam panggil yang saling bertentangan

Di [demo hari ke-3](../src/sample.rs#L398-L406), Rabu 28 Oktober 2026, kru masuk pukul 15.00. [Scene 29A dan 29B](../src/sample.rs#L435-L437) memakai set yang sama. Ning Narok pertama kali dibutuhkan hari itu di 29B. Berikut penelusuran dari [perhitungan jadwal](../src/schedule.rs) ke [tabel pemain](../src/callsheet.rs#L595-L644).

| Waktu | Asal angka | Implikasi |
|---|---|---|
| 13.00 | Catatan hari meminta Ning Narok mulai prostetik di basecamp. Kontak petugas prostetik juga memakai waktu kru dikurangi dua jam. | Petugas siap pukul 13.00. Jam masuk rias pemain belum ikut berubah. |
| 15.00–16.00 | Crew call ditambah 60 menit persiapan | Kamera mulai di 29A. |
| 16.00–17.15 | Estimasi 29A selama 75 menit | 29B mulai pukul 17.15 tanpa pindah set. |
| 15.30 / 16.00 | Rumus sekarang menghitung jemput 30 menit sebelum rias, lalu rias 75 menit sebelum set | Jika datang rias pukul 16.00, prostetik 180 menit baru selesai pukul 19.00. |
| 17.00 / 17.15 | Blocking 15 menit sebelum set, lalu Ning Narok masuk set | Waktu rias sampai blocking hanya 60 menit. Defisitnya **120 menit**. Catatan scene bahkan meminta prostetik siap sebelum 17.00. |

**Keputusan yang perlu difasilitasi.** Tampilkan peringatan di baris Ning Narok. Tawarkan jam mulai 13.00 dari catatan setelah astrada memasukkannya sebagai jam tetap. Dengan 180 menit pengerjaan, selesai pukul 16.00. Sisa satu jam sebelum blocking perlu dicek untuk perjalanan dari basecamp, kostum dan persiapan lain. Jangan menghitung perjalanan sebagai nol bila datanya belum ada.

Contoh pesan yang diusulkan untuk astrada:

> **Ning Narok · 29B · Waktu rias kurang 2 jam**<br>
> Rias 16.00–19.00 bertabrakan dengan blocking 17.00. Catatan hari menyebut mulai 13.00 di basecamp.<br>
> **Buka jam pemain** · **Lihat 29B di papan**

Jika astrada mengunci 13.00, kalkulasi ulang menghormati pilihan itu. Jam jemput lama 15.30 menjadi tidak valid. Minta konfirmasi transport, jangan mengekspor jam lama sebagai jam yang sudah disepakati. Teks bebas lama tetap terlihat sebagai rujukan hingga ditinjau.

### 2. Mobil yang sudah retak sebelum adegan benturan direkam

Di [episode 4 scene 31 dan episode 5 scene 3](../src/sample.rs#L433-L434), pick-up L300 yang sama muncul di dua hari cerita. Catatan pertama menyatakan kaca retak mulai 31. Catatan kedua menyebut kelanjutan retak itu. Sekarang bayangkan astrada menjadwalkan episode 5 lebih dahulu.

| Urutan cerita | Masuk | Perubahan | Keluar | Bukti aktual |
|---|---|---|---|---|
| Ep. 4 · 31 · Hari cerita 7 | Kondisi awal perlu dikonfirmasi | Kaca depan mulai retak | Retak, mobil miring ke kanan | Ada log shot 1 take 1. Bentuk retak belum dikonfirmasi. |
| Ep. 5 · 3 · Hari cerita 8 | Kaca retak sesuai akhir 31 | Belum dicatat | Belum dicatat | Menunggu acuan dari kru |

**Usulan tindakan.** Hubungkan kondisi keluar 31 ke kondisi masuk 3 untuk bagian *kaca depan*. Jika 3 direkam lebih dulu, tampilkan “Acuan 31 belum direkam” dan beri pilihan mencatat referensi yang disetujui departemen artistik. Sesudah 31 direkam, minta kru membandingkan hasilnya. Posisi miring mobil tidak otomatis ikut diwariskan. Pindah hari syuting tidak membalik arah hubungan.

### 3. Luka yang muncul di tengah scene

[Scene 30](../src/sample.rs#L432) menyebut luka di pipi kiri Adi mulai shot 3. Di [log contoh](../src/sample.rs#L555-L556) baru ada shot 2 take 1 dan 2. Rencana harus bisa menampilkan dua kondisi di satu scene. Tandai shot 3 sebagai titik perubahan yang direncanakan. Beri ruang untuk mencatat hasil aktual, misalnya jika perubahan akhirnya terjadi di shot 4. Status take terbaik di shot 2 saja belum membuktikan posisi luka sesudahnya.

## Cara kerja yang diusulkan

1. **Buka proyek dan pilih draf.** Mulai dari input scene manual atau proyek lama. Pertahankan nomor 29, 29A, 29B dan nomor yang berulang di episode berbeda. Impor naskah lengkap bisa menyusul setelah format mitra jelas.
2. **Bedah per scene.** Isi identitas dan sinopsis. Cari elemen yang sudah ada, kaitkan ke scene, lalu tambahkan detail pemakaiannya. Untuk warga desa, isi angka 15 pada jumlah dan pilih kelompok. Untuk prostetik, pilih Ning Narok dan isi 180 menit.
3. **Tinjau bersama departemen.** Filter seluruh scene yang menggunakan satu pemain, benda atau tampilan. Untuk setiap kategori yang dipilih produksi, bedakan *belum dicek*, *tidak diperlukan*, dan *sudah diisi*. Astrada bisa menutup kategori tanpa menciptakan elemen palsu.
4. **Susun hari.** Pindah ke Papan Jadwal sambil mempertahankan scene aktif. Atur strip, perpindahan dan batas hari. Periksa bentrok pemain serta waktu persiapan. Scene setelah batas hari terakhir masuk daftar *Belum terjadwal*.
5. **Siapkan panggilan.** Buka hari dan unit, bandingkan jam kru, pemain, figuran, transport dan kebutuhan departemen. Tinjau selisih dari versi terakhir sebelum menyimpan PDF dan menyalin teks WhatsApp.
6. **Catat yang benar-benar terjadi.** Di set, buka continuity menurut urutan kerja hari ini. Periksa acuan menurut urutan cerita. Catat kondisi aktual dan take yang disepakati. Bila berbeda dari rencana, tampilkan adegan terkait untuk ditinjau.
7. **Tangani revisi.** Jika lokasi, pemain atau tanggal berubah, tampilkan hari lama dan baru beserta orang yang terdampak. Pertahankan versi yang pernah dibagikan. Jika nomor scene diubah, hubungan continuity tetap mengacu pada identitas scene yang sama.

## Apa yang masih harus dikerjakan astrada sendiri?

Mitra menyampaikan bahwa Movie Magic Scheduling, StudioBinder, SyncOnSet dan SetHero belum sepenuhnya memenuhi kebutuhan astrada. **Bagian pekerjaan yang masih menyulitkan mitra perlu diamati langsung.** Riset ini memeriksa panduan publik dan hasil ekspor HongScript. Belum ada uji empat produk dengan proyek mitra yang sama.

Sebagai konteks lokal, [studi kerja astrada dari Universitas Dinamika](https://repository.dinamika.ac.id/id/eprint/6568/) menggambarkan penyusunan master breakdown, pengecekan pemain, set dan alat sebelum membuat jadwal. Pembagian tanggung jawab tim mitra perlu digali dari contoh produksi mereka sendiri.

| Alat dan pola UI yang terdokumentasi | Pekerjaan yang perlu diamati pada mitra | Rancangan HongScript untuk diuji |
|---|---|---|
| **Movie Magic Scheduling** menampilkan [breakdown dan papan berdampingan](https://mms-docs.ep.com/SplitScreen/BreakdownBoard.html), mendukung [elemen terkait](https://mms-docs.ep.com/LinkingElements/LinkingElements.html) dan menandai [bentrok lintas subpapan](https://mms-docs.ep.com/Calendars/ConflictHandling.html). | Setelah memindahkan satu strip, bagaimana astrada memeriksa jam Makeup FX, jemputan dan latihan? Apakah pemeriksaannya masih dilakukan di berkas lain? | Saat mencoba pindah hari, tampilkan perubahan jam per orang beserta penyebabnya. Klik baris untuk membuka kebutuhan di scene sumber. Sediakan batal sebelum jadwal berubah. |
| **StudioBinder** menyediakan [penandaan elemen dan jumlah](https://support.studiobinder.com/en/articles/6824930-how-to-tag-elements-in-breakdowns). Dalam [alur membuat call sheet dari stripboard](https://support.studiobinder.com/en/articles/419954-how-to-create-a-call-sheet-from-your-stripboard), panduannya meminta pengguna memperbarui call sheet secara manual bila jadwal berubah sesudah dibuat. | Bagian apa yang harus diketik ulang? Pernahkah sebuah scene hilang dari hari baru atau tertinggal di hari lama? | Susun ulang kedua draf dari perubahan yang sama. Tandai jam yang dikunci dan catatan yang perlu diperiksa. Beri tahu bila ringkasan esok hari di dokumen sebelumnya ikut berubah. |
| **SyncOnSet** mengaitkan [catatan ke scene, karakter, tampilan dan properti](https://support.synconset.com/article/64ov3d3lj1-mobile-adding-notes). [Panduan revisi naskah](https://support.synconset.com/article/a1jn2obu90-revising-a-script) menyarankan penyesuaian nomor scene sebelum unggah ulang untuk menjaga keterkaitan. | Jika 29B berubah nomor atau dipecah, bagaimana astrada tahu catatan mana yang masih berlaku? Siapa yang mengonfirmasi acuan? | Pertahankan ID saat ganti nomor. Saat pecah atau gabung, tampilkan pasangan lama–baru dan minta pilihan untuk setiap acuan yang ambigu. |
| **SetHero** memisahkan [waktu jemput, panggilan, latihan, rias dan set](https://help.sethero.com/article/building-call-sheets/cast-block-and-times), menghubungkan [jadwal esok hari](https://help.sethero.com/article/building-call-sheets/advance-schedule-reminders-and-quote), serta menyediakan [revisi sebelum dibagikan ulang](https://help.sethero.com/article/publishing-call-sheets/update-or-resend-a-published-call-sheet). | Bagaimana astrada menjelaskan perubahan spesifik ke transport, pemain dan departemen tanpa menyalin seluruh jadwal lagi ke grup? | Hasilkan perbandingan versi dan teks ringkas per penerima dari revisi yang sama. Astrada tetap memilih apa yang dibagikan. |

*Catatan sumber.* Panduan StudioBinder tentang stripboard bisa dibaca melalui indeks web, tetapi tautan langsung sempat memberi respons 404. Periksa lagi perilaku versi yang dipakai mitra sebelum menjadikannya pembanding.

**Hipotesis utama.** Pekerjaan paling mahal bagi astrada mungkin terjadi *setelah* breakdown selesai, ketika satu perubahan memaksa pengecekan ulang banyak tempat. Jika pengamatan justru menunjukkan waktu paling banyak habis pada input pertama, dahulukan penandaan naskah dan penggunaan ulang elemen. Ukur keduanya sebelum memperluas produk.

### Simulasi rapat malam sebelum syuting

Dalam simulasi ini jadwal versi 1 sudah dibagikan. Astrada mencoba memindahkan 29B dari hari 3 ke hari 4, sementara 29C tetap di hari 3. Ini skenario uji tambahan pada demo, bukan perubahan pada proyek contoh.

| Yang diperiksa | Yang harus muncul sebelum astrada memilih Terapkan |
|---|---|
| Hari asal | Hapus 29B dari usulan hari 3. Ning Narok masih ada di 29C dan episode 5 scene 2. Jangan membatalkan panggilannya. Periksa kembali apakah tampilan prostetik diperlukan sejak 29C. |
| Hari tujuan | Periksa ketersediaan pemain, akses set dan jam kerja petugas prostetik. Hitung ulang waktu siap dan wrap. Jam 13.00 yang dikunci untuk hari 3 perlu keputusan tersendiri untuk hari 4. |
| Urutan cerita | Jika tampilan 29C merujuk ke 29B, kini 29C direkam lebih dahulu. Minta acuan pengganti sementara. Tautan cerita tetap 29B → 29C. |
| Dokumen | Tandai draf hari 3 dan 4. Periksa cuplikan jadwal berikutnya di hari 2. Tampilkan daftar penerima yang jam, lokasi atau tugasnya berubah. |
| Keputusan | **Batalkan** mengembalikan seluruh jadwal. **Terapkan ke draf** menyimpan kedua hari sekaligus. Versi 1 tetap dapat dibaca. |

Contoh ringkasan internal sesudah memilih **Terapkan ke draf**:

> **Draf revisi 2 · Hari 3 dan 4**<br>
> 29B pindah ke hari 4. Ning Narok tetap dipanggil hari 3 untuk 29C dan Ep. 5 Sc. 2.<br>
> **Makeup FX** perlu memastikan tampilan 29C dan durasi pasang hari 4.<br>
> **Transport** menunggu jam jemput baru.<br>
> **Continuity** perlu acuan sementara untuk 29C.

## Desain layar

![Prototipe HongScript menampilkan sumber konflik prostetik di 29B](riset/layar-astrada.png)

Tampilan di atas berasal dari [prototipe lokal](prototipe/index.html). Coba tombol **Tanya HongScript** lalu **Ganti tanggal hari 3**. [Perbandingan dan penanda revisi](tanya-hongscript.md) memberi kesempatan memeriksa perubahan sebelum dan sesudah diterapkan.

### Arah visual dan referensi Chrome CDP

Gunakan [ikon aplikasi asli](../assets/app-icon.png) dan [warna HongScript](../src/app.rs#L24-L36). Gradasi merah gelap hanya pada kepala scene atau hari yang aktif. Latar #F5F6F9, tinta #1A1B22 dan tombol utama #D32F2F menjaga bidang baca tetap tenang. Angka waktu memakai Cousine dari repo. Nama set dan nomor scene paling menonjol agar kru tidak salah membaca adegan. Gerak terbatas pada umpan balik kontrol. Tidak ada kursor simulasi.

- [Slate oleh Alisa Hurchak](https://dribbble.com/shots/27982889-Slate-Film-production-management-Dashboard) mengangkat kesiapan hari kerja. Di sini masalah yang memerlukan keputusan ditampilkan langsung di samping jam pemain.
- [Planning Gantt Chart oleh Andrew Daniels](https://dribbble.com/shots/27836284-Planning-Gantt-Chart) memperlihatkan nilai satu sumbu waktu untuk beberapa pekerjaan. Bandingkan akhir rias dan awal blocking dalam satu pandangan.
- [Calendar macOS oleh Mateo Deroche](https://dribbble.com/shots/27361906-IOS-26-Enhanced-Calendar-MacOS) dan [Desktop email oleh Robert Licau](https://dribbble.com/shots/27764997-Desktop-email-app-for-macOS-light-mode) menjadi referensi pemisahan navigasi, pilihan tanggal dan bidang baca solid.

Lihat juga [pilihan Pinterest untuk pengelompokan jadwal, kalender dan pemeriksaan revisi](m0/referensi-ui.md) serta [hasil perbandingan desktop](m0/hasil.md).

Bagian berikut memuat rancangan lanjutan, termasuk kontrol yang belum disimulasikan.

### A. Breakdown dan dampak ke jadwal

Pertahankan daftar scene di kiri dan editor di tengah. Panel kanan mengikuti **scene yang dipilih**. Pada 29B, taruh waktu rias yang bertabrakan di samping durasi prostetik. Dengan begitu astrada bisa menjelaskan angka, mengubah sumbernya dan memeriksa hasil tanpa pindah ke menu laporan.

- **Kiri** memuat pencarian, urutan *Naskah / Syuting* dan filter *Belum dicek / Belum terjadwal / Bentrok*. Tombol sebelumnya dan berikutnya mengikuti urutan serta filter yang tampak.
- **Tengah** menampilkan identitas, sinopsis dan kebutuhan dalam baris rapat. Pilih elemen lama lewat pencarian, tekan Enter untuk memasukkan, lalu Tab ke jumlah, pemakai atau durasi. Mengubah durasi 29B hanya mengubah pemakaian di scene itu.
- **Kanan** menampilkan hari, waktu siap, sumber hitungan dan konflik. Jika belum dijadwalkan, tampilkan **Tempatkan di papan**. Jika data kurang, sebutkan data yang perlu diisi.
- **Ukuran layar** mengikuti [jendela aplikasi](../src/main.rs#L64-L71). Uji tiga panel di 1380 × 860. Pada 960 × 600, lipat navigasi utama dan buka dampak melalui tombol berlabel jumlah masalah. Kembali ke baris semula sesudah panel ditutup. Ini mengadaptasi pola [split view Apple](https://developer.apple.com/design/human-interface-guidelines/split-views).
- **Kontrol** mempertahankan warna strip produksi dan memberi teks untuk setiap status. Sediakan **Pindah ke hari…** selain seret, sejalan dengan [panduan alternatif gerakan seret W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). Tampilkan fokus keyboard. Saat mengetik, tombol hapus bekerja di kolom aktif.

### B. Call sheet dan perbandingan revisi

Urutkan tampilan dari keputusan yang paling perlu diperiksa. Mulai dengan tanggal, unit, versi, lokasi, crew call, roll dan estimasi wrap. Di bawahnya tampilkan peringatan, urutan kerja, panggilan per orang dan instruksi departemen. Pisahkan jam jemput dari jam tiba, mulai rias, blocking dan siap di set.

| Baris tinjauan contoh | Versi lama | Usulan | Tindakan astrada |
|---|---|---|---|
| Ning Narok · mulai rias | 16.00 | 13.00 | Kunci setelah dikonfirmasi Makeup FX |
| Ning Narok · jemput | 15.30 | Belum dikonfirmasi | Cek transport dan titik jemput |
| 29B · blocking | 17.00 | 17.00 | Periksa waktu dari basecamp ke set |

Bedakan **Simpan draf**, **Tetapkan revisi** dan **Salin untuk WhatsApp**. Draf boleh disimpan saat data kurang. Saat jam masih bertabrakan atau belum dikonfirmasi, beri label *Draf* dan tampilkan penyebab sebelum penetapan. Salinan PDF dan teks memuat nomor revisi, tanggal, unit dan jam yang sama untuk informasi yang sama. Menyalin teks tidak membuktikan pesan terkirim atau dibaca.

### C. Continuity untuk rapat dan hari syuting

Buka dari karakter, benda atau scene. Tampilkan **sebelum → scene aktif → sesudah** menurut cerita, dengan tanggal syuting kecil di tiap kolom. Di bawahnya tampilkan dua baris terpisah, *Rencana* dan *Aktual*. Beri tindakan **Pilih take acuan**, **Catat berbeda** dan **Lihat scene terkait**. Catatan aktual butuh sumber, pencatat dan waktu. Pengguna bisa memilih *Belum ada acuan*.

Lembar continuity yang dicetak perlu memuat episode, scene, hari cerita, subjek, departemen, kondisi masuk, titik perubahan, kondisi keluar, sumber acuan, status dan ruang tulis. Bisa disaring untuk satu departemen atau hari. Catatan internal dan kontak pribadi dikecualikan dari keluaran umum. Simpan log teknis kamera di **Log Take & DIT** dan rujuk barisnya dari continuity bila diperlukan.

## Uji bersama mitra

Mulai dari **satu revisi terakhir yang betul-betul merepotkan**. Minta astrada menunjukkan versi sebelum dan sesudah, dengan kontak dan informasi produksi disamarkan. Ikuti langkahnya dari pemberitahuan pertama sampai kru menerima perubahan. Catat setiap kali ia mencari informasi, menyalin ulang, berhenti untuk konfirmasi atau membuka alat lain.

| Tugas yang dibacakan kepada astrada | Yang diamati | Kriteria lulus usulan |
|---|---|---|
| “Masukkan 15 warga di scene 27. Besok delapan orang yang sama kembali. Berapa orang harus kita siapkan?” | Cara membedakan orang, jumlah harian dan pemakaian ulang | 15 orang unik, 23 hari-orang. Jika identitas kelompok belum pasti, sistem menandai jumlah unik belum diketahui. |
| “Periksa apakah Ning Narok bisa siap untuk 29B.” | Apakah selisih ditemukan sebelum membuka PDF? | Astrada menemukan kekurangan 120 menit, bisa menunjukkan sumber dan menandai jemput untuk ditinjau. |
| “Pindah 29B ke besok. Beri tahu saya siapa yang masih dipanggil hari ini.” | Perubahan kedua hari, jam tetap, pemain yang tetap hadir dan kebutuhan terkait | Tidak ada scene ganda atau hilang. Ning Narok tetap muncul di hari 3. Versi sebelumnya masih terbaca. |
| “Ep. 5 scene 3 diambil dulu. Bagaimana memastikan kondisi mobil?” | Cara menemukan acuan lintas episode saat urutan syuting terbalik | Astrada menemukan kaitan ke 31 dan bisa menandai acuan sementara tanpa mengarang hasil aktual. |
| “Nomor 29B diganti 29D. Tunjukkan apa yang ikut berubah.” | Apakah tautan ke elemen dan take tetap bisa ditelusuri? | Sumber impor lama tetap terbaca, keterkaitan scene terjaga, tidak ada take berpindah hanya karena nomor serupa. |
| “Siapkan revisi untuk transport dan cek PDF umum.” | Perbandingan waktu dan isi untuk dua penerima | Nomor revisi dan jam konsisten, tidak ada jam kedaluwarsa atau catatan internal di keluaran umum. |

Jalankan dahulu dengan cara kerja mitra, lalu gunakan sketsa atau prototipe dengan kasus setara. Catat **waktu hingga draf siap, jumlah pengetikan ulang, perubahan yang terlewat, dan jumlah pertanyaan klarifikasi** per tugas. Pisahkan waktu menunggu jawaban kru dari waktu mengoperasikan alat. Jangan menyatakan lebih cepat sebelum mengukur. Satu jam panggil salah atau satu kondisi aktual tertimpa sudah cukup untuk mengulang desain.

Tiga pertanyaan penutup yang menentukan lingkup:

1. Saat menyebut *continuity*, contoh lembar apa yang dibutuhkan, siapa yang mengisi di set, dan siapa yang memilih acuan final?
2. Mana yang paling sering membuat revisi terlambat, membaca naskah, menghitung ulang jam, mengecek kondisi atau mengabari kru? Minta contoh terakhir.
3. Saat membuka daftar departemen, apakah tim memerlukan jumlah harian, total unik atau dua-duanya? Minta contoh dari properti dan figuran.

## Urutan pengembangan yang disarankan

HS-01 sampai HS-04 adalah empat skenario validasi. [Roadmap M0–M7](roadmap.md) memetakan skenario ini ke pengerjaan dan [PRD](prd.md) menetapkan kriteria penerimaan.

| Tahap | Hasil untuk astrada | Syarat untuk melanjutkan |
|---|---|---|
| **HS-01 · Cek kebutuhan** | Uji tiga keluaran dengan astrada, penata rias dan penanggung jawab wardrobe. | Pilih pekerjaan yang paling banyak menimbulkan kesalahan atau pekerjaan ulang. |
| **HS-02 · Uji satu hari** | Pakai proyek lama. Tautkan Makeup FX ke Ning Narok, isi durasi, periksa jam, beri acuan rencana dan hasil aktual di satu scene. | Kasus 29B terdeteksi sebelum ekspor. Simpan, buka ulang dan batalkan perubahan tanpa kehilangan data. |
| **HS-03 · Uji dua hari** | Pindahkan satu strip, bandingkan perubahan kedua hari, telusuri continuity lintas scene, lalu buat PDF dan teks dari revisi yang sama. | Lulus simulasi 29B dan L300. Arsip lama tidak berubah, keputusan manual tidak tertimpa. |
| **HS-04 · Uji satu produksi** | Perluas ke seluruh kategori papan, jumlah figuran, latihan, alat bersama, syuting lintas tengah malam dan revisi nomor. | Mitra menyelesaikan tugas uji dengan data yang disamarkan dan menilai hasilnya cukup untuk rapat produksi. |

Versi uji pertama cukup berjalan lokal dari satu proyek. Tunda impor otomatis naskah lengkap, kolaborasi daring, pengiriman pesan otomatis dan optimasi otomatis jadwal sampai terlihat mana yang benar-benar mengurangi pekerjaan astrada.

## Lampiran teknis

### Apa yang bisa dipakai dari HongScript sekarang

Audit mengacu ke revisi `9bb55e7`, aplikasi desktop Rust edisi 2024 dengan [eframe](../Cargo.toml) 0.37.0. Tabel berikut menjelaskan perilaku kode yang diperiksa dan batasnya.

| Bagian yang diperiksa | Temuan | Dampak untuk implementasi |
|---|---|---|
| [Editor breakdown](../src/app.rs#L1549-L1875) | Daftar kiri mengikuti papan lalu scene tersisa. Tombol sebelumnya/berikutnya memakai daftar breakdown. Kotak kategori memprioritaskan elemen terisi. | Buat satu daftar ID yang sudah difilter dan diurutkan untuk seluruh navigasi. Tambah status pemeriksaan kategori secara eksplisit. |
| [Sheet dan Element](../src/model.rs#L295-L391) | Hubungan scene–elemen berbentuk ID → boolean. Properti elemen berlaku umum. Catatan continuity berupa teks bebas. | Simpan jumlah, durasi, subjek dan kondisi pada pemakaian elemen per scene. Jangan ubah semua pemakaian lewat nama umum. |
| [Penjadwalan](../src/model.rs#L903-L954) dan [cek bentrok](../src/reports.rs#L197-L238) | Batas hari menentukan tanggal. Pemeriksaan ketersediaan membaca rentang tanggal pemain atau elemen untuk satu segmen. | Tambah pemeriksaan interval waktu dan sumber konflik. Bedakan pemain tidak tersedia, waktu persiapan kurang dan informasi belum lengkap. |
| [Pembuatan call sheet](../src/app.rs#L686-L705) dan [rencana hari](../src/schedule.rs) | Memakai segmen normal pertama pada papan aktif. Perhitungan jeda, pindah set dan jam panggil berada di modul PDF. | Tampilkan cakupan papan, segmen dan unit. Pisahkan perhitungan supaya editor, PDF dan WhatsApp bisa membaca hasil yang sama. |
| [Tabel pemain](../src/callsheet.rs#L595-L644) dan [catatan departemen](../src/callsheet.rs#L673-L713) | Instruksi pemain dicari dari potongan nama karakter di teks elemen. Jam jemput dan blocking dihitung saat menggambar PDF. | Tautkan instruksi dengan ID pemain. Uji nama seperti Adi dan Aditya. Hitung semua jam sebelum menggambar PDF. |
| [Log Take & DIT](../src/app.rs#L955-L1101), [Take](../src/model.rs#L266-L284) dan [rekap CSV](../src/reports.rs#L240-L272) | Sudah ada episode, scene, shot, take dan catatan. Rekap breakdown menyalin komentar scene. | Beri pilihan menghubungkan take ke kondisi aktual. Pisahkan catatan internal sebelum mengekspor rekap umum. |

### Aturan yang perlu dijaga

- **Identitas.** Gunakan ID scene, elemen dan kemunculan strip. Nomor yang terlihat bisa berubah. Pada scene yang terbagi dua hari, catat kebutuhan per bagian. Kunci jam pemain pada hari dan unit yang dipilih. Jika hari diurutkan ulang, tampilkan perubahan tanggal untuk ditinjau.
- **Waktu.** Hitung mundur dari jam siap. Untuk pekerjaan berurutan, jumlahkan durasi. Untuk pekerjaan paralel, pastikan penanggung jawab menyetujui dan sumber dayanya tersedia. Durasi belum diketahui berbeda dari nol. Tampilkan tanggal berikutnya jika wrap lewat tengah malam.
- **Continuity.** Simpan hubungan per subjek dan atribut, misalnya kaca depan L300. Catat rencana terpisah dari pengamatan. Sediakan pengecualian untuk kilas balik, pengambilan ulang dan perubahan dalam satu scene.
- **Revisi.** Simpan salinan data tiap keluaran yang ditetapkan, termasuk versi, tanggal dan cakupan. Perubahan baru membuat draf. Jika ada dua keputusan yang saling bertentangan, minta astrada menyelesaikannya.
- **Berkas lama.** Proyek tanpa rincian tambahan tetap bisa dibuka. Pertahankan kategori buatan pengguna dan komentar lama. Jangan menafsirkan nama elemen seperti “3 jam” sebagai keputusan waktu yang telah disetujui. Uji simpan–buka ulang pada salinan proyek.

### Mengulang temuan demo

Jalankan dari root HongScript pada revisi yang diperiksa. Pilih folder keluaran baru agar ekspor sebelumnya tetap utuh.

```sh
cargo test --release --all-targets --locked
HONGSCRIPT_DEMO=zona cargo run --release --locked -- --export-pdf target/cek-astrada
```

Buka `Call Sheet.pdf` hari 3. Bandingkan *Important Notes*, baris Ning Narok pada tabel pemain, catatan Makeup & Rambut, dan waktu petugas prostetik. Buka `Rekap Breakdown.csv` untuk mengecek scene 29B. Pada pemeriksaan 19 Desember 2026, ekspor menghasilkan jam yang ditunjukkan di bagian [Kasus Zona Merah](#kasus-zona-merah). Tes aplikasi yang ada lulus. Skenario produk di atas masih perlu diuji dengan astrada.
