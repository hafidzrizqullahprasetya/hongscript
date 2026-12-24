// Validated destinations, navigation, and export routing. Rebuild results from
// the live draft, never from an earlier text answer or by replaying old actions.
import type { Intent } from './hongAgent.ts';
import type { Turn } from '../conversation.ts';
import type { Screen } from '../workflow.ts';
import type { SessionMemory } from './agentMemory.ts';
import { destinations, openTool, tabs } from './agentTools.ts';
import { reportNames } from '../planReports.ts';

type Page = Extract<Intent, { kind: 'page' }>;
export type Destination = Page | Extract<Intent, { kind: 'tool' }>;

export function destinationName(action: Destination) {
  if (action.kind === 'tool') return action.name;
  return action.report === undefined ? action.page : 'Laporan ' + reportNames[action.report][0];
}

function clean(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(
      /^(?:(?:tolong|coba|bisa(?:kah)?|boleh|mohon|bantu|aku|saya|mau|ingin|minta|langsung|kamu|lu|sekarang|sekalian|terus|oke|ya)[, ]+)+/,
      '',
    )
    .replace(/[.!?]+$/, '')
    .replace(/(?:[, ]+(?:sekarang|skrg|dong|ya+|deh|dulu|aja|saja|nih|langsung|tolong|juga|lagi))+$/, '')
    .trim();
}

const navigate =
  /^(?:buka(?:kan|in)?|lihat(?:kan|in)?|tunjuk(?:kan|in)|tampilkan|arahkan|pindah(?:kan|in)?|ganti|alih(?:kan)?|switch|pergi|masuk|menuju|balik|kembali|ke|open|go to)\b/;

const nonNavMutation =
  /^(?:(?:ganti|pindah(?:kan|in)?|ubah)\s+(?:(?:durasi|estimasi|lokasi|set|unit|pemain|karakter|sinopsis|judul|nama|nomor|episode|halaman|kode|adegan|scene|strip)\b)|(?:ganti|pindah(?:kan|in)?)\s+(?!tab\b|halaman\b|menu\b|layar\b|bagian\b|fitur\b|tampilan\b|ke\b|papan\b|breakdown\b|elemen\b|kalender\b|dood\b|laporan\b|board\b|stripboard\b|calendar\b|elements?\b|reports?\b)|(?:lihat(?:kan|in)?|tunjuk(?:kan|in)|tampilkan)\s+(?:durasi|estimasi|pemain|karakter|detail|rincian\s+adegan\s+\d|bentrok|kendala|konflik|agenda|kegiatan|acara|jadwal\s+hari|breakdown\s+hari)\b)/;

const aliasMap = new Map<string, string>([
  ['dashboard', 'Dasbor'],
  ['callsheet', 'Call Sheet'],
  ['board', 'Papan'],
  ['stripboard', 'Papan'],
  ['papan utama', 'Papan'],
  ['papan jadwal', 'Papan'],
  ['calendar', 'Kalender'],
  ['elements', 'Elemen'],
  ['element', 'Elemen'],
  ['reports', 'Laporan'],
  ['report', 'Laporan'],
  ['break down', 'Breakdown'],
  ['red flag', 'Batas ketersediaan'],
]);

const bareTabOnly =
  /^(?:buka(?:kan|in)?|pindah(?:kan|in)?|ganti|alih(?:kan)?|switch|pergi|masuk|menuju|ke|open|go to)\s+(?:ke\s+)?(?:tab|halaman|menu|layar|tampilan)(?:\s+(?:lain|mana))?$/;

export function isBareTabNavigation(text: string) {
  return bareTabOnly.test(clean(text));
}

