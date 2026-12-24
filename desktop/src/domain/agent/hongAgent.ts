import { castIds, minutes, durationLabel, name, sheets, type Doc } from '../model.ts';
import { board, days, planningIssues, slots, datedTime } from '../schedule.ts';
import { iso } from '../planning.ts';
import { checkDate, type SceneSpec } from '../projects.ts';
import { reportNames } from '../planReports.ts';
import { workflow, type Screen } from '../workflow.ts';
import type { Operation } from '../revisions.ts';

export type Fill =
  { kind: 'project'; title: string } | { kind: 'scene'; fields: Partial<SceneSpec> };
export type Intent =
  | Fill
  | { kind: 'tool'; name: string }
  | {
      kind: 'page';
      page: 'Papan' | 'Kalender' | 'Breakdown' | 'Elemen' | 'DOOD' | 'Laporan' | 'Dasbor' | 'Call Sheet';
      viewer?: string;
      report?: number;
      date?: string;
      sid?: string;
    }
  | { kind: 'review'; op: Operation }
  | { kind: 'auto' }
  | { kind: 'duration'; sid: string; value: number }
  | { kind: 'topic'; chapter: number; step: number }
  | { kind: 'guide' };
export type Reply = { text: string; label?: string; action?: Intent };

// Small supervised nearest-neighbour classifier. Character trigrams handle
// spelling variations. Training and inference use only these public examples.
const examples = {
  guide: [
    'mulai dari mana',
    'bantu saya dari awal',
    'pandu saya sampai selesai',
    'apa langkah berikutnya',
    'cara pakai aplikasi',
    'minta petunjuk',
    'halo',
    'cara bikin jadwal syuting',
  ],
  project: [
    'buat proyek',
    'buatkan proyek baru',
    'bikin projek',
    'tambah proyek',
    'mulai film',
    'buat film baru',
  ],
  scene: [
    'tambah adegan',
    'tambahkan adegan di',
    'bikin scene',
    'buatkan adegan',
    'isi adegan',
    'masukkan adegan',
    'tambah scene di',
    'buat scene baru',
    'input adegan',
  ],
  duration: [
    'ubah durasi adegan menjadi menit',
    'ganti estimasi adegan',
    'ubah estimasi',
    'ganti durasi scene',
    'durasi adegan jadi jam',
  ],
  move: ['geser adegan ke hari', 'pindah scene ke hari', 'pindahkan adegan ke hari'],
  schedule: [
    'jadwalkan semua mulai',
    'bagi hari otomatis',
    'atur jadwal mulai',
    'susun jadwal syuting',
    'jadwalkan adegan',
    'jadwalkan semua adegan mulai jam per hari',
    'tutup hari',
  ],
  cast: [
    'siapa pemain adegan',
    'siapa saja di scene',
    'siapa karakter',
    'daftar pemain adegan',
    'siapa yang main',
  ],
  issues: ['cek bentrok', 'cek kendala', 'ada masalah apa', 'cek konflik jadwal', 'periksa jadwal'],
  calendar: ['lihat kalender', 'tanggal syuting', 'kalender produksi', 'atur hari libur'],
  work: [
    'apa itu dood',
    'lihat hari kerja pemain',
    'cek hari kerja',
    'kapan pemain dibutuhkan',
    'artinya dood',
  ],
  items: [
    'apa itu elemen',
    'buka elemen',
    'tambah properti',
    'apa itu red flag',
    'tandai pemain berhalangan',
    'tambah pemain',
    'cek ketersediaan',
  ],
  breakdown: [
    'apa itu breakdown',
    'buka breakdown',
    'rincian adegan',
    'edit adegan',
    'ubah lokasi adegan',
    'lengkapi adegan',
  ],
  board: ['papan', 'apa itu strip', 'lihat papan jadwal', 'kembali ke papan', 'stripboard'],
  report: [
    'unduh pdf',
    'ekspor laporan',
    'export excel',
    'cetak jadwal',
    'download pdf',
    'laporan csv',
    'cara simpan pdf',
  ],
};
type Tag = keyof typeof examples;
function features(s: string) {
  const terms = new Set<string>();
  for (const word of s.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (/^(tolong|dong|ya|mohon|aku|ingin|mau|saya|coba|bisa|gimana|bagaimana|caranya)$/.test(word))
      continue;
    const t = '^' + word + '$';
    terms.add(t);
    for (let i = 0; i <= t.length - 3; i++) terms.add(t.slice(i, i + 3));
  }
  return [...terms];
}
const samples = (Object.keys(examples) as Tag[]).flatMap((tag) =>
  examples[tag].map((s) => ({ tag, terms: features(s) })),
);
const weights = new Map<string, number>();
for (const row of samples) for (const t of row.terms) weights.set(t, (weights.get(t) || 0) + 1);
function vector(terms: string[]) {
  const values = terms.map((t) => 1 + Math.log((samples.length + 1) / (1 + (weights.get(t) || 0))));
  const norm = Math.hypot(...values) || 1;
  return new Map(terms.map((t, i) => [t, values[i] / norm]));
}
const trained = samples.map(({ terms, tag }) => ({ tag, v: vector(terms) }));
function classify(text: string) {
  const q = vector(features(text));
  const scores = trained
    .map(({ tag, v }) => ({ tag, score: [...v].reduce((a, [k, w]) => a + w * (q.get(k) || 0), 0) }))
    .sort((a, b) => b.score - a.score);
  if (scores[0].score < 0.37) return;
  const votes = new Map<Tag, number>();
  for (const { tag, score } of scores.slice(0, 3))
    votes.set(tag, (votes.get(tag) ?? 0) + score ** 3);
  return [...votes].sort((a, b) => b[1] - a[1])[0][0];
}
const months =
  'januari februari maret april mei juni juli agustus september oktober november desember'.split(
    ' ',
  );
