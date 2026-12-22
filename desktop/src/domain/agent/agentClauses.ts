import { nextNumber } from './hongAgent.ts';
import {
  type Doc,
  castIds,
  edit as editScene,
  fraction,
  name,
  sheet,
  sheets,
  update,
} from '../model.ts';
import { resolve, setSceneCast, setSceneEpisode, type SceneSpec } from '../projects.ts';
import { datedTime, days, slots } from '../schedule.ts';
import type { FileKind } from './agentTypes.ts';

export const restricted =
  /\b(?:hapus\w*|reset|kirim\w*|unggah|publikasikan|bagikan|pribadi|private|rahasia|batalkan|jangan|tidak|nggak|gak|jgn|delete|timp[ao]|email|whatsapp)\b/i;
export const create = /^(?:buat(?:kan)?|bikin(?:kan)?|mulai|tambah)\s+(?:proyek|projek|film)\b/i;
export const brainstorm =
  /^(?:buat(?:kan)?|bikin(?:kan)?|tulis(?:kan)?|susun(?:kan)?|rancang(?:kan)?|generate|karangkan|pecah(?:kan)?|ubah)\s+(?:(?:ide|contoh|draf)\s+)?(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\s+(?:adegan|scene)\b/i;
export const numbers = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan'];
export const namedScene =
  /^(?:(?:tambah(?:kan|in)?|isi|buat(?:kan)?|bikin|masukkan|input)\s+)?(?:adegan|scene)\b/i;
export const schedule =
  /^(?:jadwal(?:kan|in)|susun jadwal|bagi hari|atur jadwal|mulai syuting|syuting mulai|jadwal syuting|buat(?:kan)? jadwal)\b/i;
export const check = /^(?:cek|periksa|lihat)\s+(?:(?:semua|potensi)\s+)?(?:bentrok|kendala|konflik)/i;
const reportCommand = /^(?:unduh|download|cetak|export|ekspor|siapkan|buat(?:kan)?|tampilkan|buka)\s+/i;
export const isReport = (part: string) =>
  /^(?:laporan|pdf|excel|csv|jadwal ringkas|dood)\b/i.test(part.replace(reportCommand, ''));
export const reportFormats = (part: string) =>
  [...new Set(part.toLowerCase().match(/\b(?:pdf|excel|csv)\b/g))] as FileKind[];
const stopwords =
  /^(?:(?:tolong|coba|mohon|bantu|aku|saya|dong|langsung|otomatis|sekalian|terus|kemudian|lalu|selanjutnya|dan)\s+)+/i;
export const queryOnly =
  /^(?:apa\b|bagaimana|gimana|cara\b|kenapa|mengapa|siapa|berapa|kapan|di mana|jelas|fungsi|untuk apa|apa bedanya|dari mana|mulai dari mana|bisakah kamu menjelaskan)/i;

function groupReportFormats(parts: string[]) {
  const tasks: string[] = [];
  const formatsOnly = /^(?:laporan\s+)?(?:pdf|excel|csv)(?:\s+(?:pdf|excel|csv))*$/i;
  for (const part of parts) {
    const last = tasks.at(-1);
    if (
      last &&
      isReport(last) &&
      /^(?:pdf|excel|csv)\b/i.test(part) &&
      (formatsOnly.test(last.replace(reportCommand, '')) || formatsOnly.test(part))
    ) {
      tasks[tasks.length - 1] += ' ' + part;
    } else {
      tasks.push(part);
    }
  }
  return tasks;
}

// Split only at another task, preserving names (Nara dan Bima) and field lists.
export function clauses(text: string) {
  const verb =
    '(?:buat(?:kan)?|bikin(?:kan)?|tambah(?:kan|in)?|nambah(?:kan|in)?|masukkan|input|jadwal(?:kan|in)|mulai syuting|syuting mulai|susun jadwal|atur jadwal|bagi hari|cek|periksa|lihat(?:kan|in)?|unduh|download|cetak|ekspor|export|tampilkan|siapkan|ubah|ganti|edit|ngedit|revisi|perbarui|update|setel|pindah(?:kan|in)?|geser|switch|alih(?:kan)?|pergi|masuk|menuju|balik|kembali|urutkan|tulis(?:kan)?|karangkan|rancang|generate|simpan|hapus|kirim|buka(?:kan|in)?|tautkan|pasang|hubungkan|duplikat|pecah|tutup|atur|catat|gabungkan|salin|(?:adegan|scene)\\s*#?\\d+|(?:pdf|csv|excel)\\b)';
  const boundary = new RegExp(
    '(?:[,.:]+\\s*|\\s+(?:(?:lalu|kemudian|dan|terus|sekalian|setelah itu|selanjutnya)\\s+)+)(?=(?:(?:lalu|kemudian|dan|terus|sekalian|selanjutnya)\\s+)*' +
      verb +
      '\\b)',
    'gi',
  );
  return text
    .replace(/(?:->|→)/g, ';')
    .replace(/\bcari dan ganti\b/gi, 'cari-ganti')
    .replace(
      /\s+(?:dengan|berisi|sebanyak)\s+((?:\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\s+(?:adegan|scene)\b)/gi,
      '; buatkan $1',
    )
    .replace(
      /\s+(?:lalu\s+|dan\s+)?(?:mulai syuting|syuting mulai|mulai tanggal)\s+(?=\d)/gi,
      '; jadwalkan mulai ',
    )
    .replace(/\b(jadwal(?:kan|in)|susun jadwal|atur jadwal)\s*;\s*jadwalkan/gi, 'jadwalkan')
    .replace(/\s+(?:lalu|kemudian|setelah itu|selanjutnya)\s+(?=(?:pdf|csv|excel)\b)/gi, ';')
    .split(/[;\n]+|(?<!\b(?:INT|EXT|No|SC))\.\s+(?=[A-Z])/)
    .flatMap((sentence) =>
      groupReportFormats(
        sentence
          .split(boundary)
          .map((x) =>
            x
              .trim()
              .replace(stopwords, '')
              .replace(/^cari-ganti/i, 'cari dan ganti')
              .replace(/[,!.]+$/, '')
              .trim(),
          )
          .filter(Boolean),
      ),
    );
}

export const normalise = (x: string) =>
  x
    .replace(/^(?:masukin|tambahin|masukkan|input|isi|buatkan|bikin)\s+(?=scene|adegan)/i, 'Tambah ')
    .replace(/^(?=adegan|scene)/i, 'Tambah ')
    .replace(/^(.+?\b(?:adegan|scene)\s*#?\d+[a-z]?)\s*[:-]\s*/i, '$1 di ');

export function draftScene(fields: Partial<SceneSpec>, doc: Doc): SceneSpec {
  const item = {
    no: nextNumber(doc),
    set: '',
    location: '',
    scriptDay: '',
    unit: '',
    dayNight: '',
    intExt: '',
    sequence: '',
    minutes: 60,
    pages: 8,
    synopsis: '',
    players: '',
    ...fields,
  };
  if (!item.set.trim())
    throw Error(
      'Di mana adegan ' +
        item.no +
        ' berlangsung? Contoh “adegan ' +
        item.no +
        ' di Terminal, 40 menit”.',
    );
  if (
    !item.no.trim() ||
    !Number.isInteger(item.minutes) ||
    item.minutes < 1 ||
    item.minutes > 1440 ||
    item.no.length > 20 ||
    item.set.length > 120 ||
    item.players.length > 360 ||
    item.synopsis.length > 800
  )
    throw Error('Ringkas nama atau deskripsi adegan ' + item.no + '.');
  return item;
}

export function evidence(doc: Doc) {
  return days(doc).list.map((d) => ({
    date: d.date,
    day: d.day,
    detail: slots(doc, d.day)
      .timed.map(
        (t) => t.s.scenes + ' (' + datedTime(d.date, t.start) + '–' + datedTime(d.date, t.end) + ')',
      )
      .join(', '),
  }));
}

export const projectEdit =
  /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel)\s+(?:judul|nama)\s+(?:proyek|projek|film)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;
export const sceneEdit =
  /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel)\s+(set|lokasi|unit|sinopsis|pemain|karakter|nomor|episode|hari cerita|waktu cerita|int\/ext|halaman)\s+(?:adegan|scene)\s+#?([\w.-]+)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;

const editable = {
  set: 'set',
  lokasi: 'location',
  unit: 'unit',
  sinopsis: 'synopsis',
  pemain: 'players',
  karakter: 'players',
  nomor: 'scenes',
  episode: 'sequence',
  'hari cerita': 'scriptDay',
  'waktu cerita': 'dayNight',
  'int/ext': 'intExt',
  halaman: 'eigths',
} as const;

export function editDetails(doc: Doc, match: RegExpMatchArray, steps: string[], sid?: string) {
  const [, label, number, text] = match;
  const field = editable[label.toLowerCase() as keyof typeof editable];
  const rows = sheets(doc).filter((row) =>
    number.toLowerCase() === 'ini' ? row.id === sid : row.scenes.toLowerCase() === number.toLowerCase(),
  );
  if (rows.length !== 1)
    throw Error(
      rows.length
        ? 'Nomor adegan muncul di beberapa episode. Edit langsung di Breakdown.'
        : 'Adegan ' + number + ' tidak ditemukan.',
    );
  const value = text.trim();
  if (!value || value.length > (field === 'synopsis' ? 600 : field === 'players' ? 360 : 120))
    throw Error('Periksa panjang isian ' + label + '.');
  const row = rows[0];
  const before =
    field === 'synopsis' || field === 'scenes'
      ? row[field]
      : field === 'eigths'
        ? fraction(row.eigths) || '0'
        : field === 'players'
          ? castIds(doc, row)
              .map((id) => name(doc, id))
              .join(', ')
          : name(doc, row[field]);
  const next = update(doc, (copy) => {
    const target = sheet(copy, row.id);
    if (field === 'synopsis') target.synopsis = value;
    else if (field === 'sequence') setSceneEpisode(copy, target, value);
    else if (field === 'scenes') {
      if (
        !/^[\w.-]{1,20}$/.test(value) ||
        sheets(copy).some(
          (other) =>
            other.id !== row.id &&
            other.sequence === row.sequence &&
            other.scenes.toLowerCase() === value.toLowerCase(),
        )
      )
        throw Error('Periksa nomor adegan. Nomor harus unik dalam satu episode.');
      editScene(copy, target.id, value, target.synopsis, target.comments);
    } else if (field === 'eigths') {
      const pages = /^(?:(\d{1,4})(?:\s+([1-7])\/8)?|([1-7])\/8)$/.exec(value);
      if (!pages) throw Error('Gunakan halaman utuh atau pecahan, misalnya 1 3/8.');
      target.eigths = Number(pages[1] || 0) * 8 + Number(pages[2] || pages[3] || 0);
    } else if (field === 'players') {
      const names = value.split(/,|\s+dan\s+/i).map((item) => item.trim());
      if (names.some((item) => !item)) throw Error('Isi nama setiap pemain.');
      setSceneCast(copy, target, names.join(', '));
    } else {
      if (field === 'intExt' && !/^(INT|EXT|INT\/EXT|I\/E)$/i.test(value))
        throw Error('Gunakan INT, EXT atau INT/EXT.');
      target[field] = resolve(copy, field, value);
    }
  });
  steps.push('Adegan ' + row.scenes + ' · ' + label + ' · ' + (before || 'kosong') + ' → ' + value);
  return next;
}
