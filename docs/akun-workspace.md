# TEAM-01 · Akun dan ruang kerja HongScript

Di web Modern, pilih **Masuk** lalu **Masuk dengan Google**. Jika ada perubahan, simpan dahulu di perangkat. Google kembali ke halaman utama. Saat offline, proyek tetap tersedia di browser dan tombol akun dapat mencoba koneksi lagi.

## Proyek akun

- Pilih tombol akun di kanan atas. Periksa alamat email sebelum mencadangkan. Centang persetujuan untuk mengunggah seluruh proyek aktif termasuk foto dan catatan pribadi. Cadangan bersifat pribadi, terpisah dari lembar set yang dibagikan ke divisi.
- **Simpan** di sidebar menyimpan di perangkat. **Cadangkan ke akun** mengirim satu versi saat diminta. Perubahan berikutnya tidak otomatis diunggah.
- Pada perangkat lain, masuk dengan akun yang sama lalu pilih **Buka salinan**. Proyek mendapat penyimpanan lokal terpisah dan tetap merujuk ke ID proyek akun. Browser tidak mengganti proyek lama. Jika dua perangkat mengedit versi yang sama, unggahan kedua ditolak. Buka salinan terkini dan bandingkan sebelum mengunggah lagi.
- Untuk kru, tetapkan revisi di papan jadwal, perbarui cadangan, lalu buka **Lembar set dan akses tim**. Periksa pratinjau divisi dan undang email Google penerima. Setelah penerima menerima undangan di akun, pemilik harus menyetujuinya. Tidak ada email otomatis.
- Keluar mengakhiri sesi server. Salinan lokal tetap di profil browser. Gunakan profil terpisah pada komputer bersama.

## Operasi

Google OAuth memakai client Web khusus HongScript dengan redirect URI `https://script.hongfilms.com/api/auth/callback/google`. Pasang GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di berkas privat `~/.local/share/hongscript/secrets/oauth.env` pada host. Folder secrets di-mount hanya baca ke API. Pasangan variabel lingkungan tetap diprioritaskan untuk instalasi lama. Jangan mencampur dua sumber konfigurasi. Batasi akses ke pemilik, lalu buat ulang layanan API melalui Dokploy. Jangan masukkan nilai ke log, repo atau bundle. Apple belum diaktifkan.

Periksa /api/health serta /api/account tanpa sesi, lalu jalankan `bash scripts/check-field.sh` dengan database uji sementara. Uji pengguna kedua tanpa akses, penolakan revisi lama dan salinan tanpa persetujuan. Setelah deploy, periksa redirect Google dan login interaktif dengan akun yang diizinkan. Untuk rollback, rilis revert melalui dev dan pertahankan volume PostgreSQL.
