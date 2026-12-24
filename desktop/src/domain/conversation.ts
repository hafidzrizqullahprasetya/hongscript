import { scopeReply } from './agent/agentScope.ts';
import { reportNames } from './planReports.ts';
import { destinations } from './agent/agentTools.ts';
import type { Outcome, Think } from './agent/agentPlan.ts';

// 'answer' can contain project data. Only the model's own text or a tool receipt
// constructed here is allowed back into the inference request.
export type Turn = { project?:string; projectName?:string; question: string; answer: string; destination?: string; trail?: string[]; recall?: string };
export type Memory = { question: string; reply: string }[];

// Adapted from Hermes Agent memory_context.py (MIT, Nous Research):
// strip fenced-memory tags and keep only safe receipts or model prose in history.
const stripFence = (text: string) =>
  text.replace(/<\/?memory-context>/gi, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim();

export function memory(turns: Turn[]): Memory {
  return turns
    .filter(
      (t) =>
        t.answer !== scopeReply &&
        t.question.trim() &&
        !/\b(pribadi|private|rahasia)\b/i.test(t.question) &&
        !t.answer.startsWith('Saya tidak menjalankan permintaan ini') &&
        !t.answer.startsWith('Permintaan ini tidak dijalankan'),
    )
    .slice(-6)
    .map((t) => ({
      question: stripFence(t.question).slice(0, 400),
      reply: stripFence(
        t.recall ??
          (t.destination && destinations.includes(t.destination)
            ? 'Tujuan terakhir di HongScript · ' + t.destination
            : ''),
      ).slice(0, 480),
    }));
}

export function receipt(outcome: Outcome, response?: Awaited<ReturnType<Think>>) {
  const { reply, result, newScene } = outcome;
  if (outcome.question) return 'Menunggu isian: ' + outcome.question.prompt;
  if (newScene) return 'Menyiapkan adegan baru. Menunggu nama set atau permintaan contoh.';
  if (response?.answer && response.answer === reply.text) return response.answer;
  if (response?.scenes)
    return (
      'Contoh adegan dalam pratinjau: ' +
      response.scenes.map((s, i) => i + 1 + '. ' + s.set + ': ' + s.synopsis).join(' ')
    );
  const action = reply.action;
  if (outcome.destination) return 'Tujuan HongScript · ' + outcome.destination;
  if (action?.kind === 'tool') return 'Menawarkan formulir ' + action.name;
  if (result?.reports.length)
    return 'Menyiapkan laporan ' + result.reports.map((r) => r.report.title + ' ' + r.format).join(', ');
  if (result?.sceneIds.length)
    return 'Pratinjau penambahan ' + result.sceneIds.length + ' adegan. Belum diterapkan.';
  if (result?.changed) return 'Usulan perubahan dalam pratinjau. Belum diterapkan.';
  if (response?.tool?.name === 'baca_papan') return 'Ringkasan papan dibaca dari draf aktif.';
  if (response?.tool?.name === 'baca_kalender') return 'Agenda kalender dibaca dari draf aktif.';
  if (response?.tool?.name === 'ringkas_proyek') return 'Ringkasan proyek dibaca dari papan aktif.';
  if (response?.tool?.name === 'breakdown_harian') return 'Jadwal harian dibaca dari kalender proyek.';
  if (response?.tool?.name === 'cek_bentrok') return 'Kendala jadwal diperiksa dari draf aktif.';
  if (response?.tool) return 'Hasil perintah ditampilkan di HongScript.';
  if (action?.kind === 'page') return 'Menawarkan tab ' + action.page;
  return 'Jawaban dari fitur HongScript.';
}

const scene = /\b(?:scene|adegan)(?:nya)?\b/i;
const reports = /\b(?:laporan|pdf|excel|csv|ekspor|export)(?:nya)?\b/i;
const example =
  /\b(?:contoh\w*|terserah|bebas|karangkan|karangin|beberapa|pilih sendiri|berapa (?:aja|gitu|coba)|langsung aja)\b/i;
const add = /\b(?:tambah\w*|buat\w*|bikin\w*|masuk\w*|tulis\w*|karang\w*|generate|lanjut\w*)\b/i;
const countWords = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan'];

export function exampleCount(text: string) {
  const value = text.match(
    /\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\s*(?:(?:contoh|buah)\s*)?(?:adegan|scene|lagi|contoh|aja)\b/i,
  )?.[1];
  return value ? Number(value) || countWords.indexOf(value.toLowerCase()) : 2;
}

export function followUp(text: string, history: Memory, previous?: Outcome) {
  const recent = [...history].reverse();
  const active = recent.find(
    (t) =>
      scene.test(t.question) ||
      reports.test(t.question) ||
      /\b(?:jadwal|kalender|papan|bentrok|elemen|dood|proyek|breakdown)\b/i.test(t.question) ||
      destinations.some((d) => t.question.toLowerCase().includes(d.toLowerCase())),
  );
  const changedTopic =
    reports.test(text) ||
    /\b(?:jadwal|kalender|papan|bentrok|elemen|dood|proyek|agenda|banner|unit baru|impor)\b/i.test(text);
  const onScene =
    scene.test(text) ||
    (!changedTopic &&
      (previous?.newScene || (active && scene.test(active.question) && !reports.test(active.question))));
  const format =
    /\b(?:format\w*|isi(?:an|nya)?|kolom\w*|field\w*|data apa)\b/i.test(text) &&
    /\b(?:apa\w*|gimana|bagaimana|jelas\w*|emang|sebut\w*)\b|\?/i.test(text);
  if (onScene && format && !reports.test(text)) return { explain: true };
  if (
    onScene &&
    !reports.test(text) &&
    !/\b(?:jadwal\w*|agenda|bentrok|elemen|proyek|banner|unit baru)\b/i.test(text) &&
    !/^(?:apa|bagaimana|gimana|cara|jelaskan|kenapa)\b/i.test(text) &&
    ((add.test(text) && example.test(text)) ||
      (previous?.newScene &&
        /^(?:terserah|bebas|langsung aja|kasih contoh|contohnya aja|pilih sendiri)\b/i.test(text)) ||
      (previous?.result?.generated && /^(?:tambah\w* )?(?:\d+|satu|dua|tiga) lagi\b/i.test(text)))
  ) {
    if (
      previous?.result?.generated &&
      !/\b(?:lagi|lain\w*|baru|berikut\w*|lanjut\w*|tentang|bertema|\d+)\b/i.test(text)
    )
      return { repeat: true };
    return { count: exampleCount(text) };
  }
  const ordinal = text.match(
    /^(?:(?:tolong|coba|ubah|ganti|durasi|lokasi|set|unit|pemain|sinopsis|adegan|scene)\s+)*(?:yang\s+)?(pertama|kedua|ketiga|keempat|kelima|keenam|ketujuh|kedelapan|terakhir|ke[- ]?\d+)\s+(.*)$/i,
  );
  if (ordinal && previous?.result?.sceneIds.length && !reports.test(text)) {
    const word = ordinal[1].toLowerCase();
    const index =
      word === 'terakhir'
        ? previous.result.sceneIds.length - 1
        : ['pertama', 'kedua', 'ketiga', 'keempat', 'kelima', 'keenam', 'ketujuh', 'kedelapan'].indexOf(
            word,
          );
    const target = previous.result.sceneIds[index < 0 ? Number(word.replace(/\D/g, '')) - 1 : index];
    const field =
      text.match(/\b(durasi|lokasi|set|unit|pemain|sinopsis)(?:nya)?\b/i)?.[1] ??
      (/\d+\s*(?:menit|jam)\b/i.test(text) ? 'durasi' : undefined);
    const value = ordinal[2].replace(
      /^(?:(?:ubah|ganti|durasi|lokasi|set|unit|pemain|sinopsis|jadi|menjadi|ke)(?:nya)?\s+)+/i,
      '',
    );
    if (field && value && !/[?;]/.test(text)) return { target, field, value };
  }
  if (previous?.newScene && /^(?:di |set |tempat |lokasinya di )/i.test(text)) {
    const f = previous.newScene;
    if (
      !f.no ||
      !/^[\d]+[a-z]?$/i.test(f.no) ||
      !f.minutes ||
      !Number.isInteger(f.minutes) ||
      f.minutes < 1 ||
      f.minutes > 1440
    )
      throw Error('Periksa nomor adegan dan durasi sebelum melanjutkan.');
    const tail = text.replace(/^lokasinya di /i, 'di ').replace(/^tempat /i, 'di ');
    return {
      command:
        'Tambah adegan ' +
        f.no +
        ' ' +
        tail +
        (/\b(jam|menit|mnt)\b/i.test(tail) ? '' : ', ' + (f.minutes ?? 60) + ' menit'),
    };
  }
  const lastReport =
    previous?.result?.reports[0]?.report.title ??
    reportNames.find(([name]) => active?.question.toLowerCase().includes(name.toLowerCase()))?.[0];
  const file = text.match(
    /^(?:(?:yang|versi|ke|jadi|ganti|ubah|buat\w*|sekalian|kalau|coba|dalam|format|siapkan)\s+)*(pdf|excel|csv)(?:nya)?(?:\s+(?:juga|aja|dong|ya|saja))*[.!?]*$/i,
  );
  if (file && lastReport) return { command: 'Siapkan ' + file[1] + ' ' + lastReport };
  const day = text.match(
    /^(?:(?:terus|kalau|kalo|yang|coba|lihat|untuk|gimana|besoknya)\s+)*(?:hari\s*(?:ke[- ]*)?(\d+)|(besok|hari ini))(?:\s+(?:dong|gimana|aja))?[?.!]*$/i,
  );
  if (day && active && /\b(?:breakdown|jadwal|syuting|hari)\b/i.test(active.question))
    return { command: 'Breakdown ' + (day[1] ? 'hari ' + day[1] : day[2]) };
  if (/^(?:buka(?:in|kan)?|tampilkan)\s*(?:itu|tadi|yang tadi|aja|dong|sekarang)?[.!]*$/i.test(text)) {
    const target = destinations
      .filter((d) => active?.question.toLowerCase().includes(d.toLowerCase()))
      .sort((a, b) => b.length - a.length)[0];
    if (target) return { command: 'Buka ' + target };
  }
  return {};
}
