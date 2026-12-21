# Menyusun jadwal HongScript

![Halaman awal HongScript](penjadwalan/awal.png)

Di beranda, **Buat proyek** memulai produksi baru. **Buka proyek** menampilkan berkas lokal, pilihan memulihkan berkas dan contoh serial. Setelah naskah dimasukkan, enam tahap di **Urutan kerja kru** membantu memilih pekerjaan berikutnya. Klik nama tahap untuk membaca caranya.

### Alamat tampilan web

Saat proyek terbuka, alamat mengikuti proyek, tab, dan formulir. Contohnya `/proyek/<id>/kalender/tambah-agenda?tanggal=2026-12-22`. Gunakan tombol kembali dan maju di browser untuk berpindah tampilan. Memuat ulang memulihkan proyek yang tersedia untuk akun ini di browser yang sama, pilihan adegan, tanggal, elemen atau jenis laporan dan panel Tanya HongFilms. ID salinan lokal tidak dapat digunakan untuk membagikan proyek ke orang lain.

Selesaikan pengisian sebelum memuat ulang. Alamat tidak menyimpan teks formulir, pratinjau perubahan, berkas yang dipilih, atau perintah untuk menghapus dan mengunduh. Alamat dari proyek yang tidak tersedia akan kembali ke beranda disertai pesan.

### Penyimpanan otomatis

Setiap perubahan yang diterapkan langsung tersimpan di perangkat, termasuk **Urungkan** dan **Ulangi**. Formulir dan perubahan jadwal dari HongFilms AI tetap menunggu konfirmasi. Membatalkan pratinjau tidak mengubah jadwal. Tunggu status **Tersimpan lokal** sebelum menutup aplikasi. Di ponsel, lihat status lengkap di **Menu proyek**.

Jika muncul **Belum tersimpan**, biarkan proyek terbuka. Pilih **Unduh salinan → Unduh cadangan JSON** untuk mengamankan pekerjaan, lalu **Coba lagi** setelah ruang penyimpanan tersedia. Jika browser hanya bisa bekerja dalam mode **Sementara**, unduh salinan sebelum keluar. Simpan JSON secara pribadi karena catatan internal dan foto ikut disalin.

Saat membuka proyek dari versi lama, **Pulihkan draf** membuat salinan terpisah. Jika memilih **Nanti**, draf tetap tersedia di **Buka proyek** setelah proyek tersimpan otomatis.

Penyimpanan otomatis tidak mengunggah data ke akun atau membagikannya kepada kru. Gunakan **Menu proyek → Cadangkan proyek** untuk memindahkan salinan ke perangkat lain.

### Saat belum tahu fungsi sebuah tombol

- Pilih **Fungsi tombol** untuk membaca petunjuk. Mengarahkan kursor atau berpindah kolom tidak membuka balon bantuan.
- Di beranda atau proyek, pilih **Fungsi tombol**. Di jendela formulir dan beranda ponsel, ketuk ikon **?**. Ketik kata seperti “durasi” atau “cetak”. Pilih hasil agar HongScript menunjukkan letaknya tanpa menjalankan tindakan. Tombol redup diberi tanda **Belum aktif**.
- Untuk mencari di luar layar saat ini, pilih **Menu proyek → Cari perintah atau adegan** atau tekan **Ctrl+K** atau **Cmd+K**. Pilih nomor adegan untuk membuka Breakdown. Pilih **Baca** untuk melihat petunjuk fitur.

<img width="285" alt="Mencari fungsi dan letak tombol di Papan" src="penjadwalan/bantuan.png">

Buka **Alur kerja lengkap** di beranda untuk membaca seluruh proses. Panduan berisi 18 bab dengan 120 petunjuk dari penyiapan proyek sampai revisi. Cari nama tombol atau pilih bab di daftar, baca tujuan dan bagian **Periksa sebelum lanjut**, lalu klik **Buat proyek**.

Untuk memakai naskah sendiri, pilih **Buat proyek**, isi judul dan zona waktu produksi. Tanggal mulai boleh menyusul. Gunakan **Buka proyek** untuk membuka salinan lokal, cadangan atau contoh serial.

![Daftar bab dan petunjuk per tombol](penjadwalan/alur.png)

## Mengisi formulir

Klik atau sentuh kolom, atau pindah dengan Tab. Panel bergambar lampu di bawah judul formulir mengikuti kolom yang dipilih. Baca fungsinya, status isian dan contoh sebelum mengetik. Contoh hanya petunjuk. Nilainya tidak otomatis dimasukkan ke proyek. Pilih panah di kanan untuk meringkas panel atau membukanya kembali.

- **Wajib** perlu diisi. Saat menyimpan, periksa kolom yang ditandai dan ikuti pesan koreksi.
- **Opsional** boleh dikosongkan. Pada beberapa fitur seperti Cari dan ganti, mengosongkan nilai pengganti berarti menghapus teks yang cocok.
- **Pilihan** menjelaskan dampak daftar, penggeser atau centang. **Terkunci** menunjukkan nilai yang diatur di tempat lain.
- Pada filter, pencarian dan panel lain, buka **Fungsi tombol** atau **?** untuk melihat contoh dan arti kolom. Buka bagian seperti **Detail produksi** dahulu agar isiannya masuk daftar.