export function navigationTerm(text: string) {
  const raw = clean(text);
  if (!navigate.test(raw) || nonNavMutation.test(raw)) return;
  const term = raw
    .replace(navigate, '')
    .trim()
    .replace(/^(?:(?:saya|aku|ke|di|tab|halaman|menu|bagian|fitur|tampilan|layar|the)\s+)+/, '')
    .replace(/^(?:tab|halaman|menu|fitur|layar|tampilan)$/, '')
    .replace(/nya$/, '')
    .trim();
  return term;
}

export function lastDestination(turns: Turn[], memory?: SessionMemory) {
  if (memory?.destination && destinations.includes(memory.destination)) return memory.destination;
  for (const item of turns.slice(-20).reverse()) {
    if (item.destination && destinations.includes(item.destination)) return item.destination;
  }
}

export function lastReport(turns: Turn[], memory?: SessionMemory) {
  if (memory?.reportIndex !== undefined && reportNames[memory.reportIndex]) {
    return reportNames[memory.reportIndex][0];
  }
  for (const item of turns.slice(-20).reverse()) {
    if (item.destination?.startsWith('Laporan ')) {
      const title = item.destination.slice('Laporan '.length);
      if (reportNames.some(([name]) => name === title)) return title;
    }
  }
}

const explicitDownloadVerb = /\b(?:ekspor(?:t|kan)?|export(?:kan)?|unduh(?:kan)?|download)\b/i;

export function lastExportWasDownload(turns: Turn[]) {
  for (const item of turns.slice(-20).reverse()) {
    const isReportTurn =
      item.destination?.startsWith('Laporan ') ||
      /\b(?:laporan|pdf|excel|xlsx?|csv|ekspor|export|unduh|download|siapkan)\b/i.test(item.question);
    if (!isReportTurn) continue;
    if (/\bsiapkan\b/i.test(item.question) && !explicitDownloadVerb.test(item.question)) return false;
    return explicitDownloadVerb.test(item.question);
  }
  return false;
}

export function navigation(
  text: string,
  turns: Turn[],
  project: boolean,
  active: boolean,
  memory?: SessionMemory,
) {
  let term = navigationTerm(text);
  if (term === undefined) return;
  if (/^(?:yang tadi|tadi|itu|tersebut|yang itu)$/.test(term)) {
    const fromMem = lastDestination(turns, memory);
    const fromQuestion = !fromMem
      ? destinations
          .filter((d) => turns.at(-1)?.question.toLowerCase().includes(d.toLowerCase()))
          .sort((a, b) => b.length - a.length)[0]
      : undefined;
    term = (fromMem ?? fromQuestion)?.toLowerCase();
  }
  if (!term) return;
  const name = aliasMap.get(term) ?? term;
  const reply = openTool('Buka ' + name, project, active);
  const action = reply?.action;
  if (action?.kind !== 'tool' && action?.kind !== 'page') return;
  return { action, reply };
}

const defaults: Partial<Record<Screen, string>> = {
  Papan: 'Jadwal ringkas',
  Breakdown: 'Rincian adegan',
  Elemen: 'Daftar elemen',
  Kalender: 'Kalender produksi',
  DOOD: 'Hari kerja',
};

export function reportFor(target?: string) {
  if (!target) return;
  if (tabs.includes(target as Screen)) return defaults[target as Screen];
  return reportNames.find(([title]) => 'Laporan ' + title === target)?.[0];
}

export function hasExportFilter(text: string) {
  const normalized = text.toLowerCase().replace(/\bsemua unit\b/g, '');
  return /\b(?:tanggal|hari\s*(?:ke[\s-]*)?\d+|h\d+|periode|khusus|unit|hanya|filter|dari tanggal|sampai|hari ini|besok)\b/.test(
    normalized,
  );
}

const exportVerb = /^(?:ekspor(?:t|kan)?|export(?:kan)?|download|unduh(?:kan)?|cetak|siapkan)\b/;

