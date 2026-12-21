import { cancelTask, approvePreview, normalizeTask, taskDate, untitledAgenda } from './agentTask.ts';
import type { Operation } from './agentActions.ts';
import { actionFor, confirmation, operations } from './agentActions.ts';

export type Question = {
  prompt: string;
  choices: string[];
  placeholder: string;
  request: string;
  field: string;
  operation?: Operation;
  answers?: Record<string, string>;
  before?: string[];
  after?: string[];
  prefix?: string;
};

const prompts: Partial<Record<Operation, [string, string[], string]>> = {
  buat_elemen: [
    'Nama elemen yang akan ditambahkan?',
    ['Payung', 'Jaket kulit', 'Mobil tua'],
    'Contoh: Payung merah',
  ],
  buat_kategori: ['Nama kategori baru?', ['Efek praktis', 'Perlengkapan medis'], 'Nama kategori'],
  buat_papan: ['Nama salinan papan?', ['Rencana B', 'Versi hujan'], 'Nama papan'],
  buat_subpapan: ['Nama subpapan?', ['Unit kedua', 'Tim udara'], 'Nama subpapan'],
  buat_unit: ['Nama unit produksi?', ['Unit B', 'Unit C'], 'Nama unit'],
  buat_agenda: [
    'Nama agenda yang akan dijadwalkan?',
    ['Latihan', 'Rapat kru', 'Fitting'],
    'Nama kegiatan',
  ],
  buat_banner: ['Isi teks banner sebelum adegan aktif?', ['Istirahat', 'Pindah lokasi'], 'Teks banner'],
};
export function clarify(
  request: string,
  last?: { question: string; reply: string },
): Question | undefined {
  const goal = normalizeTask(request)
    .trim()
    .replace(/^(?:(?:halo|coba|tolong|mohon|boleh|bisa|kamu|saya|aku|mau|langsung|ya|oke)\s+)*/i, '')
    .replace(/(?:\s+(?:aja|dong|ya|deh|dulu|sekarang))*[.!?]*$/i, '');
  const ask = (
    prompt: string,
    choices: string[],
    placeholder: string,
    base = goal,
    prefix = '',
  ): Question => ({ prompt, choices, placeholder, request: base, field: 'detail', prefix });
  if (/^(?:buat\w*|tambah\w*|bikin\w*) (?:proyek|projek)(?: baru)?$/i.test(goal))
    return ask('Judul proyek?', [], 'Judul proyek', 'Buat proyek');
  if (/^(?:buat\w*|siapkan|ekspor|unduh) laporan$/i.test(goal))
    return ask(
      'Pilih jenis laporan.',
      ['Jadwal ringkas', 'Rincian adegan', 'Hari kerja', 'Daftar elemen'],
      'Nama laporan',
    );
  if (/^(?:buat\w*|siapkan|ekspor|unduh) laporan (?!.*(?:pdf|excel|csv)).+$/i.test(goal))
    return ask('Pilih format laporan.', ['PDF', 'Excel', 'CSV'], 'Format laporan');
  if (/^(?:atur jadwal|jadwalkan|susun jadwal|buat(?:kan)? jadwal)$/i.test(goal))
    return ask(
      'Tanggal mulai syuting dan target jam per hari?',
      [],
      'Contoh: 12 Januari 2027, 6 jam per hari',
      'Jadwalkan mulai',
    );
  const edit = goal.match(
    /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel) (durasi|set|lokasi|unit|sinopsis|pemain|karakter|nomor|episode|hari cerita|waktu cerita|int\/ext|halaman)(?: (?:scene|adegan)(?: ([\w.-]+))?)?$/i,
  );
  if (edit && !edit[2])
    return {
      field: 'adegan',
      request: 'Ubah ' + edit[1],
      prompt: 'Adegan mana yang ingin diubah?',
      choices: ['Adegan aktif'],
      placeholder: 'Nomor adegan',
    };
  if (edit) {
    const field = edit[1].toLowerCase();
    const choices =
      field === 'durasi'
        ? ['30 menit', '45 menit', '1 jam']
        : field === 'int/ext'
          ? ['INT', 'EXT', 'INT/EXT']
          : field === 'waktu cerita'
            ? ['Pagi', 'Siang', 'Sore', 'Malam']
            : [];
    return ask(
      'Apa ' + field + ' baru untuk adegan ' + edit[2] + '?',
      choices,
      'Nilai baru',
      goal,
      'jadi ',
    );
  }
  if (untitledAgenda(goal) && /di (?:tab )?kalender/i.test(request) && !taskDate(goal))
    return {
      prompt: 'Tanggal agenda? Nama kegiatan juga bisa langsung ditulis.',
      field: 'tanggal',
      operation: 'buat_agenda',
      request: goal,
      placeholder: 'Contoh: 22 Desember 2026',
      choices: [],
      prefix: 'tanggal ',
    };
  const op = actionFor(goal, last);
  if (!op) return;
  const hasProposedList =
    !!last && /^(?:[-*•]|\d+[.)])\s+\*\*[^*\n]{1,100}\*\*/m.test(last.reply);
  if (confirmation.test(goal) && last && !hasProposedList) {
    const label = op === 'buat_elemen' ? 'Buat elemen baru' : operations[op][0];
    return missing(op, label, {});
  }
  const bare =
    /^(?:buat\w*|bikin\w*|tambah\w*|nambah\w*|masuk\w*|simpan|salin)\s+(?:satu |1 )?(?:elemen|properti|kostum|karakter|pemain|kendaraan|figuran|kategori|kategori elemen|papan|unit|subpapan|agenda|banner)(?: baru)?$/i;
  if (
    bare.test(goal) ||
    /^(?:tautkan elemen|(?:ubah|edit|ngedit|ganti) (?:nama )?elemen|(?:ubah|edit|ngedit|ganti) kode dood|atur batas ketersediaan|duplikat adegan|pecah adegan|tutup hari|urutkan strip|urutkan dood|atur jumlah elemen|pindahkan strip|gabungkan elemen|tautkan kebutuhan|pulihkan papan|pakai papan|isi informasi tambahan|cari dan ganti|nomori ulang id)$/i.test(
      goal,
    )
  )
    return missing(op, goal, {});
}