## Menambahkan adegan pertama

Jika sudah memiliki berkas, pilih **Impor naskah**. Tinjau nomor dan nama pemain. Untuk proyek kosong, tujuan awal **Belum terjadwal** langsung memasukkan baris ke Papan tanpa tanggal. Jika proyek sudah berisi adegan, tujuan awal **Cadangan** menyisihkan tambahan sampai kamu siap menjadwalkannya. Periksa tujuan sebelum menekan **Tambahkan**.

Untuk memasukkan satu adegan, pilih **Ketik adegan**. Isi **Scene** sesuai nomor di naskah dan **Tempat dalam cerita**. Tulis **Sinopsis** untuk menjelaskan tindakan utama. Durasi dikosongkan saat adegan dibuat; adegan belum bisa masuk jadwal sampai durasi syuting diisi lewat **Breakdown → Edit**. Setelah itu, jam mulai dan selesai dihitung dari urutan strip, waktu panggilan kru, persiapan, perpindahan set, istirahat, dan durasi tiap adegan. Atur panjang naskah dalam halaman utuh dan pecahan seperdelapan. Di **Elemen adegan**, pilih divisi lalu tambahkan karakternya di kategori Pemain bersama properti dan kebutuhan lain. Masukkan beberapa nama dengan koma. Tekan **+** atau Enter, lalu pilih divisi lain, misalnya Properti. Nama terakhir ikut tersimpan. Klik tanda silang untuk melepas satu kebutuhan dari adegan ini.

**Hari syuting** menentukan posisi di jadwal. Pilih **Hari baru** untuk mengisi tanggal pertama, jam masuk kru dan menit persiapan. Jika kru masuk pukul 06.00, persiapan 30 menit dan durasi adegan 1 jam 30 menit, **Jam syuting** menunjukkan 06.30–08.00. Pilih hari yang sudah ada untuk menambahkan adegan di akhir hari itu. Pindah set, banner berdurasi dan jeda memengaruhi jam. Tanda (+1) berarti lewat tengah malam. Pilih **Belum terjadwal** untuk mengisi tanggal nanti. Urutan cerita dapat berbeda dari urutan syuting.

![Formulir tambah adegan](penjadwalan/adegan.png)

Buka **Detail produksi** untuk mengisi lokasi syuting, episode dan waktu cerita. Menutup bagian itu tetap mempertahankan isian. Klik **Tambahkan adegan**. Untuk memperbaiki data, pilih adegannya di **Breakdown**, klik **Edit**, lalu **Terapkan**. Bila terlanjur menekan **Batal** setelah mengubah isian, pilih **Lanjutkan mengedit** untuk kembali ke formulir atau **Buang perubahan** untuk menutupnya.

## Mengoreksi data tanpa kehilangan pekerjaan

Klik kolom atau tekan Tab untuk melihat kegunaan dan contoh isian. Pada dialog penghapusan, cocokkan nama dan dampaknya sebelum menyetujui. Gunakan **Urungkan** untuk mengembalikan perubahan selama proyek masih terbuka.

| Yang ingin diubah | Langkah di HongScript |
|---|---|
| Judul dan salinan lokal | Pilih **Menu proyek → Ubah judul proyek**. Untuk menyisihkan salinan, tunggu status **Tersimpan lokal** lalu pilih **Tutup proyek → Kembali ke beranda**. Di **Buka proyek**, pilih **Pindahkan ke Sampah** lalu konfirmasi. Gunakan **Sampah → Pulihkan proyek** untuk mengembalikannya. Penanda di penyimpanan lokal menyembunyikan proyek beserta draf dan cadangannya. Berkas dan salinan di akun tetap tersimpan. |
| Adegan dan pemeran | Di **Breakdown → Edit**, perbaiki nomor, sinopsis, karakter, estimasi dan halaman. Buka **Detail produksi** untuk mengubah episode atau lokasi. Kosongkan isian opsional yang tidak berlaku. Klik **Terapkan**. Hapus satu nama karakter untuk melepasnya dari adegan ini saja. |
| Seluruh adegan | **Breakdown → Hapus adegan** melepas strip di semua papan dan alternatif. Catatan serta rincian kebutuhan di lembar itu ikut terhapus. Elemen tetap ada di katalog. Setelah menghapus adegan terakhir, gunakan **Urungkan hapus adegan** untuk mengembalikannya. Adegan yang terkait take, acuan, reservasi atau catatan produksi dilindungi. |
| Kategori dan elemen | Pilih kategori di **Elemen**. Gunakan ikon pengaturan untuk mengubah nama atau menghapus kategori kosong. Kategori yang diperlukan formulir tetap tersedia. **Edit** mengubah nama elemen di seluruh proyek. **Hapus elemen** berdampak ke semua pemakaian. Periksa dulu agenda, Red Flag dan tautannya. |
| Properti tambahan | Pilih nama di **Elemen → Edit**. Klik **Tambah properti**, lalu isi nama dan nilainya. Ubah baris lama langsung atau tekan ikon tempat sampah pada baris yang tidak diperlukan. Klik **Simpan**. |
| Pemakaian lokal | Di **Breakdown → Tambah elemen**, buka nama lalu pilih **Lepas dari** nomor adegan. Untuk memakainya kembali klik **Tautkan ke** nomor adegan. |
| Subpapan dan alternatif | Di **Papan → Lainnya → Subpapan** atau **Menu proyek → Kelola papan**, klik pengaturan di samping nama. Ganti nama atau periksa dampak penghapusan. Pindahkan strip ke Cadangan sebelum menghapus subpapan. Subpapan utama, arsip kru dan hubungan dengan alternatif dilindungi. |
| Agenda dan Red Flag | Pilih tanggal di Kalender, lalu ikon pensil di samping entri. Perbarui rentang tanggal, catatan atau elemen dan klik **Simpan perubahan**. Ikon tempat sampah membatalkan seluruh rentang. Batas ketersediaan juga dapat diubah di **Elemen**. |

