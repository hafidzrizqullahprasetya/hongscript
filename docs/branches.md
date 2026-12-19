# Alur pengembangan dan rilis

| Branch | Peran | Tujuan pull request |
| --- | --- | --- |
| `feat/<fitur>` | Satu fitur | `dev` |
| `fix/<bug>` | Satu perbaikan | `dev` |
| `docs/<topik>` | Dokumentasi | `dev` |
| `chore/<tugas>` | Infrastruktur atau tooling | `dev` |
| `dev` | Integrasi dan pengujian | `main` |
| `main` | Produksi | — |

Gunakan nama ruang lingkup dengan huruf kecil, angka dan tanda hubung. Cantumkan penanggung jawab di assignee PR. Satu branch dapat dikerjakan beberapa orang. Jangan membuat branch atas nama orang.

## Memulai fitur

```sh
git fetch origin
git switch -c feat/contoh-fitur origin/dev
# Setelah implementasi, pengujian dan pembaruan docs
git push -u origin feat/contoh-fitur
gh pr create --base dev --head feat/contoh-fitur
```

Jika branch fitur sudah ada, gunakan `git switch --track origin/feat/contoh-fitur` saat pertama kali membukanya. Sinkronkan dengan `origin/dev` sebelum mulai. Gunakan Conventional Commits bahasa Indonesia tanpa atribusi AI.

## Merilis

Setelah integrasi lolos uji, buka PR dari `dev` ke `main` di repo yang sama. Gunakan merge commit agar kedua branch mempertahankan riwayat bersama. Jangan hapus `dev`. Hindari push langsung ke `main` dan `dev`. Jangan force-push ke `main`.

Workflow Alur branch memeriksa nama branch dan tujuan PR. Pemeriksaan ini tidak memblokir push langsung tanpa aturan perlindungan GitHub. Deploy produksi hanya dari `main` setelah konfigurasi layanan disetujui pemilik.
