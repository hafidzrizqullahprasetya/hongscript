# HongScript — aturan dan angka / rules and numbers

HongScript adalah aplikasi penulisan skenario untuk kru film Indonesia. Tata letak
dan alur kerjanya mengikuti program penulisan skenario yang umum dipakai. Kodenya,
nama, warna, contoh naskah, daftar kata, dan semua teks antarmukanya ditulis
sendiri. Tidak ada logo, ikon, gambar, teks bantuan, template, atau data bawaan
aslinya yang disalin.

Setiap angka di bawah punya asal yang jelas:

- **observed**: dibaca langsung dari file contoh `.fdx`/`.fdxt` yang dikirim bersama
  program aslinya. File-file itu hanya dibaca untuk menguji; tidak ada yang disalin
  ke dalam aplikasi.
- **decompiled**: dibaca dari kode program aslinya (slice arm64, decompiler bawaan).
  Alamat fungsinya dicantumkan.
- **estimated**: perkiraan, karena aturannya tidak bisa ditemukan di kode.
- **own**: pilihan HongScript sendiri.

Nilai yang sama ada di `mechanics.json`.

---

## 1. Format file (.fdx)

| Aturan | Nilai | Asal |
|---|---|---|
| Elemen akar | `<FinalDraft DocumentType="Script" Template="No" Version="6">` | observed (semua file contoh) |
| Isi naskah | `<Content>` → `<Paragraph Type=…>` → `<Text>` (satu run per gaya) | observed |
| Atribut gaya run | `Style` = token yang digabung dengan `+`: `Bold+Italic+Underline+Strikeout+AllCaps` (urutan tetap) | observed |
| Warna | `#RRRRGGGGBBBB`, 16 bit per kanal (8 bit HongScript diulang: `ff` → `ffff`) | observed |
| Dialog ganda | `<Paragraph Type="General"><DualDialogue>…paragraf tokoh/dialog…</DualDialogue></Paragraph>` | observed |
| Catatan naskah | `<ScriptNotes><ScriptNote Range="a,b" …>` dengan `a,b` = posisi karakter global | observed |
| Model posisi catatan | tiap paragraf = jumlah karakter + 1 pemisah | observed (cocok persis di naskah syuting tutorial; selisih 1 di satu file lain, lihat Unknowns) |
| Beat | `<ListItems><ListItem Type="Beat" Title Color><Content>…` | observed |
| Posisi beat | `<DisplayBoards><DisplayBoard Type="Beat"><Item Id Left Top Width Height>` (piksel papan) | observed |
| Tag produksi | `TagData/TagCategories` + `TagDefinitions(CatId, Id, Label, Number)`; run `<Text TagNumber=n>` menunjuk definisi | observed |
| Revisi | `Revisions(ActiveSet, Location=7.75, RevisionMode)`, `Revision(ID, Mark, Name, PageColor)`; run `RevisionID=n` | observed |
| Nomor adegan | `SceneNumberOptions(LeftLocation=0.75, RightLocation=7.38, NumberScheme="1A")`; paragraf `Number="5A"` | observed |
| Properti adegan | `SceneProperties(Length="1 3/8", Page, Title, Color)` + `Summary` + `SceneArcBeats` | observed |
| SmartType | `SmartType/Characters, Extensions, SceneIntros(Separator=". "), Locations, TimesOfDay(Separator=" - "), Transitions` | observed |

### Simpan ulang tanpa rusak (round-trip)

- Seluruh pohon XML disimpan di memori. Bagian yang tidak dikenali HongScript ikut
  ditulis kembali apa adanya, dengan urutan atribut yang sama.
- Yang dibangun ulang hanya bagian yang bisa diubah di HongScript:
  - `Content`, `TitlePage/Content` dan `ScriptNotes` (posisi `Range` dihitung ulang);
  - beat di `ListItems`, yang disusun ulang di tempatnya;
  - `Item` beat di `DisplayBoard` (item jenis lain dan papan lain tidak disentuh);
  - `TagDefinitions` yang baru;
  - nama tokoh dan lokasi baru di SmartType.