<img width="265" alt="Jam dan menit syuting" src="penjadwalan/estimasi.png"> <img width="265" alt="Dua baris properti yang dapat dikoreksi" src="penjadwalan/properti.png">

## Bagaimana satu adegan masuk laporan

1. Setelah menambahkan adegan, lihat petunjuk di atas ruang kerja. **Buat Hari 1** memberi tanggal untuk satu adegan. **Bagi per hari** menawarkan pembagian untuk beberapa adegan. Pilih **Alur adegan** untuk membuka petunjuk kembali.
2. Setelah meninjau Breakdown, Elemen dan Kalender, pilih strip terakhir hari itu di Papan dan klik **Akhiri hari**. HongScript menampilkan pratinjau tanggal, jam serta adegan yang ikut berubah. Perubahan baru masuk setelah klik **Terapkan ke draf**. Untuk membagi beberapa hari berdasarkan kapasitas, buka **Lainnya → Bagi hari otomatis** atau **Laporan → Jadwalkan adegan**. Isi tanggal pertama dan target jam serta menit syuting per hari. Untuk enam jam isi 6 jam dan 0 menit. Waktu persiapan dan pindah tempat bisa membuat hari kerja lebih panjang.
3. Biarkan opsi susun ulang kosong agar batas hari yang sudah ada tetap dipakai. Pilih **Tinjau jadwal**, periksa jam mulai dan selesai, lalu pilih **Terapkan ke draf**. Buka **DOOD** untuk memeriksa pemain. Pastikan statusnya **Tersimpan lokal**.
4. Buka **Laporan** dan pilih **Jadwal ringkas**. Kosongkan kedua tanggal untuk melihat semua hari. Periksa setiap baris. Jika ada adegan yang belum terjadwal, masukkan dulu ke hari yang sesuai agar ikut muncul di laporan.
5. Pilih **Unduh PDF**. Lihat berkas di folder unduhan. Di browser, gunakan **Pratinjau cetak → Pengaturan cetak** jika ingin memilih printer. PDF adalah salinan untuk dibaca. Simpan cadangan JSON secara terpisah bila perlu melanjutkan pekerjaan di perangkat lain.

![Pratinjau unduhan PDF dari dua adegan contoh](penjadwalan/unduh.png)

## HongFilms AI

Pilih ikon bintang di bagian atas. Buka [panduan HongFilms AI](hongfilms-ai.md) untuk menyusun draf dan laporan dari satu perintah. Ketik perintah lalu tekan Enter atau klik panah kirim. Coba kalimat berikut sesuai tahap pekerjaan.

| Tahap | Contoh perintah | Hasil yang perlu diperiksa |
|---|---|---|
| Beranda | Buat proyek Senja di Glodok | Judul, zona waktu dan tanggal produksi |
| Proyek baru atau papan | Tambah adegan 1 di Kedai Ratih, INT, pagi, 45 menit, pemain Nara dan Bima | Klik **Periksa isian**, koreksi bila perlu, lalu **Tambahkan adegan** |
| Rincian | Siapa pemain adegan 1? | Nama karakter yang tercatat di adegan |
| Waktu | Berapa durasi adegan 1? | Estimasi serta tanggal di papan aktif jika sudah ada |
| Koreksi | Ubah durasi adegan 1 jadi 1 jam 30 menit | Bandingkan angka awal dan usulan. Klik **Ubah durasi di draf** bila sesuai |
| Hari syuting | Jadwalkan semua mulai 12 Januari 2027, 8 jam per hari | Tinjau hari dan jam sebelum menerapkan |
| Urutan | Pindahkan adegan 2 ke hari 1 | Pastikan hari tujuan sudah ada dan lihat dampaknya di pratinjau |
| Kendala | Cek bentrok jadwal | Jumlah kendala dan tombol menuju laporan |
| Ekspor | Unduh PDF hari kerja | Periksa hasil unduhan atau klik nama berkas untuk mengunduh ulang |

![Usulan isian yang belum diterapkan](penjadwalan/asisten.png)

