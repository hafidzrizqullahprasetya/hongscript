# HongScript

HongScript adalah aplikasi desktop untuk penjadwalan produksi film. Buka **Menu proyek** untuk membuat proyek, membuka jadwal JSON atau MMSJ, atau mengimpor CSV DaVinci Resolve. Aplikasi menampilkan proyek contoh saat pertama dibuka. Simpan proyek dengan Cmd+S.

## Breakdown dan ekspor

1. Di **Breakdown Naskah**, pilih **+ Scene Baru**. Isi nomor scene, set, waktu, lokasi, halaman naskah, estimasi, dan sinopsis. Tambahkan pemain serta kebutuhan tiap departemen.
2. Di **Menu proyek → Info produksi**, isi nomor produksi, draf dan tanggal naskah, serta nama penyusun breakdown.
3. Pilih **Ekspor breakdown…** untuk satu scene atau seluruh proyek. Pilih A4 atau Letter, orientasi tegak atau mendatar, dan margin 5–35 mm. Tentukan apakah kategori kosong dan catatan continuity ikut dicetak. Gunakan **Pratinjau** untuk memeriksa hasil sebelum menyimpan PDF.
4. Pilih **Rekap CSV…** untuk daftar semua scene dengan satu kolom per departemen. Panjang dinyatakan sebagai jumlah unit seperdelapan halaman. Misalnya, 10 berarti 1 2/8 halaman.

Setiap scene dimulai di halaman baru. Bila isi panjang, lembar lanjutan mengulang judul produksi dan nomor scene. Struktur lembar mengacu pada [contoh My First Job in Film](https://community.myfirstjobinfilm.com/paperwork/script-breakdown.pdf) dan [panduan StudioBinder](https://s.studiobinder.com/wp-content/uploads/2021/09/A-Filmmakers-Guide-to-Script-Breakdowns-E-Book-StudioBinder.pdf).

Pilihan kertas, orientasi, dan margin tersedia juga pada call sheet, papan jadwal, log DIT, dan laporan. Tabel pada dokumen tersebut diperkecil atau diperbesar secara proporsional. Margin tambahan dihitung dari tepi tata letak asli.

## Pengembangan

Gunakan Rust edisi 2024 dan Cargo. Jalankan dari direktori proyek.

```sh
cargo run --release --locked
cargo test --release --all-targets --locked
cargo run --release --locked -- --export-pdf target/contoh
```

Untuk membuka proyek dari Terminal, tambahkan lokasi berkas setelah `--`. Gunakan `HONGSCRIPT_DEMO=zona` saat mengekspor untuk menguji contoh Zona Merah.

## Paket Mac

```sh
./scripts/package-macos.sh --local
```

Hasilnya ada di `target/HongScript.app` dan `target/HongScript.dmg`. Paket lokal memakai tanda tangan ad hoc. Untuk distribusi, siapkan identitas Developer ID Application dan profil notarytool di Keychain, lalu jalankan `./scripts/package-macos.sh --notarize` dengan variabel `DEVELOPER_ID_APPLICATION` dan `NOTARY_PROFILE`. Lihat [panduan notarisasi Apple](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).
