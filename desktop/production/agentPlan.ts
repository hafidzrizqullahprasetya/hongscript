import {
  approvePreview,
  cancelTask,
  destinationFor,
  taskScreen,
  agendaDefault,
  untitledAgenda,
} from './agentTask.ts';
import {
  inScope,
  scopeReply,
  unrelatedQuestion,
  isGreeting,
  asksForHelp,
  projectIdentity,
} from './agentScope.ts';
import { recallElements } from './agentMemory.ts';
import { clarify, NeedAnswer, settleQuestion, resume, type Question } from './agentClarify.ts';
import { workflowLoop, type Loop, type Progress } from './agentLoop.ts';
import type { Call } from './agentActions.ts';
import { attachRemembered, type Focus } from './agentExecute.ts';
import { followUp, memory, type Turn, type Memory } from './conversation.ts';
import { dayReply, draftLookup, agendaReply, boardReply } from './agentDay.ts';
import { openTool } from './agentTools.ts';
import { assist, nextNumber, duration, type Reply } from './hongAgent.ts';
import {
  type Doc,
  type Project,
  type Zone,
  castIds,
  durationLabel,
  fraction,
  edit as editScene,
  minutes,
  name,
  sheet,
  sheets,
  update,
} from './model.ts';
import {
  addScene,
  newProject,
  resolve,
  setSceneCast,
  setSceneEpisode,
  type SceneSpec,
} from './projects.ts';
import { preview, propose } from './revisions.ts';
import { days, planningIssues, slots, datedTime } from './schedule.ts';
import { castGroup, planReport, reportNames } from './planReports.ts';
import type { Screen } from './workflow.ts';
import type { Report } from './outputs.ts';
import template from './zona.json' with { type: 'json' };