Saat proyek aktif, tanyakan “Apa fungsi halaman ini?” untuk memperoleh tujuan tab yang sedang dibuka. Pertanyaan seperti “apa itu Boneyard?” menampilkan penjelasan dan tombol ke bab yang relevan.

Perintah terstruktur berjalan di perangkat. Penulisan cerita dari ide bebas pada layanan web memerlukan layanan aktif, akun dan izin mengolah teks. Percakapan berakhir saat panel ditutup. Jika nomor adegan dipakai di beberapa episode, pilih satu adegan di papan, lalu gunakan frasa “adegan ini”. Ketik perintah lengkap setiap kali bertanya. Periksa hasilnya karena ejaan dan kalimat di luar contoh dapat salah dikenali. Tombol **Urungkan** membatalkan perubahan draf terakhir.

## Dari naskah sampai laporan

Pada layar selebar 1150 piksel atau lebih, enam tab ada di sisi kiri. Di layar yang lebih sempit, cari tab di bagian atas. Di ponsel, setiap baris laporan tampil sebagai kartu dengan label kolom. Hasil cetak tetap berupa tabel.

### Setelah menambah adegan

Begitu adegan pertama masuk, Breakdown menampilkan **Alur adegan**. Klik untuk membuka 11 langkah dari pemeriksaan naskah sampai cadangan JSON. Pada proyek yang sudah berisi adegan, pilih satu nomor dan klik **Alur adegan** di bilah bawah. Pilih tahap di sisi kiri atau dari daftar di bagian atas pada ponsel. Gunakan **Buka** untuk menuju formulir, tab atau laporan. Setelah memeriksa atau menyimpan isian, buka **Alur adegan** lagi untuk melanjutkan.

- Panel merah muda membaca adegan atau papan aktif. Bagian **Contoh dari Zona Merah** merupakan ilustrasi tetap. Membaca panduan tidak mengubah draf. Penunjuk langkah tersimpan di perangkat per proyek. Menambah adegan atau mengimpor naskah baru memulai lagi dari pemeriksaan pertama. Membuka tujuan dari alur membersihkan filter dan pilihan strip agar tindakan menyasar adegan yang ditampilkan.
- **Rinci pemakaian** menampilkan kebutuhan berdurasi dan waktu yang kurang untuk persiapan pemain pada penampilan pertama. Untuk 29B, blocking 17.00 memerlukan rias mulai paling lambat 14.00 bila persiapannya tiga jam. Panggilan 16.00 perlu dikonfirmasi ulang. Angka ini tidak otomatis memajukan panggilan.
- **Tinjau perubahan** membedakan kondisi awal dengan usulan. Contohnya, coba **Akhiri hari** setelah 29B dan lihat Hari 4. Peringatan **Sudah ada** untuk ADI mencantumkan **Adegan 4 → 29C**. Hari yang bermasalah tetap sama, tetapi adegan yang memerlukan pemain itu berubah. Gunakan **Batal** untuk menjaga jadwal semula.
- **Cek jumlah harian** menyebutkan nomor lain pada hari yang sama yang memakai elemen tersebut. Angka di **Pemakaian elemen** dan **Jumlah harian** tersimpan bersama. Centang hitung memengaruhi **Total per kategori**. Melepasnya tetap menjaga keterkaitan elemen dengan adegan dan DOOD.
- **Baca DOOD** menyebutkan pemain yang dijadwalkan saat berhalangan pada papan aktif, tanggal dan nomor adegannya. Cek seluruh adegan yang terdampak. Setelah mengubah jadwal, periksa lagi hari asal, hari tujuan, jumlah harian dan laporan yang sudah beredar.

### Kategori elemen dan tampilan papan

- Di **Breakdown → Pemakaian elemen**, pilih kategori atau divisi dahulu, lalu pilih elemen. Tanda centang pada nama menunjukkan elemen yang sudah dipakai. Perubahan pada beberapa elemen tetap tersedia saat berpindah pilihan. Pilih **Simpan pemakaian** untuk menerapkannya.
- **Jumlah harian** mengelompokkan rincian per kategori. Buka kategori untuk mengubah jumlah dan pilihan hitung. Pada **Tambah cepat**, pilih kategori sebelum mencari atau mengetik nama.
- Saat menambah agenda di **Kalender**, buka kategori untuk memilih elemen terkait. Pencarian mencocokkan nama elemen dan kategori. Pilihan tetap terlihat di bagian atas.
- Di **Papan → Tampilan**, atur susunan panel, warna, kepadatan dan kolom langsung di papan. Di komputer, seret pembagi di antara panel atau gunakan tombol panah saat pembagi mendapat fokus. Di layar kecil, gunakan **Panel** untuk membuka panel kedua di bawah papan. Pengaturan tampilan disimpan di perangkat.
- Pilih **Papan + kalender** untuk menghubungkan pilihan strip dengan tanggal di kalender. Memilih strip membuka bulan dan tanggal syutingnya. Memilih tanggal yang berisi adegan menyorot strip terkait. Tanggal kosong dapat dibuka tanpa mengubah pilihan adegan. Strip yang belum terjadwal atau berada di Cadangan ditandai di panel kalender.
- Di **Papan + breakdown**, penanda Hari muncul sebelum adegan pada hari tersebut. Panah Breakdown mengikuti urutan strip di Papan. Label Hari dan posisi strip dalam kelompok menunjukkan hari syuting serta urutan di hari itu. Di menu **Breakdown**, panah mengikuti urutan naskah.
- Buka **Urutkan** untuk memilih hari atau cakupan lain. Gunakan contoh aturan atau pilih hingga tiga aturan. Waktu cerita diurutkan dari Subuh hingga Malam. Pratinjau menampilkan posisi baru, nilai pembanding dan perubahan hari sebelum membuka **Tinjau jadwal**. Cakupan **Susun dari awal** menghapus batas hari dan banner unit.

