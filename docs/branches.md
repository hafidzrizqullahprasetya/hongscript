# Alur Branch

Repo ini memakai dua branch utama (keduanya diproteksi dari penghapusan dan force-push):

| Branch | Peran |
| --- | --- |
| `main` | Produksi (auto-deploy Dokploy) |
| `dev` | Integrasi & pengembangan |

## Kerja sehari-hari

- Mulai branch kerja dari `origin/dev`.
- Nama dan cakupan branch **bebas** — boleh satu branch besar untuk banyak fitur/perbaikan sekaligus (misalnya `rombak-fitur`, `v2`, `feat/rombak`, dll.).
- Arahkan PR ke `dev`. Setelah di-merge, branch kerja otomatis terhapus di GitHub.

```sh
git fetch origin
git switch -c <nama-branch> origin/dev
# kerja & commit
git push -u origin <nama-branch>
gh pr create --base dev
```

## Rilis ke produksi

Buka PR dari `dev` ke `main` dengan **merge commit** agar riwayat tetap sinkron dan `dev` tetap ada. Hindari force-push ke `dev` maupun `main`.