type Idea = Pick<SceneSpec, 'set' | 'intExt' | 'dayNight' | 'players' | 'synopsis'>;
type FileKind = 'pdf' | 'excel' | 'csv';
export type Task = (
  | { mode: 'scenes'; text: string; count: number }
  | { mode: 'ask'; text: string }
  | {
      mode: 'explain';
      text: string;
      screen: Screen | 'Beranda';
      topic: 'proyek' | 'ringkasan' | 'percakapan';
    }
) & {
  history?: Memory;
};
export type Think = (request: Task) => Promise<{
  answer?: string;
  offTopic?: boolean;
  scenes?: Idea[];
  command?: string;
  tool?:
    | Call
    | { name: 'langkah_berikut'; perintah: string; lanjut: 'ya' | 'tidak' }
    | { name: 'contoh_adegan'; jumlah: string }
    | { name: 'breakdown_harian'; hari: string }
    | { name: 'buka_fitur'; tujuan: string }
    | { name: 'siapkan_laporan'; laporan: string; format: FileKind }
    | { name: 'ringkas_proyek' | 'cek_bentrok' | 'tambah_adegan' };
}>;
export type Result = {
  original?: Doc;
  focus?: Focus;
  destination?: Screen;
  date?: string;
  defaultAgenda?: boolean;
  direct?: boolean;
  activities?: string[];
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
export type Outcome = {
  reply: Reply;
  reveal?: Focus;
  approved?: boolean;
  question?: Question;
  result?: Result;
  newScene?: Partial<SceneSpec>;
};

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
const reportCommand = /^(?:unduh|download|cetak|export|ekspor|siapkan|buat(?:kan)?|tampilkan|buka)\s+/i;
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
    '(?:buat(?:kan)?|bikin(?:kan)?|tambah(?:kan|in)?|masukkan|input|jadwal(?:kan|in)|mulai syuting|syuting mulai|susun jadwal|atur jadwal|bagi hari|cek|periksa|unduh|download|cetak|ekspor|export|tampilkan|siapkan|ubah|ganti|pindah(?:kan)?|geser|urutkan|tulis(?:kan)?|karangkan|rancang|generate|simpan|hapus|kirim|buka|tautkan|pasang|hubungkan|duplikat|pecah|tutup|atur|catat|gabungkan|salin|(?:adegan|scene)\\s*#?\\d+|(?:pdf|csv|excel)\\b)';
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
const normalise = (x: string) =>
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
function evidence(doc: Doc) {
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

const projectEdit =
  /^(?:ubah|ganti)\s+(?:judul|nama)\s+(?:proyek|projek|film)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;
const sceneEdit =
  /^(?:ubah|ganti)\s+(set|lokasi|unit|sinopsis|pemain|karakter|nomor|episode|hari cerita|waktu cerita|int\/ext|halaman)\s+(?:adegan|scene)\s+#?([\w.-]+)\s+(?:menjadi|jadi|ke)\s+(.+)$/i;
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

function editDetails(doc: Doc, match: RegExpMatchArray, steps: string[], sid?: string) {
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

// Resolve follow-ups within the current conversation. Never replay previous commands.
export async function askHongFilms(
  text: string,
  source: Doc | undefined,
  sid: string | undefined,
  screen: Screen | undefined,
  think: Think,
  previous?: Result,
  turns: Turn[] = [],
  prior?: Outcome,
  progress?: Progress,
  remembered?: Focus,
): Promise<Outcome> {
  const answer = text.trim();
  if ((previous?.changed || prior?.question || prior?.newScene) && cancelTask.test(answer))
    return { reply: { text: 'Dibatalkan. Draf tetap seperti semula.' } };
  if (approvePreview.test(answer)) {
    if (prior?.question) return { ...prior, reply: { text: prior.question.prompt } };
    if (previous?.changed && previous.original === source && prior?.result === previous)
      return { approved: true, result: previous, reply: { text: 'Perubahan disetujui.' } };
    return { reply: { text: 'Belum ada pratinjau aktif untuk diterapkan.' } };
  }
  if (!answer || answer.length > 2400) throw Error('Gunakan 1 sampai 2.400 karakter.');
  const history = memory(turns);
  const isHelp =
    asksForHelp(answer) || /^jelaskan (?:ini|itu|lagi|tadi|lebih|yang|maksud)/i.test(answer);
  const identity = projectIdentity(answer);
  const sensitive = /\b(?:pribadi|private|rahasia|password|email|whatsapp)\b/i.test(answer);
  const unrelated = unrelatedQuestion(answer);
  const lookup =
    !sensitive && !unrelated && !prior?.question && draftLookup(answer, history.at(-1)?.question);
  if (lookup) {
    if (previous && previous.original !== source) throw Error('Proyek berubah. Buat pratinjau baru.');
    const active = previous?.next ?? source;
    if (!active) return { reply: { text: 'Buka proyek untuk membaca jadwal dan agenda.' } };
    progress?.(lookup.kind === 'board' ? 'Membaca papan aktif' : 'Memeriksa Kalender', []);
    const reply =
      lookup.kind === 'board'
        ? boardReply(active, !!previous)
        : agendaReply(active, lookup.date, !!previous);
    return { reply, result: previous };
  }
  async function explain(): Promise<Outcome> {
    const last = history.at(-1);
    const summary =
      !!last &&
      (projectIdentity(last.question) ||
        /ringkas_proyek|ringkas(?:an)? proyek|status proyek|rekap proyek/i.test(
          last.question + ' ' + last.reply,
        ));
    const doc = previous?.original === source && previous ? previous.next : source;
    const topic =
      identity && doc
        ? 'proyek'
        : doc && summary && !/\b(?:elemen|kalender|dood|laporan|breakdown|papan)\b/i.test(answer)
          ? 'ringkasan'
          : 'percakapan';
    const response = await think({
      mode: 'explain',
      text: answer,
      topic,
      screen: screen ?? 'Beranda',
      ...(history.length ? { history } : {}),
    });
    if (!response.answer?.trim() || response.command || response.tool)
      throw Error('Belum mendapat penjelasan. Coba lagi.');
    let text = response.answer;
    if (doc && !response.offTopic && text !== scopeReply) {
      if (topic === 'proyek')
        text = '**' + doc.name + '**' + (screen ? ' · ' + screen : '') + '\n\n' + text;
      if (topic === 'ringkasan') {
        const calendar = days(doc);
        const issues = calendar.list.reduce((sum, d) => sum + planningIssues(doc, d.day).length, 0);
        const facts = [
          sheets(doc).length + ' adegan',
          calendar.list.length + ' hari syuting',
          calendar.unscheduled.length + ' belum terjadwal',
          calendar.reserve.length + ' cadangan',
          issues + ' kendala',
        ];
        text = '**' + doc.name + '**\n' + facts.join(' · ') + '\n\n' + text;
      }
    }
    return { reply: { text }, result: previous, question: prior?.question, newScene: prior?.newScene };
  }
  if (
    !unrelated &&
    !sensitive &&
    (identity || isHelp) &&
    !/^(?:ubah|tambah|ganti|buat|buka|hapus|kerjakan|siapkan|unduh)\w*\b/i.test(answer)
  )
    return explain();
  if (
    !unrelated &&
    isGreeting(answer) &&
    !cancelTask.test(answer) &&
    !/^(?:oke?|ya|tes|test)[.! ]*$/i.test(answer)
  ) {
    const response = await think({ mode: 'ask', text: answer, ...(history.length ? { history } : {}) });
    if (!response.answer?.trim()) throw Error('AI belum memberikan jawaban. Coba lagi.');
    return {
      reply: { text: response.answer },
      result: previous,
      question: prior?.question,
      newScene: prior?.newScene,
    };
  }
  const settled = prior?.question && settleQuestion(prior.question, answer);
  const pending =
    prior?.question && settled?.outcome === 'submitted'
      ? { ...prior.question, answers: settled.answers }
      : undefined;
  const place =
    prior?.newScene &&
    !/^(?:di |set |tempat |lokasinya|terserah|bebas|pilih |langsung|coba|ya|iya|oke|gas|emang|format|bisa|halo|hai|susun|atur|versi|kalau)/i.test(
      answer,
    ) &&
    !inScope(answer, false)
      ? resume({ request: 'di', field: 'nama', prompt: '', placeholder: '', choices: [] }, answer)
      : undefined;
  let raw = settled?.outcome === 'submitted' ? settled.request : (place ?? answer);
  if (
    previous?.defaultAgenda &&
    previous.date &&
    /^(?:rapat|fitting|latihan|perjalanan|nama(?:nya)? |ganti nama |ubah nama )/i.test(answer)
  ) {
    raw =
      'Buat agenda ' +
      answer.replace(/^(?:(?:ganti|ubah) )?nama(?:nya)? (?:jadi )?/i, '') +
      ' tanggal ' +
      previous.date;
  }
  // A new task starts from the live document. A correction or explicit
  // continuation can still build on the open proposal.
  const target = taskScreen(raw);
  const newTask =
    /^(?:(?:tolong|coba|langsung|bisa|kamu|bantu)\s+)*(?:tambah\w*|buat\w*|bikin\w*|duplikat\w*|kerjakan|jalankan|urus)\b/i.test(
      raw,
    );
  if (
    previous &&
    source &&
    !/\b(?:usulan|pratinjau|sekalian|juga|lagi|lanjut\w*|yang tadi|yang (?:pertama|kedua|ketiga))\b/i.test(
      raw,
    ) &&
    ((target &&
      previous.destination &&
      target !== previous.destination &&
      !/^(?:cek|periksa|siapkan|unduh)/i.test(raw)) ||
      (newTask && !(previous.generated && target === 'Breakdown')))
  ) {
    previous = undefined;
    prior = undefined;
  }
  if (!raw || raw.length > 2400) throw Error('Gunakan 1 sampai 2.400 karakter.');
  if (previous && previous.original !== source) throw Error('Proyek berubah. Buat pratinjau baru.');
  if (restricted.test(raw.replace(/\btidak tersedia\b/gi, 'berhalangan')))
    return agentRun(raw, source, sid, screen, undefined, previous);
  if (
    (unrelatedQuestion(answer) &&
      !(prior?.question?.request.match(/halaman/i) && /^(?:\d+ )?\d+\/8$/.test(answer))) ||
    (unrelatedQuestion(raw) && raw !== answer)
  )
    return {
      reply: { text: scopeReply },
      question: prior?.question,
      result: previous,
      newScene: prior?.newScene,
    };
  // Unknown wording gets a read-only model turn. Only an explicit domain
  // request is eligible for the tool planner, even if the model suggests an edit.
  if (!inScope(raw, !!turns.length || !!prior || !!remembered)) return explain();
  const reference = source && !previous && recallElements(source, remembered, raw);
  if (reference && source) {
    if (reference.target === undefined)
      return {
        reveal: reference.selected,
        reply: { text: 'Elemen terakhir · **' + reference.info + '**.' },
      };
    if (!reference.target)
      return {
        question: {
          prompt: 'Untuk adegan yang mana?',
          field: 'adegan',
          request: 'Tautkan itu ke',
          choices: ['Adegan aktif'],
          placeholder: 'Nomor adegan',
        },
        reply: { text: 'Untuk adegan yang mana?' },
      };
    const next = attachRemembered(source, sid, reference.selected, reference.target);
    const detail = reference.info + ' → adegan ' + reference.target;
    return {
      reply: { text: 'Periksa pemakaian elemen sebelum menerapkan.' },
      result: {
        original: source,
        next,
        focus: reference.selected,
        destination: 'Elemen',
        changed: true,
        steps: [detail],
        activities: ['Pasang elemen · ' + detail],
        scenes: [],
        sceneIds: [],
        calendar: [],
        issues: days(next).list.flatMap((d) =>
          planningIssues(next, d.day).map((i) => 'Hari ' + d.day + ' · ' + i.text),
        ),
        reports: [],
        save: false,
        download: false,
        generated: false,
      },
    };
  }
  const context = history;
  if (source && /^(?:kerjakan|jalankan|bereskan|uruskan|urus)\s+/i.test(raw) && !queryOnly.test(raw))
    return runSteps(raw, source, sid, screen, think, context, previous, progress);
  const parts = clauses(raw);
  for (let i = 0; i < parts.length; i++) {
    const question = clarify(parts[i]);
    if (question && (source || create.test(parts[0]))) {
      question.before = parts.slice(0, i);
      question.after = parts.slice(i + 1);
      return { question, reply: { text: question.prompt }, result: previous };
    }
  }
  const loop = workflowLoop(parts, context, think, progress, pending);
  if (loop) {
    if (!source && !create.test(parts[0]))
      return { reply: { text: 'Buka atau buat proyek untuk menyimpan perubahan.' } };
    try {
      return await agentRun(raw, source, sid, screen, think, previous, loop);
    } catch (error) {
      if (error instanceof NeedAnswer)
        return { question: error.question, reply: { text: error.message }, result: previous };
      throw error;
    }
  }
  const continuation = followUp(raw, context, prior);
  const infer: Think = (task) => think(context.length ? { ...task, history: context } : task);
  if (continuation.explain) {
    const answer = [
      'Untuk **adegan**, cukup sebutkan tempatnya dulu. Nomor otomatis dan durasi awal 60 menit bisa kamu ubah.',
      '- **Tempat dan waktu** — nama set, INT/EXT, pagi sampai malam.',
      '- **Isi adegan** — sinopsis singkat dan karakter yang muncul.',
      '- **Produksi** — estimasi syuting, lokasi, unit, episode, hari cerita, dan panjang naskah.',
      'Contoh perintah',
      '“Tambah scene di Halte Kota, EXT, sore, 45 menit, pemain Nara.”',
    ].join('\n');
    return { reply: { text: answer }, newScene: prior?.newScene, result: previous };
  }
  async function examples(count: number): Promise<Outcome> {
    if (!Number.isInteger(count) || count < 1 || count > 8)
      throw Error('Pilih 1 sampai 8 contoh adegan.');
    const draft = await agentRun(
      'Buatkan ' + count + ' adegan',
      source,
      sid,
      screen,
      (task) => infer({ ...task, text: raw }),
      previous,
    );
    const result = draft.result!;
    if (
      source &&
      !previous &&
      /\b(?:tambah\w*|masukkan|input)\b/i.test(raw) &&
      !/\b(?:usul\w*|pratinjau|lihat|tampilkan|dulu|jangan|saran)\b/i.test(raw) &&
      !raw.endsWith('?')
    ) {
      result.direct = true;
      result.steps = result.sceneIds.map((id) => {
        const r = sheet(result.next, id);
        return (
          'Adegan ' + r.scenes + ' · ' + name(result.next, r.set) + ' · ' + durationLabel(minutes(r))
        );
      });
      return { result, reply: { text: 'Contoh adegan siap ditambahkan ke bagian belum terjadwal.' } };
    }
    const numbers = result.sceneIds.slice(-count).map((id) => sheet(result.next, id).scenes);
    return {
      ...draft,
      reply: {
        text:
          'Aku siapkan **' +
          count +
          ' contoh adegan** (nomor ' +
          numbers.join(', ') +
          ') di pratinjau. Pilih **' +
          (source ? 'Terapkan ke draf' : 'Simpan dan buka proyek') +
          '** untuk menambahkannya tanpa mengubah hari syuting.',
      },
    };
  }
  if (continuation.repeat && previous) {
    return {
      reply: {
        text:
          'Ada **' +
          previous.sceneIds.length +
          ' contoh adegan** di pratinjau. Pilih **' +
          (source ? 'Terapkan ke draf' : 'Simpan dan buka proyek') +
          '** untuk menyimpan. Kalau ingin menambah jumlahnya, tulis “tambah dua lagi”.',
      },
      result: previous,
    };
  }
  if (continuation.field && previous) {
    if (!continuation.target) throw Error('Urutan adegan itu belum ada di pratinjau.');
    const command = 'Ubah ' + continuation.field + ' adegan ini jadi ' + continuation.value;
    if (clauses(command).length !== 1) throw Error('Ubah satu isian per permintaan.');
    return agentRun(command, source, continuation.target, screen, undefined, previous);
  }
  if (
    prior?.newScene &&
    /^(?:ya|iya|oke|gas)\s+(?:buatkan|tambahkan|bikinin)(?: langsung)?[.!]*$/i.test(raw)
  )
    return examples(1);
  if (continuation.count !== undefined) return examples(continuation.count);
  if (continuation.command && clauses(continuation.command).length === 1)
    return processRequest(
      continuation.command,
      source,
      sid,
      screen,
      (task) => infer({ ...task, text: raw }),
      previous,
    );
  return processRequest(raw, source, sid, screen, infer, previous, examples, (first) =>
    runSteps(raw, source, sid, screen, think, context, previous, progress, first),
  );
}

async function processRequest(
  raw: string,
  source: Doc | undefined,
  sid: string | undefined,
  screen: Screen | undefined,
  think: Think,
  previous?: Result,
  examples?: (count: number) => Promise<Outcome>,
  executePlan?: (first: NextStep) => Promise<Outcome>,
): Promise<Outcome> {
  const parts = clauses(raw);
  const first = parts[0] ?? '';
  // Scene generation already calls the model with a dedicated response schema.
  if (parts.some((part) => brainstorm.test(part)) && !raw.endsWith('?') && !queryOnly.test(first))
    return agentRun(raw, source, sid, screen, think, previous);
  const response = await think({ mode: 'ask', text: raw });
  const doc = previous?.next ?? source;
  const read = response.tool;
  const single = parts.length === 1;
  if (
    read?.name === 'langkah_berikut' &&
    executePlan &&
    !queryOnly.test(first) &&
    !openTool(raw, !!source, !!sid) &&
    !isReport(first) &&
    !sceneEdit.test(first) &&
    !namedScene.test(first) &&
    !create.test(first) &&
    !projectEdit.test(first) &&
    !schedule.test(first) &&
    single &&
    /\b(?:mau|pengen|ingin|bantu|buat\w*|tambah\w*|ubah\w*|susun\w*|bikin\w*|atur\w*|tolong|siapkan|jadikan)\b/i.test(
      raw,
    )
  )
    return executePlan(read);
  if (
    single &&
    examples &&
    read?.name === 'contoh_adegan' &&
    !/\bbisa tambah (?:scene|adegan)\??$/i.test(raw) &&
    !queryOnly.test(first) &&
    /\b(?:contoh\w*|beberapa|tambah\w*|buat\w*|bikin\w*|karang\w*|terserah|bebas)\b/i.test(raw) &&
    !/\b(?:di|set|lokasi|laporan|pdf|excel|csv|buka)\b/i.test(raw)
  )
    return examples(Number(read.jumlah));
  const addOne = raw.match(
    /^(?:(?:halo|hai|tolong|coba|kamu|lu|lo|boleh|bisa(?:kah)?|mohon|bantu|aku|mau|langsung)\s+)*(?:tambah(?:kan|in)?|buat(?:kan)?|bikin(?:in)?|masukkan|input)\s+(?:(?:satu|1)\s+)?(?:adegan|scene)\b(.*)$/i,
  );
  if (
    single &&
    !openTool(raw, !!source, !!sid) &&
    (addOne ||
      (read?.name === 'tambah_adegan' &&
        /\b(?:tambah\w*|buat\w*|bikin\w*|baru)\b/i.test(raw) &&
        !queryOnly.test(first) &&
        /\b(?:scene|adegan)\b/i.test(raw)))
  ) {
    if (!doc)
      return {
        reply: { text: 'Buka atau buat proyek dulu agar adegan baru punya tempat untuk disimpan.' },
      };
    const detail = (addOne?.[1] ?? raw).replace(/(?:\s+(?:baru|dong|ya|aja|deh))*[.!?]*$/i, '').trim();
    const command = 'Tambah adegan ' + detail;
    const parsed = assist(command, doc, sid, screen);
    if (parsed.action?.kind !== 'scene') return { reply: parsed, result: previous };
    const fields = parsed.action.fields;
    if (fields.set) {
      const added = await agentRun(command, source, sid, screen, undefined, previous);
      if (source && !previous && added.result?.sceneIds.length === 1) {
        added.result.direct = true;
        const row = sheet(added.result.next, added.result.sceneIds[0]);
        added.result.steps = [
          'Adegan ' + row.scenes + ' · ' + name(added.result.next, row.set) + ' · belum terjadwal',
        ];
      }
      return added;
    }
    if (previous)
      return {
        reply: {
          text: 'Sebutkan tempatnya untuk menambahkan adegan pada usulan ini. Misalnya, “Tambah adegan di Halte”.',
        },
        result: previous,
      };
    return {
      reply: {
        text:
          'Bisa. Adegan **' +
          fields.no +
          '** akan masuk ke bagian belum terjadwal. Di mana adegannya berlangsung?',
      },
      newScene: fields,
      result: previous,
    };
  }
  // Resolve exact UI labels before a model suggestion (e.g. DOOD vs its settings).
  if (single && openTool(raw, !!source, !!sid))
    return agentRun(raw, source, sid, screen, undefined, previous);
  if (
    single &&
    read?.name === 'buka_fitur' &&
    /^(?:ya|iya|oke|langsung|buatkan|tambahkan|bikinin)\b/i.test(raw) &&
    ['Tambah elemen', 'Elemen baru', 'Kategori baru'].includes(read.tujuan)
  )
    return {
      reply: { text: 'Sebutkan kategori dan namanya, misalnya “Tambahkan properti Payung Biru”.' },
      result: previous,
    };
  if (
    single &&
    read?.name === 'buka_fitur' &&
    !isReport(first) &&
    !namedScene.test(first) &&
    !sceneEdit.test(first) &&
    !projectEdit.test(first) &&
    !create.test(first) &&
    !schedule.test(first) &&
    !/^(?:ubah|ganti|pindah|tambah|buat|bikin|daftar fitur)/i.test(first)
  ) {
    const reply = openTool('Buka ' + read.tujuan, !!source, !!sid);
    if (!reply)
      return {
        reply: { text: 'Buka proyek dan pilih adegan dahulu untuk memakai fitur ini.' },
        result: previous,
      };
    if (previous)
      return {
        reply: { text: 'Terapkan atau buang usulan sebelum membuka fitur lain.' },
        result: previous,
      };
    return { reply };
  }
  if (
    single &&
    read?.name === 'siapkan_laporan' &&
    !isReport(first) &&
    reportFormats(raw).length === 1 &&
    reportFormats(raw).includes(read.format) &&
    reportNames.some(([name]) => name === read.laporan) &&
    !queryOnly.test(first) &&
    !/\b(?:hanya|khusus|tanggal|unit|periode|filter|hari\s*(?:ke[- ]*)?\d+)\b/i.test(raw)
  ) {
    if (!doc) return { reply: { text: 'Buka proyek untuk menyiapkan laporan.' } };
    return agentRun(
      'Siapkan ' + read.format + ' ' + read.laporan,
      source,
      sid,
      screen,
      undefined,
      previous,
    );
  }
  // Explicit edits and exports still use the deterministic multi-step planner.
  const request =
    single &&
    !isReport(first) &&
    !projectEdit.test(first) &&
    !sceneEdit.test(first) &&
    !/^(?:buat|jadwalkan|ubah|pindah|tambah|ganti|buka|atur|susun)/i.test(first);
  const dayQuestion = request && /\b(?:breakdown|jadwal|syuting)\b/i.test(first);
  const number = dayQuestion && /\bhari\s*(?:ke[- ]?)?(\d+)\b/i.exec(first);
  const relative =
    dayQuestion && (/\bhari ini\b/i.test(first) ? 'today' : /\bbesok\b/i.test(first) ? 'tomorrow' : '');
  const day =
    relative || (number && number[1]) || (request && read?.name === 'breakdown_harian' && read.hari);
  if (day || (request && (read?.name === 'ringkas_proyek' || read?.name === 'cek_bentrok'))) {
    if (!doc)
      return { reply: { text: 'Buka proyek atau buat draf dahulu agar saya bisa membaca jadwalnya.' } };
    if (day) return { reply: dayReply(doc, sid, day, !!previous), result: previous };
    if (read?.name === 'ringkas_proyek' || read?.name === 'cek_bentrok')
      return agentRun(
        read.name === 'ringkas_proyek' ? 'Ringkas proyek ini' : 'Cek bentrok',
        source,
        sid,
        screen,
        undefined,
        previous,
      );
  }
  if (!response.answer?.trim() && !read) throw Error('AI belum memberikan jawaban. Coba lagi.');
  const answer =
    response.answer ||
    (read?.name === 'siapkan_laporan'
      ? 'Mau siapkan laporan ' + read.laporan + ' dalam PDF, Excel, atau CSV?'
      : read?.name === 'tambah_adegan' || read?.name === 'contoh_adegan'
        ? 'Mau isi tempatnya sendiri atau minta dua contoh adegan?'
        : 'Sebutkan fitur yang kamu maksud, misalnya “Buka Kalender”.');
  const structured =
    /^(?:ringkas|status|rangkum|rekap|buka|jelaskan|kenapa ada fitur|apa fungsi|mulai dari mana)\b/i.test(
      first,
    ) ||
    create.test(first) ||
    namedScene.test(first) ||
    schedule.test(first) ||
    check.test(first) ||
    projectEdit.test(first) ||
    sceneEdit.test(first) ||
    isReport(first) ||
    /^(?:ubah|ganti|geser|pindahkan|tambah|buat|bikin|jadwalkan)\b/i.test(first) ||
    (/\b(?:adegan|scene|pemain|durasi|jadwal|jam kerja|jam panggilan)\b/i.test(first) &&
      /^(?:berapa|kapan|siapa|di mana|lihat detail)\b/i.test(first));
  if (!structured && (!response.command || queryOnly.test(first) || raw.endsWith('?')))
    return { reply: { text: answer }, result: previous };
  const outcome = await agentRun(raw, source, sid, screen, async () => response, previous);
  if (!outcome.result && !outcome.reply.action && outcome.reply.text.startsWith('Saya belum paham'))
    return { reply: { text: answer }, result: previous };
  return outcome;
}

export async function agentRun(
  text: string,
  source?: Doc,
  sid?: string,
  screen?: Screen,
  think?: Think,
  previous?: Result,
  loop?: Loop,
): Promise<Outcome> {
  const raw = text
    .trim()
    .replace(/\bbikinin\b/gi, 'buatkan')
    .replace(/\b(buatkan|buat|bikin|tulis)\s+(?:aku|saya|gue)\s+/gi, '$1 ')
    .replace(/\bmasukin\b/gi, 'masukkan');
  if (!raw || raw.length > 2400) throw Error('Gunakan 1 sampai 2.400 karakter.');
  if (previous && previous.original !== source) throw Error('Proyek berubah. Buat pratinjau baru.');

  if (
    /\b(model (?:apa|ai|kamu|anda)|siapa (?:kamu|kamu ini|anda)|deepseek|qwen|llama|openai)\b/i.test(raw)
  )
    return {
      reply: {
        text: 'Saya HongFilms AI. Saya membantu membuat adegan, menata draf jadwal dan menyiapkan laporan di perangkat ini.',
      },
      result: previous,
    };
  if (restricted.test(raw.replace(/\btidak tersedia\b/gi, 'berhalangan')))
    return {
      reply: {
        text: 'Saya tidak menjalankan permintaan ini. Saya hanya bisa menyiapkan draf lokal dan laporan. Tidak ada data yang diubah atau dikirim.',
      },
      result: previous,
    };
  const tool = openTool(raw, !!source, !!sid);
  if (tool) {
    if (previous && tool.action)
      return {
        result: previous,
        reply: { text: 'Terapkan atau buang usulan sebelum membuka fitur lain.' },
      };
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
    if (!existing) return { reply: { text: 'Buka proyek atau buat draf untuk melihat ringkasannya.' } };
    const calendar = days(existing);
    const issues = calendar.list.reduce((sum, day) => sum + planningIssues(existing, day.day).length, 0);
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
    !loop &&
    (freeEdit ||
      queryOnly.test(first) ||
      raw.endsWith('?') ||
      (single && !brainstorm.test(first) && !direct && !edit && !previous))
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
    throw Error('Mulai dengan judul, misalnya “Buat proyek Senja. Tambah adegan 1 di Halte, 1 jam.”');
  let doc: Doc | undefined = existing;
  const steps = previous ? previous.steps.filter((x) => !x.includes('kendala terdeteksi')) : [],
    sceneIds = previous ? [...previous.sceneIds] : [];
  let changed = previous?.changed ?? false,
    generated = previous?.generated ?? false;
  let generatedThisTurn = false;
  let auto = !!source && !previous;
  let focus = previous?.focus;
  let destination = previous?.destination;
  let date = previous?.date;
  const activities = [...(previous?.activities ?? [])];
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
    const operation = loop?.plan[i];
    if (operation && loop) {
      if (!doc) throw Error('Buka proyek dahulu.');
      const step = await loop.step(i, doc, sid, operation);
      changed ||= doc !== step.next;
      doc = step.next;
      focus = step.focus ?? focus;
      destination = destinationFor[operation];
      date = step.date;
      auto &&= step.direct;
      if (step.created) sceneIds.push(step.created);
      activities.push(step.note);
      steps.push(step.note);
      continue;
    }
    if (!isReport(part) && !check.test(part)) auto = false;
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
      if (count < 1 || count > 8 || generatedThisTurn)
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
      generatedThisTurn = true;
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
        'Langkah ' + (i + 1) + ' belum bisa dijalankan. Periksa bagian “' + part.slice(0, 85) + '”.',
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
      if (index >= 0 && !targets.some((t) => t.index === index && t.format === file.format))
        targets.push({ index, format: file.format });
    }
  const calendar = days(doc);
  const issues = calendar.list.flatMap((d) =>
    planningIssues(resultDoc, d.day).map((issue) => 'Hari ' + d.day + ' · ' + issue.text),
  );
  const agendaOnly = loop?.plan.length === 1 && loop.plan[0] === 'buat_agenda' && !previous;
  if (agendaOnly && source) {
    const existing = new Set(
      days(source).list.flatMap((d) =>
        planningIssues(source, d.day).map((issue) => 'Hari ' + d.day + ' · ' + issue.text),
      ),
    );
    for (let i = issues.length - 1; i >= 0; i--) if (existing.has(issues[i])) issues.splice(i, 1);
  }
  if (wantCheck || (changed && !auto && !agendaOnly && calendar.list.length))
    steps.push(
      issues.length + ' kendala terdeteksi · ' + calendar.unscheduled.length + ' adegan belum terjadwal',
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
  const defaultAgenda = agendaOnly && !!untitledAgenda(parts[0])?.date;
  const result = {
    save,
    date,
    defaultAgenda,
    original: source,
    direct: auto && !!activities.length,
    focus,
    destination: destination ?? (sceneIds.length ? 'Breakdown' : taskScreen(parts[0])),
    activities,
    next: doc,
    steps,
    scenes,
    sceneIds,
    calendar: agendaOnly ? [] : summary,
    issues,
    reports,
    download: /\b(?:unduh|download)\b/i.test(raw),
    changed,
    generated,
  };
  const message = defaultAgenda
    ? 'Aku usulkan **' + agendaDefault + '**. Untuk mengganti judulnya, ketik misalnya “Nama rapat kru”.'
    : agendaOnly
      ? 'Agenda siap diperiksa di **Kalender**.'
      : changed
        ? 'Draf ' + doc.name + ' siap diperiksa.'
        : doc.name + ' · ' + sheets(doc).length + ' adegan.';
  return {
    result,
    reply: {
      text: !changed && activities.length ? activities.join('\n') : message,
      action:
        !changed && targets.length
          ? { kind: 'page', page: 'Laporan', report: targets[0].index }
          : undefined,
      label: 'Buka Laporan',
    },
  };
}

type NextStep = Extract<Awaited<ReturnType<Think>>['tool'], { name: 'langkah_berikut' }>;

// The model chooses the next instruction from the goal and safe receipts. Nothing
// in this path commits a draft, downloads a file or executes a navigation intent.
async function runSteps(
  goal: string,
  source: Doc | undefined,
  sid: string | undefined,
  screen: Screen | undefined,
  think: Think,
  memory: Memory,
  previous?: Result,
  progress?: Progress,
  first?: NextStep,
): Promise<Outcome> {
  if (!source) throw Error('Buka proyek dahulu untuk menjalankan beberapa langkah.');
  const context = [...memory];
  const commands = new Set<string>();
  const done: string[] = [];
  let draft = previous;
  let budget = first ? 8 : 9;
  const request: Think = (data) => {
    if (--budget < 0) throw Error('Batas pemrosesan tercapai. Coba bagi tugasnya. Draf belum diubah.');
    return think(data);
  };
  for (let i = 0; i < 6; i++) {
    progress?.('Menentukan langkah ' + (i + 1), [...done]);
    const prompt =
      'Tugas bertahap · ' +
      goal +
      '\nSudah selesai dan dilarang diulang: ' +
      (done.join(' / ') || 'belum ada') +
      '\nJalankan hanya langkah ke-' +
      (i + 1) +
      ' sekarang.';
    if (prompt.length > 2400) throw Error('Ringkas perintah. Draf belum diubah.');
    const step =
      !i && first
        ? first
        : (await request({ mode: 'ask', text: prompt, history: context.slice(-6) })).tool;
    if (step?.name !== 'langkah_berikut' || !['ya', 'tidak'].includes(step.lanjut))
      throw Error('Belum ada langkah yang valid. Draf belum diubah.');
    const cmd = step.perintah.trim();
    const parts = clauses(cmd);
    const id = cmd.toLowerCase().replace(/\s+/g, ' ');
    if (commands.has(id)) throw Error('Langkah berulang dihentikan. Draf belum diubah.');
    if (
      cmd.length > 600 ||
      restricted.test(cmd) ||
      parts.length !== 1 ||
      /\b(?:unduh|download|buka|simpan|ekspor|export|cetak)\b/i.test(cmd) ||
      !/^(?:tambah\w*|ubah|ganti|buat\w*|jadwalkan|pindahkan|cek|periksa|siapkan|atur|tautkan|pasang|duplikat|tutup|urutkan|isi|pecah|gabungkan|nomori)\b/i.test(
        cmd,
      ) ||
      (isReport(cmd) && !reportFormats(cmd).some((fmt) => reportFormats(goal).includes(fmt)))
    )
      throw Error('Langkah di luar permintaan atau belum didukung. Draf belum diubah.');
    commands.add(id);
    progress?.(cmd, [...done]);
    const loop = workflowLoop(parts, context, request);
    let outcome: Outcome;
    try {
      const required = clarify(cmd);
      if (required) throw new NeedAnswer(required);
      outcome = await agentRun(cmd, source, sid, screen, request, draft, loop);
    } catch (error) {
      if (!(error instanceof NeedAnswer)) throw error;
      const question = {
        ...error.question,
        request: 'Kerjakan ' + goal.replace(/^kerjakan /i, '') + '. Rincian untuk ' + cmd,
      };
      return { question, reply: { text: question.prompt }, result: previous };
    }
    const next = outcome.result;
    if (
      !next ||
      next === draft ||
      (!next.changed && !next.reports.length && !check.test(cmd) && !next.activities?.length)
    )
      throw Error('Langkah belum berhasil. Periksa “' + cmd + '”. Draf belum diubah.');
    next.direct = false;
    draft = next;
    done.push(cmd);
    if (step.lanjut === 'tidak') return outcome;
    context.push({
      question: cmd.slice(0, 400),
      reply:
        'Langkah selesai di salinan draf. ' +
        (check.test(cmd) ? 'Jumlah kendala ' + next.issues.length : 'Validasi berhasil.'),
    });
  }
  throw Error('Batas enam langkah tercapai. Bagi tugas menjadi dua. Draf belum diubah.');
}