### Mencari satu fitur

Buka ikon buku **Panduan**. Gunakan pencarian fitur atau pilih bab. Klik **Ikuti di proyek** untuk membuka tab dan menampilkan langkah yang dipilih. **Berikutnya** dan panah kiri menelusuri isi setiap bab. Tombol buku bernomor membuka bab aktif. **×** menutup petunjuk tanpa mengubah isi proyek. Dari asisten, coba “kenapa ada fitur banner?” untuk membaca penjelasan dan langsung membuka bab terkait.

1. **Masukkan naskah** — Pilih **Ketik adegan** atau **Impor naskah** saat proyek kosong. Periksa nomor ganda sebelum menyelesaikan impor. Untuk menambah adegan, klik **+ Adegan**.
2. **Breakdown** — Pilih nomor adegan dan klik **Edit**. Lengkapi set, waktu, halaman dan durasi. Pilih **Tambah elemen** untuk pemain dan properti. Pakai nama yang sama untuk setiap kemunculan.
3. **Elemen** — Pilih kategori dan nama. Catat ketidaktersediaan lewat **Red Flag**.
4. **Kalender** — Pilih tanggal, lalu **Hari kerja** untuk meninjau tanggal mulai dan hari libur. Gunakan **Agenda** untuk kegiatan seperti fitting.
5. **Papan** — Pilih strip, lalu **Pindah**. Pilih strip terakhir untuk setiap hari dan klik **Akhiri hari**. Tinjau perubahan sebelum menerapkan. Pilih **Lainnya → Bagi hari otomatis** bila diperlukan.
6. **DOOD** — Periksa hari kerja pemain. Klik kode kerja untuk melihat adegan terkait. X menunjukkan ketidaktersediaan. Periksa kendala di Papan.
7. **Laporan** — Pilih jenis, tanggal dan unit. Periksa pratinjau, lalu pilih **Excel**, **CSV** atau **Unduh PDF**. Periksa status **Tersimpan lokal**. Buka menu proyek untuk menyimpan cadangan JSON.

![Papan jadwal dan breakdown yang terhubung](penjadwalan/papan.png)

Satu strip mewakili satu adegan. Nomor di kolom pemain merujuk ke ID elemen di kategori Pemain. Warna membedakan interior, eksterior dan waktu cerita. Baris gelap menandai hari untuk adegan di bawahnya. Strip tanpa tanggal dikelompokkan di **Belum terjadwal**. Total durasi adegan tidak termasuk waktu persiapan, jeda dan pindah set.

## Mengatur papan

<img width="245" alt="Rincian di ponsel" src="penjadwalan/breakdown.png"> <img width="245" alt="Kalender di ponsel" src="penjadwalan/kalender.png">

Pilih **Lainnya** atau klik kanan sebuah strip untuk membuka **Aksi strip**. Periksa nama adegan atau jumlah strip terpilih di bagian atas. Kelompok **Jadwal** mengatur urutan dan batas hari. **Adegan** berisi pengaturan unit dan naskah. **Papan** memuat banner, tampilan dan alternatif.

![Aksi strip dikelompokkan sesuai tugas](penjadwalan/aksi.png)

Di ponsel, gunakan **Breakdown → Cari di naskah** dan pilih adegan dari hasil di bawah kolom pencarian. Hasil bisa mencakup kata yang ada di sinopsis. Di komputer, buka **Dua papan** dan klik baris pembanding untuk menandai adegan yang sama di kedua sisi.

Di ponsel tekan nomor strip untuk membuka rincian. Tombol tiga titik di dekat pencarian membuka Aksi strip. Menu Lainnya berisi tindakan yang belum terlihat pada bilah tombol. Pindah tersedia di bilah bawah pada layar sempit. Di desktop, gunakan klik kanan atau Alt + panah pada nomor strip. Pilih beberapa kotak untuk memindahkan satu kelompok. Gunakan Cadangan untuk mengeluarkan adegan dari jadwal tanpa membuang breakdown. Pengurutan biasa mempertahankan posisi banner dan batas hari. Opsi Susun dari awal menghapus batas dan penanda unit. Tinjau kembali pengaturan berbasis nomor hari sesudahnya.