export function missing(
  op: Operation,
  request: string,
  call: Record<string, string>,
): Question | undefined {
  const optional: Partial<Record<Operation, string[]>> = {
    buat_elemen: ['adegan'],
    buat_unit: ['adegan'],
    buat_subpapan: ['tanggal'],
    buat_agenda: ['akhir', 'peserta'],
    batas: ['akhir'],
    tutup_hari: ['tanggal'],
    duplikat: ['nomor'],
    buat_banner: ['menit'],
    urutkan: ['arah'],
  };
  const required = Object.keys(operations[op][1]).filter((k) => !optional[op]?.includes(k));
  const field = ['nama', ...required.filter((k) => k !== 'nama')].find(
    (k) => required.includes(k) && !call[k]?.trim(),
  );
  if (!field) return;
  const inputs: Record<string, [string, string[], string, string?]> = {
    nama: prompts[op] ?? ['Nama yang mana?', [], 'Tulis nama persisnya'],
    tanggal: ['Tanggal berapa?', [], 'Misalnya, 22 Desember 2026', 'tanggal '],
    adegan: [
      'Untuk adegan yang mana?',
      ['Adegan aktif'],
      'Nomor adegan',
      /adegan$/i.test(request) ? '' : 'adegan ',
    ],
    kategori: [
      'Masuk kategori apa?',
      ['Properti', 'Kostum', 'Pemain', 'Kendaraan'],
      'Nama kategori',
      'kategori ',
    ],
    kode: ['Kode DOOD mana yang ingin diganti?', ['W', 'S', 'F', 'H'], 'Kode saat ini'],
    baru: ['Apa penggantinya?', [], 'Nilai baru', 'jadi '],
    tujuan: [
      'Ke mana tujuannya?',
      op === 'pindah_strip' ? ['Cadangan', 'Belum terjadwal'] : [],
      op === 'pindah_strip' ? 'Misalnya, hari 2' : 'Nama elemen tujuan',
      'ke ',
    ],
    jumlah: ['Berapa jumlahnya?', ['1', '2', '3'], 'Jumlah', 'sebanyak '],
    kebutuhan: ['Kebutuhan apa yang perlu ditautkan?', [], 'Nama kebutuhan', 'dengan '],
    cari: ['Teks apa yang dicari?', [], 'Teks asli', 'cari '],
    ganti: ['Apa teks penggantinya?', [], 'Teks baru', 'menjadi '],
    kolom: [
      'Kolom mana?',
      op === 'dood'
        ? ['Nama', 'Terbanyak bekerja', 'Terbanyak menunggu']
        : op === 'info'
          ? ['Durasi layar', 'Sunrise', 'Sunset']
          : op === 'ganti_teks'
            ? ['Sinopsis', 'Set', 'Lokasi']
            : ['Lokasi', 'Durasi', 'Unit', 'Set'],
      'Nama kolom',
      'kolom ',
    ],
    jenis: [
      'Pilih jenisnya.',
      op === 'kalender'
        ? ['Libur', 'Kerja', 'Perjalanan']
        : ['Rapat', 'Latihan', 'Fitting', 'Perjalanan'],
      'Jenis kegiatan',
    ],
    nilai: ['Berapa nilainya?', [], 'Nilai baru', 'jadi '],
  };
  const [prompt, choices, placeholder, prefix] = inputs[field] ?? [
    'Apa isian ' + field + '?',
    [],
    field,
  ];
  return { prompt, choices, placeholder, request, field, prefix, operation: op };
}

