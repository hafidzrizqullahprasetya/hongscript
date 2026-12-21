// Shared tool contracts. The browser decides which operations the user requested,
// and validates every argument again before running it on a draft.
const nama = 'Nama persis, tanpa kata perintah. Kosong jika belum disebut.';
const kategori = 'Kategori, misalnya Properti, Pemain, Kostum, Kendaraan, Kamera atau Lain-lain.';
const adegan = 'Nomor adegan persis atau ini untuk pilihan aktif.';
const tanggal = 'Tanggal YYYY-MM-DD. Kosong jika tidak disebut.';
export const operations = {
  ganti_teks: [
    'Cari dan ganti',
    {
      adegan: 'Nomor adegan, ini atau semua',
      kolom: 'synopsis untuk sinopsis, set atau location untuk lokasi',
      cari: 'Teks asli',
      ganti: 'Teks pengganti',
    },
  ],
  kode_dood: [
    'Ganti kode DOOD',
    { kode: 'Kode asal S, W, F, H, D, P, FT, R, TR, M, K, X', baru: 'Kode pengganti' },
  ],
  pindah_strip: [
    'Pindahkan strip',
    {
      adegan: 'Nomor adegan dipisah | atau ini',
      tujuan: 'Nomor hari tujuan, cadangan atau bebas untuk belum terjadwal',
    },
  ],
  pulihkan_papan: ['Pakai papan tersimpan', { nama }],
  buat_elemen: [
    'Tambah elemen ke katalog',
    {
      kategori,
      nama: 'Nama elemen dipisah |. Untuk persetujuan gunakan daftar usulan terakhir. Buat contoh hanya bila diminta. Kosong bila belum ada nama.',
      adegan: 'Nomor jika secara eksplisit ingin ditautkan ke adegan. Jika hanya katalog wajib kosong.',
    },
  ],
  buat_kategori: ['Buat kategori elemen', { nama }],
  ubah_elemen: ['Ubah nama elemen', { nama, baru: 'Nama pengganti' }],
  tautkan_elemen: ['Pasang elemen yang sudah ada ke adegan', { nama, adegan }],
  kebutuhan: ['Tautkan kebutuhan otomatis ke elemen', { nama, kebutuhan: 'Nama kebutuhan' }],
  jumlah: ['Atur jumlah pemakaian elemen', { nama, adegan, jumlah: 'Bilangan bulat positif' }],
  nomor_id: ['Nomori ulang ID kategori', { kategori }],
  gabung_elemen: ['Gabungkan dua elemen', { nama, tujuan: 'Nama elemen tujuan' }],
  buat_papan: ['Simpan salinan papan', { nama }],
  buat_subpapan: ['Tambah subpapan', { nama, tanggal }],
  buat_unit: [
    'Buat unit produksi',
    { nama, adegan: 'Nomor adegan untuk penugasan, kosong jika tidak diminta.' },
  ],
  buat_banner: ['Tambah banner sebelum adegan', { nama, adegan, menit: 'Durasi menit, default 0' }],
  buat_agenda: [
    'Tambah agenda kalender',
    {
      nama,
      tanggal,
      akhir: 'Tanggal akhir YYYY-MM-DD atau kosong',
      jenis: 'fitting, rehearsal, travel, meeting atau other',
      peserta: 'Nama elemen dipisah |, kosong jika tidak ada',
    },
  ],
  batas: ['Catat ketidaktersediaan', { nama, tanggal, akhir: 'Tanggal akhir YYYY-MM-DD atau kosong' }],
  kalender: [
    'Atur hari khusus kalender',
    {
      tanggal,
      jenis: 'offday untuk libur, workday untuk kerja, travel untuk perjalanan atau hold untuk siaga',
    },
  ],
  tutup_hari: ['Tutup hari setelah adegan', { adegan, tanggal }],
  urutkan: [
    'Urutkan strip dalam tiap hari',
    {
      kolom: 'location, set, dayNight, intExt, scenes, sequence, unit, minutes atau eigths',
      arah: 'asc atau desc',
    },
  ],
  dood: [
    'Urutkan DOOD',
    { kolom: 'name untuk nama, work untuk terbanyak bekerja, hold untuk terbanyak menunggu' },
  ],
  duplikat: ['Duplikat adegan', { adegan, nomor: 'Nomor baru, kosong bila otomatis' }],
  pecah: ['Pecah adegan menjadi tiga bagian sama rata', { adegan }],
  info: [
    'Isi informasi tambahan adegan',
    {
      adegan,
      kolom: 'screen untuk durasi layar, sunrise atau sunset, pages untuk nomor halaman',
      nilai: 'mm:ss untuk durasi, HH:mm untuk jam, teks untuk halaman',
    },
  ],
} as const;
export type Operation = keyof typeof operations;
export type Call = {
  [K in Operation]: { name: K } & Record<keyof (typeof operations)[K][1], string>;
}[Operation];
export function validateCall(op: Operation, data: unknown): asserts data is Call {
  if (!data || typeof data !== 'object' || !('name' in data) || data.name !== op)
    throw Error('Alat yang dipilih tidak sesuai perintah.');
  const fields = Object.keys(operations[op][1]);
  if (
    Object.keys(data).length !== fields.length + 1 ||
    fields.some((k) => {
      const v = (data as Record<string, unknown>)[k];
      return (
        !Object.hasOwn(data, k) ||
        typeof v !== 'string' ||
        v.length > (k === 'nama' ? 600 : 140) ||
        /[<>\u0000-\u001f]/.test(v)
      );
    })
  )
    throw Error('Isian alat tidak lengkap.');
}
const catalog =
  /\b(?:elemen|properti|props?|pemain|karakter|tokoh|kostum|figuran|kendaraan|kamera|artistik|makeup|hewan|peralatan|alat khusus|set dressing|vfx|stunt|kebutuhan)(?:nya)?\b/i;
