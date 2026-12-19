# Referensi Pinterest untuk meja kerja astrada

19 Desember 2026 · [Hasil M0](hasil.md) · [Arah visual dan Dribbble](../breakdown-astrada.md#arah-visual-dan-referensi-chrome-cdp)

Astrada yang menerima revisi harus bisa menjawab tiga pertanyaan dari layar kerja. Scene mana yang sedang saya lihat? Apa yang ikut berubah? Apakah perubahan sudah tersimpan?

## Empat pola yang layak diuji

Saya meninjau pratinjau pin di Chrome pada pencarian jadwal produksi, kalender desktop dan riwayat dokumen. Kolom kedua mencatat bentuk yang terlihat. Dua kolom berikutnya berisi rancangan HongScript yang masih perlu diuji bersama astrada.

| Acuan visual | Yang terlihat | Penerapan di HongScript | Cara menguji |
|---|---|---|---|
| [Schedule page grouping options](https://id.pinterest.com/pin/118852877665588097/) | Label baris di kiri, rentang berwarna di kisi waktu yang sama | Pertahankan nomor scene dan set di kiri. Ganti pengelompokan dari episode ke hari tanpa mengubah urutan syuting. Saat membuka 29B, sejajarkan rias, blocking dan on set. | M1-05 dan M2-06. Pilih 29B, ubah kelompok lalu kembali. Periksa seleksi, filter dan urutan. Minta peserta menjelaskan selisih dua jam. |
| [Calendar UI for team scheduling](https://id.pinterest.com/pin/1151443829806553845/) | Kalender mingguan dengan kolom hari, label ringkas dan beberapa aksen | Pertahankan minggu 26 Oktober–1 November saat meninjau tanggal. Beri 30 Oktober label **Perjalanan**. Saat memilihnya, jelaskan benturan di dekat tanggal. | M3-01. Pilih tanggal lewat klik lalu ulangi lewat Tanya. Keduanya harus memperlihatkan kendala yang sama sebelum tombol terapkan tersedia. |
| [Document Comparison Online](https://id.pinterest.com/pin/1038853839015988675/) | Dua versi dokumen disandingkan dengan bagian berbeda disorot | Pakai baris **Bidang / Saat ini / Usulan** dengan angka rata sejajar dan tautan ke sumber. Tampilkan juga apa yang tetap, misalnya hari cerita. | M3-01 dan M6. Minta peserta menunjuk empat scene terdampak, lalu batalkan. Periksa data dan fokus keyboard kembali ke baris semula. |
| [Version History – Audit Log](https://id.pinterest.com/pin/569494315399008108/) | Urutan perubahan vertikal dengan penanda versi aktif | Setelah konfirmasi, beri baris yang berubah label **Diubah**. Riwayat memuat pengusul, pemberi persetujuan, waktu, versi, nilai lama dan baru. Sediakan **Lihat di jadwal** dan **Urungkan** untuk draf yang masih sesuai. | M3-03 dan M3-04. Tutup panel, cari ulang bidang yang berubah, buka versi lama dan periksa apakah arsip tetap utuh. |

## Urutan interaksi untuk kasus 29B

1. **Buka 29B.** Nomor dan set tetap terlihat saat pengguna menggulir. Di sebelah jam 16.00 tampilkan alasan “Rias perlu 3 jam. Waktu hingga blocking hanya 1 jam.”
2. **Tinjau usulan.** Klik tanggal atau ketik perintah yang sama di Tanya. Sorot tanggal asal dan tujuan. Tampilkan “30 Oktober dipakai untuk perjalanan” dari kalender lengkap. Sediakan pilihan kembali ke kalender. Data tersimpan masih memakai 28 Oktober.
3. **Periksa revisi yang valid.** Setelah pengguna memilih tanggal yang tersedia, tampilkan selisih per scene, panggilan pemain dan dokumen yang perlu dibuat ulang. Pisahkan perubahan manual dari hasil hitung ulang. Bila versi sumber berubah, perbarui pratinjau.
4. **Terapkan atau batal.** Setelah disetujui, pindahkan fokus ke perubahan pertama. Gunakan label teks dan sorotan menetap sampai pengguna selesai meninjau. Tidak diperlukan animasi kursor. Bila dibatalkan, pertahankan posisi dan seleksi.

**Arah visual.** Gunakan [ikon HongScript](../../assets/app-icon.png) di bilah aplikasi, satu gradasi merah tua pada kepala scene aktif, latar solid dan angka jam berlebar tetap. Warna strip produksi tetap dapat dikenali di Classic. Di Modern, kurangi garis dan pertahankan kepadatan data. Tampilkan arti status dalam teks agar tetap terbaca saat dicetak hitam putih.

**Ukuran uji.** Catat waktu sampai 29B ditemukan, salah pilih episode, bantuan, konflik yang terlewat dan kemampuan menyebut nilai lama serta nilai baru tanpa membuka chat. Perubahan diam-diam, hilangnya seleksi atau salah jam panggil harus diselidiki sebelum pilot. [Lembar observasi](observasi.md) memisahkan waktu kerja dari waktu tunggu.
