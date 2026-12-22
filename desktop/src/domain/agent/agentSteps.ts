import { clarify, NeedAnswer } from './agentClarify.ts';
import { check, clauses, isReport, reportFormats, restricted } from './agentClauses.ts';
import { workflowLoop, type Progress } from './agentLoop.ts';
import { agentRun } from './agentRunner.ts';
import type { NextStep, Outcome, Result, Think } from './agentTypes.ts';
import type { Memory } from '../conversation.ts';
import type { Doc } from '../model.ts';
import type { Screen } from '../workflow.ts';

// Adapted from Hermes Agent conversation_loop.py & turn_tool_round.py (MIT, Nous Research).
// The model chooses one validated step at a time from safe receipts. Nothing in this
// loop commits to the live draft, deletes records, or triggers automatic downloads.
export async function runSteps(
  goal: string,
  source: Doc | undefined,
  sid: string | undefined,
  screen: Screen | undefined,
  think: Think,
  memory: Memory,
  previous?: Result,
  progress?: Progress,
  first?: NextStep,
  signal?: AbortSignal,
): Promise<Outcome> {
  if (!source) throw Error('Buka proyek dahulu untuk menjalankan beberapa langkah.');
  const context = [...memory];
  const commands = new Set<string>();
  const done: string[] = [];
  let draft = previous;
  let budget = first ? 8 : 9;
  const request: Think = (data) => {
    signal?.throwIfAborted();
    if (--budget < 0)
      throw Error('Batas pemrosesan tercapai. Bagi tugas menjadi beberapa bagian. Draf belum diubah.');
    return think(data);
  };
  for (let i = 0; i < 6; i++) {
    signal?.throwIfAborted();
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
    signal?.throwIfAborted();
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
    const loop = workflowLoop(parts, context, request, undefined, undefined, signal);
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
      throw Error('Langkah belum berhasil. Periksa "' + cmd + '". Draf belum diubah.');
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
