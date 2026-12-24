import { normalizeTask, taskDate, untitledAgenda, agendaDefault } from './agentTask.ts';
import { missing, NeedAnswer, type Question } from './agentClarify.ts';
import type { Think } from './agentPlan.ts';
import type { Memory } from '../conversation.ts';
import type { Doc } from '../model.ts';
import { actionFor, confirmation, operations, validateCall, type Operation } from './agentActions.ts';
import { execute } from './agentExecute.ts';

export type Progress = (step: string, completed: string[]) => void;
export function workflowLoop(
  parts: string[],
  history: Memory,
  think: Think,
  progress?: Progress,
  pending?: Question,
  signal?: AbortSignal,
) {
  const context = [...history];
  const plan = parts.map((part, i) => actionFor(part, i === 0 ? history.at(-1) : undefined));
  const total = plan.filter(Boolean).length;
  if (!total) return;
  if (total > 8) throw Error('Batasi satu permintaan sampai delapan langkah dengan AI.');
  const done: string[] = [];
  let requests = 0;
  return {
    plan,
    async step(index: number, doc: Doc, sid: string | undefined, op: Operation) {
      const label = operations[op][0];
      const text = normalizeTask(parts[index]);
      const answers =
        pending?.operation === op && index === (pending.before?.length ?? 0)
          ? (pending.answers ?? {})
          : {};
      const last = context.at(-1);
      const follow = confirmation.test(text);
      const evidence = follow && last ? last.question + ' ' + last.reply : text;
      const proposed =
        follow && last
          ? [...last.reply.matchAll(/^(?:[-*•]|\d+[.)])\s+\*\*([^*\n]{1,100})\*\*/gm)].map((m) => m[1])
          : [];
      for (let attempt = 0; attempt < 2 && requests < 9; attempt++) {
        signal?.throwIfAborted();
        requests++;
        progress?.((attempt ? 'Memeriksa ulang · ' : '') + label, [...done]);
        const prompt = attempt
          ? text + ' (sertakan semua nama dalam satu panggilan, pisahkan dengan |)'
          : text;
        const { tool } = await think({
          mode: 'ask',
          text: prompt,
          ...(context.length ? { history: context.slice(-6) } : {}),
        });
        signal?.throwIfAborted();
        validateCall(op, tool);
        for (const [k, value] of Object.entries(answers)) {
          if (
            k !== 'name' &&
            Object.hasOwn(tool, k) &&
            (tool as Record<string, string>)[k].toLowerCase() !== value.toLowerCase()
          )
            Object.assign(tool, { [k]: value });
        }
        if (tool.name === 'buat_agenda') {
          const date = taskDate(text);
          if (date) tool.tanggal = date;
          const bare = untitledAgenda(text);
          if (bare?.date) {
            tool.nama = agendaDefault;
            tool.jenis = 'other';
            tool.akhir = '';
            tool.peserta = '';
          } else if (/^(?:coba|tolong|agenda|kalender|baru|lanjutkan|dong)$/i.test(tool.nama.trim()))
            tool.nama = '';
          if (tool.akhir === tool.tanggal) tool.akhir = '';
        }
        validateCall(op, tool);
        const question = missing(op, text, tool);
        if (question) {
          question.answers = { ...answers };
          for (const field of ['tanggal', 'nama', 'adegan', 'kategori', 'cari', 'kolom', 'jenis']) {
            const value = (tool as Record<string, string>)[field];
            if (value && field !== question.field) question.answers[field] = value;
          }
          question.before = parts.slice(0, index);
          question.after = parts.slice(index + 1);
          if (follow)
            question.request = op === 'buat_elemen' ? 'Buat elemen baru' : (last?.question ?? text);
          throw new NeedAnswer(question);
        }
        if (tool.name === 'urutkan' && !tool.arah) tool.arah = 'asc';
        if (tool.name === 'buat_elemen') {
          if (proposed.length) tool.nama = proposed.join('|');
          if (!tool.nama.trim())
            throw Error('Sebutkan nama dan kategori elemen. Contoh: "Tambahkan properti Payung Biru".');
          const names = tool.nama.split('|').map((n) => n.trim().toLowerCase());
          const count = evidence.match(
            /\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan)\s+(?:(?:buah|contoh|ide|nama)\s+)*(?:elemen|properti|karakter|pemain|kostum|kendaraan|figuran)\b/i,
          )?.[1];
          const expected =
            count &&
            (Number(count) ||
              ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan'].indexOf(
                count.toLowerCase(),
              ));
          if (expected && new Set(names).size !== expected) {
            if (!attempt && !follow) continue;
            throw Error('Jumlah nama belum cocok. Sebutkan ' + expected + ' nama untuk kategori ini.');
          }
          if (
            !/\b(?:contoh\w*|pilih sendiri|terserah|bebas|karang\w*|beberapa|ide)\b/i.test(evidence) &&
            names.some((name) => !evidence.toLowerCase().includes(name))
          )
            throw Error('Nama elemen belum jelas. Sebutkan namanya atau minta contoh.');
          if (!/\b(?:adegan|scene)\b/i.test(text)) tool.adegan = '';
        }
        if (tool.name === 'buat_unit' && !/\b(?:adegan|scene)\b/i.test(text)) tool.adegan = '';
        if (
          ['buat_papan', 'buat_kategori', 'buat_unit'].includes(tool.name) &&
          'nama' in tool &&
          !evidence.toLowerCase().includes(tool.nama.toLowerCase())
        )
          throw Error('Sebutkan nama yang ingin dipakai.');
        if (tool.name === 'buat_agenda' && /^(?:kru|semua kru|tim|crew)$/i.test(tool.peserta))
          tool.peserta = '';
        const result = execute(doc, sid, tool);
        done.push(result.note);
        // Reuse only validated arguments supplied by the user/model, never fields read from a project.
        context.push({
          question: text.slice(0, 400),
          reply: (
            'Langkah berhasil di salinan draf. ' +
            label +
            ('nama' in tool ? ' · ' + tool.nama : '')
          ).slice(0, 480),
        });
        progress?.('Memeriksa hasil', [...done]);
        return result;
      }
      throw Error('Batas langkah tercapai. Pecah permintaan menjadi dua bagian.');
    },
  };
}
export type Loop = NonNullable<ReturnType<typeof workflowLoop>>;