- `<x></x>` dan `<x/>` ditulis kembali dalam bentuk aslinya.
- `SceneProperties Page/Length` dihitung ulang hanya kalau naskah diubah.
- Hasil uji pada 117 file contoh (template, tutorial, naskah syuting):
  - 117/117 sama secara struktur, baik elemen, atribut, teks, maupun urutannya;
  - 59/117 sama persis sampai ke byte;
  - sisanya hanya berbeda spasi indentasi atau `<Text></Text>` kosong di dalam paragraf yang ditulis `<Text/>`;
  - menyimpan dua kali menghasilkan byte yang sama.

### Jenis file lain

- Fountain (`.fountain`): impor dan ekspor. Judul adegan diawali INT/EXT/EST/I/E/EKS atau `.`; tokoh = baris huruf besar sebelum dialog; `^` = dialog ganda; `>…<` = rata tengah; `TO:` di akhir = transisi; `*miring*`, `**tebal**`, `_garis bawah_`.
- Teks biasa (`.txt`): ekspor berhalaman, 10 karakter per inci.
- PDF: ekspor dengan huruf Courier bawaan PDF (base-14, WinAnsi). Halaman judul, nomor halaman, nomor adegan, tanda revisi `*`, garis bawah dan coret ikut tercetak.
- Template `.fdxt` bisa dibuka sebagai dokumen baru tanpa judul.

## 2. Ukuran halaman dan baris

| Nama | Nilai | Satuan | Asal |
|---|---|---|---|
| Lebar karakter | 0.1 | inci (10 karakter/inci, Courier 12 pt) | observed (semua indentasi kelipatan 0.1"/0.05") |
| Tinggi baris | 1/6 | inci (12 pt) | observed (`Leading="Regular"`, `Size="12"`) |
| Kertas bawaan | 8.5 × 11 | inci (US Letter); A4 = 8.27 × 11.69 | observed (`PageSize`) |
| Margin atas/bawah | 72 / 72 | pt | observed (`PageLayout TopMargin/BottomMargin`) |
| Margin kepala/kaki | 36 / 36 | pt | observed |
| Baris per halaman | `floor((tinggi×72 − atas − bawah) / 12)` = 54 untuk Letter | baris | derived |
| Spasi sebelum | `SpaceBefore / 12` baris kosong | baris | derived |
| Posisi nomor adegan | kiri 0.75", kanan 7.38" | inci | observed |
| Posisi tanda revisi | 7.75" | inci | observed |
| Tampilan layar | 80 piksel per inci × zoom (60–250 %) | px | own |

## 3. Elemen naskah (nilai standar HongScript)

File yang dibuka memakai `ElementSettings` miliknya sendiri. Tabel ini hanya untuk dokumen baru.

| Elemen | Kiri" | Kanan" | Spasi sblm (pt) | Rata | Kapital | Enter → | Tab → | Ctrl+ |
|---|---|---|---|---|---|---|---|---|
| Umum (General) | 1.5 | 7.5 | 0 | kiri | – | Umum | Umum | 0 |
| Judul Adegan | 1.5 | 7.5 | 24 | kiri | ya | Aksi | Aksi | 1 |
| Aksi | 1.5 | 7.5 | 12 | kiri | – | Aksi | Tokoh | 2 |
| Tokoh | 3.5 | 7.25 | 12 | kiri | ya | Dialog | Transisi | 3 |
| Parentetikal | 3.0 (baris 1 −0.1) | 5.5 | 0 | kiri | – | Dialog | Dialog | 4 |
| Dialog | 2.5 | 6.0 | 0 | kiri | – | Aksi | Parentetikal | 5 |
| Transisi | 5.5 | 7.1 | 12 | kanan | ya | Judul Adegan | Judul Adegan | 6 |
| Shot | 1.5 | 7.5 | 12 | kiri | ya | Aksi | Aksi | 7 |
| Daftar Pemain | 1.5 | 7.5 | 0 | kiri | – | Aksi | Aksi | 8 |
| Babak Baru | 1.0 | 7.5 | 12 | tengah | ya, garis bawah, halaman baru | Judul Adegan | Judul Adegan | 9 |
| Akhir Babak | 1.0 | 7.5 | 24 | tengah | ya, garis bawah | Babak Baru | Babak Baru | – |
| Ringkasan / Kerangka 1–3 | 0.875–1.375 | 7.5 | 12–16 | kiri | (Kerangka 1–2) | Ringkasan | … | – |

