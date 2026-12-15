# HongScript

HongScript adalah aplikasi desktop untuk menulis skenario dalam bahasa Indonesia atau Inggris. Aplikasi ini dibuat dengan Rust dan egui melalui eframe.

- Buka dan simpan naskah Final Draft (`.fdx`), Fountain, dan teks biasa.
- Susun adegan, karakter, dan dialog dengan format skenario.
- Ekspor naskah ke PDF.

## Menjalankan aplikasi

Pasang Rust stable yang mendukung edisi 2024 beserta Cargo. Dari direktori proyek, jalankan perintah berikut.

```sh
cargo run --locked
```

Untuk langsung membuka naskah, berikan lokasi berkas sebagai argumen.

```sh
cargo run --locked -- "Naskah Saya.fdx"
```

## Pengujian

```sh
cargo test --locked
```

Sebagian pengujian kompatibilitas FDX memerlukan berkas contoh lokal yang tidak disertakan dalam repo. Lihat [aturan format dan tata letak](MECHANICS.md) untuk detail implementasi dan batasan aplikasi.

## Font

Font Cousine di `assets/fonts/` disertakan dengan [SIL Open Font License 1.1](assets/fonts/OFL.txt).
