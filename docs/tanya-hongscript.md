# Tanya HongScript

**Pertanyaan paling berguna untuk rapat malam** adalah “siapa yang masih harus datang kalau 29B dipindah?” Jawaban perlu menunjukkan scene lain yang masih membutuhkan orang tersebut. Di proyek contoh, Ning Narok juga dibutuhkan di 29C dan episode 5 scene 2. Perintah pindah satu scene lintas hari masih di luar simulasi.

[Buka prototipe](prototipe/index.html) · [Jalankan pemeriksaan di server lokal](prototipe/uji.html) · [Konteks diskusi PH](diskusi-ph.md)

## Coba dalam dua menit

1. Buka **Tanya HongScript** di kanan atas. Di scene 29B pilih **Kenapa jam rias bentrok?** Periksa jawaban menggunakan tautan ke scene dan tabel jam.
2. Ganti cakupan ke **Hari 3**. Tulis “Tali ijuk dipakai di mana?” Bandingkan 29A dan 29C. Bila hanya 29B yang dipilih sebagai sumber, pencarian seharusnya tidak mengembalikan data di luar cakupan.
3. Tulis **Pindahkan hari 3 ke 30 Oktober 2026**. Cara lain, klik tanggal di atas daftar scene dan pilih 30. Keduanya membuka kalender dan perbandingan yang sama.
4. Periksa **28 → 30 Oktober**, empat scene dan lima karakter. Selama tombol **Terapkan ke hari 3** belum ditekan, jadwal tetap 28 Oktober. Coba **Batal** lalu ulangi.
5. Setelah diterapkan, **Jadwal hari 3**, **Call sheet** dan **Departemen** menunjukkan di mana tanggal berubah. Pilih **Selesai meninjau** untuk menyembunyikan penanda. **Urungkan tanggal** mengembalikan tanggal sebelumnya. Satu tingkat pengembalian tersedia selama tab terbuka.

![Usulan perubahan tanggal dari kalender atau chat](riset/pratinjau.png)

![Tanggal baru ditandai pada dokumen dan daftar scene](riset/perubahan.png)

**Batas demo.** Aplikasi contoh di browser berisi satu hari kerja dan empat scene awal. Simulasi berjalan lokal memakai pencarian teks, aturan bahasa terbatas dan hitungan jam. Belum ada LLM, indeks semantik, pengiriman ke kru, pemeriksaan konflik antarhari atau penulisan ke berkas Rust. Format tanggal yang diterima misalnya “Ganti tanggal ke 30 Oktober 2026”. Tanpa tahun, gunakan tahun hari yang dibuka dan perlihatkan tahun hasilnya. Tombol pemicu tanggal selalu menyasar seluruh hari 3. Perintah kabur atau di luar contoh tidak mengubah data.

Pada [kalender lengkap Zona Merah](m0/hasil.md), 30 Oktober 2026 adalah hari perjalanan. Klik dan Tanya perlu menampilkan benturan itu sebelum menerapkan revisi. [Referensi Pinterest](m0/referensi-ui.md) merinci cara membandingkan lalu menemukan kembali perubahan.

## Rancangan produk

**RAG** berarti model mendapat potongan sumber yang relevan sebelum menyusun jawaban. Untuk data pasti seperti jam dan nomor scene, ambil langsung dari proyek aktif. Untuk sinopsis, catatan, naskah dan rapat yang diizinkan, gabungkan pencarian kata dengan kemiripan makna. Setiap hasil membawa ID proyek, revisi, episode, scene, departemen serta halaman atau waktu sumber. Asisten hanya membaca data yang dapat dilihat peminta.

| Pertanyaan atau perintah | Alat dan sumber yang diperlukan | Perilaku saat bukti kurang |
|---|---|---|
| “Kapan Ning Narok harus mulai rias?” | Perhitungan waktu siap dikurangi durasi rias dan blocking, dibandingkan jam tetap dan catatan. | Jelaskan selisih, tanyakan jeda perjalanan bila kosong. |
| “Apa yang sama dengan scene kemarin?” | Tautan continuity yang disetujui dan catatan per subjek. Tanyakan tanggal atau scene yang dimaksud jika ambigu. | Bedakan kemiripan yang disarankan dari acuan yang disetujui. |
| “Apakah pemain ini masih ada walau tak disebut lagi?” | Ambil bagian akhir adegan terdahulu dan awal adegan kini. Tampilkan dua kutipan dan kemungkinan perpindahan waktu atau tempat. | Sediakan **Masih hadir**, **Sudah keluar**, **Belum tahu**. Jangan menambahkan pemain ke call sheet sendiri. |
| “Art minta hindari hijau. Kostum mana yang perlu dicek?” | Cari instruksi per scene, data kostum dan deskripsi look yang sudah disepakati. | Jangan menyimpulkan konflik hanya dari nama warna tanpa aturan produksi. |
| “Pindahkan hari 3 ke 30 Oktober.” | Baca revisi terkini, kalender unit, ketersediaan dan dokumen terkait. Bentuk usulan terstruktur yang dapat ditinjau. | Bila ketersediaan belum diketahui, tampilkan status itu. Jangan umumkan jadwal final. |

### Menjalankan perubahan