Asal: **own**. Angkanya mengikuti konvensi industri yang dipakai di template yang diamati, tapi ditulis ulang sendiri.

Aturan saat mengetik (asal: own, mengikuti alur kerja aslinya):

- **Enter**:
  - di akhir paragraf: pindah ke elemen "Enter →";
  - di paragraf kosong: muncul daftar pilihan elemen;
  - di tengah paragraf: paragraf dipecah.
- **Tab**:
  - di paragraf kosong: ganti ke elemen "Tab →" (Aksi → Tokoh → Transisi …);
  - di Dialog: buat Parentetikal baru.
- **Shift+Tab**: kembali ke elemen sebelumnya dalam daftar.
- **Parentetikal**: tanda `()` otomatis; mengetik `)` di depan `)` cukup melompatinya.
- **Judul adegan otomatis**: paragraf Aksi yang diawali `INT. `, `EXT. `, `INT/EXT. `, `I/E. `, `EST. `, `INT./EXT. `, `EKS. ` langsung menjadi Judul Adegan.
- **Tanda kutip lengkung**: kalau "Smart quotes" menyala, `"` dan `'` berubah menjadi “ ” ‘ ’.
- **Ctrl+Enter**: paragraf ini mulai di halaman baru (`StartsNewPage="Yes"`).
- **SmartType** (saran muncul saat mengetik):
  - judul adegan: awalan → lokasi (setelah `. `) → waktu (setelah ` - `);
  - tokoh: nama dan ekstensi `(V.O.)`, `(O.S.)`, `(LANJ.)`…;
  - transisi.
  - Pilih dengan ↑ ↓ dan Enter atau Tab.
- **Daftar SmartType bawaan** (own, bahasa Indonesia dan Inggris):
  - waktu: PAGI, SIANG, SORE, MALAM, SUBUH, SENJA, DINI HARI, DAY, NIGHT…;
  - transisi: POTONG KE:, KEMBALI KE:, CUT TO:, FADE OUT…
- Nama tokoh dan lokasi yang dipakai di naskah otomatis masuk daftar saat file disimpan.

## 4. Panjang adegan (per delapan halaman)