export function reportRequest(
  text: string,
  options?:
    | string
    | {
        routeTarget?: string;
        activeReport?: number;
        screen?: Screen;
        turns?: Turn[];
        memory?: SessionMemory;
      },
) {
  const opts = typeof options === 'string' ? { routeTarget: options } : (options ?? {});
  const q = clean(text)
    .replace(/\bxlsx?\b/g, 'excel')
    .replace(/\b(?:pdf|excel|csv)nya\b/g, (v) => v.slice(0, -3));
  const verb = q.match(exportVerb)?.[0];
  const formats = [...new Set(q.match(/\b(?:excel|pdf|csv)\b/g) ?? [])];
  const bareFormat =
    !verb &&
    /^(?:(?:yang|versi|ke|format|jadi|dalam|kalau|kalo|coba|sekalian) )*(?:(?:pdf|excel|csv)(?:(?:, | dan | )(?:pdf|excel|csv))*)$/.test(
      q,
    );
  if (!verb && !bareFormat) return;
  // Never broaden a request for a filtered subset to the full project.
  if (hasExportFilter(q)) {
    return {
      error:
        'Untuk ekspor sebagian data, atur filter tanggal atau unit di tab Laporan. Belum ada berkas yang diunduh.',
    };
  }
  const subject = q
    .replace(exportVerb, '')
    .replace(/\b(?:untuk\s+)?semua\s+unit\b/g, ' ')
    .replace(
      /\b(?:laporan(?:nya)?|format|versi|jadi|dalam|ke|sebagai|file|berkas|pdf|excel|csv|yang|ini|itu|tadi|tersebut|aktif|di|tab|halaman|dan|kalo|kalau|juga|aja|saja|dong|untuk)\b/g,
      ' ',
    )
    .replace(/[, ]+/g, ' ')
    .trim();
  const exact = reportNames.find(
    ([name, en]) => name.toLowerCase() === subject || en.toLowerCase() === subject,
  );
  const page = tabs.find((t) => t.toLowerCase() === subject);
  const synonym =
    /^(?:jadwal|jadwal syuting|papan utama|papan jadwal|stripboard)$/.test(subject)
      ? defaults.Papan
      : /^(?:bentrok|konflik|kendala|kendala jadwal)$/.test(subject)
        ? 'Bentrok jadwal'
        : /^(?:red flag|batas ketersediaan)$/.test(subject)
          ? 'Ketersediaan'
          : undefined;
  const title = exact?.[0] ?? reportFor(page) ?? synonym;
  if (subject && !title) return;

  const activeScreenReport =
    opts.screen === 'Laporan' && opts.activeReport !== undefined
      ? reportNames[opts.activeReport]?.[0]
      : undefined;
  const priorReport = lastReport(opts.turns ?? [], opts.memory);
  const selected =
    title ??
    reportFor(opts.routeTarget) ??
    (bareFormat ? (priorReport ?? activeScreenReport) : (activeScreenReport ?? priorReport)) ??
    reportFor(opts.screen);

  const download = verb ? !/^(?:cetak|siapkan)$/.test(verb) : lastExportWasDownload(opts.turns ?? []);
  const prefix = download ? 'Unduh' : 'Siapkan';
  if (!selected && !verb) return;
  if (!title && !opts.routeTarget && !activeScreenReport && !formats.length && (!priorReport || /\blaporan\b/.test(q))) {
    return {
      question: {
        prompt: 'Pilih jenis laporan yang ingin diekspor.',
        request: prefix + ' laporan',
        field: 'detail',
        choices: reportNames.map(([n]) => n),
        placeholder: 'Nama laporan',
      },
    };
  }
  const report = selected ?? 'Jadwal ringkas';
  if (!formats.length) {
    return {
      question: {
        prompt: 'Pilih format untuk **' + report + '**.',
        request: prefix + ' laporan ' + report,
        field: 'detail',
        choices: ['PDF', 'Excel', 'CSV'],
        placeholder: 'Format laporan',
      },
    };
  }
  return { command: prefix + ' laporan ' + report + ' ' + formats.join(' '), report, download };
}
