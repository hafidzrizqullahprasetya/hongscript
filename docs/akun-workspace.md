# TEAM-01 · Akun dan ruang kerja HongScript

Di web Modern, pilih **Masuk** lalu **Masuk dengan Google**. Jika ada perubahan, simpan dahulu di perangkat. Google kembali ke alamat HongScript yang kamu buka. Untuk keluar, pilih inisial akun di bagian atas proyek, lalu **Keluar**. Di beranda, pilih **Keluar**. Keluar mengakhiri sesi dan mengembalikanmu ke layar masuk. Saat offline, proyek tetap tersedia di browser dan tombol akun dapat mencoba koneksi lagi.

## Proyek akun

- Pilih tombol akun di kanan atas. Periksa alamat email sebelum mencadangkan. Centang persetujuan untuk mengunggah seluruh proyek aktif termasuk foto dan catatan pribadi. Cadangan bersifat pribadi, terpisah dari lembar set yang dibagikan ke divisi.
- **Simpan** di sidebar menyimpan di perangkat. **Cadangkan ke akun** mengirim satu versi saat diminta. Perubahan berikutnya tidak otomatis diunggah.
- Pada perangkat lain, masuk dengan akun yang sama lalu pilih **Buka salinan**. Proyek mendapat penyimpanan lokal terpisah dan tetap merujuk ke ID proyek akun. Browser tidak mengganti proyek lama. Jika dua perangkat mengedit versi yang sama, unggahan kedua ditolak. Buka salinan terkini dan bandingkan sebelum mengunggah lagi.
- Untuk kru, tetapkan revisi di papan jadwal, perbarui cadangan, lalu buka **Lembar set dan akses tim**. Periksa pratinjau divisi dan undang email Google penerima. Setelah penerima menerima undangan di akun, pemilik harus menyetujuinya. Tidak ada email otomatis.
- Keluar mengakhiri sesi server. Salinan lokal tetap di profil browser. Gunakan profil terpisah pada komputer bersama.

## Operasi

Google OAuth memakai client Web khusus HongScript dengan redirect URI `https://script.hongfilms.com/api/auth/callback/google`. Pasang GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di berkas privat `~/.local/share/hongscript/secrets/oauth.env` pada host. Folder secrets di-mount hanya baca ke API. Pasangan variabel lingkungan tetap diprioritaskan untuk instalasi lama. Jangan mencampur dua sumber konfigurasi. Batasi akses ke pemilik, lalu buat ulang layanan API melalui Dokploy. Jangan masukkan nilai ke log, repo atau bundle. Apple belum diaktifkan.

Periksa /api/health serta /api/account tanpa sesi, lalu jalankan `bash scripts/check-field.sh` dengan database uji sementara. Uji pengguna kedua tanpa akses, penolakan revisi lama dan salinan tanpa persetujuan. Setelah deploy, periksa redirect Google dan login interaktif dengan akun yang diizinkan. Untuk rollback, rilis revert melalui dev dan pertahankan volume PostgreSQL.


## Google di localhost

Gunakan API pengembangan dengan PostgreSQL, kunci sesi dan volume sendiri. Setel `PUBLIC_ORIGIN=http://localhost:5174` pada API tersebut. Google Auth Platform harus mengizinkan `http://localhost:5174/api/auth/callback/google` pada klien web yang dipakai API. Pertahankan URI produksi. Jika Google menampilkan `redirect_uri_mismatch`, cocokkan protokol, host, port dan jalurnya.

Jalankan API di loopback. Jika API berada di host pengembangan, teruskan port melalui SSH, misalnya `ssh -N -L 127.0.0.1:18874:127.0.0.1:18874 fizualinux`. Di folder desktop jalankan `HONGSCRIPT_DEV_API=http://127.0.0.1:18874 node qwen-dev.mjs`. Profil ini meneruskan seluruh permintaan API ke layanan uji. Buka [aplikasi lokal](http://localhost:5174/). Pastikan `/api/health` melaporkan PostgreSQL dan Google, lalu periksa bahwa API AI menolak permintaan tanpa sesi. Jalankan uji login simulasi dengan `node scripts/check-chat-google.cjs http://localhost:5174/`. Uji simulasi tidak memeriksa izin callback di Google.

## Sesi Tanya HongFilms

Setelah login Google, API menyimpan hingga 20 pasang pesan per sesi, termasuk bidang opsional `destination` yang divalidasi terhadap daftar tujuan resmi HongScript (tujuan tidak valid atau bukan teks ditolak dengan status 400). Penyimpanan `destination` memungkinkan tindak lanjut seperti **Buka yang tadi** dan **Versi Excel juga** tetap konsisten setelah halaman dimuat ulang. Daftar sesi menampilkan judul dari pertanyaan pertama yang masih tersimpan. ID sesi aktif diingat di tab browser untuk setiap akun dan proyek. Riwayat lama tetap dapat dibuka. Menghapus sesi memerlukan konfirmasi dan hanya memengaruhi sesi tersebut. Perubahan proyek yang sudah diterapkan tetap ada.

Mode pengujian Qwen tanpa akun menyimpan riwayat di tab browser. Gunakan proyek contoh untuk pengujian ini. Konteks model dibatasi hingga enam giliran terakhir dan tidak menyertakan jawaban yang dihitung langsung dari data proyek.