| Aturan | Nilai | Asal |
|---|---|---|
| Satu "per delapan" | `baris_per_halaman / 8` (pembagian bulat) | decompiled `sub_10023b0ec`, konstanta 8 di `0x10137a808` |
| Jumlah per delapan | `ceil(baris_adegan / satu_per_delapan)`, minimal 1 | decompiled `sub_10023b0ec` |
| Teks | `N/8` jika < 8; `W` jika pas; `W N/8` jika lebih (contoh `1 3/8`) | decompiled + observed (`Length="1 3/8"`) |
| Baris adegan | dari judul adegan sampai sebelum judul berikutnya, termasuk baris kosong spasi sebelum, tanpa baris (MORE)/(CONT'D) | estimated |
| Elemen kerangka tidak dihitung | baris Ringkasan / Kerangka / Catatan (`PaginateAs="Outline"` atau `"Outline Body"`) memakan tempat di halaman, tapi tidak dihitung dalam panjang adegan | measured (lihat di bawah) |

**Pengukuran terhadap hasil program aslinya.** File contoh menyimpan halaman dan panjang setiap adegan yang dihitung oleh program aslinya (`SceneProperties Page/Length`). Tes `compare_scene_pages_with_samples` (`cargo test -- --ignored`) membandingkannya dengan hasil HongScript:

| File contoh | Adegan | Halaman sama | Panjang sama persis | Panjang selisih ≤ 1/8 |
|---|---|---|---|---|
| Naskah tutorial | 37 | 25 | 17 | 33 |
| Naskah syuting tutorial | 35 | 3 (*) | 16 | 28 |
| Template serial TV BBC | 20 | 20 | 12 | 17 |
| Dua template kecil | 3 | 3 | 2 | 3 |

(*) Halaman di naskah syuting terkunci (ada halaman `7A`), jadi nomor halaman yang tersimpan berasal dari draf lama dan tidak bisa dibandingkan.

Aturan "elemen kerangka tidak dihitung" ditemukan dari pengukuran ini. Tanpa aturan itu, panjang di naskah tutorial hanya sama persis pada 2 adegan dan selisih ≤ 1/8 pada 19 adegan.

## 5. (MORE) dan (CONT'D)

| Nama | Nilai | Asal |
|---|---|---|
| Bawah halaman, dialog terpotong | `(MORE)` menyala | decompiled `sub_100063444` (nilai bawaan), reader/writer `sub_100478840` |
| Atas halaman berikutnya | `(CONT'D)` setelah nama tokoh, menyala | decompiled `sub_100063444` |
| Adegan terpotong, bawah | `(CONTINUED)` mati | decompiled `sub_100063444` |
| Adegan terpotong, atas | `CONTINUED:` mati | decompiled `sub_100063444` |
| (CONT'D) otomatis | tokoh yang bicara lagi di adegan yang sama tanpa ekstensi sendiri | own (mengikuti opsi `DialogueBreaks AutomaticCharacterContinueds`, observed) |

## 6. Pemotongan halaman

Mesin halaman aslinya ("FDPaigeText") tidak bisa diurai dari kode yang di-strip. Semua aturan di bagian ini **estimated**. Hasilnya diukur di bagian 4: 48 dari 60 judul adegan jatuh di halaman yang sama dengan program aslinya pada file yang halamannya tidak terkunci.

| Nama | Nilai | Satuan |
|---|---|---|
| Baris minimum tiap sisi paragraf Aksi/Dialog yang terpotong | 2 | baris |
| Judul adegan dan nama tokoh harus bersama baris berikutnya | 2 | baris |
| Paragraf sebelum transisi ikut pindah jika pendek | ≤ 4 | baris |
| Potong di akhir kalimat (`.`, `?`, `!`, `…` diikuti spasi) | jika `BreakDialogueAndActionAtSentences="Yes"` | – |
| Spasi sebelum di baris pertama halaman | dihapus | – |
| Dialog ganda | dua kolom berdampingan; tinggi = kolom terpanjang; tidak dipotong | – |
| Dialog terpotong | `(MORE)` di bawah, `NAMA (CONT'D)` di atas halaman berikutnya | – |

## 7. Nomor adegan, revisi, tag

- Skema nomor `1A` (own, mengikuti `NumberScheme="1A"`, observed):
  - "Beri nomor ulang" memberi 1, 2, 3… mulai dari angka pilihan;
  - "Pertahankan nomor lama" memberi adegan baru nomor sebelumnya + huruf: 5 → 5A → 5B; setelah Z menjadi ZA;
  - adegan sebelum nomor pertama menjadi A1, B1….
- Hilangkan adegan: isi adegan dihapus dan judulnya menjadi `OMITTED`. Nomornya tetap.
- Mode Revisi: teks baru mendapat `RevisionID` dari set aktif dan diwarnai dengan warna set itu. Di margin kanan (7.75") muncul tanda `*`.
- Set revisi standar untuk dokumen baru (own): Biru, Merah Muda, Kuning, Hijau, Emas, Krem, Salem, Ceri, Cokelat Muda, Putih ke-2 (nama Indonesia, warna sendiri).
- Tag: menandai teks terpilih memberi `TagNumber` (nomor terbesar + 1). Laporan breakdown mengelompokkan item per kategori dan adegan.
- Kategori tag standar untuk dokumen baru (own, 16 kategori Indonesia):
  - Pemeran, Figuran, Stunt, Kendaraan, Properti, Efek Khusus, Kostum, Tata Rias & Rambut, Hewan, Musik, Suara, Set Dressing, Efek Visual (VFX), Kamera & Alat Khusus, Lokasi, Catatan.

## 8. Laporan

| Laporan | Isi |
|---|---|
| Adegan | nomor, judul adegan, halaman, panjang (per delapan), tokoh, judul |
| Tokoh | jumlah adegan, ucapan, kata dialog, halaman pertama |
| Daftar Pemain | sama dengan laporan tokoh, diurutkan dari ucapan terbanyak |
| Lokasi | lokasi, INT/EXT, waktu, jumlah adegan, halaman |
| Catatan | halaman, judul, jenis, penulis, isi |
| Tag (breakdown) | kategori, item, adegan |
| Statistik | halaman, adegan, kata, porsi dialog, INT/EXT, siang/malam, paragraf per elemen |

Semua laporan bisa disalin atau diekspor ke CSV.

## 9. Aplikasi

- **Bahasa antarmuka**:
  - Indonesia (bawaan) dan Inggris; bisa diganti kapan saja lewat tombol ID/EN.
  - Nama elemen di dalam file tetap bahasa Inggris (yang dibaca program lain); di layar diterjemahkan.
- **Huruf naskah di layar**: Cousine (SIL OFL), metrik sama dengan Courier.
- **Nama huruf yang ditulis di file baru**: `Courier Prime`.
- **Simpan otomatis**: tiap N menit, salinan pemulihan disimpan di folder data aplikasi. Opsi cadangan `.bak` tersedia. Saat menutup ada peringatan kalau ada perubahan yang belum disimpan.
- **Urungkan**: memakai cuplikan seluruh paragraf, catatan, dan dialog ganda. Mengetik huruf demi huruf digabung menjadi satu langkah.
- **Papan beat**: beat bisa diseret dan melekat ke kisi 20 px. Ukuran bawaan beat 240 × 100 px.

---

## Belum selesai / Unfinished

Fitur program aslinya yang belum dibuat di HongScript. Daftar yang sama ada di menu
Bantuan → Fitur yang Belum Selesai.

1. Kolaborasi langsung lewat internet
2. Asisten AI
3. Registrasi produk dan akun daring
4. Pembacaan naskah dengan suara komputer (Table Read)
5. Pemeriksa ejaan dan tesaurus
6. Bandingkan naskah (ScriptCompare)
7. Lacak perubahan (terima/tolak suntingan)
8. Kunci halaman dan halaman A (12A, 12B)
9. Baris alternatif (alts)
10. Penyunting beat busur tokoh (`SceneArcBeats` dibaca dan disimpan utuh, tapi belum bisa diubah)
11. Peta cerita (Story Map; papan `StoryMap` disimpan utuh, tapi tidak ditampilkan)
12. Sprint menulis dan statistik menulis dari waktu ke waktu
13. Mengembalikan adegan yang dihilangkan (OMITTED); bisa lewat Urungkan selama aplikasi masih terbuka
14. Penyunting kepala dan kaki halaman lengkap (yang ada saat ini hanya nomor halaman di kanan atas, dibaca dari file)
15. Watermark pada ekspor PDF
16. Cetak langsung ke printer (sekarang lewat ekspor PDF)
17. Pemotongan halaman persis seperti aslinya (aturannya masih perkiraan, lihat bagian 6)
18. Template bawaan Final Draft tidak disertakan (file `.fdxt` milik pengguna bisa dibuka)
19. Impor dari PDF, Word, atau Celtx
20. Huruf selain Courier di layar dan PDF (run dengan `Font` lain ditampilkan dengan Cousine, tapi nama hurufnya tetap disimpan)
21. Gambar di dalam naskah, tabel, dan penanda halaman lain di kepala/kaki (dibiarkan utuh di file, tapi tidak ditampilkan)
