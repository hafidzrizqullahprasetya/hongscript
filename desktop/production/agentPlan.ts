import { openTool } from './agentTools.ts';
import { assist, nextNumber, duration, type Reply } from './hongAgent.ts';
import {
  type Doc,
  type Project,
  type Zone,
  castIds,
  durationLabel,
  minutes,
  name,
  sheet,
  sheets,
  update,
} from './model.ts';
import { addScene, newProject, resolve, setSceneCast, type SceneSpec } from './projects.ts';
import { preview, propose } from './revisions.ts';
import { days, planningIssues, slots, datedTime } from './schedule.ts';
import { castGroup, planReport, reportNames } from './planReports.ts';
import type { Screen } from './workflow.ts';
import type { Report } from './outputs.ts';
import template from './zona.json' with { type: 'json' };

type Idea = Pick<SceneSpec, 'set' | 'intExt' | 'dayNight' | 'players' | 'synopsis'>;
type FileKind = 'pdf' | 'excel' | 'csv';
export type Task = { mode: 'scenes'; text: string; count: number } | { mode: 'ask'; text: string };
export type Think = (
  request: Task,
) => Promise<{ answer?: string; scenes?: Idea[]; command?: string }>;
export type Result = {
  original?: Doc;
  next: Doc;
  steps: string[];
  scenes: string[];
  sceneIds: string[];
  calendar: string[];
  issues: string[];
  reports: { report: Report; format: FileKind }[];
  download: boolean;
  changed: boolean;
  generated: boolean;
  save: boolean;
};
export type Outcome = { reply: Reply; result?: Result };

const restricted =
  /\b(?:hapus\w*|reset|kirim\w*|unggah|publikasikan|bagikan|pribadi|private|rahasia|batalkan|jangan|tidak|nggak|gak|jgn|delete|timp[ao]|email|whatsapp)\b/i;