const pad = (s: string | number) => String(s).padStart(2, '0');
export function readDate(q: string) {
  const iso = q.match(/\b\d{4}-\d\d-\d\d\b/);
  if (iso) return iso[0];
  const m = q.match(/\b(\d{1,2})[ /.-]([a-z]+|\d\d?)[ /.-](\d{4})\b/);
  if (m) return m[3] + '-' + pad(Number(m[2]) || months.indexOf(m[2]) + 1) + '-' + pad(m[1]);
}
export function duration(q: string) {
  const m = q.match(/(?:^|\s)(-?\d+(?:[.,]\d+)?)\s*(jam|menit|mnt)\b(?:\s*(\d+)\s*(?:menit|mnt))?/);
  if (!m) return;
  const n = Number(m[1].replace(',', '.'));
  return m[2] === 'jam' ? n * 60 + Number(m[3] || 0) : n;
}
export function nextNumber(p: Doc) {
  const used = new Set(sheets(p).map((x) => x.scenes));
  let n = 1;
  while (used.has(String(n))) n++;
  return String(n);
}
const fillScene = (raw: string, p: Doc, no?: string): Reply => {
  const cleaned = raw.replace(/(\d),(\d+)\s*jam\b/gi, '$1.$2 jam');
  const value = duration(cleaned.toLowerCase());
  if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 1440))
    return { text: 'Gunakan durasi 1 menit sampai 24 jam.' };
  const fields: Partial<SceneSpec> = { no: no || nextNumber(p), minutes: value ?? 60 };
  const actors: string[] = [];
  let listing = false;
  for (const item of cleaned
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const tag = item.match(
      /^(lokasi(?: syuting)?|unit|episode|sinopsis|ringkasan|pemain|karakter|tokoh|set)\s*:?\s+(.+)$/i,
    );
    if (tag) {
      const k = tag[1].toLowerCase();
      listing = ['pemain', 'karakter', 'tokoh'].includes(k);
      if (listing) actors.push(tag[2]);
      else if (k.startsWith('lokasi')) fields.location = tag[2];
      else if (k === 'unit' || k === 'set') fields[k] = tag[2];
      else if (k === 'episode') fields.sequence = tag[2];
      else fields.synopsis = tag[2];
      continue;
    }
    const place = item.match(
      /\b(?:di|set|tempat)\s+(.+?)(?=\s+(?:pagi|siang|sore|malam|subuh|senja|int|ext|durasi|selama|pemain|karakter|\d+\s*(?:menit|jam))\b|$)/i,
    );
    if (place) fields.set = place[1].trim();
    const time = item.match(/\b(pagi|siang|sore|malam|subuh|senja)\b/i)?.[1].toLowerCase();
    if (time) fields.dayNight = time[0].toUpperCase() + time.slice(1);
    const ie = item.match(/\b(INT\/EXT|INT|EXT)\b/i);
    if (ie) fields.intExt = ie[1].toUpperCase();
    const players = item.match(/\b(?:pemain|karakter|tokoh)\s*:?\s+(.+)$/i);
    if (players) {
      actors.push(players[1]);
      listing = true;
    } else if (listing && !time && !ie && !place && duration(item.toLowerCase()) === undefined)
      actors.push(item);
    else listing = false;
  }
  fields.players = actors.flatMap((x) => x.split(/\s+(?:dan|&)\s+/i)).join(', ');
  const used = sheets(p).some((x) => x.scenes.toLowerCase() === fields.no?.toLowerCase());
  return {
    text:
      [
        'Adegan ' + fields.no,
        fields.set || 'Isi tempat dalam cerita',
        fields.intExt,
        fields.dayNight,
        durationLabel(fields.minutes!) + (value === undefined ? ' (awal)' : ''),
        fields.players,
      ]
        .filter(Boolean)
        .join(' · ') +
      '. ' +
      (used
        ? 'Nomor ini sudah dipakai. Periksa episode atau ganti nomor di formulir.'
        : 'Periksa isian lalu pilih Tambahkan adegan.'),
    label: 'Periksa isian',
    action: { kind: 'scene', fields },
  };
};

