import { approvePreview, cancelTask, taskScreen } from './agentTask.ts';
import {
  asksForHelp,
  inScope,
  isGreeting,
  projectIdentity,
  scopeReply,
  unrelatedQuestion,
} from './agentScope.ts';
import { recallElements, recallScene } from './agentMemory.ts';
import { clarify, NeedAnswer, resume, settleQuestion, type Question } from './agentClarify.ts';
import { workflowLoop, type Progress } from './agentLoop.ts';
import { attachRemembered, type Focus } from './agentExecute.ts';
import { followUp, memory, type Turn } from '../conversation.ts';
import { agendaReply, boardReply, dayReply, draftLookup } from './agentDay.ts';
import {
  destinationName,
  hasExportFilter,
  isBareTabNavigation,
  navigation,
  navigationTerm,
  reportRequest,
  type Destination,
} from './agentDispatch.ts';
import { openTool, tabs } from './agentTools.ts';
import {
  brainstorm,
  check,
  clauses,
  create,
  draftScene,
  isReport,
  namedScene,
  projectEdit,
  queryOnly,
  reportFormats,
  restricted,
  sceneEdit,
  schedule,
} from './agentClauses.ts';
import { agentRun } from './agentRunner.ts';
import { runSteps } from './agentSteps.ts';
import type { AskOptions, NextStep, Outcome, Result, Task, Think } from './agentTypes.ts';
import { assist } from './hongAgent.ts';
import { type Doc, durationLabel, minutes, name, sheet, sheets } from '../model.ts';
import { days, planningIssues } from '../schedule.ts';
import { reportNames } from '../planReports.ts';
import type { Screen } from '../workflow.ts';