const create = /^(?:buat(?:kan)?|bikin(?:kan)?|mulai|tambah)\s+(?:proyek|projek|film)\b/i;
const brainstorm =
  /^(?:buat(?:kan)?|bikin(?:kan)?|tulis(?:kan)?|susun(?:kan)?|rancang(?:kan)?|generate|karangkan|pecah(?:kan)?|ubah)\s+(?:(?:ide|contoh|draf)\s+)?(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\s+(?:adegan|scene)\b/i;
const numbers = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan'];
const namedScene =
  /^(?:(?:tambah(?:kan|in)?|isi|buat(?:kan)?|bikin|masukkan|input)\s+)?(?:adegan|scene)\b/i;
const schedule =
  /^(?:jadwal(?:kan|in)|susun jadwal|bagi hari|atur jadwal|mulai syuting|syuting mulai|jadwal syuting|buat(?:kan)? jadwal)\b/i;
const check = /^(?:cek|periksa|lihat)\s+(?:(?:semua|potensi)\s+)?(?:bentrok|kendala|konflik)/i;
const reportCommand =
  /^(?:unduh|download|cetak|export|ekspor|siapkan|buat(?:kan)?|tampilkan|buka)\s+/i;
const isReport = (part: string) =>
  /^(?:laporan|pdf|excel|csv|jadwal ringkas|dood)\b/i.test(part.replace(reportCommand, ''));
const reportFormats = (part: string) =>
  [...new Set(part.toLowerCase().match(/\b(?:pdf|excel|csv)\b/g))] as FileKind[];
const stopwords =
  /^(?:(?:tolong|coba|mohon|bantu|aku|saya|dong|langsung|otomatis|sekalian|terus|kemudian|lalu|selanjutnya|dan)\s+)+/i;
const queryOnly =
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
    '(?:buat(?:kan)?|bikin(?:kan)?|tambah(?:kan|in)?|masukkan|input|jadwal(?:kan|in)|mulai syuting|syuting mulai|susun jadwal|atur jadwal|bagi hari|cek|periksa|unduh|download|cetak|ekspor|export|tampilkan|siapkan|ubah|ganti|pindah(?:kan)?|geser|urutkan|tulis(?:kan)?|karangkan|rancang|generate|simpan|hapus|kirim|buka|(?:adegan|scene)\\s*#?\\d+|(?:pdf|csv|excel)\\b)';
  const boundary = new RegExp(
    '(?:[,.:]+\\s*|\\s+(?:(?:lalu|kemudian|dan|terus|sekalian|setelah itu|selanjutnya)\\s+)+)(?=(?:(?:lalu|kemudian|dan|terus|sekalian|selanjutnya)\\s+)*' +
      verb +
      '\\b)',
    'gi',
  );
  return text
    .replace(/(?:->|→)/g, ';')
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
              .replace(/[,!.]+$/, '')
              .trim(),
          )
          .filter(Boolean),
      ),
    );
}
const normalise = (x: string) =>
  x
    .replace(
      /^(?:masukin|tambahin|masukkan|input|isi|buatkan|bikin)\s+(?=scene|adegan)/i,
      'Tambah ',
    )
    .replace(/^(?=adegan|scene)/i, 'Tambah ')
    .replace(/^(.+?\b(?:adegan|scene)\s*#?\d+[a-z]?)\s*[:-]\s*/i, '$1 di ');
function draftScene(fields: Partial<SceneSpec>, doc: Doc): SceneSpec {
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
    item.no.length > 20 ||
    item.set.length > 120 ||
    item.players.length > 360 ||
    item.synopsis.length > 800
  )
    throw Error('Ringkas nama atau deskripsi adegan ' + item.no + '.');
  return item;
}
function evidence(doc: Doc) {
  return days(doc).list.map((d) => ({
    date: d.date,
    day: d.day,
    detail: slots(doc, d.day)
      .timed.map(
        (t) =>
          t.s.scenes + ' (' + datedTime(d.date, t.start) + '–' + datedTime(d.date, t.end) + ')',
      )
      .join(', '),
  }));
}

const projectEdit =
  /^(?:ubah|ganti)\s+(?:judul|nama)\s+(?:proyek|projek|film)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;
const sceneEdit =
  /^(?:ubah|ganti)\s+(set|lokasi|unit|sinopsis|pemain)\s+(?:adegan|scene)\s+#?([\w.-]+)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;
const editable = {
  set: 'set',
  lokasi: 'location',
  unit: 'unit',
  sinopsis: 'synopsis',
  pemain: 'players',
} as const;

function editDetails(doc: Doc, match: RegExpMatchArray, steps: string[], sid?: string) {
  const [, label, number, text] = match;
  const field = editable[label.toLowerCase() as keyof typeof editable];
  const rows = sheets(doc).filter((row) =>
    number.toLowerCase() === 'ini'
      ? row.id === sid
      : row.scenes.toLowerCase() === number.toLowerCase(),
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
    field === 'synopsis'
      ? row.synopsis
      : field === 'players'
        ? castIds(doc, row)
            .map((id) => name(doc, id))
            .join(', ')
        : name(doc, row[field]);
  const next = update(doc, (copy) => {
    const target = sheet(copy, row.id);
    if (field === 'synopsis') target.synopsis = value;
    else if (field === 'players') {
      const names = value.split(/,|\s+dan\s+/i).map((item) => item.trim());
      if (names.some((item) => !item)) throw Error('Isi nama setiap pemain.');
      setSceneCast(copy, target, names.join(', '));
    } else target[field] = resolve(copy, field, value);
  });
  steps.push('Adegan ' + row.scenes + ' · ' + label + ' · ' + (before || 'kosong') + ' → ' + value);
  return next;
}

// All chat turns require inference. Only the text the user submitted goes to the
// model. Project-aware tools calculate their own answers from the current draft.
export async function askHongFilms(
  text: string,
  source: Doc | undefined,
  sid: string | undefined,
  screen: Screen | undefined,
  think: Think,
  previous?: Result,
): Promise<Outcome> {
  const raw = text.trim();
  if (!raw || raw.length > 2400) throw Error('Gunakan 1 sampai 2.400 karakter.');
  if (previous && previous.original !== source) throw Error('Proyek berubah. Buat pratinjau baru.');
  if (restricted.test(raw))
    return agentRun(raw, source, sid, screen, undefined, previous);
  const parts = clauses(raw);
  const first = parts[0] ?? '';
  // Scene generation already calls the model with a dedicated response schema.
  if (parts.some((part) => brainstorm.test(part)) && !raw.endsWith('?') && !queryOnly.test(first))
    return agentRun(raw, source, sid, screen, think, previous);
  const response = await think({ mode: 'ask', text: raw });
  if (!response.answer?.trim()) throw Error('AI belum memberikan jawaban. Coba lagi.');
  const structured = openTool(raw, !!source, !!sid) ||
    /^(?:ringkas|status|rangkum|rekap|buka|jelaskan|kenapa ada fitur|apa fungsi|mulai dari mana)\b/i.test(first) ||
    create.test(first) || namedScene.test(first) || schedule.test(first) || check.test(first) ||
    projectEdit.test(first) || sceneEdit.test(first) || isReport(first) ||
    /^(?:ubah|ganti|geser|pindahkan|tambah|buat|bikin|jadwalkan)\b/i.test(first) ||
    /\b(?:adegan|scene|pemain|durasi|jadwal|jam kerja|jam panggilan)\b/i.test(first) &&
      /^(?:berapa|kapan|siapa|di mana|lihat detail)\b/i.test(first);
  if (!structured && (!response.command || queryOnly.test(first) || raw.endsWith('?')))
    return { reply: { text: response.answer }, result: previous };
  const outcome = await agentRun(raw, source, sid, screen, async () => response, previous);
  if (!outcome.result && !outcome.reply.action && outcome.reply.text.startsWith('Saya belum paham'))
    return { reply: { text: response.answer }, result: previous };
  return outcome;
}

export async function agentRun(
  text: string,
  source?: Doc,
  sid?: string,
  screen?: Screen,
  think?: Think,
  previous?: Result,
): Promise<Outcome> {
  const raw = text
    .trim()
    .replace(/\bbikinin\b/gi, 'buatkan')
    .replace(/\b(buatkan|buat|bikin|tulis)\s+(?:aku|saya|gue)\s+/gi, '$1 ')
    .replace(/\bmasukin\b/gi, 'masukkan');
  if (!raw || raw.length > 2400) throw Error('Gunakan 1 sampai 2.400 karakter.');
  if (previous && previous.original !== source) throw Error('Proyek berubah. Buat pratinjau baru.');

  if (
    /\b(model (?:apa|ai|kamu|anda)|siapa (?:kamu|kamu ini|anda)|deepseek|qwen|llama|openai)\b/i.test(
      raw,
    )
  )
    return {
      reply: {
        text: 'Saya HongFilms AI. Saya membantu membuat adegan, menata draf jadwal dan menyiapkan laporan di perangkat ini.',
      },
      result: previous,
    };
  if (restricted.test(raw))
    return {
      reply: {
        text: 'Saya tidak menjalankan permintaan ini. Saya hanya bisa menyiapkan draf lokal dan laporan. Tidak ada data yang diubah atau dikirim.',
      },
      result: previous,
    };
  const tool = openTool(raw, !!source, !!sid);
  if (tool) {
    if (previous && tool.action) return { result: previous, reply: { text: 'Terapkan atau buang usulan sebelum membuka fitur lain.' } };
    return { reply: tool, result: previous };
  }
  const parts = clauses(raw);
  const first = parts[0] || '';
  const single = parts.length === 1;
  if (parts.some((part) => part.length > 600 && !brainstorm.test(part)))
    throw Error('Batasi tiap langkah sampai 600 karakter. Pisahkan dengan titik.');
  const existing = previous?.next ?? source;
  if (
    single &&
    /^(?:ringkas(?:an)?|status|rangkum|rekap)\s+(?:proyek|projek|project)(?: ini)?\??$/i.test(first)
  ) {
    if (!existing)
      return { reply: { text: 'Buka proyek atau buat draf untuk melihat ringkasannya.' } };
    const calendar = days(existing);
    const issues = calendar.list.reduce(
      (sum, day) => sum + planningIssues(existing, day.day).length,
      0,
    );
    const total = sheets(existing).reduce((sum, scene) => sum + minutes(scene), 0);
    const text = [
      existing.name + ' · ' + sheets(existing).length + ' adegan',
      'Total estimasi adegan ' + durationLabel(total) + '.',
      calendar.list.length +
        ' hari syuting, ' +
        calendar.unscheduled.length +
        ' adegan belum terjadwal, ' +
        calendar.reserve.length +
        ' di cadangan.',
      issues
        ? issues + ' kendala jadwal. Tulis “Cek bentrok” untuk melihat rinciannya.'
        : 'Belum ada kendala terdeteksi pada hari yang terjadwal.',
    ].join('\n');
    return { reply: { text }, result: previous };
  }
  const requestedFormats = reportFormats(first);
  const edit =
    !!existing &&
    (projectEdit.test(first) ||
      sceneEdit.test(first) ||
      /^(?:ubah|ganti)\s+(?:durasi|estimasi)\b|^(?:pindah(?:kan)?|geser)\b/i.test(first) ||
      (namedScene.test(first) && !!sheets(existing).length) ||
      schedule.test(first) ||
      check.test(first));
  const direct =
    !!existing &&
    isReport(first) &&
    requestedFormats.length > 0 &&
    (requestedFormats.length > 1 || /^(unduh|download|ekspor|export|siapkan)/i.test(first));
  const freeEdit =
    !!think &&
    !!existing &&
    single &&
    !edit &&
    !direct &&
    !brainstorm.test(first) &&
    /\b(?:ubah\w*|ganti\w*|diganti\w*|diubah\w*|pindah\w*|dipindah\w*|geser\w*|jadi\w*|revisi\w*)\b/i.test(
      first,
    );
  if (
    freeEdit ||
    queryOnly.test(first) ||
    raw.endsWith('?') ||
    (single && !brainstorm.test(first) && !direct && !edit && !previous)
  ) {
    const known = assist(raw, existing, sid, screen);
    const creative =
      /\b(?:ide|saran|dialog|inspirasi|contoh|rekomendasi|logline|karangkan|cerita|tips|sinopsis|bantu tulis)\b/i.test(
        first,
      );
    const suggest =
      creative &&
      !create.test(first) &&
      !namedScene.test(first) &&
      !schedule.test(first) &&
      !isReport(first);
    if (suggest && !think)
      return {
        reply: {
          text: 'Aktifkan penulisan cerita untuk saran kreatif. Kamu tetap bisa menuliskan rincian tiap adegan dan menyusun jadwal di perangkat ini.',
        },
        result: previous,
      };
    if (
      think &&
      (freeEdit ||
        suggest ||
        known.text.startsWith('Saya belum paham') ||
        (!existing &&
          known.action?.kind === 'project' &&
          !create.test(first) &&
          !namedScene.test(first) &&
          !queryOnly.test(first)))
    ) {
      const { answer, command } = await think({ mode: 'ask', text: raw });
      // Only local, previewable edits are accepted from a model. Never run an arbitrary reply.
      if (command && !existing)
        return { reply: { text: 'Buka proyek atau buat draf sebelum mengubahnya.' } };
      if (existing && command && !queryOnly.test(first) && !raw.endsWith('?')) {
        if (
          typeof command !== 'string' ||
          command.length > 600 ||
          restricted.test(command) ||
          clauses(command).length !== 1 ||
          !(
            projectEdit.test(command) ||
            sceneEdit.test(command) ||
            /^(?:Ubah durasi adegan (?:ini|\d+[a-z]?) jadi \d+ menit|Pindahkan adegan (?:ini|\d+[a-z]?) ke hari \d+)$/i.test(
              command,
            )
          )
        )
          throw Error('Usulan model tidak sesuai format. Sebutkan perubahan secara langsung.');
        const proposal = await agentRun(command, source, sid, screen, undefined, previous);
        if (!proposal.result?.changed || proposal.result === previous)
          throw Error('Belum ada usulan yang dapat diperiksa.');
        return {
          ...proposal,
          reply: { text: 'Periksa usulan perubahan sebelum menerapkannya.' },
        };
      }
      if (!answer) throw Error('Belum mendapat jawaban. Coba ulangi dengan kalimat lebih pendek.');
      return { reply: { text: answer }, result: previous };
    }
    if (previous) return { reply: { text: known.text }, result: previous };
    return { reply: known };
  }
  if (!parts.length || parts.length > 20) throw Error('Gunakan maksimal 20 perintah sekaligus.');

  if (!existing && !create.test(first) && !brainstorm.test(first))
    throw Error(
      'Mulai dengan judul, misalnya “Buat proyek Senja. Tambah adegan 1 di Halte, 1 jam.”',
    );
  let doc: Doc | undefined = existing;
  const steps = previous ? previous.steps.filter((x) => !x.includes('kendala terdeteksi')) : [],
    sceneIds = previous ? [...previous.sceneIds] : [];
  let changed = previous?.changed ?? false,
    generated = previous?.generated ?? false;
  const targets: { index: number; format: FileKind }[] = [];
  let wantCheck = false,
    save = previous?.save ?? false;
  function add(q: Doc, fields: Partial<SceneSpec>) {
    const r = draftScene(fields, q);
    const next = update(q, (x) => {
      sceneIds.push(addScene(x, r, 0));
    });
    changed = true;
    return next;
  }
  for (const [i, part] of parts.entries()) {
    const ideas = part.match(brainstorm);
    if (create.test(part) || (!doc && ideas)) {
      if (doc || i > 0)
        throw Error(
          'Buat proyek baru dari beranda. Untuk menambah adegan di proyek ini, hilangkan perintah buat proyek.',
        );
      const title = ideas
        ? 'Draf cerita'
        : part
            .replace(create, '')
            .replace(/^\s*(?:baru\b)?\s*(?:berjudul\b|judulnya\b|bernama\b|:)?\s*/i, '')
            .replace(/\s+(WIB|WIT|WITA)$/i, '')
            .replace(/^["“]|["”]$/g, '')
            .trim();
      if (!title || title.length > 120) throw Error('Isi judul proyek, maksimal 120 karakter.');
      const zone = (part.match(/\b(WIB|WIT|WITA)$/i)?.[1].toUpperCase() || 'WIB') as Zone;
      doc = newProject(template as unknown as Project, title, '', undefined, zone);
      steps.push('Proyek “' + title + '” · ' + zone);
      changed = true;
      if (!ideas) continue;
    }
    if (!doc) throw Error('Buka proyek lebih dahulu.');
    const title = part.match(projectEdit);
    const details = part.match(sceneEdit);
    if (title) {
      const value = title[1].trim();
      if (!value || value.length > 120) throw Error('Isi judul proyek, maksimal 120 karakter.');
      steps.push('Judul proyek · ' + doc.name + ' → ' + value);
      doc = update(doc, (copy) => {
        copy.name = value;
      });
      changed = true;
    } else if (details) {
      doc = editDetails(doc, details, steps, sid);
      changed = true;
    } else if (ideas) {
      if (!think)
        throw Error(
          'Penulisan cerita memerlukan AI aktif. Aktifkan pemrosesan instruksi bila tersedia, atau sebutkan tempat dan pemain untuk tiap adegan.',
        );
      const count = Number(ideas[1]) || numbers.indexOf(ideas[1].toLowerCase());
      if (count < 1 || count > 8 || generated)
        throw Error('Buat satu kelompok berisi 1 sampai 8 adegan per permintaan.');
      const suggestion = await think({ mode: 'scenes', count, text: part });
      if (suggestion.scenes?.length !== count)
        throw Error('Adegan belum lengkap. Coba lagi dengan deskripsi yang lebih singkat.');
      const time = duration(part.toLowerCase()) ?? 60;
      if (!Number.isInteger(time) || time < 1 || time > 1440)
        throw Error('Durasi per adegan minimal 1 menit dan maksimal 24 jam.');
      for (const r of suggestion.scenes) {
        if (
          ![r.set, r.players, r.synopsis].every((v) => typeof v === 'string' && v.trim()) ||
          !['INT', 'EXT'].includes(r.intExt) ||
          !['Pagi', 'Siang', 'Sore', 'Malam'].includes(r.dayNight)
        )
          throw Error('Isian adegan tidak lengkap. Ulangi permintaan.');
        doc = add(doc, {
          set: r.set,
          intExt: r.intExt,
          dayNight: r.dayNight,
          players: r.players,
          synopsis: r.synopsis,
          minutes: time,
        });
      }
      generated = true;
      steps.push(count + ' usulan adegan · ' + durationLabel(time) + ' per adegan');
    } else if (namedScene.test(part)) {
      const reply = assist(normalise(part), doc, sid, screen);
      if (reply.action?.kind !== 'scene') throw Error(reply.text);
      doc = add(doc, reply.action.fields);
      steps.push('Adegan ' + reply.action.fields.no + ' ditambahkan');
    } else if (schedule.test(part) || /^(ubah|ganti|pindah(?:kan)?|geser)\b/i.test(part)) {
      const reply = assist(part.replace(schedule, 'Jadwalkan semua'), doc, sid, screen);
      const a = reply.action;
      if (a?.kind === 'duration') {
        const scene = sheet(doc, a.sid);
        steps.push(
          'Adegan ' +
            scene.scenes +
            ' · ' +
            name(doc, scene.set) +
            ' · ' +
            durationLabel(minutes(scene)) +
            ' → ' +
            durationLabel(a.value),
        );
        doc = update(doc, (q) => {
          const sh = sheet(q, a.sid);
          sh.estHours = Math.floor(a.value / 60);
          sh.estMinutes = a.value % 60;
        });
      } else if (a?.kind === 'review') {
        doc = preview(doc, propose(doc, a.op), true, 'schedule').next;
        steps.push(
          a.op.kind === 'auto'
            ? 'Jadwal dibagi · target ' + durationLabel(a.op.minutes) + ' per hari'
            : reply.text,
        );
      } else throw Error(reply.text);
      changed = true;
    } else if (/^simpan(?:\s+(?:proyek|draf|jadwal|semua|perubahan))?$/i.test(part)) {
      save = true;
    } else if (check.test(part)) {
      wantCheck = true;
    } else if (isReport(part)) {
      const q = part.toLowerCase();
      if (
        /\b(?:hanya|khusus|tanggal|unit|periode|(?:hari\s*(?:ke[\s-]*)?|h)\d+)\b/.test(
          q.replace(/\bsemua unit\b/g, ''),
        )
      )
        throw Error('Untuk laporan dengan filter, pilih tanggal dan unit di tab Laporan.');
      const match = reportNames.findIndex(
        ([id, en]) => q.includes(id.toLowerCase()) || q.includes(en.toLowerCase()),
      );
      if (
        match < 0 &&
        !/dood|pemain|bentrok|konflik|kalender/.test(q) &&
        q
          .replace(
            /\b(?:unduh|download|cetak|export|ekspor|siapkan|buat(?:kan)?|tampilkan|buka|laporan|pdf|excel|csv|jadwal|syuting|dan|dalam|format|ke|sebagai|nya)\b/g,
            '',
          )
          .replace(/[,\s]/g, '')
      )
        throw Error('Nama laporan tidak dikenal. Contoh “siapkan PDF jadwal ringkas”.');
      const index =
        match >= 0
          ? match
          : /dood|pemain/.test(q)
            ? 5
            : /bentrok|konflik/.test(q)
              ? 10
              : /kalender/.test(q)
                ? 4
                : 0;
      const formats = reportFormats(q);
      if (!formats.length) formats.push('pdf');
      for (const format of formats)
        if (!targets.some((t) => t.index === index && t.format === format))
          targets.push({ index, format });
    } else {
      throw Error(
        'Langkah ' +
          (i + 1) +
          ' belum bisa dijalankan. Periksa bagian “' +
          part.slice(0, 85) +
          '”.',
      );
    }
  }
  if (!doc) throw Error('Buka proyek lebih dahulu.');
  const resultDoc = doc;
  const scenes = sceneIds.map((id) => {
    const r = sheet(resultDoc, id);
    return [
      r.scenes + ' · ' + name(resultDoc, r.set),
      name(resultDoc, r.intExt),
      name(resultDoc, r.dayNight),
      durationLabel(minutes(r)),
      castIds(resultDoc, r)
        .map((id) => name(resultDoc, id))
        .join(', '),
      name(resultDoc, r.location),
      name(resultDoc, r.unit),
      name(resultDoc, r.sequence),
      r.synopsis,
    ]
      .filter(Boolean)
      .join(' · ');
  });
  if (!targets.length && previous?.reports.length)
    for (const file of previous.reports) {
      const index = reportNames.findIndex(([name]) => name === file.report.title);
      if (index >= 0) targets.push({ index, format: file.format });
    }
  const calendar = days(doc);
  const issues = calendar.list.flatMap((d) =>
    planningIssues(resultDoc, d.day).map((issue) => 'Hari ' + d.day + ' · ' + issue.text),
  );
  if (wantCheck || (changed && calendar.list.length))
    steps.push(
      issues.length +
        ' kendala terdeteksi · ' +
        calendar.unscheduled.length +
        ' adegan belum terjadwal',
    );
  const before = new Map(source ? evidence(source).map((d) => [d.day, d]) : []);
  const summary = evidence(doc).map((d) => {
    const old = before.get(d.day);
    const diff = old && (old.date !== d.date || old.detail !== d.detail);
    return (
      'Hari ' +
      d.day +
      ' · ' +
      (diff ? old.date + ' · ' + old.detail + ' → ' : '') +
      d.date +
      ' · ' +
      d.detail
    );
  });
  if (targets.length > 6) throw Error('Pilih maksimal enam berkas per permintaan.');
  const reports = targets.map(({ index, format }) => {
    const report = planReport(resultDoc, index, castGroup(resultDoc), '', '', '', {
      numericMinutes: format !== 'pdf',
    });
    if (!report.sections.some((s) => s.rows.length))
      throw Error(
        'Laporan ' +
          report.title +
          ' kosong. Periksa data atau tambahkan “jadwalkan mulai 12 Januari 2027” sebelum ekspor.',
      );
    return { report, format };
  });
  const result = {
    save,
    original: source,
    next: doc,
    steps,
    scenes,
    sceneIds,
    calendar: summary,
    issues,
    reports,
    download: /\b(?:unduh|download)\b/i.test(raw),
    changed,
    generated,
  };
  const message = changed
    ? 'Draf ' + doc.name + ' siap diperiksa.'
    : doc.name + ' · ' + sheets(doc).length + ' adegan.';
  return {
    result,
    reply: {
      text: message,
      action:
        !changed && targets.length
          ? { kind: 'page', page: 'Laporan', report: targets[0].index }
          : undefined,
      label: 'Buka Laporan',
    },
  };
}
