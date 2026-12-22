// One source for the in-app reader, contextual instructions and offline handbook.
// Each row describes where to click and what that choice changes.
export type Screen = 'Papan' | 'Breakdown' | 'Elemen' | 'Kalender' | 'DOOD' | 'Laporan';
export type Chapter = {
  title: string;
  screen: Screen;
  why: string;
  steps: [string, string][];
  check: string;
};
export const workflow: Chapter[] = [
  {
    title: 'Siapkan berkas kerja',
    screen: 'Papan',
    why: 'Satu proyek menyimpan naskah, kebutuhan dan semua pilihan jadwal film. Tentukan dahulu apakah kamu memulai produksi baru atau meneruskan pekerjaan tim.',
    steps: [
      [
        'Beranda → Buat proyek',
        'Untuk produksi baru, ketik judul, misalnya Senja di Glodok. Pilih WIB, WITA atau WIT sesuai lokasi syuting. Pilih kolom untuk membaca petunjuk dan contoh di bawah judul formulir. Isian Wajib perlu dilengkapi.',
      ],
      [
        'Hari pertama → Buat proyek',
        'Isi tanggal bila sudah disetujui. Kalau masih menunggu izin, biarkan kosong. Tanggal ini menjadi acuan kalender. Jika sudah diisi, formulir adegan pertama menawarkan Hari 1. Kamu tetap bisa memilih Belum terjadwal.',
      ],
      [
        'Beranda → Buka proyek → Cari',
        'Untuk melanjutkan pekerjaan, cari judul dan cocokkan salinan lokal. Di dalam proyek, klik judul di atas untuk beralih. Untuk mengganti judul, buka Menu proyek → Ubah judul proyek. Tunggu status Tersimpan lokal sebelum beralih.',
      ],
      [
        'Buka cadangan (.json / .mmsj) → Buat salinan baru',
        'Jika menerima berkas, tinjau hasil pemeriksaan dan nomor adegan sebelum membuat salinan. Format .mmsj harus sesuai. Berkas asli MMS .mmsx dan .msd tidak bisa dibuka langsung di sini.',
      ],
      [
        'Menu proyek → Gunakan sebagai templat',
        'Untuk episode baru dengan pengaturan yang sama, pastikan proyek lama tersimpan, beri judul dan tanggal baru, lalu klik Buat dari templat. Periksa kategori dan hari libur. Naskah lama tidak ikut disalin.',
      ],
      [
        'Buka proyek → Contoh serial',
        'Buka salinan contoh Zona Merah untuk melihat hubungan antara adegan, pemain dan jadwal. Untuk kembali ke produksi sendiri, buka daftar proyek dan pilih judulnya.',
      ],
    ],
    check:
      'Judul dan zona benar. Proyek kosong menampilkan Ketik adegan dan Impor naskah. Jika naskah sudah ada, lanjutkan ke pemeriksaan Breakdown.',
  },
  {
    title: 'Masukkan naskah',
    screen: 'Papan',
    why: 'Setiap adegan membutuhkan satu lembar rincian. Pilih satu cara memasukkan adegan agar nomor yang sama tidak tercatat dua kali.',
    steps: [
      [
        'Ketik adegan',
        'Pilih saat membaca naskah cetak, PDF atau catatan. Isi Scene, tempat dalam cerita, sinopsis, halaman dan elemen. Jika nomor naskah 8.17A, isi Scene 17A dan Episode 8 di Detail produksi. PDF pindai perlu dibaca manual.',
      ],
      [
        'Impor naskah → Pilih berkas naskah',
        'Untuk banyak adegan sekaligus, pilih PDF, FDX, Fountain atau TXT hingga 8 MB. PDF teks dan FDX dapat membawa karakter yang terlihat sebagai cue dialog. PDF pindai dan karakter yang tidak berdialog perlu diperiksa manual.',
      ],
      [
        'Atau tempel judul adegan → Tinjau naskah',
        'Tempel satu judul per baris, misalnya “1 INT. KEDAI RATIH - PAGI”. Awalan INT, EXT, DALAM dan LUAR membantu pembaca teks mengenali adegan.',
      ],
      [
        'Pratinjau impor → Episode dan tujuan',
        'Centang hanya adegan yang diperlukan. Koreksi nomor ganda, INT/EXT, tempat dalam cerita, waktu cerita dan karakter. Nomor berformat 8.1 otomatis menjadi adegan 1 di Episode 8. Durasi dikosongkan; adegan tetap belum terjadwal sampai durasi diisi melalui Breakdown → Edit.',
      ],
      [
        'Tujuan → Cadangan atau Belum terjadwal',
        'Pada impor pertama, Belum terjadwal memasukkan adegan ke papan tanpa tanggal. Jika proyek sudah berisi adegan, pilihan awalnya Cadangan untuk menyisihkan adegan baru. Periksa tujuan, lalu klik Tambahkan.',
      ],
      [
        'Papan → Cadangan → Pindah',
        'Jika hasil impor belum terlihat, cek Cadangan, filter dan subpapan aktif dahulu. Pilih strip yang akan dikerjakan lalu pindahkan ke Belum terjadwal. Mengimpor ulang dapat menggandakan lembar.',
      ],
    ],
    check:
      'Jumlah dan nomor sesuai naskah. Adegan di cadangan sudah dipisahkan dari yang akan dijadwalkan.',
  },
  {
    title: 'Isi adegan dan detail produksi',
    screen: 'Papan',
    why: 'Data di formulir menjadi isi strip, acuan tim artistik, dan dasar perhitungan beban kerja. Contoh berikut mengikuti Nara dari halte ke kedai.',
    steps: [
      [
        'Ketik adegan atau Papan → + Adegan',
        'Gunakan Scene dari naskah, misalnya 1 atau 3A. Isi Tempat dalam cerita dengan Halte Glodok. Durasi dibiarkan kosong; isi lewat Breakdown → Edit sebelum menjadwalkan adegan.',
      ],
      [
        'Sinopsis',
        'Tuliskan tindakan utama, misalnya “Nara menunggu bus pertama”. Sinopsis membantu astrada membedakan dua adegan yang berada di tempat sama.',
      ],
      [
        'Breakdown → Edit → Durasi syuting',
        'Isi perkiraan lama syuting setelah meninjau adegan. Adegan belum bisa dijadwalkan sebelum durasi terisi. Persiapan awal, pindah set dan istirahat dihitung terpisah. Jika kru masuk pukul 06.00 dengan persiapan 30 menit, durasi 1 jam 30 menit menghasilkan jam syuting 06.30–08.00.',
      ],
      [
        'Halaman naskah → angka utuh dan pecahan',
        'Bagi halaman menjadi delapan bagian. Untuk dua setengah halaman pilih 2 dan 4/8. Durasi dan halaman adalah dua ukuran beban yang berbeda.',
      ],
      [
        'Elemen adegan → Kategori / divisi → Nama elemen',
        'Pilih Pemain dan ketik Nara, Bima. Tekan Enter atau +. Ganti ke Properti dan masukkan Payung merah. Pilih nama yang sudah ada agar tidak tercatat dua kali. Nama terakhir ikut tersimpan.',
      ],
      [
        'Detail produksi → Lokasi syuting',
        'Lokasi adalah alamat nyata, misalnya Ruko Glodok untuk set Kedai Ratih. Bila ada beberapa tim, gunakan Papan → Lainnya → Atur unit.',
      ],
      [
        'Detail produksi → Episode dan hari cerita',
        'Untuk serial, isi episode. Hari cerita menunjukkan kapan peristiwa terjadi di naskah. Gunakan untuk menjaga kostum dan kondisi properti meski hari syuting berubah.',
      ],
      [
        'Detail produksi → INT/EXT dan waktu cerita',
        'INT berarti di dalam, EXT di luar, INT/EXT melintasi keduanya. Isi pagi, siang, sore atau malam menurut cerita. Warna strip membantu melihat kebutuhan cahaya.',
      ],
      [
        'Hari syuting dan urutan cerita',
        'Pilih Hari baru lalu isi tanggal jika diminta, jam masuk kru dan persiapan. Pilih hari yang ada untuk menambah adegan di akhir hari tersebut. Belum terjadwal membiarkan jam kosong. Urutan cerita menentukan posisi di naskah.',
      ],
      [
        'Tambahkan adegan → Papan',
        'Periksa rentang Jam syuting lalu tambahkan. Petunjuk di atas adegan menawarkan tindakan sesuai jadwal. Jika kamu menutupnya, buka lagi lewat Alur adegan.',
      ],
      [
        'Tanya HongFilms → Pratinjau perubahan',
        'Sebagai pilihan saat memasukkan data, ketik “Tambah adegan 2 di Kedai Ratih, pagi, 45 menit, pemain Nara dan Bima”. Periksa usulan, lalu pilih Terapkan ke draf. Abaikan contoh ini jika adegan 2 sudah dicatat.',
      ],
    ],
    check:
      'Setiap nomor muncul sekali. Buka Breakdown lalu pilih nomor adegan untuk memeriksa rinciannya sebelum mengatur hari.',
  },
  {
    title: 'Periksa lembar Breakdown',
    screen: 'Breakdown',
    why: 'Breakdown menjawab apa yang terjadi dan apa yang harus disiapkan untuk satu adegan. Perubahan lembar ikut terbaca pada strip yang sama.',
    steps: [
      [
        'Breakdown → Cari di naskah → pilih adegan',
        'Cari nomor atau kata dari naskah. Pilih baris, daftar Pilih adegan di layar kecil, atau gunakan panah sebelumnya dan berikutnya. Pastikan nomor pada judul yang akan diedit benar.',
      ],
      [
        'Rincian adegan → Edit → Terapkan',
        'Perbaiki sinopsis, durasi, halaman dan kebutuhan. Klik tanda silang pada nama untuk melepasnya dari adegan ini saja. Buka Detail produksi untuk memperbaiki episode, lokasi dan waktu cerita.',
      ],
      [
        'Info layar & cahaya → Terapkan ke draf',
        'Isi rentang halaman sumber, misalnya 15–17, serta durasi hasil akhir dalam menit dan detik seperti 01:10. Untuk eksterior isi terbit dan terbenam setempat sebagai acuan cahaya. Data ini tidak mengubah jam syuting.',
      ],
      [
        'Salin atau Lainnya → Duplikat adegan',
        'Saat membuat lembar yang mirip, berikan nomor baru dan periksa ulang kebutuhan, durasi dan halaman. Salinan adalah pekerjaan tambahan sehingga total bisa bertambah.',
      ],
      [
        'Pecah → Terapkan pemecahan',
        'Bagi adegan menjadi tiga bagian. Periksa nomor, halaman dalam satuan 1/8, jam dan menit, set dan pemain tiap bagian. Nomor pertama mempertahankan acuan awal. Periksa jumlah seluruh bagian dan kebutuhan yang disalin.',
      ],
      [
        'Papan → Lainnya → Cari dan ganti',
        'Untuk perubahan massal, pilih Sinopsis, Lokasi atau Set. Isi teks asal dan pengganti. Cek jumlah kecocokan sebelum menerapkan. Untuk satu adegan, gunakan Edit. Untuk menghapusnya dari semua papan, buka Breakdown → Hapus adegan. Baca dampaknya sebelum menyetujui.',
      ],
    ],
    check:
      'Nomor, isi dan beban tiap lembar tepat. Tetap di Breakdown lalu baca naskah lagi untuk mendata semua kebutuhan.',
  },
  {
    title: 'Catat kebutuhan tiap adegan',
    screen: 'Breakdown',
    why: 'Pemain, figuran, alat, busana dan properti harus terhubung ke adegan yang memakainya agar muncul dalam rincian dan rekap produksi.',
    steps: [
      [
        'Tambah elemen → cari nama atau pemeran',
        'Saring kategori lalu buka nama yang sudah ada. Klik Tautkan ke nomor adegan aktif. Tanda centang berarti sudah terhubung. Pilih Lepas untuk mengeluarkannya dari adegan ini saja. Daftar adegan menunjukkan pemakaian lain untuk pengecekan.',
      ],
      [
        'Tambah elemen ke adegan → Tambah ke adegan',
        'Untuk barang baru isi nama dan kategori. Misalnya Kunci kuningan di Properti. Untuk karakter, isi nama pemeran jika sudah diketahui. Ulangi untuk kostum, kendaraan, alat khusus dan kebutuhan lain.',
      ],
      [
        'Jumlah & hitung harian → Tambah cepat',
        'Masukkan nama, kategori dan jumlah, misalnya 12 Pengunjung pada Figuran. Klik Simpan kebutuhan. Pilih nama lama bila tersedia supaya total dapat dibandingkan antaradegan.',
      ],
      [
        'Detail pemakaian elemen → pilih elemen',
        'Tandai apakah elemen dipakai pada adegan ini. Isi jumlah dan waktu persiapan yang relevan. Untuk sebuah kunci, pilih pemakai Nara atau Bersama. Isi divisi dan kondisi barang untuk menjaga kesinambungan.',
      ],
      [
        'Hitung dalam total harian → Simpan pemakaian',
        'Centang jika jumlah perlu masuk rekap hari itu. Bila figuran yang sama dipakai lagi, diskusikan dengan koordinator sebelum menghitung dua kali. Cek total dan puncak per elemen di laporan.',
      ],
      [
        'Ulangi pemeriksaan untuk setiap nomor',
        'Baca adegan dari awal sampai akhir. Cocokkan pemain yang diam, figuran, tata rias, kostum, kendaraan, efek dan kebutuhan khusus dengan departemennya. Gunakan panah untuk berpindah lembar.',
      ],
    ],
    check:
      'Klik adegan lain lalu kembali. Jumlah, karakter dan barang tetap terkait ke lembar yang benar. Buka Elemen untuk merapikan nama bersama.',
  },
  {
    title: 'Rapikan daftar Elemen',
    screen: 'Elemen',
    why: 'Di Breakdown kamu melihat kebutuhan satu adegan. Di Elemen kamu melihat satu kebutuhan di seluruh naskah dan dapat mencegah penghitungan ganda.',
    steps: [
      [
        'Elemen → Kategori → + Kategori',
        'Pilih kelompok seperti Pemain atau Properti. Tambahkan kategori hanya jika departemen yang diperlukan belum tersedia. Klik Kelola kategori untuk mengganti namanya atau menghapus kategori kosong. Kategori yang dipakai formulir wajib dipertahankan.',
      ],
      [
        '+ Elemen → Simpan',
        'Siapkan satu nama untuk dipakai berulang. Cari dulu nama karakter atau pemeran. Nama yang ada di daftar baru ikut dihitung setelah terhubung ke adegan.',
      ],
      [
        'Pilih nama → Edit',
        'Perbaiki nama, pemeran dan properti tambahan seperti ukuran kostum. Klik Tambah properti untuk baris baru, atau ikon tempat sampah di samping baris untuk melepasnya. Klik Simpan. Hapus elemen di panel utama akan menghapusnya dari semua adegan.',
      ],
      [
        'Tambahkan ke adegan aktif → Pemakaian di naskah',
        'Periksa nomor tujuan sebelum menautkan. Klik nomor di daftar pemakaian untuk memeriksa lembar yang memakai elemen tersebut.',
      ],
      [
        'Tautkan → Elemen pendamping → Tautkan ke adegan',
        'Jika satu kebutuhan selalu membawa kebutuhan lain, misalnya kendaraan dan pengemudi, pilih pasangan dan periksa adegan terkait. Gunakan Lepas tautan bila relasi tak diperlukan lagi.',
      ],
      [
        'Acuan → Pilih foto acuan',
        'Tambahkan foto untuk membantu tim mengenali bentuk atau kondisi barang. Hapus foto yang sudah tidak berlaku. Foto tersimpan dalam berkas proyek sehingga ukuran cadangan dapat bertambah.',
      ],
      [
        'Kelola ID → Kunci ID ini → Simpan ID',
        'ID adalah angka yang mewakili pemain atau barang di strip. Kunci nomor yang sudah dibagikan. Opsi penomoran ulang mengubah nomor yang tidak terkunci di kategori tersebut.',
      ],
      [
        'Gabungkan → pilih elemen yang dipertahankan',
        'Jika Nara dan NARA lama sebenarnya satu tokoh, buat cadangan dulu. Periksa pemakaian, tentukan nama tujuan lalu klik Gabungkan elemen. Periksa kembali jumlah dan ketersediaan.',
      ],
      [
        'Red Flag',
        'Gunakan untuk tanggal pemain atau barang berhalangan. Langkah pengisian dan pemeriksaan dampaknya dijelaskan setelah kalender dan hari syuting disusun.',
      ],
    ],
    check:
      'Satu orang atau barang memiliki satu identitas yang konsisten. Kembali ke Papan untuk menyusun urutan syuting.',
  },
  {
    title: 'Baca dan atur Papan',
    screen: 'Papan',
    why: 'Papan atau stripboard memisahkan urutan syuting dari urutan cerita. Setiap baris berwarna mewakili satu lembar Breakdown.',
    steps: [
      [
        'Papan → klik nomor atau baris',
        'Nomor tetap merujuk ke naskah. Baca set, sinopsis, ruang, waktu, ID pemain, halaman dan durasi. Pilih satu baris untuk melihat detailnya. Centang kotak di kiri jika perlu memilih beberapa.',
      ],
      [
        'Semua hari → Cari strip',
        'Saring hari lalu cari tempat dan nomor. Filter unit ada di Lainnya. Gunakan Reset pilihan & filter bila adegan tidak terlihat. Memfilter hanya mengubah daftar yang terlihat.',
      ],
      [
        'Tampilan → Panel',
        'Papan + breakdown memperlihatkan isi strip. Papan + kalender memperlihatkan tanggal. Dua papan mengikuti hari syuting di kiri. Pilih Urutan naskah untuk membaca cerita, atau pilih Cadangan dan alternatif untuk membandingkan. Papan penuh memberi ruang untuk banyak kolom.',
      ],
      [
        'Geser pembagi panel → Tampilan → Warna',
        'Geser pembagi sesuai kebutuhan. Pilih Warna lembut, Kontras atau Monokrom. Baca legenda ruang dan waktu. Pilih Strip satu baris untuk merapatkan daftar yang panjang.',
      ],
      [
        'Tampilan → Kolom strip → Tutup tampilan',
        'Centang informasi yang ingin dibaca, termasuk lokasi, durasi dan jam syuting. Perubahan langsung terlihat di papan. Di ponsel buka Panel untuk melihat rincian di bawah papan.',
      ],
      [
        'Lainnya atau klik kanan strip → Aksi strip',
        'Lainnya berisi tindakan yang belum tampil di bilah Papan. Klik kanan baris untuk menu lengkap. Periksa nomor adegan atau jumlah terpilih. Di ponsel gunakan ikon tiga titik di sebelah pencarian. Pilih Fungsi tombol untuk menemukan letak dan kegunaan setiap kontrol di layar.',
      ],
      [
        'Cari atau Ctrl/Cmd + K',
        'Cari perintah, nomor adegan atau istilah. Hasil adegan membuka Breakdown. Hasil bertanda Baca membuka petunjuk terkait. Gunakan panah lalu Enter untuk memilih hasil, Esc untuk kembali. Ikon tiga titik paling atas membuka Menu proyek untuk berkas dan penyimpanan.',
      ],
    ],
    check:
      'Strip yang dipilih sesuai lembar Breakdown. Bersihkan filter sebelum memeriksa jumlah keseluruhan, termasuk adegan di Cadangan.',
  },
  {
    title: 'Susun urutan dan jeda',
    screen: 'Papan',
    why: 'Rekam adegan di lokasi yang sama berdekatan agar perpindahan kru lebih sedikit. Urutan naskah tetap tersedia sebagai pembanding.',
    steps: [
      [
        'Pilih strip → Pindah → Sebelum adegan',
        'Misalnya untuk merekam adegan 2 lebih dulu, pilih 2 lalu pilih 1 sebagai tujuan. Tinjau dan terapkan. Jika sudah ada hari, pilih hari tujuan untuk meletakkan strip di akhir hari itu.',
      ],
      [
        'Centang beberapa strip → Pindah',
        'Pilih kelompok adegan yang ikut berpindah. Kotak di judul memilih strip yang terlihat. Periksa jumlah dan tujuan. Kamu juga dapat menyeret strip ke posisi yang tersedia lalu memeriksa pratinjau.',
      ],
      [
        'Pindah → Cadangan atau Belum terjadwal',
        'Cadangan menyimpan adegan di luar jadwal aktif. Belum terjadwal menaruh strip di bawah batas hari terakhir agar ikut pembagian berikutnya. Keduanya belum mempunyai tanggal.',
      ],
      [
        'Urutkan → Cakupan',
        'Pilih satu hari, semua hari syuting atau bagian yang belum terjadwal. Susun dari awal menghapus batas hari dan banner unit. Simpan alternatif sebelum menata ulang. Filter layar tidak membatasi cakupan ini.',
      ],
      [
        'Tambah aturan → Pilih arah urutan',
        'Pilih lokasi A–Z, lalu nomor adegan dari kecil ke besar untuk lokasi yang sama. Gunakan maksimal tiga aturan. Klik Tinjau jadwal lalu bandingkan hasil sebelum menerapkan.',
      ],
      [
        'Banner → Jadwal',
        'Sisipkan penanda sebelum adegan aktif. Isi Istirahat makan dan 30 menit. Periksa pratinjau +30 menit sebelum menerapkan. Jam adegan berikutnya di hari itu ikut bergeser.',
      ],
      [
        'Banner → Unit',
        'Gunakan untuk memberi judul blok dan membaca rekap strip di bawahnya. Klik banner untuk mengedit teks atau Hapus penanda bila sudah tidak digunakan. Periksa ulang total jam.',
      ],
    ],
    check:
      'Set, pemain dan jeda tersusun masuk akal. Sekarang pisahkan tim yang memang bekerja paralel dan simpan rencana pembanding.',
  },
  {
    title: 'Pisahkan unit dan alternatif',
    screen: 'Papan',
    why: 'Label unit, subpapan, dan alternatif menyelesaikan tiga masalah berbeda. Gunakan sesuai cara tim bekerja. Produksi satu tim bisa tetap memakai papan utama.',
    steps: [
      [
        'Pilih strip → Lainnya → Atur unit',
        'Isi Unit produksi lalu Terapkan ke draf untuk menandai tim pelaksana. Gunakan filter unit saat meninjau dan mencetak. Label unit saja tidak membuat kalender kedua.',
      ],
      [
        'Lainnya → Subpapan → Tambah subpapan → Buat subpapan',
        'Bila dua tim bekerja bersamaan, beri nama unit atau blok dan isi tanggal mulai. Subpapan mempunyai jadwal kerja sendiri. Klik Buka untuk beralih. Perhatikan penanda Aktif.',
      ],
      [
        'Lainnya → Subpapan → Tujuan → Jadwal tujuan',
        'Pilih satu atau beberapa strip di papan asal. Pilih subpapan tujuan, lalu hari yang ada, Belum terjadwal, atau tutup hari baru bersama strip yang menunggu. Klik Pindahkan ke tujuan dan cek dua kalender. Gunakan Kelola subpapan untuk mengganti nama atau menghapus subpapan yang sudah kosong.',
      ],
      [
        'Papan utama atau Menu proyek → Kelola papan',
        'Sebelum mencoba skenario hujan, simpan alternatif dengan nama jelas. Opsi Mulai kosong meletakkan semua adegan di cadangan alternatif. Gunakan Kelola alternatif untuk mengganti nama atau menghapus versi itu. Perubahan tersimpan otomatis.',
      ],
      [
        'Kelola papan → Bandingkan',
        'Dua papan dibuka dalam Urutan syuting. Pemilihan Urutan naskah bisa menunjukkan Hari 1 langsung ke Hari 6 karena dua adegan berurutan direkam pada tanggal berbeda. Pilih alternatif untuk membandingkan dua versi.',
      ],
      [
        'Kelola papan → Pakai → Tinjau jadwal',
        'Pakai memulihkan susunan yang dipilih. Periksa perubahan lalu Terapkan ke draf hanya jika kamu akan memakai rencana itu.',
      ],
    ],
    check:
      'Tim yang benar memegang strip yang benar. Pilih subpapan yang akan diberi kalender. Ulangi pemeriksaan tanggal untuk setiap subpapan.',
  },
  {
    title: 'Tentukan kalender kerja',
    screen: 'Kalender',
    why: 'Kalender menentukan tanggal yang boleh diisi syuting. Batas hari di Papan menentukan adegan mana yang mengisi tanggal tersebut.',
    steps: [
      [
        'Kalender → panah bulan → pilih tanggal',
        'Hanya tanggal pada bulan yang dipilih terlihat. Panah membuka tanggal 1 bulan tujuan. Gunakan Hari aktif untuk kembali ke tanggal acuan. Klik tanggal untuk membaca adegan, kegiatan dan hambatan di panel rincian.',
      ],
      [
        'Hari kerja → Mulai produksi',
        'Tetapkan tanggal awal yang disepakati. Jika tanggal itu libur, periksa hari kerja yang dipakai dalam pratinjau. Menggeser tanggal mulai dapat memindahkan beberapa hari sekaligus.',
      ],
      [
        'Libur setiap minggu',
        'Centang hari rutin tanpa syuting, misalnya Minggu. Sisakan sedikitnya satu hari kerja. Opsi Ikuti minggu kerja mengembalikan tanggal pilihan ke pola reguler.',
      ],
      [
        'Pilih tanggal → Hari kerja → pengecualian',
        'Pilih Kerja untuk membuka hari libur tertentu. Pilih Libur, Perjalanan atau Siaga untuk mencadangkan tanggal dari urutan hari syuting. Periksa akibatnya sebelum menyetujui.',
      ],
      [
        'Tinjau kalender → Terapkan ke draf',
        'Baca tanggal sebelum dan sesudah. Perhatikan jadwal pemain dan izin lokasi. Jika perubahan tidak tepat, batalkan dan koreksi pilihan kalender.',
      ],
    ],
    check:
      'Tanggal awal, pola kerja dan pengecualian benar. Kembali ke Papan. Kalender yang sudah diisi saja belum memasukkan adegan ke suatu hari.',
  },
  {
    title: 'Buat batas hari syuting',
    screen: 'Papan',
    why: 'Akhiri hari menandai adegan terakhir yang direkam hari itu. Semua adegan sejak batas sebelumnya sampai pilihanmu masuk satu hari syuting.',
    steps: [
      [
        'Papan → pilih adegan terakhir hari pertama',
        'Misalnya adegan 1 dan 2 akan direkam Selasa. Pastikan urutannya 1 lalu 2 dan pilih baris 2. Periksa juga waktu perpindahan lokasi dan istirahat.',
      ],
      [
        'Akhiri hari → Lihat perubahan hari',
        'Pilih Akhiri hari, atau buka Lainnya di ponsel. Jika diminta, isi tanggal syuting pertama. Periksa tanggal, jam dan adegan yang ikut berubah. Pratinjau tidak menerapkan perubahan. Klik Terapkan ke draf jika sudah benar. Judul Hari 1 muncul di atas kelompok adegan 1 dan 2.',
      ],
      [
        'Ulangi pada kelompok berikutnya',
        'Pilih strip terakhir hari kedua dan ulangi. Sisa adegan berada di Belum terjadwal. Bila satu adegan hendak menyusul hari yang sudah jadi, pilih Pindah lalu hari tujuan.',
      ],
      [
        'Lainnya → Bagi hari otomatis',
        'Pilihan untuk membagi banyak strip berdasarkan kapasitas. Pilih Waktu syuting dalam jam dan menit, Panjang naskah dalam satuan 1/8, atau Durasi layar dalam detik. Isi nilai yang sesuai, misalnya 6 jam 0 menit atau 32 perdelapan untuk empat halaman.',
      ],
      [
        'Susun ulang seluruh batas hari',
        'Biarkan kosong untuk membagi hanya bagian yang belum terjadwal. Centang jika memang ingin menyusun ulang hari pada subpapan aktif. Simpan alternatif lebih dulu. Klik Tinjau jadwal sebelum menerapkan.',
      ],
      [
        'Lihat perbandingan lengkap → Terapkan ke draf',
        'Bandingkan posisi dan jam tiap adegan, persiapan, perpindahan set dan waktu selesai. Target durasi adegan tidak menjamin kru pulang tepat pada batas tersebut. Klik Batal jika beban terlalu besar.',
      ],
      [
        'Hapus batas hari',
        'Jika dua kelompok perlu digabung, gunakan tombol minus di judul hari. Tinjau ulang tanggal berikutnya. Menghapus batas terakhir dapat mengembalikan sebagian strip ke Belum terjadwal.',
      ],
      [
        'Papan + kalender → pilih hari',
        'Pastikan adegan dan tanggal cocok di kedua panel. Gunakan Lihat kalender dari rincian adegan yang sudah dijadwalkan.',
      ],
    ],
    check:
      'Setiap adegan yang akan direkam ada di bawah judul hari yang sesuai. Hitung kembali yang belum terjadwal dan yang sengaja diparkir di Cadangan.',
  },
  {
    title: 'Masukkan agenda dan Red Flag',
    screen: 'Kalender',
    why: 'Kegiatan tambahan memakai waktu pemain. Batas ketersediaan menandai waktu ketika pemain atau barang tidak dapat dipakai. Kedua informasi ini perlu diperiksa terhadap hari syuting.',
    steps: [
      [
        'Kalender → tanggal → + Agenda',
        'Pilih Fitting untuk uji busana, Latihan, Perjalanan, Rapat atau Kegiatan lain. Tentukan tanggal, isi Sampai untuk beberapa hari, pilih warna dan kaitkan pemain atau kebutuhan yang terlibat.',
      ],
      [
        'Cari elemen terkait → Simpan agenda',
        'Cari kategori atau nama dan centang semua peserta. Periksa pilihan sebelum menyimpan. Catatan internal membantu tim memahami kegiatan. Kegiatan terkait dapat muncul di DOOD di luar hari syuting.',
      ],
      [
        'Elemen → pilih nama → Red Flag',
        'Untuk Bima yang berhalangan pada 12 Januari, pilih Bima. Atur awal dan akhir ketidaktersediaan. Gunakan tanggal yang sama untuk satu hari. Periksa nama dan simpan.',
      ],
      [
        'Kalender → Agenda → Batas ketersediaan',
        'Untuk beberapa elemen berhalangan bersamaan, gunakan jenis Batas ketersediaan · Red Flag. Pilih semua yang terdampak. Batas ini membantu mendeteksi bentrok saat adegan terkait dijadwalkan.',
      ],
      [
        'Filter elemen dan Filter kalender',
        'Pilih nama lalu Syuting, Agenda atau Kendala. Kembalikan ke Semua elemen dan Semua kegiatan untuk membaca keseluruhan bulan.',
      ],
      [
        'Rincian tanggal → Edit agenda atau Edit batas',
        'Klik pensil untuk mengubah tanggal, elemen atau catatan lalu Simpan perubahan. Untuk membatalkan kegiatan, klik Hapus agenda atau Hapus batas. Seluruh rentang ikut berubah. Gunakan Urungkan jika keliru.',
      ],
    ],
    check:
      'Nama dan tanggal sesuai konfirmasi. Kembali ke Papan untuk memeriksa apakah rencana syuting bertabrakan dengan batas yang baru dicatat.',
  },
  {
    title: 'Selesaikan bentrok dan revisi',
    screen: 'Papan',
    why: 'Satu perubahan dapat menggeser panggilan, hari kerja pemain lain dan kebutuhan lintas unit. Lacak penyebab sebelum mengubah jadwal.',
    steps: [
      [
        'Papan → jumlah kendala → pilih peringatan',
        'Baca nama, hari dan adegan yang terkait. Red Flag menyatakan batas. Bentrok muncul jika kebutuhan dijadwalkan pada tanggal yang terhalang. Periksa juga pemakaian pemain yang sama di dua subpapan.',
      ],
      [
        'Pilih adegan → Pindah → hari tujuan',
        'Pilih hari saat semua pemain tersedia. Untuk mengatur urutan syuting, pilih Sebelum adegan lalu tentukan adegan yang akan mengikutinya.',
      ],
      [
        'Tinjau jadwal → Lihat perbandingan lengkap',
        'Cek hari asal, hari tujuan dan jam adegan lain. Jika memindahkan pemain menciptakan kendala baru, batalkan dan uji pilihan lain. Jika aman, Terapkan ke draf.',
      ],
      [
        'Urungkan atau Ulangi',
        'Gunakan panah untuk membalik atau menerapkan kembali perubahan draf. Periksa angka kendala, agenda dan halaman Kalender setiap unit. Hasilnya tersimpan otomatis. Nol kendala hanya mencakup data yang sudah dimasukkan.',
      ],
      [
        'Jika naskah direvisi → Kelola papan dan Cadangkan proyek',
        'Simpan pembanding sebelum mengubah naskah. Cek nomor, halaman, perubahan lokasi dan adegan tambahan. Gunakan Edit untuk koreksi, Pecah untuk sisa pekerjaan, dan impor hanya untuk adegan baru.',
      ],
    ],
    check:
      'Semua kendala yang diketahui sudah diperiksa bersama penanggung jawab. Buka DOOD untuk mengecek dampak pada tiap orang.',
  },
  {
    title: 'Baca hari kerja di DOOD',
    screen: 'DOOD',
    why: 'Day Out of Days memperlihatkan kapan seseorang atau barang diperlukan dari awal sampai akhir produksi. Pakai tabel ini sebelum mengonfirmasi tanggal kepada pemain.',
    steps: [
      [
        'DOOD → pilih unit dan kategori',
        'Mulai dari Pemain. Baris mewakili nama dan kolom mewakili tanggal. Ganti kategori untuk memeriksa lokasi atau kebutuhan lain. Tabel kosong bisa berarti kategori belum terhubung ke adegan.',
      ],
      [
        'Tanggal di kiri atau Tanggal di atas',
        'Balik arah tabel untuk menyesuaikan lebar layar. Geser mendatar untuk tanggal lain. Pilih Urutan DOOD untuk mengurutkan daftar sesuai kebutuhan.',
      ],
      [
        'Klik kode kerja',
        'S berarti mulai, W kerja, F selesai. SW adalah hari kerja pertama, WF yang terakhir, SWF mulai dan selesai pada hari yang sama. Klik kode untuk memeriksa adegan yang menimbulkannya.',
      ],
      [
        'Baca kode kegiatan dan tanda X',
        'H berarti menunggu, D dilepas, P dipanggil kembali. FT berarti fitting, R latihan, TR perjalanan, M rapat, K kegiatan lain. X berarti tidak tersedia. Jika X bersamaan dengan kerja, periksa kembali di Papan.',
      ],
      [
        'Klik nama → Aturan kerja',
        'Centang Hitung hari tunggu jika hari di antara pekerjaan harus dicatat. Aktifkan Lepas dan panggil kembali bila sesuai kesepakatan. Isi Minimal jeda hari kerja, klik Simpan aturan lalu lihat perubahan jumlah hari.',
      ],
      [
        'Kode & urutan → Simpan pengaturan',
        'Bila tim menggunakan singkatan lain, atur kode yang berbeda untuk setiap status. Periksa legenda dan hasil cetak. Perubahan sebutan kode tidak mengubah hitungan hari kerja.',
      ],
      [
        'Periksa total',
        'Bandingkan jumlah kerja, hari tunggu dan kegiatan dengan persetujuan pemain. Jika tidak sesuai, kembali ke Papan atau Kalender.',
      ],
    ],
    check:
      'Hari kerja dan ketersediaan dapat dijelaskan per nama. Buka Laporan. Tentukan data yang diperlukan penerima sebelum memilih jenis dokumen.',
  },
  {
    title: 'Pilih laporan untuk kru',
    screen: 'Laporan',
    why: 'Laporan berasal dari draf aktif. Pilih dokumen sesuai pertanyaan penerima. Di komputer lihat daftar kiri, di ponsel buka pilihan Jenis laporan.',
    steps: [
      [
        '01 · Jadwal ringkas',
        'Untuk kru yang perlu tahu urutan dan jam kerja. Periksa hari, jam, nomor, set, ruang, waktu cerita, halaman dan estimasi syuting. Jadwal ringkas di Excel dan CSV memakai total menit agar mudah dijumlahkan. Gabungkan subpapan jika perlu satu jadwal lintas unit.',
      ],
      [
        '02 · Matriks adegan',
        'Untuk mengecek kehadiran pemain per adegan. Cocokkan baris nomor dengan kolom nama. Tanda pada perpotongan menunjukkan kebutuhan pemain. Perbaiki yang kurang di Breakdown.',
      ],
      [
        '03 · Urutan syuting',
        'Untuk astrada dan kepala departemen. Baca kisaran jam, lokasi dan kebutuhan tiap adegan dari awal sampai akhir hari. Filter kebutuhan untuk satu kategori bila diperlukan.',
      ],
      [
        '04 · Rincian adegan',
        'Untuk tim yang memerlukan sinopsis dan rincian per lembar. Periksa kebutuhan serta instruksi bersama. Centang Kelompokkan per hari untuk cetakan berdasarkan urutan kerja.',
      ],
      [
        '05 · Kalender produksi',
        'Untuk produksi yang memerlukan tanggal, jam mulai, jam selesai dan agenda. Cocokkan dengan izin lokasi dan jadwal kerja sebelum mengirim.',
      ],
    ],
    check:
      'Pilih laporan yang sesuai dengan penerima. Untuk pertanyaan jumlah pemain, pemakaian barang dan bentrok, gunakan jenis 06 sampai 12.',
  },
  {
    title: 'Pilih laporan pemain dan kebutuhan',
    screen: 'Laporan',
    why: 'Rekap membantu koordinator membandingkan hari kerja, kuantitas dan ketersediaan. Satu nama yang muncul tiga kali belum tentu berarti tiga orang berbeda.',
    steps: [
      [
        '06 · Hari kerja',
        'Pilih kategori, misalnya Pemain. Baca kode harian bersama legenda. Centang Sertakan ringkasan untuk menambahkan rekap jumlah hari pada hasil ekspor.',
      ],
      [
        '07 · Ringkasan kerja',
        'Pilih untuk membaca jumlah hari kerja, tunggu, perjalanan, fitting dan latihan per nama tanpa membaca seluruh matriks tanggal.',
      ],
      [
        '08 · Daftar elemen',
        'Inventaris nama, ID, hari syuting dan jumlah pemakaian dalam satu kategori. Cocokkan dengan daftar produksi dan cari nama ganda.',
      ],
      [
        '09 · Pemakaian elemen',
        'Telusuri di hari dan adegan mana setiap barang atau pemain dipakai. Kembali ke Pemakaian elemen di Breakdown jika jumlahnya keliru.',
      ],
      [
        '10 · Total per kategori',
        'Bandingkan nama unik, pemakaian, total harian dan jumlah puncak. Total mengikuti centang Hitung dalam total harian. Puncak membantu memperkirakan kebutuhan saat barang dapat dipakai kembali.',
      ],
      [
        '11 · Bentrok jadwal',
        'Lihat hari, jenis pemeriksaan dan tindakan yang diperlukan. Daftar kosong dapat berarti tidak ada bentrok terdeteksi pada periode pilihan. Cek rentang tanggal sebelum menyimpulkan.',
      ],
      [
        '12 · Ketersediaan',
        'Lihat elemen yang berhalangan, rentang tanggal dan adegan terdampak. Centang Hanya yang bentrok untuk menyaring batas yang benar-benar mengenai jadwal.',
      ],
    ],
    check:
      'Jenis laporan, unit, kategori dan periode sesuai. Jangan mengirim semua berkas jika penerima hanya memerlukan satu departemen.',
  },
  {
    title: 'Periksa dan ekspor berkas',
    screen: 'Laporan',
    why: 'Penyimpanan proyek mempertahankan data yang bisa diedit. Ekspor membuat salinan untuk penerima. Periksa isinya sebelum membagikan.',
    steps: [
      [
        'Mulai dan Sampai → unit dan kategori',
        'Kosongkan tanggal untuk seluruh periode atau tentukan rentang yang urut. Gunakan Reset tanggal untuk membuang batas. Cek unit, kategori, subpapan aktif dan pilihan tambahan untuk laporan yang dipilih.',
      ],
      [
        'Jika laporan kosong',
        'Periksa tanggal dan kategori. Untuk jadwal tanpa hari, buka Papan dan cek bagian Belum terjadwal. Buka Cadangan untuk adegan yang belum masuk papan. Jadwalkan adegan, terapkan perubahan lalu kembali ke Laporan.',
      ],
      [
        'Periksa pratinjau',
        'Cek judul, nomor draf, zona, jam, tanggal, nama, halaman dan total. Bandingkan adegan pertama serta terakhir dengan papan. Periksa isian bebas agar informasi internal tidak ikut dibagikan.',
      ],
      [
        'Unduh PDF',
        'Untuk dokumen yang siap dibaca, klik Unduh PDF langsung di Laporan. Periksa folder unduhan lalu buka berkasnya. Cek halaman terakhir dan judul kolom pada tabel lebar. Di browser, pilih Pratinjau cetak lalu Pengaturan cetak untuk membuka pilihan printer.',
      ],
      [
        'Excel',
        'Pilih jika penerima akan menyaring atau menghitung ulang. Buka hasil .xlsx dan periksa tab ringkasan jika disertakan. Mengedit berkas ini tidak mengubah proyek HongScript.',
      ],
      [
        'CSV',
        'Pilih untuk memindahkan tabel ke perangkat lunak lain. Periksa pemisah kolom, nomor adegan dan karakter Indonesia pada aplikasi tujuan.',
      ],
      [
        'Bagikan versi yang disetujui',
        'Beri nama berkas dengan judul, unit, tanggal dan nomor revisi. Jika masih bertanda draf, beri tahu penerima. Kirim melalui saluran yang disepakati tim dan tandai versi lama yang telah diganti.',
      ],
    ],
    check:
      'Berkas yang benar sudah dibuka dan dibaca. Simpan cadangan proyek sebelum menutup atau memulai revisi berikutnya.',
  },
  {
    title: 'Simpan, pulihkan dan lanjutkan',
    screen: 'Papan',
    why: 'PDF tidak memuat seluruh data kerja. Jaga salinan proyek yang bisa diedit agar revisi berikutnya tidak harus dimulai dari awal.',
    steps: [
      [
        'Periksa status penyimpanan otomatis',
        'Setiap perubahan yang diterapkan tersimpan otomatis. Tunggu status Tersimpan lokal. Jika gagal, pilih Coba lagi atau Unduh salinan. Salinan web tersimpan di penyimpanan browser saat ini. Berpindah profil, menghapus data browser atau berganti perangkat bisa memutus akses ke salinan lokal.',
      ],
      [
        'Menu proyek → Cadangkan proyek → Unduh cadangan JSON',
        'Simpan di tempat yang aksesnya terbatas. Cadangan membawa seluruh data termasuk foto dan catatan pribadi. Untuk kru yang hanya membaca jadwal, gunakan laporan yang sesuai.',
      ],
      [
        'Versi web dengan akun → Menu proyek → Ruang kerja',
        'Pada layanan daring yang terhubung, pilih akun yang tersedia, lalu simpan atau perbarui cadangan. Muat ulang untuk melihat daftar, Buka salinan untuk melanjutkan dan Keluar saat selesai. Di versi lokal, gunakan Cadangkan proyek untuk menyimpan berkas JSON.',
      ],
      [
        'Tutup proyek → Kembali ke beranda',
        'Kembali melalui daftar proyek di beranda. Pulihkan draf jika diperlukan. Untuk menyisihkan salinan lokal, pilih Pindahkan ke Sampah dan konfirmasi. Buka Sampah → Pulihkan proyek untuk mengembalikannya.',
      ],
      [
        'Ketika ada revisi',
        'Buka salinan yang benar, buat cadangan dan beri nama alternatif. Koreksi Breakdown, Elemen, Papan atau Kalender sesuai perubahan. Ulangi pemeriksaan kendala dan DOOD, ekspor ulang lalu beri tahu tim versi mana yang berlaku.',
      ],
      [
        'Panduan dan Tanya HongFilms',
        'Buka Fungsi tombol untuk melihat kegunaan dan letak tombol. Asisten memahami perintah lokal seperti “kapan syuting adegan 1?”, “ubah durasi adegan 1 jadi 1 jam 30 menit”, “pindahkan adegan 2 ke hari 1”, “cek bentrok” dan “unduh PDF hari kerja”. Periksa usulan sebelum menerapkannya.',
      ],
    ],
    check: 'Proyek dapat dibuka kembali, cadangan aman, dan tim menggunakan revisi yang sama.',
  },
];
export const featureCount = workflow.reduce((sum, c) => sum + c.steps.length, 0);

export function findInstructions(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return workflow.flatMap((c, i) =>
    c.steps.flatMap(([path, text], j) =>
      (c.title + ' ' + path + ' ' + text).toLowerCase().includes(term) ? [{ i, j, path }] : [],
    ),
  );
}