// Adapted from Hermes Agent approval/clarify_batch.py (MIT, Nous Research).
// A question can only settle the field it was issued for. Previous answers
// stay locked while subsequent tool calls fill in other fields.
export function settleQuestion(question: Question, answer: string) {
  const locked = question.answers ?? {};
  if (cancelTask.test(answer)) return { outcome: 'cancelled' as const, answers: locked };
  const request = resume(question, answer);
  if (!request || approvePreview.test(answer)) return { outcome: 'skipped' as const, answers: locked };
  const date =
    question.operation === 'buat_agenda' || question.field === 'tanggal' ? taskDate(answer) : undefined;
  const field =
    date && question.field === 'nama' && !/[a-z]{3,} +[a-z]{3,}/i.test(answer)
      ? 'tanggal'
      : question.field;
  const answers = { ...locked };
  if (field === 'tanggal' && date) answers.tanggal = date;
  else if (['nama', 'baru', 'cari', 'ganti', 'kebutuhan'].includes(field) && !date)
    answers[field] = answer
      .trim()
      .replace(/^(?:namanya|misal|misalnya) +/i, '')
      .replace(/ +(?:aja|dong|ya|deh)$/i, '');
  return { outcome: 'submitted' as const, answers, request };
}

export function resume(question: Question, answer: string) {
  const value = answer
    .trim()
    .replace(/^(?:(?:ya|iya|oke|misal|misalnya|namanya|yang)\s+)+/i, '')
    .replace(/(?:\s+(?:aja|dong|ya|deh))*[.!]*$/i, '');
  if (
    !value ||
    /^(?:halo|hai|ya|iya|oke|tidak|baik|siap|silakan|lanjut(?:kan)?|ok|gas|makasih|bisa bantu)$/i.test(
      value,
    ) ||
    value.length > 120 ||
    (!question.choices.includes(value) &&
      /[?;\n<>]|\b(?:jangan|nggak|tidak|batal|hapus|buka\w*|pindah\w*|kirim\w*|tutup|cek|tampilkan|ringkas proyek|ubah|ganti|lalu|kemudian|atau|lanjut|buat\w*|bikin\w*|tambah\w*|simpan|jelas\w*|kenapa|gimana|cara|apa|siapa|berapa|kapan|unduh|jadwalkan|tolong)\b/i.test(
        value,
      ))
  )
    return;
  const prefix = question.prefix ?? (question.field === 'adegan' ? 'adegan ' : '');
  const detail =
    question.field === 'adegan' ? value.replace(/^adegan\s+/i, '').replace(/^aktif$/i, 'ini') : value;
  return [
    ...(question.before ?? []),
    question.request + ' ' + prefix + detail,
    ...(question.after ?? []),
  ].join('; ');
}
export class NeedAnswer extends Error {
  question: Question;
  constructor(question: Question) {
    super(question.prompt);
    this.question = question;
  }
}