**Dua papan** dibuka dalam **Urutan syuting**. Hari, tanggal, filter dan urutan adegan mengikuti papan kiri. Pilihan **Urutan naskah** mengikuti cerita sehingga dua adegan berurutan bisa berada di Hari 1 dan Hari 6. Gunakan alternatif sebagai pembanding, atau pilih Cadangan dan subpapan lain sebagai tujuan perpindahan strip. Alternatif merekam urutan, subpapan, kalender dan agenda. Rincian adegan tetap dipakai bersama. Adegan baru masuk cadangan pada alternatif lama. Gunakan **Lainnya → Subpapan** untuk tim dengan kalender mandiri. Atur unit adalah label pada lembar adegan dan tidak memindahkan strip antarjadwal.

Di **Urutkan**, pilih cakupan terlebih dahulu. Contoh **Lokasi lalu waktu** mengelompokkan lokasi secara alfabetis dan mengurutkan waktu cerita pada lokasi yang sama. Pilih **Tersingkat** atau **Terlama** untuk durasi. Jika memilih **Semua hari syuting**, periksa tanggal tujuan karena adegan dapat berpindah hari. Pilih satu hari untuk mengubah urutan di hari tersebut saja. Periksa pratinjau sebelum menerapkan.

## Menambah penanda di antara adegan

Pilih adegan di Papan, lalu **Banner** atau **Lainnya → Tambah banner**. Baris penanda muncul sebelum adegan terpilih. Cek pratinjau, lalu pilih **Terapkan ke draf**.

- **Jadwal** menambah waktu. Untuk pindah lokasi selama setengah jam, isi teks “Pindah lokasi ke pasar” dan durasi 30. Gunakan 0 jika hanya butuh penanda.
- **Unit** merangkum kelompok adegan sampai penanda unit berikutnya atau batas hari. Jam syuting tetap. Beralih kembali ke Jadwal sebelum menerapkan akan menampilkan lagi durasi yang tadi diketik.

<img width="265" alt="Petunjuk waktu cerita di Detail produksi" src="penjadwalan/detail.png"> <img width="265" alt="Pratinjau penanda tiga puluh menit" src="penjadwalan/banner.png">

## Mencatat agenda dan batas ketersediaan

Tombol panah membuka tanggal 1 pada bulan sebelumnya atau berikutnya. Kotak kosong menjaga posisi hari dalam minggu. Hari kerja dan agenda dari bulan lain hanya terlihat saat bulan tersebut dibuka. Tombol **Hari aktif** kembali ke tanggal adegan terpilih, hari syuting pertama, tanggal awal produksi atau hari ini jika semuanya masih kosong.

![Oktober berakhir di tanggal 31 dan jadwal November tetap di bulan berikutnya](penjadwalan/kalender-bulanan.png)

Klik tanggal di **Kalender**, pilih **Agenda**, lalu pilih jenis, warna dan tanggal. Di **Elemen terkait**, cari nama pemain atau kategori dan centang hasilnya. Pilihan tetap terlihat di atas kolom pencarian saat mencari nama berikutnya. Tekan **×** di samping nama yang ingin dilepas. Klik **Simpan agenda**. Dari tab **Elemen**, tombol **Red Flag** membuka formulir yang sama dengan elemen aktif terpilih.

Filter **Syuting**, **Agenda** dan **Kendala** juga membatasi isi panel tanggal yang dipilih. Filter elemen membatasi agenda, batas dan kendala yang ditampilkan untuk elemen tersebut. Pilih **Tidak tersedia** atau **Red Flag** lalu pilih elemen terkait agar batas diperiksa di jadwal.

![Pilihan pemain pada agenda](penjadwalan/agenda.png)

## Menemukan dan menyimpan proyek

Gunakan **Menu proyek → Cari perintah atau adegan** untuk mencari alat atau adegan. Tekan panah atas atau bawah untuk mengubah pilihan dan Enter untuk membuka hasil. Untuk mencari judul proyek di perangkat, pilih **Proyek lokal**. Di versi web, **Ruang kerja** mengelola akun dan salinan daring. Di versi lokal, langsung gunakan **Cadangkan proyek**. Pilih **Cadangkan proyek → Unduh cadangan JSON** sebelum berpindah perangkat.

## Jenis laporan

Pratinjau dan PDF **Jadwal ringkas** menampilkan estimasi dalam jam dan menit. Excel dan CSV menyimpan angka total menit agar kru dapat menjumlahkannya. **Durasi layar** dicatat dalam menit dan detik. Durasi tambahan banner dan waktu pemakaian elemen mengikuti satuan menit di formulir masing-masing.

Untuk mengecek hari kerja pemain, buka **Panduan → Bab 16 → 06 · Hari kerja → Ikuti di Laporan**. Pilih kategori **Pemain**, periksa tanggal, lalu klik **Excel** untuk mengunduh tabel.

![Bab 16 dan tombol Ikuti di Laporan](penjadwalan/panduan.png)