// Retrieve only published help, never the free text or private fields in a script.
function explainFeature(q: string): Reply | undefined {
  const words = q
    .toLowerCase()
    .replace(/\bboneyard\b/g, 'cadangan atau belum terjadwal')
    .replace(/\bday break\b/g, 'tutup hari')
    .replace(/\bsub[- ]board\b/g, 'subpapan')
    .replace(/\bshoot time\b/g, 'estimasi syuting')
    .replace(/\bscreen time\b/g, 'durasi layar')
    .replace(/nya\b/g, '')
    .replace(
      /\b(?:manfaat|harus|berguna|digunakan|untuk|buat|dipakai|fungsi|guna|tujuan|maksud|arti|fitur|menu|tombol|kenapa|mengapa|kapan|jelaskan|jelasin|apa|itu|ini|ada|nya|sih|dong|tolong|di|cara|caranya|bagaimana|gimana|memakai|menggunakan|pakai|perlu|saya|yang|kok)\b/g,
      ' ',
    )
    .match(/[a-z0-9]+/g)
    ?.filter((x) => x.length >= 2);
  if (!words?.length) return;
  const results = workflow
    .flatMap((chapter, i) =>
      chapter.steps.map(([path, body], step) => {
        const wordsIn = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g));
        const title = wordsIn(path),
          heading = wordsIn(chapter.title),
          detail = wordsIn(body);
        const score = words.reduce(
          (n, w) => n + (title.has(w) ? 6 : heading.has(w) ? 2 : detail.has(w) ? 1 : 0),
          0,
        );
        return { path, body, score, chapter: i, step };
      }),
    )
    .sort((a, b) => b.score - a.score);
  const hit = results[0];
  if (hit.score < Math.max(2, words.length * 2)) return;
  return {
    text: hit.path + '. ' + hit.body,
    label: 'Baca bab ' + (hit.chapter + 1),
    action: { kind: 'topic', chapter: hit.chapter, step: hit.step },
  };
}
export function assist(input: string, p?: Doc, sid?: string, screen?: Screen): Reply {
  const raw = input
    .slice(0, 600)
    .trim()
    .replace(/[.!?]+$/, '');
  const q = raw.toLowerCase();
  const fallback = {
    text: 'Saya belum paham. Coba tulis tujuanmu, misalnya “mulai dari mana”, “tambah adegan 1 di Kedai Ratih” atau “unduh PDF”.',
  };
  if (
    /\b(hapus\w*|reset|kirim\w*|pribadi|private|rahasia|batalkan|jangan|tidak|nggak|gak|jgn|delete)\b/.test(
      q,
    )
  )
    return {
      text: 'Saya tidak menjalankan perintah ini. Data tetap sama. Saya bisa menyiapkan isian, memeriksa jadwal dan memandu ekspor.',
    };
  const no = q
    .match(/\b(?:adegan|scene|sc\.?)\s*(?:(?:nomor|no\.?)\s*)?#?(\d+[a-z]?)\b/)?.[1]
    .toUpperCase();
  if (
    /\b(?:adegan|scene)\s+\d+[a-z]?\s*(?:dan|&|sampai|-|,)\s*(?:(?:adegan|scene)\s+)?\d+(?:[a-z])?\b(?!\s*(?:menit|jam|mnt))/.test(
      q,
    )
  )
    return {
      text: 'Pilih satu nomor adegan per perintah agar saya bisa menyiapkan isian dengan tepat.',
    };
  if (
    !no &&
    /\b(?:kenapa|mengapa|apa itu|apa manfaat|manfaat|fungsi\w*|guna\w*|tujuan\w*|maksud\w*|jelas(?:kan|in)|buat apa|untuk apa|cara pakai|cara menggunakan|kapan pakai|apa bedanya)\b/.test(
      q,
    )
  ) {
    if (/\b(?:fitur|tab|layar|menu|halaman|tombol) ini\b/.test(q)) {
      const chapter = screen
        ? workflow.findIndex((c, i) => i >= 3 && c.screen === screen)
        : p
          ? 1
          : 0;
      const current = workflow[chapter];
      return {
        text: current.why + ' ' + current.steps[0][0] + '. ' + current.steps[0][1],
        label: 'Baca bab ' + (chapter + 1),
        action: { kind: 'topic', chapter, step: 0 },
      };
    }
    if (!/^apa itu (dood|strip|breakdown|elemen|red flag)$/.test(q))
      return explainFeature(q) ?? fallback;
  }
  const tag = /\b(?:buat(?:kan)?|bikin|tambah|mulai)\s+(?:proyek|projek|film)\b/.test(q)
    ? 'project'
    : /\b(?:berapa|kapan|jam berapa|tanggal berapa|hari apa|di mana|dimana|lihat detail)\b/.test(
          q,
        ) && /\b(?:adegan|scene)\b/.test(q)
      ? 'detail'
      : /\b(?:siapa|siapa saja)\b.*\b(?:pemain|karakter|main)\b/.test(q)
        ? 'cast'
        : /\b(?:pindah(?:kan)?|geser)\b.*\bhari\b/.test(q)
          ? 'move'
          : /\b(?:tambah(?:kan)?|buat(?:kan)?|bikin|isi|masukkan|input)\s+(?:adegan|scene)\b/.test(
                q,
              )
            ? 'scene'
            : /\b(?:laporan|pdf|ekspor|export|cetak|excel|csv)\b/.test(q)
              ? 'report'
              : /\b(?:jadwalkan|jadwalin|bagi hari|susun jadwal)\b/.test(q)
                ? 'schedule'
                : /\b(?:ubah|ganti)\b.*\b(?:durasi|estimasi|menit|jam)\b/.test(q)
                  ? 'duration'
                  : classify(q);
  if (!tag) return explainFeature(q) ?? fallback;
  if (!p && tag === 'guide')
    return {
      text: workflow[0].why,
      label: 'Baca alur kerja',
      action: { kind: 'topic', chapter: 0, step: 0 },
    };
  if (!p) {
    const title =
      tag === 'project'
        ? raw
            .replace(
              /^.*?\b(?:proy[eé]k|projek|film)\s*(?:baru\b)?\s*(?:berjudul\b|judulnya\b|bernama\b|:)?\s*/i,
              '',
            )
            .replace(/^["“]|["”]$/g, '')
            .slice(0, 120)
        : '';
    return {
      text:
        (title ? 'Judul usulan “' + title + '”. ' : '') +
        'Pilih zona waktu dan tanggal pertama. Setelah proyek dibuka, lanjutkan ke Ketik adegan atau Impor naskah. Alur kerja lengkap menjelaskan setiap menu.',
      label: 'Buat proyek',
      action: { kind: 'project', title },
    };
  }
  const rows = sheets(p);
  if (tag === 'project')
    return { text: 'Tunggu status Tersimpan lokal, lalu tutup proyek ini. Pilih Buat proyek di beranda.' };
  if (tag === 'scene') return fillScene(raw, p, no);
  if (!rows.length)
    return {
      text: 'Proyek masih kosong. Pilih Ketik adegan atau beri perintah seperti “tambah adegan 1 di Halte, 45 menit”.',
      label: 'Ketik adegan',
      action: { kind: 'scene', fields: { no: '1' } },
    };
  const cal = days(p);
  const found = rows.filter((x) =>
    no ? x.scenes.toLowerCase() === no.toLowerCase() : x.id === sid,
  );
  const row = found[0];
  const pending = cal.unscheduled.length;
  const schedule: Reply = {
    text: 'Isi tanggal syuting pertama dan target waktu per hari. Tinjau hasilnya, lalu pilih Terapkan ke draf.',
    label: 'Bagi hari otomatis',
    action: { kind: 'auto' },
  };
  const route = (
    page: Extract<Intent, { kind: 'page' }>['page'],
    text: string,
    report?: number,
    scene?: string,
  ): Reply => ({ text, label: 'Buka ' + page, action: { kind: 'page', page, report, sid: scene } });
  if (['move', 'duration', 'cast', 'breakdown', 'detail'].includes(tag) && found.length !== 1)
    return {
      text: found.length
        ? 'Nomor ini ada di beberapa episode. Pilih adegannya lalu ulangi tanpa nomor.'
        : 'Adegan tidak ditemukan. Periksa nomor di Papan.',
    };
  switch (tag) {
    case 'guide':
      return {
        text: 'Di panduan, baca tujuan setiap bab dan pilih langkah yang ingin dicoba di proyek. Mulai dengan rincian Breakdown, lalu periksa kebutuhan dan susun jadwal.',
        label: 'Baca alur kerja',
        action: { kind: 'guide' },
      };
    case 'duration': {
      if (!/\b(?:ubah|ganti|jadikan|menjadi|jadi|set|koreksi)\b/.test(q))
        return route(
          'Breakdown',
          'Estimasi syuting adegan ' + row.scenes + ' adalah ' + durationLabel(minutes(row)) + '.',
          undefined,
          row.id,
        );
      const value = duration(q);
      if (!value || !Number.isInteger(value) || value < 1 || value > 1440)
        return {
          text: 'Contoh perintah “ubah durasi adegan 1 menjadi 1 jam 30 menit”. Gunakan 1 menit sampai 24 jam.',
        };
      return {
        text:
          'Adegan ' +
          row.scenes +
          ' · ' +
          name(p, row.set) +
          '. Estimasi syuting berubah dari ' +
          durationLabel(minutes(row)) +
          ' menjadi ' +
          durationLabel(value) +
          '. Periksa kembali jam syuting setelah perubahan.',
        label: 'Ubah durasi di draf',
        action: { kind: 'duration', sid: row.id, value },
      };
    }
    case 'move': {
      if (!/\b(?:pindah(?:kan)?|geser)\b/.test(q)) return fallback;
      const target = cal.list.find((d) => d.day === Number(q.match(/\bhari\s*(\d+)/)?.[1]));
      if (!target)
        return { text: 'Pilih hari tujuan yang sudah ada. Contoh “pindahkan adegan 2 ke hari 1”.' };
      if (target.ids.includes(row.id)) return { text: 'Adegan ini sudah berada pada hari tujuan.' };
      return {
        text:
          'Pindahkan adegan ' +
          row.scenes +
          ' ke akhir hari ' +
          target.day +
          ' (' +
          target.date +
          '). Periksa jam baru sebelum menerapkan.',
        label: 'Tinjau perpindahan',
        action: {
          kind: 'review',
          op: { kind: 'move', sid: row.id, before: target.boundary, reserve: false },
        },
      };
    }
    case 'schedule': {
      if (!pending)
        return route(
          'Kalender',
          'Tidak ada adegan yang menunggu di papan aktif. Periksa hari syuting di kalender.',
        );
      if (no)
        return {
          text:
            'Untuk satu adegan, pilih hari yang sudah ada. Contoh “pindahkan adegan ' +
            no +
            ' ke hari 1”.',
        };
      const date = readDate(q);
      if (!date && /mulai|tanggal|besok|lusa|kemarin|hari ini/.test(q))
        return {
          ...schedule,
          text: 'Masukkan tanggal lengkap, misalnya 12 Januari 2027, atau pilih tanggal di formulir.',
        };
      if (date && cal.list.length)
        return {
          ...schedule,
          text: 'Sudah ada hari syuting. Adegan baru akan dilanjutkan setelah hari terakhir. Periksa kalender sebelum membagi hari.',
        };
      const start = date || iso(board(p).main.calendar.prodStart);
      if (!start) return schedule;
      try {
        checkDate(start);
      } catch {
        return { text: 'Tanggal tidak valid. Contoh “jadwalkan semua mulai 12 Januari 2027”.' };
      }
      const value = duration(q) ?? 360;
      if (value < 1 || value > 1440 || !Number.isInteger(value))
        return { text: 'Masukkan target 1 menit sampai 24 jam per hari.' };
      return {
        text:
          pending +
          ' adegan belum terjadwal. ' +
          (cal.list.length ? 'Lanjut setelah hari terakhir' : 'Mulai ' + start) +
          ', target ' +
          durationLabel(value) +
          ' per hari. Hari libur mengikuti kalender.',
        label: 'Tinjau jadwal',
        action: {
          kind: 'review',
          op: { kind: 'auto', start, minutes: value, by: 'minutes', reset: false },
        },
      };
    }
    case 'detail': {
      const day = cal.list.find((d) => d.ids.includes(row.id));
      const timed = day ? slots(p, day.day).timed.find((r) => r.s.id === row.id) : undefined;
      const when =
        day && timed
          ? 'Hari ' +
            day.day +
            ' · ' +
            day.date +
            ' · ' +
            datedTime(day.date, timed.start) +
            '–' +
            datedTime(day.date, timed.end)
          : cal.reserve.includes(row.id)
            ? 'Di cadangan'
            : pending && cal.unscheduled.includes(row.id)
              ? 'Belum terjadwal'
              : 'Tidak ada di papan aktif';
      return route(
        'Breakdown',
        [
          'Adegan ' + row.scenes,
          name(p, row.set),
          name(p, row.location),
          durationLabel(minutes(row)),
          when,
        ]
          .filter(Boolean)
          .join(' · ') + '.',
        undefined,
        row.id,
      );
    }
    case 'cast':
      return route(
        'Breakdown',
        'Adegan ' +
          row.scenes +
          ' · ' +
          name(p, row.set) +
          '. Karakter yang tercatat di naskah ' +
          (castIds(p, row)
            .map((id) => name(p, id))
            .join(', ') || 'belum tersedia') +
          '.',
        undefined,
        row.id,
      );
    case 'issues': {
      const issues = cal.list.flatMap((d) => planningIssues(p, d.day));
      return route(
        'Laporan',
        cal.list.length +
          ' hari syuting · ' +
          pending +
          ' belum terjadwal · ' +
          issues.length +
          ' kendala terdeteksi. ' +
          (issues[0]?.text ?? 'Periksa juga ketersediaan pemain.'),
        10,
      );
    }
    case 'calendar':
      return route(
        'Kalender',
        'Pilih tanggal untuk menandai hari libur. Di Hari kerja, atur tanggal mulai dan hari aktif.',
      );
    case 'work':
      return route(
        'DOOD',
        'DOOD adalah tabel hari kerja. Baris menunjukkan pemain atau kebutuhan, kolom menunjukkan tanggal. Pilih kode untuk melihat adegannya.',
      );
    case 'items':
      return route(
        'Elemen',
        'Elemen adalah kebutuhan syuting, seperti pemain dan properti. Pilih nama lalu Red Flag untuk menandai tanggal tidak tersedia. Pakai Breakdown untuk memasukkannya ke adegan.',
      );
    case 'breakdown':
      return route(
        'Breakdown',
        'Breakdown berisi rincian adegan ' +
          row.scenes +
          '. Pilih Edit untuk mengubah isinya atau Tambah elemen untuk memasukkan pemain dan properti.',
        undefined,
        row.id,
      );
    case 'board':
      return route(
        'Papan',
        'Setiap baris berwarna adalah satu adegan atau strip. Pilih adegan terakhir untuk hari itu lalu klik Tutup hari.',
      );
    case 'report': {
      const i = reportNames.findIndex(
        ([id, en]) => q.includes(id.toLowerCase()) || q.includes(en.toLowerCase()),
      );
      const report =
        i >= 0
          ? i
          : /dood|pemain/.test(q)
            ? 5
            : /bentrok|konflik/.test(q)
              ? 10
              : /kalender/.test(q)
                ? 4
                : 0;
      if (!cal.list.length && pending && [0, 1, 2, 4, 5, 6, 9].includes(report))
        return {
          ...schedule,
          text:
            'Jadwal belum memiliki hari syuting. ' +
            schedule.text +
            ' Buka Laporan untuk mengunduh PDF.',
        };
      return route(
        'Laporan',
        reportNames[report][0] +
          '. Periksa pratinjau lalu pilih ' +
          (/excel/.test(q) ? 'Excel' : /csv/.test(q) ? 'CSV' : 'Cetak / PDF → Unduh PDF') +
          '.',
        report,
      );
    }
    default:
      return fallback;
  }
}