export { clauses, draftScene, agentRun };
export type { AskOptions, Outcome, Result, Task, Think };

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
  options?: AskOptions,
): Promise<Outcome> {
  const signal = options?.signal;
  signal?.throwIfAborted();
  const sessionMem = options?.sessionMemory;
  const activeElement = remembered ?? sessionMem?.element;
  const answer = text.trim();
  if ((previous?.changed || prior?.question || prior?.newScene) && cancelTask.test(answer))
    return { reply: { text: 'Dibatalkan. Draf tidak diubah.' } };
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
  const tabQuestion = prior?.question?.request === 'Buka tab' ? prior.question : undefined;

  // Validate every explicit destination before playing back a sequence. A missing
  // target must never send a navigation command through the strip-move tool.
  if (!unrelated && !restricted.test(answer) && !sensitive) {
    if (source && !isHelp) {
      const summary = answer.match(/^(?:tolong )?(?:ringkas(?:kan|an)?|rekap)(?: jadwal)? hari(?: syuting)?(?: ke)?[ -]*(\d+)[.!?]?$/i);
      if (summary)
        return {reply:dayReply(previous?.next ?? source,sid,summary[1],!!previous),result:previous};
      const target = navigationTerm(answer)?.match(/^(?:call\s*sheet|lembar panggilan)(?: hari(?: ke)?[ -]*(\d+))?(?: (?:untuk |sebagai |divisi |tim )?([a-z &]+?))?(?: hari(?: ke)?[ -]*(\d+))?$/i);
      if (target && (target[1] || target[2] || target[3])) {
        const number = Number(target[1] ?? target[3]);
        const when = days(source).list.find(d=>d.day===number);
        if ((target[1] || target[3]) && !when)
          return {reply:{text:'Hari syuting tersebut belum ada di papan.'},result:previous};
        const viewer = target[2]?.replace(/^divisi /,'').replace(/^wardrobe$/,'kostum').replace(/^kru umum$/,'pembaca');
        const action: Destination = {kind:'page',page:'Call Sheet',date:when?.date,viewer};
        return {route:[action], destination:'Call Sheet',reply:{text:'Membuka Call Sheet.',action},result:previous};
      }
    }
    if (tabQuestion && source) {
      const settledTab = settleQuestion(tabQuestion, answer);
      const tabCandidate = settledTab.outcome === 'submitted' ? settledTab.request : answer;
      const step = navigation(tabCandidate, turns, true, !!sid, sessionMem);
      if (step) {
        const dest = destinationName(step.action);
        return {
          route: [step.action],
          destination: dest,
          reply: step.reply!,
          result: previous,
        };
      }
    }
    const route: Destination[] = [];
    const parts = clauses(answer);
    while (parts.length) {
      const step = navigation(parts[0], turns, !!source, !!sid, sessionMem);
      if (!step) break;
      if (route.length === 6) throw Error('Batasi navigasi sampai enam langkah.');
      if (route.at(-1)?.kind === 'tool')
        throw Error('Buka satu formulir terakhir setelah memilih tab.');
      const last = route.at(-1);
      if (!last || destinationName(last) !== destinationName(step.action)) route.push(step.action);
      parts.shift();
    }
    const end = route.at(-1);
    if (end && !parts.length) {
      if (previous && end.kind === 'tool')
        return {
          result: previous,
          reply: { text: 'Terapkan atau buang usulan sebelum membuka formulir lain.' },
        };
      const destination = destinationName(end);
      const overview =
        end.kind === 'page' && end.page === 'Papan' && /\blihat\w*\b/i.test(answer) && source;
      const replyText = overview
        ? boardReply(previous?.next ?? source!, !!previous).text
        : 'Membuka **' + destination + '**.';
      return {
        route,
        destination,
        reply: { text: replyText, action: end, label: 'Buka ' + destination },
        result: previous,
        question: tabQuestion ? undefined : prior?.question,
        newScene: prior?.newScene,
      };
    }
    if (isBareTabNavigation(answer)) {
      const question: Question = {
        field: 'detail',
        request: 'Buka tab',
        prompt: 'Pilih tab tujuan.',
        choices: [...tabs],
        placeholder: 'Nama tab',
      };
      return { question, reply: { text: question.prompt }, result: previous };
    }
    if (
      source &&
      parts.length === 1 &&
      (!prior?.question || /^(?:buka tab|(?:siapkan|unduh|ekspor) laporan)/i.test(prior.question.request))
    ) {
      const settled = prior?.question && settleQuestion(prior.question, answer);
      const request = settled?.outcome === 'submitted' ? settled.request : parts[0];
      const report = reportRequest(request, {
        routeTarget: end ? destinationName(end) : undefined,
        activeReport: options?.activeReport,
        screen,
        turns,
        memory: sessionMem,
      });
      if (report) {
        if (end?.kind === 'tool') throw Error('Pilih tab atau laporan sebelum ekspor.');
        if (report.error) return { reply: { text: report.error }, result: previous };
        if (report.question)
          return { route, question: report.question, reply: { text: report.question.prompt }, result: previous };
        if (report.command) {
          progress?.('Menyiapkan laporan ' + report.report, []);
          const prepared = await agentRun(report.command, source, sid, screen, undefined, previous);
          if (!prepared.result?.reports.length) throw Error('Belum ada berkas laporan yang bisa dibuat.');
          const files = prepared.result.reports;
          return {
            ...prepared,
            route,
            destination: 'Laporan ' + report.report,
            reply: {
              ...prepared.reply,
              text:
                '**' +
                report.report +
                '** · ' +
                files.map((f) => (f.format === 'excel' ? 'Excel' : f.format.toUpperCase())).join(', '),
            },
          };
        }
      }
    }
    if (end && parts.length) {
      if (end.kind === 'tool')
        throw Error('Selesaikan formulir dahulu sebelum menjalankan langkah berikutnya.');
      const next = await askHongFilms(
        parts.join('; '),
        source,
        sid,
        end.page === 'Call Sheet' || end.page === 'Dasbor' ? undefined : end.page,
        think,
        previous,
        turns,
        prior,
        progress,
        activeElement,
        options,
      );
      return {
        ...next,
        route: [...route, ...(next.route ?? [])],
        destination: next.destination ?? destinationName(end),
      };
    }
  }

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
    return { reply, result: previous, destination: lookup.kind === 'board' ? 'Papan' : 'Kalender' };
  }

  async function explain(): Promise<Outcome> {
    if (options?.localOnly) return agentRun(answer, source, sid, screen, undefined, previous);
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
    let replyText = response.answer;
    if (doc && !response.offTopic && replyText !== scopeReply) {
      if (topic === 'proyek')
        replyText = '**' + doc.name + '**' + (screen ? ' · ' + screen : '') + '\n\n' + replyText;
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
        replyText = '**' + doc.name + '**\n' + facts.join(' · ') + '\n\n' + replyText;
      }
    }
    return { reply: { text: replyText }, result: previous, question: prior?.question, newScene: prior?.newScene };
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
    if (options?.localOnly)
      return { reply: { text: 'Halo! Kamu bisa membuka menu atau memeriksa jadwal di perangkat ini.' }, result: previous, question: prior?.question };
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
  if (!inScope(raw, !!turns.length || !!prior || !!activeElement || !!sessionMem?.sceneId))
    return explain();

  const rememberedScene = source && recallScene(source, sessionMem, raw);
  const effectiveSid = rememberedScene?.id ?? sid;
  if (rememberedScene) {
    raw = raw.replace(/\b(?:adegan|scene)\s+(?:tadi|itu|terakhir|tersebut)\b/gi, 'adegan ' + rememberedScene.scenes);
  }
  const reference = source && !previous && recallElements(source, activeElement, raw);
  if (reference && source) {
    if (reference.target === undefined)
      return {
        reveal: reference.selected,
        destination: 'Elemen',
        reply: { text: 'Elemen terakhir: **' + reference.info + '**.' },
      };
    if (!reference.target)
      return {
        question: {
          prompt: 'Pilih adegan tujuan.',
          field: 'adegan',
          request: 'Tautkan itu ke',
          choices: ['Adegan aktif'],
          placeholder: 'Nomor adegan',
        },
        reply: { text: 'Pilih adegan tujuan.' },
      };
    const next = attachRemembered(source, effectiveSid, reference.selected, reference.target);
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
  if (!options?.localOnly && source && /^(?:kerjakan|jalankan|bereskan|uruskan|urus)\s+/i.test(raw) && !queryOnly.test(raw))
    return runSteps(raw, source, effectiveSid, screen, think, context, previous, progress, undefined, signal);

  const parts = clauses(raw);
  for (let i = 0; i < parts.length; i++) {
    const question = clarify(parts[i], i === 0 ? context.at(-1) : undefined);
    if (question && (source || create.test(parts[0]))) {
      question.before = parts.slice(0, i);
      question.after = parts.slice(i + 1);
      return { question, reply: { text: question.prompt }, result: previous };
    }
  }
  // Keep explicit scene and schedule commands usable without the hosted planner.
  if (options?.localOnly) return agentRun(raw, source, effectiveSid, screen, undefined, previous);
  const loop = workflowLoop(parts, context, think, progress, pending, signal);
  if (loop) {
    if (!source && !create.test(parts[0]))
      return { reply: { text: 'Buka atau buat proyek untuk menyimpan perubahan.' } };
    try {
      return await agentRun(raw, source, effectiveSid, screen, think, previous, loop);
    } catch (error) {
      if (error instanceof NeedAnswer)
        return { question: error.question, reply: { text: error.message }, result: previous };
      throw error;
    }
  }
  const continuation = followUp(raw, context, prior);
  const infer: Think = (task) => think(context.length ? { ...task, history: context } : task);
  if (continuation.explain) {
    const helpText = [
      'Isian **adegan** membutuhkan minimal nama set. Nomor adegan dan durasi awal 60 menit diisi otomatis.',
      '- **Tempat dan waktu**: nama set, INT/EXT, serta waktu cerita.',
      '- **Isi adegan**: sinopsis singkat dan daftar karakter.',
      '- **Produksi**: durasi syuting, lokasi, unit, episode, hari cerita, dan panjang naskah.',
      'Contoh: "Tambah adegan di Halte Kota, EXT, sore, 45 menit, pemain Nara."',
    ].join('\n');
    return { reply: { text: helpText }, newScene: prior?.newScene, result: previous };
  }

  async function examples(count: number): Promise<Outcome> {
    if (!Number.isInteger(count) || count < 1 || count > 8)
      throw Error('Pilih 1 sampai 8 contoh adegan.');
    const draft = await agentRun(
      'Buatkan ' + count + ' adegan',
      source,
      effectiveSid,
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
    const numbersList = result.sceneIds.slice(-count).map((id) => sheet(result.next, id).scenes);
    return {
      ...draft,
      reply: {
        text:
          '**' +
          count +
          ' contoh adegan** (nomor ' +
          numbersList.join(', ') +
          ') siap di pratinjau. Pilih **' +
          (source ? 'Terapkan ke draf' : 'Simpan dan buka proyek') +
          '** untuk menyimpan tanpa mengubah hari syuting.',
      },
    };
  }

  if (continuation.repeat && previous) {
    return {
      reply: {
        text:
          'Sudah ada **' +
          previous.sceneIds.length +
          ' contoh adegan** di pratinjau. Pilih **' +
          (source ? 'Terapkan ke draf' : 'Simpan dan buka proyek') +
          '** untuk menyimpan, atau tulis "tambah dua lagi" untuk menambah jumlahnya.',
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
      effectiveSid,
      screen,
      (task) => infer({ ...task, text: raw }),
      previous,
    );
  return processRequest(raw, source, effectiveSid, screen, infer, previous, examples, (first) =>
    runSteps(raw, source, effectiveSid, screen, think, context, previous, progress, first, signal),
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
          'Adegan **' +
          fields.no +
          '** akan masuk ke bagian belum terjadwal. Di mana adegan ini berlangsung?',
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
      reply: { text: 'Sebutkan kategori dan nama elemen. Contoh: "Tambahkan properti Payung Biru".' },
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
    !/^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|pindah\s+(?:adegan|scene|strip)|tambah|nambah|buat|bikin|daftar fitur)/i.test(first)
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
    if (
      navigationTerm(raw) !== undefined &&
      reply.action &&
      (reply.action.kind === 'page' || reply.action.kind === 'tool')
    )
      return { reply, route: [reply.action], destination: destinationName(reply.action) };
    return { reply };
  }
  if (single && read?.name === 'siapkan_laporan' && !isReport(first) && !queryOnly.test(first)) {
    if (!doc) return { reply: { text: 'Buka proyek untuk menyiapkan laporan.' } };
    if (hasExportFilter(raw)) {
      return {
        reply: {
          text: 'Untuk ekspor sebagian data, atur filter tanggal atau unit di tab Laporan. Belum ada berkas yang diunduh.',
        },
        result: previous,
      };
    }
    if (reportNames.some(([title]) => title === read.laporan)) {
      if (!read.format) {
        const question: Question = {
          prompt: 'Pilih format untuk **' + read.laporan + '**.',
          request: 'Siapkan laporan ' + read.laporan,
          field: 'detail',
          choices: ['PDF', 'Excel', 'CSV'],
          placeholder: 'Format laporan',
        };
        return { question, reply: { text: question.prompt }, result: previous };
      }
      if (reportFormats(raw).length === 1 && reportFormats(raw).includes(read.format)) {
        return agentRun(
          'Siapkan ' + read.format + ' ' + read.laporan,
          source,
          sid,
          screen,
          undefined,
          previous,
        );
      }
    }
  }
  // Centralized read-tool dispatch: compute directly from the live or preview draft.
  const request =
    single &&
    !isReport(first) &&
    !projectEdit.test(first) &&
    !sceneEdit.test(first) &&
    !/^(?:buat|jadwalkan|ubah|edit|ngedit|revisi|perbarui|update|pindah|tambah|nambah|ganti|buka|atur|susun)/i.test(first);
  if (single && read?.name === 'baca_papan') {
    if (!doc) return { reply: { text: 'Buka proyek dahulu untuk membaca papan jadwal.' } };
    const overview = boardReply(doc, !!previous);
    const wantOpen = navigationTerm(raw) !== undefined;
    return {
      reply: wantOpen ? { ...overview, action: { kind: 'page', page: 'Papan' }, label: 'Buka Papan' } : overview,
      route: wantOpen ? [{ kind: 'page', page: 'Papan' }] : undefined,
      destination: 'Papan',
      result: previous,
    };
  }
  if (single && read?.name === 'baca_kalender') {
    if (!doc) return { reply: { text: 'Buka proyek dahulu untuk membaca kalender.' } };
    return { reply: agendaReply(doc, read.tanggal, !!previous), destination: 'Kalender', result: previous };
  }
  const dayQuestion = request && /\b(?:breakdown|jadwal|syuting)\b/i.test(first);
  const number = dayQuestion && /\bhari\s*(?:ke[- ]?)?(\d+)\b/i.exec(first);
  const relative =
    dayQuestion && (/\bhari ini\b/i.test(first) ? 'today' : /\bbesok\b/i.test(first) ? 'tomorrow' : '');
  const day =
    relative || (number && number[1]) || (request && read?.name === 'breakdown_harian' && read.hari);
  if (day || (request && (read?.name === 'ringkas_proyek' || read?.name === 'cek_bentrok'))) {
    if (!doc)
      return { reply: { text: 'Buka proyek atau buat draf dahulu untuk membaca jadwalnya.' } };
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
  const fallbackAnswer =
    response.answer ||
    (read?.name === 'siapkan_laporan'
      ? 'Pilih format untuk laporan ' + read.laporan + ': PDF, Excel, atau CSV.'
      : read?.name === 'tambah_adegan' || read?.name === 'contoh_adegan'
        ? 'Sebutkan tempat adegan baru atau minta contoh adegan.'
        : 'Sebutkan tab, alat, atau laporan tujuan. Contoh: "Buka Kalender".');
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
    /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel|geser|pindah(?:kan|in)?|tambah|nambah|buat|bikin|jadwalkan)\b/i.test(first) ||
    (/\b(?:adegan|scene|pemain|durasi|jadwal|jam kerja|jam panggilan)\b/i.test(first) &&
      /^(?:berapa|kapan|siapa|di mana|lihat detail)\b/i.test(first));
  if (!structured && (!response.command || queryOnly.test(first) || raw.endsWith('?')))
    return { reply: { text: fallbackAnswer }, result: previous };
  const outcome = await agentRun(raw, source, sid, screen, async () => response, previous);
  if (!outcome.result && !outcome.reply.action && outcome.reply.text.startsWith('Saya belum paham'))
    return { reply: { text: fallbackAnswer }, result: previous };
  return outcome;
}