- **Jadwal ringkas, matriks adegan, urutan syuting, rincian adegan dan kalender** menampilkan susunan produksi dari sudut yang berbeda.
- **Hari kerja dan ringkasan kerja** menggunakan aturan DOOD per elemen. Periksa perbedaan jam kerja dengan status ketersediaan. Hari tunggu mengikuti urutan hari produksi.
- Di **DOOD → Kode & urutan**, kode serta urutan utama dan tambahan tersimpan bersama proyek. Tanggal Red Flag dan agenda Tidak tersedia muncul pada tabel walaupun tidak ada syuting pada tanggal itu. Aturan lepas dan panggil kembali diterapkan pada setiap jeda yang memenuhi batas hari kerja.
- **Daftar elemen, pemakaian elemen dan total per kategori** membedakan jumlah elemen unik, jumlah pemakaian dan jumlah puncak per elemen. Kolom Total harian mengikuti centang Jumlah harian di tiap adegan. Jumlah puncak merupakan petunjuk perencanaan, bukan jaminan stok fisik.
- **Bentrok jadwal dan ketersediaan** menunjukkan kendala yang perlu diperiksa. Keterangan pribadi dari Red Flag tetap pada proyek. Periksa juga jadwal subpapan bila pemain digunakan dua unit pada tanggal yang sama.

## Format dan batas