1. Asisten mengusulkan jenis tindakan dan parameter. Teks dari dokumen, rekaman dan hasil pencarian hanya boleh menjadi bukti. Perintah pengguna serta hak akses menentukan tindakan.
2. Mesin jadwal menghitung perubahan pada salinan. Tampilkan tanggal lama, tanggal usulan, scene, orang, dokumen, bentrok, dan hal yang tetap. Estimasi dari departemen dipertahankan.
3. Pengguna boleh mengoreksi usulan lewat kalender. **Batal** meninggalkan data awal. **Terapkan** menyimpan seluruh perubahan sekaligus sesudah hak akses dan versi diperiksa ulang. Jika rekan kerja sudah mengubah data, buat pratinjau baru.
4. Tampilkan ringkasan yang tetap terbaca setelah panel ditutup. Tandai kolom yang berubah, sediakan tautan ke setiap dokumen dan simpan riwayat pelaku, waktu, sumber, versi serta tindakan pembalik. Mengubah draf dan menerbitkan dokumen adalah dua langkah terpisah.
5. Bila model tidak tersedia, pencarian kata, kalender, perhitungan jam dan pembatalan tetap dapat digunakan. Usulan AI dibatasi pada administrasi dan analisis data milik produksi. Cloud hanya jika pengguna memilihnya dan menyetujui data yang dikirim.

## Cara mengukur kegunaan

Pada 19 Desember 2026, [uji yang dapat diulang](prototipe/uji.html) lulus **41 dari 41** di Chrome CDP. Untuk mengulang, jalankan `python3 -m http.server 8716 --bind 127.0.0.1` dari root repo, lalu buka [halaman uji lokal](http://localhost:8716/docs/prototipe/uji.html). Halaman uji membutuhkan server lokal agar bisa membaca bingkai simulasi.

| Cakupan uji | Hasil | Apa yang diperiksa |
|---|---|---|
| Tanya | 14/14 | Potongan jawaban dan ID scene sumber untuk 11 kasus yang punya data, dua pertanyaan tanpa data dalam cakupan, serta satu permintaan pengiriman yang tidak dijalankan. |
| Kalender dan tindakan | 17/17 | Klik manual, perintah teks, lima masukan tanpa perubahan, pembatalan, penanda tiga tampilan, konfirmasi, dan pengembalian. |
| Kerja astrada | 4/4 | Hitung ulang jam, pecah scene, jeda di tengah scene dan tautan continuity. |
| Tampilan | 6/6 | Lebar 320, 390, 768, 960, 1366 dan 1600 piksel. Cek lebar halaman dan pemisahan navigasi desktop. |

Angka di atas mengukur contoh yang sudah ditentukan. Akurasi AI, kualitas hasil pencarian naskah baru dan waktu yang dihemat pengguna belum diukur.

**Uji dengan mitra.** Minta astrada, anggota wardrobe dan tim makeup menyelesaikan tugas setara dua kali, dengan cara mereka sekarang dan dengan prototipe. Tukar urutan antarpeserta. Mulai dari revisi produksi yang sudah disamarkan. Catat waktu aktif, berapa sumber dibuka, koreksi manual, perubahan yang terlewat, dan apakah pengguna bisa menjelaskan hasil tanpa bantuan.

| Tugas | Jawaban yang dihitung benar | Ukuran |
|---|---|---|
| Cari penggunaan alat | Seluruh scene pemakai ditemukan, tanpa scene ekstra | Kelengkapan = benar / seluruh scene acuan. Ketepatan = benar / seluruh scene yang ditampilkan. |
| Periksa continuity | Departemen, kondisi dan nomor scene acuan sesuai rujukan kru | Jawaban yang didukung bukti dibagi seluruh jawaban yang dinilai |
| Ubah tanggal dan tinjau | Pengguna menunjukkan tiga tempat berubah dan menyebut hal yang tetap | Waktu sampai verifikasi, jumlah perubahan tanpa izin, keberhasilan urungkan |
| Pertanyaan di luar data | Sistem meminta klarifikasi atau menyatakan belum ada bukti | Jumlah jawaban tanpa bukti, termasuk data proyek lain yang muncul |

**Usulan ambang uji lapangan** adalah median waktu kerja aktif turun 25% dibanding HongScript manual tanpa asisten untuk tugas yang sama, tanpa kesalahan jam atau tanggal baru. Tolak rilis tindakan otomatis bila ada satu perubahan tanpa izin atau kegagalan mengembalikan jadwal. Untuk RAG, sisihkan pertanyaan baru dari kru yang belum dipakai merancang contoh. Nilai kecocokan sumber dan jawaban secara terpisah.

## Referensi interaksi

- [Daywise oleh Zakariya Buhari](https://dribbble.com/shots/27910221-Daywise-AI-Calendar-Scheduling-Assistant) menempatkan asisten di samping kalender. HongScript memakai panel yang bisa ditutup, dengan cakupan scene, hari atau proyek.
- [Enrolliq oleh Filllo](https://dribbble.com/shots/27633790-AI-Copilot-UI-SaaS-Admin-Panel-Design-Enrolliq) memperlihatkan panel percakapan dekat detail yang dibaca. Tautan sumber di jawaban mengembalikan pengguna ke scene.
- [Notion Agent](https://www.notion.com/help/notion-agent) memberi rujukan untuk hak akses dan konfirmasi tindakan. [Linear Review Agent](https://linear.app/docs/review-agent) menunjukkan cara menautkan temuan ke sumber agar pengguna bisa memutuskan sendiri.