export const confirmation =
  /^(?:(?:ya|iya|oke|ok|gas|sip|boleh|coba|tolong|mohon|bantu|kamu|lu|lo|anda|aku|saya|langsung|aja|saja|semua(?:nya)?|sekarang|itu|yang tadi|dong|lanjut(?:kan)?|buat(?:kan|in)?|bikin(?:kan|in)?|tambah(?:kan|in)?|nambah(?:kan|in)?|edit(?:kan|in)?|ngedit|ubah(?:kan|in)?|ganti(?:kan|in)?|atur(?:kan|in)?|masukkan|kerjakan|jalankan|proses)(?=[!, .]|$)[!, .]*)+$/i;
export function actionFor(
  text: string,
  last?: { question: string; reply: string },
): Operation | undefined {
  let intent = text.trim();
  const follow = confirmation.test(intent);
  if (follow) {
    if (
      !last ||
      !/\b(?:buat\w*|bikin\w*|tambah\w*|nambah\w*|edit\w*|ngedit|ubah\w*|ganti\w*|atur\w*|masuk\w*|lanjut\w*|gas)\b/i.test(
        intent + ' ' + last.reply,
      ) ||
      /sudah (?:ditambahkan|diterapkan)|selesai diproses/i.test(last.reply)
    )
      return;
    if (
      catalog.test(last.question) &&
      !/\b(?:laporan|excel|pdf|csv|adegan|scene)\b/i.test(last.question) &&
      (/\b(?:ide|saran|contoh|rekomendasi|nambah\w*|tambah\w*|buat\w*|bikin\w*)\b/i.test(last.question) ||
        /elemen baru|katalog|tambah\w*|buatkan/i.test(last.reply))
    )
      return 'buat_elemen';
    intent = last.question + ' ' + last.reply;
  } else if (
    !/^(?:(?:halo|bisa|boleh|kamu|tolong|coba|mohon|bantu|saya|aku|mau|lu|langsung|sekalian|ya|oke|sekarang)\s+)*(?:pakai|pulihkan|pindah\w*|cari|buat\w*|tambah\w*|nambah\w*|bikin\w*|masuk\w*|catat\w*|pasang\w*|taut\w*|hubung\w*|atur\w*|setel\w*|setting|isi\w*|gabung\w*|urut\w*|ubah\w*|ganti\w*|edit\w*|ngedit|revisi|perbarui|update|duplikat\w*|salin\w*|pecah\w*|tutup\w*|nomori|simpan|jadikan|tandai)\b/i.test(
      intent,
    ) ||
    /\b(?:apa|cara|gimana|bagaimana|kenapa|apakah|jelas\w*|ide|saran|rekomendasi|jangan|tidak usah|belum perlu)\b/i.test(
      intent,
    )
  )
    return;
  const has = (re: RegExp) => re.test(intent);
  if (
    has(
      /\b(?:laporan|pdf|excel|csv|jadwal ringkas)\b|(?:buat\w*|tambah\w*|ubah\w*|ganti\w*|simpan) (?:nama |judul )?(?:proyek|projek)\b/i,
    )
  )
    return;
  if (has(/cari dan ganti|cari .*ganti/i)) return 'ganti_teks';
  if (has(/kode .*dood|kode dood/i)) return 'kode_dood';
  if (has(/pindah\w* (?:strip|adegan|scene).*(?:cadangan|belum terjadwal)|pindah\w* strip/i))
    return 'pindah_strip';
  if (has(/(?:pakai|pulihkan) papan/i)) return 'pulihkan_papan';
  if (has(/\b(?:duplikat\w*|salin) (?:scene|adegan)/i)) return 'duplikat';
  if (has(/pecah\w* (?:scene|adegan)/i)) return 'pecah';
  if (has(/tutup\w* hari/i)) return 'tutup_hari';
  if (has(/\b(?:informasi tambahan|sunrise|sunset|durasi layar)\b/i)) return 'info';
  if (has(/\b(?:subpapan|sub papan)\b/i)) return 'buat_subpapan';
  if (has(/\bbanner\b/i)) return 'buat_banner';
  if (has(/\b(?:batas ketersediaan|tidak tersedia|berhalangan)\b/i)) return 'batas';
  if (has(/\b(?:agenda|rapat|fitting|latihan)\b/i)) return 'buat_agenda';
  if (has(/\b(?:libur|hari kerja khusus)\b/i)) return 'kalender';
  if (has(/urut\w*.*dood/i)) return 'dood';
  if (has(/urut\w*.*(?:strip|papan|adegan)/i)) return 'urutkan';
  if (has(/(?:simpan|buat\w*|salin|tambah\w*|bikin\w*) (?:salinan )?papan\b/i)) return 'buat_papan';
  if (has(/(?:buat\w*|bikin\w*|tambah\w*) (?:satu )?unit\b/i)) return 'buat_unit';
  if (has(/(?:nomori|urut\w*|atur\w*).*\bid\b/i)) return 'nomor_id';
  if (has(/(?:buat\w*|bikin\w*|tambah\w*) kategori\b/i)) return 'buat_kategori';
  if (has(/(?:taut\w*|hubung\w*|pasang\w*|masuk\w*)/i) && has(/\b(?:adegan|scene)\b/i))
    return 'tautkan_elemen';
  if (has(/taut\w* kebutuhan/i)) return 'kebutuhan';
  if (has(/(?:taut\w*|pasang\w*|hubung\w*) elemen/i)) return 'tautkan_elemen';
  if (has(/\b(?:jumlah|pemakaian)\b/i) && catalog.test(intent)) return 'jumlah';
  if (has(/gabung\w* elemen/i)) return 'gabung_elemen';
  if (has(/(?:ubah|ganti|edit|ngedit|revisi|perbarui|update) (?:nama )?elemen/i)) return 'ubah_elemen';
  if (
    has(
      /(?:buat\w*|tambah\w*|nambah\w*|bikin\w*|ubah\w*|ganti\w*|edit\w*|ngedit|revisi|isi\w*) (?:\d+ |satu |dua |contoh )*(?:scene|adegan)\b|(?:ubah|ganti|edit|ngedit) pemain|jadwal\w*/i,
    )
  )
    return;
  if (
    catalog.test(intent) &&
    (follow || has(/\b(?:buat\w*|tambah\w*|nambah\w*|bikin\w*|masuk\w*|catat\w*)\b/i))
  )
    return 'buat_elemen';
}