- Cadangan memakai JSON HongScript versi 1. Pemuat dapat meninjau .mmsj dengan struktur yang sesuai. Uji dahulu dengan salinan. Impor PDF berbasis teks, FDX, Fountain dan TXT membaca Scene, INT/EXT, tempat dalam cerita dan waktu cerita; cue dialog FDX/PDF dapat mengisi karakter sebagai elemen kategori pemain. Nomor seperti 8.17A dipetakan menjadi Episode 8 dan Scene 17A, sedangkan nomor berstatus OMITTED dilewati. PDF pindai belum didukung. Durasi impor dibiarkan kosong. Isi durasi lewat Breakdown → Edit sebelum memindahkan adegan ke jadwal. Periksa kembali karakter tanpa dialog, sinopsis, halaman, alamat syuting dan hari cerita. Berkas .mmsx, .mmst dan .sex belum didukung.
- Gunakan sebagai templat membuat proyek baru dengan kategori, unit, zona, pola hari libur dan tata letak laporan. Foto elemen, relasi elemen, aturan hari kerja, papan alternatif dan rincian matahari bersifat opsional di dalam data produksi. Cadangan JSON tetap privat. Periksa juga sinopsis dan instruksi bebas pada laporan pengelola sebelum distribusi.
- Laporan baru memakai draf aktif. Pastikan versi dan cakupan benar sebelum distribusi. Cadangan akun dan akses tim menggunakan layanan HongScript. Tidak ada integrasi EP Cloud, penyuntingan bersama langsung atau penghitungan biaya.
- Acuan fungsi tambahan tersedia di [manual MMS](https://mms-docs.ep.com/), [papan](https://mms-docs.ep.com/Board/Board.html) dan [tampilan dua panel](https://mms-docs.ep.com/SplitScreen/SplitScreen.html).

## Pengujian bantuan dan alur kru

Jalankan dari akar repositori setelah memasang dependensi desktop. Gunakan lingkungan Playwright dengan Chromium atau awali perintah Playwright dengan `CHECK_WEBKIT=1` untuk WebKit. Alamat dapat diganti dengan URL HTML mandiri.

| Pemeriksaan | Cara mengulang | Yang diperiksa |
|---|---|---|
| Kontrol aktif | `pnpm --dir desktop test` | Tes TypeScript mengikuti komponen dari main.tsx. Setiap tombol, kolom, pilihan dan pembuka rincian yang dirujuk harus memiliki penjelasan. |
| Bantuan | `node scripts/check-controls.cjs http://localhost:5188` | Tautan dari beranda, pencarian, sorotan aman, formulir, enam tab, menu kontekstual, 12 laporan dan perubahan ukuran layar. |
| Isian dan bulan | `node scripts/check-fields.cjs http://localhost:5188` | Perubahan fokus dan contoh, validasi, pratinjau dan koreksi banner, navigasi kalender utama dan panel kecil hingga Februari 2028. |
| Alur adegan | `node scripts/check-scene-flow.cjs http://localhost:5188` | Sebelas langkah di komputer dan ponsel, waktu persiapan, bentrok, jumlah harian, laporan, pembatalan, tambah adegan dan impor. |
| Satu produksi | `node scripts/check-crew-flow.cjs http://localhost:5188` | Impor teks dan FDX, koreksi nomor, pembatalan, pemain berhalangan, penjadwalan, koreksi tanggal, DOOD, PDF, Excel, CSV serta pemulihan dari JSON. |

Skrip Playwright memakai profil sementara. Verifikasi akun daring nyata dan pengalaman kru di lokasi memerlukan sesi terpisah.

## Pengujian perubahan data

Untuk menguji tampilan papan dan pemilihan elemen, jalankan `node scripts/check-frontend-layout.cjs http://localhost:5188` dari akar repositori dengan Playwright dan Chromium. Ulangi dengan `CHECK_WEBKIT=1` untuk WebKit. Skrip memeriksa tujuh lebar layar, pembagi panel, penyimpanan pengaturan, perpindahan kategori dan isian, serta pencarian elemen kalender.

Jalankan `node scripts/check-calendar-sync.cjs http://localhost:5188` untuk memeriksa hubungan strip dan kalender, perpindahan bulan, tanggal kosong, Cadangan, serta posisi panah pilihan. Gunakan `CHECK_WEBKIT=1` untuk WebKit.

Jalankan `node scripts/check-strip-order.cjs http://localhost:5188` untuk memeriksa penanda hari, navigasi Breakdown dan kecocokan pratinjau urutan dengan hasil pengurutan. Gunakan `CHECK_WEBKIT=1` untuk WebKit.

Jalankan `node scripts/check-records.cjs http://localhost:5188` dengan Playwright. Ulangi dengan `CHECK_WEBKIT=1`. Pada lebar 1366, 390 dan 320 piksel, pengujian membuat proyek sementara dan memeriksa edit adegan, pembatalan penghapusan, pemulihan adegan terakhir, properti, kategori berisi data, elemen, agenda lintas bulan, Red Flag, subpapan, alternatif serta pemulihan proyek setelah muat ulang.

## Pengujian panduan

Gunakan Node.js 24. Dari akar repo, `node --test desktop/production/test.mjs` dapat dijalankan langsung tanpa memasang paket. Jalankan `pnpm --dir desktop install --frozen-lockfile` lalu `pnpm --dir desktop test` untuk menyertakan uji PDF. Sebelum membuat versi web, `pnpm --dir desktop run web` juga menguji tata letak dan membuka kembali 12 PDF latihan dengan pdf-lib. Dari folder desktop jalankan `pnpm run dev` dan catat alamat lokalnya. Dengan Playwright dan Chromium tersedia di lingkungan uji, dari akar repo jalankan `node scripts/check-guide.cjs http://localhost:5188`. Sesuaikan port dengan server lokal. Skrip membuka profil sementara dan memakai salinan contoh serial.

Uji memeriksa tampilan nomor bab dan hasil pencarian, seluruh 18 bab dan 120 petunjuk, lalu mengikuti petunjuk di proyek contoh hingga laporan Hari kerja dan menguji unduhan Excel di desktop. Ukuran uji 1280 × 720, 390 × 844 dan 320 × 640. Jalankan juga `node --test desktop/production/test.mjs` untuk memeriksa perhitungan jadwal, perlindungan data lama, kelengkapan tiap bab dan kecocokan urutan laporan dengan menu aplikasi.

Uji `node scripts/check-assistant.cjs http://localhost:5188` memeriksa isian, pertanyaan, pembatalan usulan, jadwal dan 12 jenis unduhan PDF dengan Playwright. Ganti alamat dengan URL file HTML mandiri untuk uji tanpa jaringan. Gunakan `CHECK_WEBKIT=1` untuk WebKit. Data [alur kerja](../desktop/production/workflow.ts) menjadi sumber tampilan per bab, petunjuk dalam proyek dan pencarian asisten.

Jalankan `node scripts/check-frontend.cjs http://localhost:5188` untuk menguji formulir di tujuh ukuran layar, termasuk ponsel mendatar. Uji ini memeriksa jangkauan tombol, navigasi papan ketik, perubahan estimasi dan halaman, koreksi nomor ganda, serta konfirmasi saat membatalkan perubahan.

Jalankan `node scripts/check-tools.cjs http://localhost:5188` untuk mengulang kasus di adegan 27 contoh serial. Uji mengambil sampel warna di setiap bingkai saat kursor melewati tombol tambah di Papan dan Breakdown, menguji dua papan dengan kolom lokasi, identitas adegan di Aksi strip, pencarian di ponsel, pemilihan beberapa pemain dan tata letak cetak. Gunakan `CHECK_WEBKIT=1` untuk menjalankan uji ini dengan WebKit. Alamat server dapat diganti dengan URL berkas HTML mandiri.

### Membaca tabel PDF

Setiap bagian menampilkan jumlah baris. Garis antarkolom memisahkan isian, angka jumlah rata kanan dan jam berada di tengah. Judul, nama bagian dan kepala kolom berulang ketika tabel bersambung. Jika satu baris sangat panjang, pengenal satu baris di kolom pertama diulang pada halaman sambungan. Laporan lebar memakai kertas mendatar. Ekspor dari panel asisten memakai penulis PDF yang sama.

### QC menu produksi

Jalankan `pnpm --dir desktop test` untuk menguji perhitungan dan laporan, termasuk aturan DOOD dengan beberapa jeda dan batas lintas tahun. Jalankan `node scripts/check-planning-qc.cjs http://localhost:5188` untuk memeriksa urutan DOOD setelah navigasi dan muat ulang, filter kalender serta laporan ketersediaan. Tambahkan `CHECK_EXPORTS=1` untuk mengunduh dan memeriksa CSV, Excel dan PDF pada seluruh 12 jenis laporan. Gunakan `CHECK_WEBKIT=1` untuk WebKit. Skrip memakai proyek contoh di profil sementara.

Rincian cakupan tersedia di [QC menu produksi](qc-menu-produksi.md).
