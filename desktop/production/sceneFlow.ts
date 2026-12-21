// Each entry answers one production decision. Keep the paths usable without a project too.
export type Destination =
  | 'Edit scene'
  | 'Element Manager'
  | 'Informasi tambahan'
  | 'Pemakaian elemen'
  | 'Jumlah harian'
  | 'Elemen'
  | 'Kalender'
  | 'Papan'
  | 'DOOD'
  | 'Pindahkan strip'
  | 'Urutkan strip'
  | 'Tambah banner'
  | 'Subpapan'
  | 'Kelola papan'
  | 'Bagi hari otomatis'
  | 'Kendala jadwal'
  | 'Cadangkan proyek'
  | 'Laporan'
  | number;

type Stage = {
  id:
    | 'scene'
    | 'use'
    | 'identity'
    | 'calendar'
    | 'order'
    | 'days'
    | 'review'
    | 'counts'
    | 'dood'
    | 'reports'
    | 'save';
  title: string;
  scope: string;
  task: string;
  steps: [label: string, explanation: string, target?: Destination][];
  example: string;
  check: string;
};

export const sceneFlow = [
  {
    id: 'scene',
    title: 'Periksa isi adegan',
    scope: 'Breakdown · Tiap adegan',
    task: 'Cocokkan pemain dan kebutuhan dengan naskah.',
    steps: [
      [
        'Breakdown → Edit',
        'Baca ulang satu adegan. Periksa nomor, sinopsis, karakter yang hadir meski diam, panjang naskah dan durasi syuting. Periksa jam mulai dan selesai. Di Detail produksi, cocokkan lokasi syuting, ruang dan waktu cerita. Klik Terapkan bila ada koreksi.',
        'Edit scene',
      ],
      [
        'Tambah elemen',
        'Cari dulu nama karakter, figuran, busana, properti, efek atau alat. Pilih nama yang sudah ada → Tautkan ke nomor adegan. Jika belum ada, isi nama dan kategori → Tambah ke adegan. Nama yang sudah dicentang cukup diperiksa.',
        'Element Manager',
      ],
      [
        'Info layar & cahaya',
        'Isi bila diperlukan. Halaman naskah 15–17 menunjukkan letaknya. Panjang 2 4/8 halaman di Edit mengukur beban. Durasi hasil 01:30 berarti 90 detik film dan bisa dipakai untuk Bagi hari otomatis. Jam terbit dan terbenam menjadi acuan cahaya; keduanya tidak mengubah jam syuting.',
        'Informasi tambahan',
      ],
    ],
    example:
      'Di 29B, cek ELLA dan NING NAROK. Jika prostetik, mata putih, wire dan playback sudah tercantum, langsung periksa cara pemakaiannya.',
    check:
      'Pemain dan barang muncul di Kebutuhan produksi. Jam di Papan mengikuti durasi, urutan, persiapan, jeda dan perpindahan set. Pemain akan muncul pada hari kerjanya setelah adegan mendapat tanggal.',
  },
  {
    id: 'use',
    title: 'Rinci pemakaian',
    scope: 'Breakdown · Tiap kebutuhan',
    task: 'Tentukan siapa yang memakai barang dan berapa lama persiapannya.',
    steps: [
      [
        'Detail pemakaian elemen → Elemen bersama',
        'Pilih satu nama. Tanda • berarti sudah dipakai, + berarti tersedia untuk ditambahkan. Centang Gunakan rincian ini di adegan tersebut. Melepas centang lalu menyimpan akan mengeluarkan elemen dari adegan ini.',
        'Pemakaian elemen',
      ],
      [
        'Jumlah, Durasi, Pemakai, Divisi, Kondisi',
        'Isi rincian satu elemen. Pilih karakter jika persiapan khusus baginya, atau Bersama untuk kebutuhan umum. Tambahkan kondisi seperti “baju basah” agar tim menjaga kesinambungan. Jumlah dan centang hari tersinkron dengan daftar jumlah harian. Klik Simpan pemakaian sebelum berpindah elemen.',
      ],
      [
        'Jumlah & hitung harian',
        'Gunakan daftar ini untuk mengubah beberapa elemen sekaligus atau menambah nama baru. Jumlah dan centang harian tersinkron dengan Detail pemakaian elemen. Cek ulang setelah hari syuting terbentuk.',
        'Jumlah harian',
      ],
    ],
    example:
      'Di 29B, pilih prostetik mayit → jumlah 1 → 180 menit → NING NAROK → Makeup FX. Untuk blocking 17.00, rias harus mulai paling lambat 14.00. Durasi persiapan pada penampilan pertama membantu mengecek kecukupan waktu. Jam panggilan tidak otomatis maju.',
    check:
      'Buka kembali elemennya dan cek pemakai. Pakai panah Adegan berikutnya untuk mengulangi dua langkah awal pada setiap nomor. Perubahan tersimpan otomatis.',
  },
  {
    id: 'identity',
    title: 'Satukan nama elemen',
    scope: 'Elemen · Seluruh naskah',
    task: 'Pastikan satu orang atau barang memakai nama yang sama di semua adegan.',
    steps: [
      [
        'Elemen → pilih kategori dan nama',
        'Baca Pemakaian di naskah. “Ada di 29B” berarti sudah terhubung. “Tambahkan ke” memasukkan nama ke adegan aktif. Edit memperbaiki nama, pemeran dan properti untuk seluruh proyek.',
        'Elemen',
      ],
      [
        'Tautkan, Acuan, Kelola ID',
        'Tautkan menambahkan kebutuhan pendamping ke adegan yang memakai elemen utama, sekarang dan berikutnya. Pakai hanya jika selalu ikut. Acuan menyimpan foto. Kelola ID mengatur nomor di strip. Kunci ID yang sudah dibagikan sebelum menomori ulang.',
      ],
      [
        'Gabungkan atau lepas',
        'Gabungkan hanya jika dua entri benar-benar sama. Cadangkan proyek dahulu, pilih nama yang dipertahankan, lalu cek jumlah dan batas ketersediaan. Hapus elemen berlaku di seluruh proyek. Untuk satu adegan, gunakan Breakdown → Tambah elemen → Lepas dari nomor adegan.',
        'Element Manager',
      ],
      [
        'Red Flag',
        'Jika seorang pemain atau satu barang berhalangan, catat tanggal dan alasannya di nama tersebut. Papan memberi peringatan saat jadwal bertabrakan. Tanggal adegan tetap perlu kamu tentukan.',
      ],
    ],
    example:
      'ELLA adalah karakter dengan ID 1. Nadia Kirana adalah pemerannya. Simpan Nadia di kolom pemeran ELLA supaya jadwalnya terbaca dalam satu baris.',
    check:
      'Dari satu nama, kamu bisa menelusuri semua nomor yang memakainya. Jika barang hanya dipakai sesekali, tambahkan langsung ke adegan yang memerlukannya.',
  },
  {
    id: 'calendar',
    title: 'Tentukan hari kerja',
    scope: 'Kalender · Tiap subpapan',
    task: 'Tetapkan tanggal mulai, hari libur dan agenda yang sudah pasti.',
    steps: [
      [
        'Kalender → pilih tanggal → Hari kerja',
        'Mulai produksi menjadi acuan hari syuting pertama. Centang hari libur rutin. Pilihan di bawah tanggal yang diklik berlaku khusus tanggal itu. Ikuti minggu kerja memakai pola rutin, Kerja membuka hari libur, Libur, Perjalanan atau Siaga melewati tanggal itu.',
        'Kalender',
      ],
      [
        'Tinjau kalender → Terapkan ke draf',
        'Bandingkan tanggal lama dan baru. Batas hari di Papan mengisi tanggal kerja secara berurutan. Jika tanggal awal bergeser, cocokkan lagi agenda, izin lokasi dan ketersediaan yang punya tanggal sendiri.',
      ],
      [
        'Tanggal → + Agenda → Simpan agenda',
        'Pilih kegiatan dan warna, isi tanggal, lalu Sampai bila lebih dari sehari. Cari dan centang peserta di Elemen terkait. “0 dipilih” berarti agenda belum terhubung ke baris siapa pun di DOOD. Catatan internal dipakai tim untuk koordinasi.',
      ],
      [
        'Kapan memilih Red Flag?',
        'Pilih Batas ketersediaan · Red Flag untuk mencatat halangan satu atau beberapa elemen di seluruh proyek. Jenis Tidak tersedia mencatat agenda pada kalender aktif. Keduanya dapat menimbulkan bentrok. Fitting biasa hanya menandai kegiatan.',
      ],
    ],
    example:
      'Mulai Senin 26 Okt 2026, Sabtu dan Minggu libur. Jumat 30 Okt ditandai Perjalanan, jadi hari kelima jatuh pada Senin 2 Nov. Fitting ELLA pada 21 Okt tetap tercatat di tanggalnya.',
    check:
      'Pola minggu dan pengecualian sudah benar. Kalender yang kosong dari adegan masih wajar sebelum ada batas hari di Papan.',
  },
  {
    id: 'order',
    title: 'Urutkan strip',
    scope: 'Papan · Sebelum membagi hari',
    task: 'Kelompokkan lokasi, set dan waktu cerita agar perpindahan kru masuk akal.',
    steps: [
      [
        'Papan utama → Kelola papan',
        'Simpan alternatif bernama jelas sebelum mencoba susunan lain. Bandingkan menampilkan kedua susunan. Pakai membuka tinjauan untuk memulihkan urutan pilihan. Urutan di naskah tetap sama.',
        'Kelola papan',
      ],
      [
        'Urutkan → Cakupan → Tambah aturan',
        'Pilih Belum terjadwal untuk strip baru atau satu hari untuk merapikan hari itu. Mulai dari Lokasi naik, lalu Set dan Nomor adegan bila nilainya sama. Maksimal tiga aturan. Filter layar tidak mengecualikan strip. Susun dari awal menghapus batas hari dan banner unit serta memindahkan banner jadwal ke atas.',
        'Urutkan strip',
      ],
      [
        'Pindah → Sebelum adegan atau Hari',
        'Pilih adegan tujuan untuk menyisipkan tepat di atasnya. Klik nama hari untuk menaruh di akhir hari tersebut. Belum terjadwal menunggu pembagian berikutnya. Cadangan · Boneyard menyisihkan adegan. Kembalikan dengan Pindah bila jadi direkam.',
        'Pindahkan strip',
      ],
      [
        'Lainnya → Atur unit atau Subpapan',
        'Atur unit memberi label tim untuk penyaringan. Jika tim kedua menyusun jadwal sendiri, buat Subpapan lalu pilih Ke subpapan lain saat memindahkan strip. Cek kalender asal, tujuan dan pemakaian bersama.',
        'Subpapan',
      ],
    ],
    example:
      'Untuk merekam 29B tepat sebelum 29C, pilih 29B → Pindah → Sebelum adegan → 29C. Klik Hari 3 bila yang kamu inginkan adalah posisi paling akhir Hari 3.',
    check:
      'Cek strip yang belum terjadwal dan yang sengaja disisihkan sebelum membagi hari. Jika tombol tidak tampak, buka Lainnya (•••) di bilah Papan.',
  },
  {
    id: 'days',
    title: 'Beri tanggal syuting',
    scope: 'Papan · Per kelompok adegan',
    task: 'Tentukan adegan terakhir tiap hari atau bagi berdasarkan kapasitas.',
    steps: [
      [
        'Papan → pilih strip terakhir → Akhiri hari',
        'Untuk pembagian manual, pilih adegan terakhir yang sanggup direkam. Akhiri hari mengumpulkan semua strip sejak batas sebelumnya sampai pilihan itu. Lihat perubahan tanggal, jam dan adegan terdampak. Terapkan jika sudah benar, lalu ulangi untuk hari berikutnya. Judul hari ada di atas adegannya. Sisa strip masuk Belum terjadwal.',
        'Papan',
      ],
      [
        'Lainnya → Bagi hari otomatis',
        'Untuk banyak strip, pilih satu patokan. Misalnya 6 jam syuting, 32 perdelapan halaman atau durasi layar dalam detik. Lengkapi data patokan tiap adegan. Biarkan Susun ulang seluruh batas hari kosong untuk membagi sisa saja. Cek waktu istirahat dan perpindahan setelah pembagian.',
        'Bagi hari otomatis',
      ],
      [
        'Banner → Jadwal atau Unit',
        'Pilih strip setelah jeda. Isi teks wajib dan menit tambahan bila kru perlu waktu. Jadwal menggeser jam mulai strip itu dan sesudahnya. Durasi 0 hanya memberi penanda. Unit merangkum blok di bawahnya tanpa menambah menit. Klik banner untuk mengedit atau menghapusnya.',
        'Tambah banner',
      ],
    ],
    example:
      'Jika kru butuh jeda khusus sebelum 29B, isi “Pindah lokasi ke pasar” dan 30 menit. Cek apakah waktu itu sudah ada di Pindah set agar 30 menit yang sama tidak dihitung dua kali.',
    check:
      'Klik hari di Kalender. Nomor adegan harus sesuai Papan. Untuk menyusulkan satu adegan ke hari yang sudah ada, pakai Pindah → nama hari.',
  },
  {
    id: 'review',
    title: 'Tinjau perubahan',
    scope: 'Papan · Setiap revisi',
    task: 'Bandingkan hari asal dan tujuan sebelum menerapkan perubahan.',
    steps: [
      [
        'Tinjau jadwal → Lihat perbandingan lengkap',
        'Baca dari kiri (sekarang) ke kanan (usulan). Periksa tanggal, urutan, Mulai baru, jam selesai, pindah set, istirahat dan pemain terdampak. Perhatikan tanggal bila melewati tengah malam.',
        'Papan',
      ],
      [
        'Papan → jumlah kendala',
        '“Sudah ada” berarti bentrok juga ada sebelum usulan. Periksa juga kendala baru. Buka peringatannya untuk mencari nama dan tanggal. Jika pemain benar-benar berhalangan, pilih semua adegannya yang terdampak lalu Pindah ke hari yang sesuai.',
        'Kendala jadwal',
      ],
      [
        'Batal atau Terapkan ke draf',
        'Batalkan jika ada masalah. Ubah tanggal batas di Kalender hanya setelah mendapat konfirmasi baru. Bila jadwal sudah masuk akal, terapkan, periksa kedua hari lagi dan tunggu status Tersimpan lokal. Urungkan tersedia untuk mengoreksi draf.',
        'Kalender',
      ],
    ],
    example:
      'Saat Akhiri hari dipilih setelah 29B, Hari 3 yang tadinya selesai Kamis 01.00 menjadi Rabu 19.00. Cek istirahat yang turun dari 60 ke 0 menit. Hari 4 tetap bentrok untuk ADI. Adegan 4 pindah ke Hari 5, tetapi 29C yang masuk ke Hari 4 juga memerlukan ADI.',
    check:
      'Cek tiap subpapan. Angka nol hanya mencakup kendala yang sudah dicatat. Konfirmasi ulang dengan pemilik lokasi dan koordinator pemain.',
  },
  {
    id: 'counts',
    title: 'Cek jumlah harian',
    scope: 'Breakdown → Laporan · Setelah pindah hari',
    task: 'Bedakan berapa kali elemen muncul dan berapa unit yang harus disiapkan.',
    steps: [
      [
        'Laporan → Pemakaian elemen',
        'Pilih kategori dan cari nama yang sama di beberapa adegan pada tanggal yang sama. Tanyakan kepada divisi apakah ini barang yang bisa dipakai ulang atau kebutuhan tambahan.',
        8,
      ],
      [
        'Breakdown → Jumlah & hitung harian',
        'Biarkan jumlah yang benar di tiap adegan. Jika barang yang sama dipakai ulang, matikan centang di pemakaian berikutnya yang sudah terhitung. Klik Simpan kebutuhan. Barang tetap ada di adegan. Jika pindah hari, periksa centang di kedua hari.',
        'Jumlah harian',
      ],
      [
        'Laporan → Total per kategori',
        'Bandingkan elemen unik, jumlah pemakaian, total harian dari baris yang dicentang dan jumlah puncak. Puncak menjumlahkan jumlah terbesar per elemen, termasuk baris yang tidak dicentang.',
        9,
      ],
    ],
    example:
      'ELLA muncul di 29A, 29B dan 29C pada Hari 3. Ketiganya perlu ELLA. Jika koordinator menghitung orang unik, pertahankan centang harian di satu adegan saja. Bila 29C pindah hari, periksa apakah ELLA sudah dihitung pada hari tujuan.',
    check:
      'Untuk barang habis pakai, hitung setiap kebutuhan baru. Konfirmasikan total kepada divisi sebelum memesan.',
  },
  {
    id: 'dood',
    title: 'Baca DOOD',
    scope: 'Hari kerja · Per pemain atau barang',
    task: 'Baca satu nama dari kiri ke kanan dan telusuri hari yang bertabrakan.',
    steps: [
      [
        'DOOD → Semua unit → Pemain',
        'Baca tanggal dan H1, H2 untuk hari syuting. Kolom Agenda bisa muncul di luar syuting. Klik kode kerja untuk membuka adegan terkait di Papan. Tanggal di kiri membalik arah tabel. Ganti kategori untuk memeriksa barang.',
        'DOOD',
      ],
      [
        'Mulai, kerja, selesai',
        'Kode bawaan S berarti mulai, W kerja dan F selesai. SW hari pertama, W hari di tengah, WF hari terakhir, SWF hanya satu hari. H menunggu, D dilepas dan P dipanggil kembali. SWD berarti mulai, bekerja lalu dilepas. PW berarti kembali bekerja. Klik nama untuk mengatur hari tunggu dan jeda sesuai kesepakatan.',
      ],
      [
        'Agenda dan bentrok',
        'FT fitting, R latihan, TR perjalanan, M rapat, K kegiatan lain dan X tidak tersedia. Bila ada W bersama X, klik kode, cek semua adegan orang itu pada tanggal tersebut dan bandingkan dengan Kalender. Perbaiki sumbernya, lalu buka DOOD lagi.',
        'Kendala jadwal',
      ],
      [
        'Kode & urutan → Simpan pengaturan',
        'Pilih urutan utama di tabel. Urutan 2–4 hanya memecah nilai yang sama. Pilih Lewati bila tidak perlu. Kode proyek mengganti singkatan yang dibaca kru. Jadwal dan ketersediaan tetap mengikuti Papan dan Kalender.',
      ],
    ],
    example:
      'ELLA menjalani FT 21 Okt, R 22 Okt, TR 25 Okt dan SW 26 Okt. Pada 29 Okt, ADI memiliki W · X. Di draf awal, klik W · X untuk menemukan adegan 4. Jika ia tetap berhalangan, pindahkan ke hari saat seluruh pemain tersedia. Mengganti huruf X tidak menyelesaikan bentrok.',
    check:
      'Cocokkan jumlah kerja dan tunggu dengan koordinator. Jika baris kosong, cek unit, kategori, tautan ke adegan dan tanggalnya.',
  },
  {
    id: 'reports',
    title: 'Pilih laporan kru',
    scope: 'Laporan · Sesuai penerima',
    task: 'Pilih dokumen berdasarkan pertanyaan penerima dan periksa sumber datanya.',
    steps: [
      [
        '01–05 · Apa yang direkam dan kapan?',
        'Jadwal ringkas untuk jam dan urutan, Matriks adegan untuk pemain per nomor, Urutan syuting untuk kebutuhan per strip, Rincian adegan untuk sinopsis dan detail, Kalender produksi untuk tanggal dan agenda.',
        0,
      ],
      [
        '06–07 · Kapan pemain bekerja?',
        'Hari kerja menampilkan DOOD dan legenda. Ringkasan kerja merangkum jumlah hari kerja, tunggu dan kegiatan tiap nama. Perbaiki tanggal di Papan atau Kalender dan aturan di DOOD.',
        5,
      ],
      [
        '08–10 · Apa yang harus disiapkan?',
        'Daftar elemen untuk nama dan ID, Pemakaian elemen untuk melacak adegan, Total per kategori untuk kebutuhan harian. Koreksi identitas di Elemen dan jumlah di Breakdown.',
        9,
      ],
      [
        '11–12 · Masih ada bentrok?',
        'Bentrok jadwal menampilkan masalah pada hari kerja. Ketersediaan menampilkan batas Red Flag dan adegan terdampak. Gunakan Hanya yang bentrok untuk memeriksa batas yang mengenai jadwal.',
        10,
      ],
    ],
    example:
      'Koordinator pemain memeriksa Hari kerja ADI. Makeup FX memerlukan rincian 29B. Astrada memeriksa urutan syuting dan jam selesai. Pilih laporan yang relevan untuk masing-masing.',
    check:
      'Periksa subpapan, unit, kategori, Mulai dan Sampai. Bila kosong, reset tanggal dan cek apakah adegan masih Belum terjadwal atau di Cadangan.',
  },
  {
    id: 'save',
    title: 'Cek salinan dan ekspor',
    scope: 'Proyek · Setiap versi',
    task: 'Periksa salinan lokal dan periksa berkas yang akan dibagikan.',
    steps: [
      [
        'Periksa status Tersimpan lokal',
        'Setiap perubahan yang diterapkan tersimpan otomatis di perangkat. Jika gagal, pilih Coba lagi atau Unduh salinan sebelum keluar. Sebelum membagikan, cocokkan judul, versi draf, zona waktu, tanggal, adegan pertama dan terakhir, serta pastikan isian bebas aman dibaca penerima.',
      ],
      [
        'Laporan → Unduh PDF, Excel atau CSV',
        'Unduh PDF untuk dibaca, Excel untuk disaring atau CSV untuk dipindahkan ke aplikasi lain. Buka berkasnya dan cek halaman terakhir. Perubahan pada berkas ekspor tidak kembali ke HongScript.',
        'Laporan',
      ],
      [
        'Menu proyek → Cadangkan proyek',
        'Unduh cadangan JSON agar proyek bisa dipulihkan lewat Buka proyek → Buka cadangan. Simpan dengan akses terbatas karena foto dan catatan pribadi ikut tersimpan.',
        'Cadangkan proyek',
      ],
    ],
    example:
      'Jika 29B berubah hari setelah laporan keluar, simpan pembanding, revisi Papan, periksa jadwal kedua hari, hitung ulang kebutuhan, tinjau DOOD lalu ekspor versi pengganti.',
    check:
      'Sebutkan versi yang masih draf kepada penerima. Setelah revisi, beri tahu tim berkas mana yang menggantikan versi lama.',
  },
] satisfies Stage[];
export type StageId = (typeof sceneFlow)[number]['id'];
