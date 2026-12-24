import {
  agendaDefault,
  destinationFor,
  taskScreen,
  untitledAgenda,
} from './agentTask.ts';
import type { Loop } from './agentLoop.ts';
import { hasExportFilter } from './agentDispatch.ts';
import { openTool } from './agentTools.ts';
import {
  brainstorm,
  check,
  clauses,
  create,
  draftScene,
  editDetails,
  evidence,
  isReport,
  namedScene,
  normalise,
  numbers,
  projectEdit,
  queryOnly,
  reportFormats,
  restricted,
  sceneEdit,
  schedule,
} from './agentClauses.ts';
import type { FileKind, Outcome, Result, Think } from './agentTypes.ts';
import { assist, duration } from './hongAgent.ts';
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
} from '../model.ts';
import { addScene, newProject, type SceneSpec } from '../projects.ts';
import { preview, propose } from '../revisions.ts';
import { days, planningIssues } from '../schedule.ts';
import { castGroup, planReport, reportNames } from '../planReports.ts';
import type { Screen } from '../workflow.ts';
import template from '../fixtures/zona.json' with { type: 'json' };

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
    const summaryText = [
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
    return { reply: { text: summaryText }, result: previous };
  }
  const requestedFormats = reportFormats(first);
  const edit =
    !!existing &&
    (projectEdit.test(first) ||
      sceneEdit.test(first) ||
      /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel)\s+(?:durasi|estimasi)\b|^(?:pindah(?:kan|in)?|geser)\b/i.test(first) ||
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
    /\b(?:ubah\w*|ganti\w*|edit\w*|ngedit|diganti\w*|diubah\w*|pindah\w*|dipindah\w*|geser\w*|jadi\w*|revisi\w*|perbarui|update)\b/i.test(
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
    } else if (
      schedule.test(part) ||
      /^(?:ubah|ganti|edit|ngedit|revisi|perbarui|update|setel|pindah(?:kan|in)?|geser)\b/i.test(part)
    ) {
      const normalizedPart = part
        .replace(schedule, 'Jadwalkan semua')
        .replace(/^(?:edit|ngedit|revisi|perbarui|update|setel)\b/i, 'Ubah');
      const reply = assist(normalizedPart, doc, sid, screen);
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
      if (hasExportFilter(q))
        throw Error('Untuk ekspor sebagian data, atur filter tanggal atau unit di tab Laporan.');
      const match = reportNames.findIndex(
        ([id, en]) => q.includes(id.toLowerCase()) || q.includes(en.toLowerCase()),
      );
      if (
        match < 0 &&
        !/dood|pemain|bentrok|konflik|kalender/.test(q) &&
        q
          .replace(/\b(?:untuk\s+)?semua\s+unit\b/g, '')
          .replace(
            /\b(?:unduh|download|cetak|export|ekspor|siapkan|buat(?:kan)?|tampilkan|buka|laporan|pdf|excel|csv|jadwal|syuting|dan|dalam|format|ke|sebagai|nya|untuk)\b/g,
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
    const existingIssues = new Set(
      days(source).list.flatMap((d) =>
        planningIssues(source, d.day).map((issue) => 'Hari ' + d.day + ' · ' + issue.text),
      ),
    );
    for (let i = issues.length - 1; i >= 0; i--)
      if (existingIssues.has(issues[i])) issues.splice(i, 1);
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
  const result: Result = {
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
    calendar: agendaOnly || (!changed && reports.length && !wantCheck) ? [] : summary,
    issues,
    reports,
    download: /\b(?:unduh|download)\b/i.test(raw),
    changed,
    generated,
  };
  const message = defaultAgenda
    ? 'Nama agenda disetel ke **' + agendaDefault + '**. Untuk mengubahnya, tulis misalnya "Nama rapat kru".'
    : agendaOnly
      ? 'Agenda siap diperiksa di **Kalender**.'
      : changed
        ? 'Pratinjau perubahan **' + doc.name + '** siap diperiksa.'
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
