import { accountRequest } from '../../lib/accountRequest';
// Hermes-inspired multi-turn dynamic ReAct agent loop for Kila.
// Combines deterministic HongScript workspace reads/previews with Freefall live-cursor UI tools.

import { agendaReply, boardReply, dayReply } from '../../domain/agent/agentDay';
import { askHongFilms, type Result } from '../../domain/agent/agentPlan';
import type { Turn } from '../../domain/conversation';
import {
  castIds,
  durationLabel,
  minutes,
  name,
  prod,
  sheet,
  sheets,
  type Doc,
} from '../../domain/model';
import { reportNames } from '../../domain/planReports';
import { board, calendarDate, days, planningIssues, slots, datedTime } from '../../domain/schedule';
import type { Screen } from '../../domain/workflow';
import { kilaCursor } from './kilaCursorStore';
import {
  currentScreenName,
  performDomClick,
  performDomKey,
  performDomScroll,
  performDomType,
  resolveDomTarget,
  scanScreenElements,
  waitForUiSettle,
} from './kilaDom';

export type ProjectListItem = {
  key: string;
  name: string;
  source: 'lokal' | 'akun' | 'lokal+akun';
  active?: boolean;
};

type AgentToolCall = {
  toolCallId: string;
  toolName: string;
  input: Record<string, unknown>;
};

type AgentMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content?: string; toolCalls?: AgentToolCall[] }
  | { role: 'tool'; toolCallId: string; toolName: string; output: string };

type AgentServerResponse = {
  text?: string;
  toolCalls?: AgentToolCall[];
  answer?: string;
};

export type KilaAgentRuntime = {
  account: string;
  scope: string;
  signal: AbortSignal;
  retry: () => Promise<void>;
  history: Turn[];
  getContext: () => { doc?: Doc; sid?: string; screen?: Screen };
  listProjects: () => Promise<ProjectListItem[]>;
  openProject: (
    query: string,
    signal: AbortSignal,
  ) => Promise<{ ok: boolean; project?: { id: string; name: string; scenes: number; days: number }; error?: string }>;
  enterTakeover: () => void;
  revealChat: () => void;
  onTrail: (step: string) => void;
  onStatus: (status: string) => void;
};

export type KilaAgentOutcome = {
  answer: string;
  preview?: Result;
  usedCursor: boolean;
};

const MAX_ITERATIONS = 10;

function readWorkspaceSection(
  doc: Doc | undefined,
  sid: string | undefined,
  input: Record<string, unknown>,
) {
  if (!doc) {
    return {
      ok: false,
      error: 'Belum ada proyek yang terbuka. Panggil list_projects atau open_project dahulu.',
    };
  }
  const section = String(input.section ?? 'overview');
  const filter = typeof input.filter === 'string' ? input.filter.trim().toLowerCase() : '';
  const dayArg = typeof input.day === 'string' ? input.day.trim() : '';
  const division = typeof input.division === 'string' ? input.division.trim().toLowerCase() : '';

  const allScenes = sheets(doc);
  const boardDays = days(doc).list;
  const issues = boardDays.flatMap((d) =>
    planningIssues(doc, d.day).map((issue) => ({
      day: d.day,
      date: calendarDate(d.date),
      target: issue.target,
      text: issue.text,
    })),
  );
  const zone = prod(doc).zone || 'WIB';

  if (section === 'overview') {
    const totalMinutes = allScenes.reduce((sum, s) => sum + minutes(s), 0);
    const scheduledIds = new Set(boardDays.flatMap((d) => d.ids));
    const units = [...new Set(allScenes.map((s) => name(doc, s.unit)).filter(Boolean))];
    return {
      ok: true,
      name: doc.name,
      zone,
      totalScenes: allScenes.length,
      scheduledScenes: scheduledIds.size,
      unscheduledScenes: allScenes.length - scheduledIds.size,
      shootingDays: boardDays.length,
      totalDuration: durationLabel(totalMinutes),
      conflicts: issues.length,
      units,
      firstDay: boardDays[0] ? calendarDate(boardDays[0].date) : null,
      lastDay: boardDays.at(-1) ? calendarDate(boardDays.at(-1)!.date) : null,
    };
  }

  if (section === 'board') {
    return { ok: true, markdown: boardReply(doc, false).text };
  }

  if (section === 'days') {
    if (dayArg) {
      return { ok: true, markdown: dayReply(doc, sid, dayArg, false).text };
    }
    return {
      ok: true,
      shootingDays: boardDays.length,
      days: boardDays.slice(0, 60).map((d) => ({
        day: d.day,
        date: d.date,
        label: calendarDate(d.date),
        scenes: d.ids.length,
        sceneNumbers: d.ids
          .slice(0, 12)
          .map((id) => sheet(doc, id).scenes)
          .join(', '),
      })),
    };
  }

  if (section === 'scenes') {
    const dayByScene = new Map<string, number>();
    for (const d of boardDays) for (const id of d.ids) dayByScene.set(id, d.day);
    const matched = allScenes.filter((s) => {
      if (!filter) return true;
      const cast = castIds(doc, s)
        .map((id) => name(doc, id))
        .join(' ');
      const hay = [s.scenes, name(doc, s.set), name(doc, s.location), s.synopsis, cast]
        .join(' ')
        .toLowerCase();
      return hay.includes(filter);
    });
    return {
      ok: true,
      totalMatched: matched.length,
      scenes: matched.slice(0, 35).map((s) => ({
        scene: s.scenes,
        set: name(doc, s.set),
        location: name(doc, s.location),
        duration: durationLabel(minutes(s)),
        day: dayByScene.get(s.id) ?? null,
        cast: castIds(doc, s)
          .map((id) => name(doc, id))
          .filter(Boolean)
          .slice(0, 8),
        synopsis: (s.synopsis ?? '').slice(0, 140),
      })),
    };
  }

  if (section === 'elements') {
    const cats = Object.entries(doc.contents.category);
    const elems = Object.values(doc.contents.element);
    const byCat = new Map<string, string[]>();
    for (const [cid] of cats) byCat.set(cid, []);
    for (const e of elems) {
      const cat = doc.contents.category[e.category_id];
      const catName = cat?.name ?? 'Lain-lain';
      if (division && !catName.toLowerCase().includes(division)) continue;
      if (
        filter &&
        !e.name.toLowerCase().includes(filter) &&
        !catName.toLowerCase().includes(filter)
      )
        continue;
      const bucket = byCat.get(e.category_id) ?? [];
      bucket.push(e.name);
      byCat.set(e.category_id, bucket);
    }
    return {
      ok: true,
      categories: cats
        .map(([cid, c]) => ({
          name: c.name,
          count: (byCat.get(cid) ?? []).length,
          items: (byCat.get(cid) ?? []).slice(0, 25),
        }))
        .filter((c) => c.count > 0),
    };
  }

  if (section === 'calendar') {
    if (dayArg) return { ok: true, markdown: agendaReply(doc, dayArg, false).text };
    return {
      ok: true,
      shootingDays: boardDays.length,
      start: boardDays[0]?.date ?? null,
      end: boardDays.at(-1)?.date ?? null,
      eventsCount: board(doc).main.calendar.events.length,
      today: agendaReply(doc, 'today', false).text,
    };
  }

  if (section === 'conflicts') {
    return {
      ok: true,
      count: issues.length,
      issues: issues.slice(0, 30),
    };
  }

  if (section === 'callsheet') {
    const targetDay =
      boardDays.find((d) => String(d.day) === dayArg || d.date === dayArg) ?? boardDays[0];
    if (!targetDay) return { ok: false, error: 'Belum ada hari syuting untuk Call Sheet.' };
    const { timed, cfg, wrap } = slots(doc, targetDay.day);
    return {
      ok: true,
      day: targetDay.day,
      date: calendarDate(targetDay.date),
      zone,
      crewCall: datedTime(targetDay.date, cfg.crew),
      wrap: datedTime(targetDay.date, wrap),
      scenesCount: timed.length,
      scenes: timed.slice(0, 20).map(({ s, start, end }) => ({
        time: datedTime(targetDay.date, start) + '–' + datedTime(targetDay.date, end),
        scene: s.scenes,
        set: name(doc, s.set),
        location: name(doc, s.location),
        cast: castIds(doc, s)
          .map((id) => name(doc, id))
          .filter(Boolean),
      })),
    };
  }

  if (section === 'dood') {
    const counts = new Map<string, { name: string; days: Set<number> }>();
    for (const d of boardDays) {
      for (const id of d.ids) {
        const sc = sheet(doc, id);
        for (const cid of castIds(doc, sc)) {
          const n = name(doc, cid);
          if (!n) continue;
          if (filter && !n.toLowerCase().includes(filter)) continue;
          const entry = counts.get(cid) ?? { name: n, days: new Set<number>() };
          entry.days.add(d.day);
          counts.set(cid, entry);
        }
      }
    }
    return {
      ok: true,
      shootingDays: boardDays.length,
      cast: [...counts.values()]
        .map((c) => ({ name: c.name, workDays: c.days.size, days: [...c.days].slice(0, 15) }))
        .sort((a, b) => b.workDays - a.workDays)
        .slice(0, 30),
    };
  }

  if (section === 'units') {
    const counts = new Map<string, number>();
    for (const s of allScenes) {
      const unitName = name(doc, s.unit) || 'Unit Utama';
      counts.set(unitName, (counts.get(unitName) ?? 0) + 1);
    }
    return {
      ok: true,
      units: [...counts.entries()].map(([unitName, scenesCount]) => ({
        name: unitName,
        scenes: scenesCount,
      })),
    };
  }

  if (section === 'reports') {
    return {
      ok: true,
      formats: ['pdf', 'excel', 'csv'],
      reports: reportNames.map(([title]) => title),
    };
  }

  return { ok: false, error: 'Bagian data tidak dikenali: ' + section };
}

function summarizeSnapshot(snap: ReturnType<typeof scanScreenElements>) {
  return {
    screen: snap.screen,
    ...(snap.dialogTitle ? { openDialog: snap.dialogTitle } : {}),
    elementCount: snap.lines.length,
    elements: snap.lines.join('\n'),
  };
}

export async function runKilaAgent(
  question: string,
  rt: KilaAgentRuntime,
): Promise<KilaAgentOutcome> {
  const initialCtx = rt.getContext();
  const activeSceneNo =
    initialCtx.doc && initialCtx.sid ? sheet(initialCtx.doc, initialCtx.sid).scenes : '';

  const messages: AgentMessage[] = [
    ...rt.history.slice(-6).flatMap<AgentMessage>((t) => [
      { role: 'user', content: t.question },
      { role: 'assistant', content: t.answer },
    ]),
    {
      role: 'user',
      content:
        `[Konteks saat ini: layar=${currentScreenName()}, proyek_aktif=${
          initialCtx.doc ? initialCtx.doc.name : 'belum ada (Beranda)'
        }${activeSceneNo ? ', adegan=' + activeSceneNo : ''}]\n` + question,
    },
  ];

  let usedCursor = false;
  let preview: Result | undefined;
  let lastCallSig = '';
  let repeatCount = 0;

  const ensureWorkspaceVisible = async () => {
    if (!usedCursor) {
      usedCursor = true;
      kilaCursor.startRun('Kila sedang memeriksa layar…');
      rt.enterTakeover();
      await waitForUiSettle(260, rt.signal);
    }
  };

  try {
    for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
      rt.signal.throwIfAborted();
      rt.onStatus('thinking');
      const liveCtx = rt.getContext();

      const response = await accountRequest('hongfilms-ai', {
        method: 'POST',
        signal: AbortSignal.any([rt.signal, AbortSignal.timeout(95000)]),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        redirect: 'error',
        body: JSON.stringify({
          mode: 'agent',
          messages,
          account: rt.account,
          project: liveCtx.doc?.id,
          scope: rt.scope,
          consent: true,
        }),
      });
      if (response.status === 401 || response.status === 403) void rt.retry();
      if (!response.ok) {
        throw Error(
          response.status === 429
            ? 'Kila sedang sibuk. Coba lagi sebentar.'
            : response.status === 401
              ? 'Masuk ke akun HongScript lalu coba lagi.'
              : 'Layanan AI belum merespons. Coba kirim ulang.',
        );
      }

      const data = (await response.json()) as AgentServerResponse;
      rt.signal.throwIfAborted();

      if (!data.toolCalls?.length) {
        const answer = data.answer?.trim() || data.text?.trim() || 'Selesai.';
        if (usedCursor) {
          const short = answer.replace(/[#*_`>|]/g, '').split(/\r?\n/).find((l) => l.trim())?.trim() || 'Selesai';
          kilaCursor.finish(false, short.slice(0, 96));
        }
        return { answer, preview, usedCursor };
      }

      messages.push({
        role: 'assistant',
        ...(data.text ? { content: data.text } : {}),
        toolCalls: data.toolCalls,
      });

      for (const call of data.toolCalls) {
        rt.signal.throwIfAborted();
        const sig = call.toolName + ':' + JSON.stringify(call.input);
        if (sig === lastCallSig) repeatCount++;
        else {
          lastCallSig = sig;
          repeatCount = 0;
        }
        if (repeatCount >= 2) {
          messages.push({
            role: 'tool',
            toolCallId: call.toolCallId,
            toolName: call.toolName,
            output: JSON.stringify({
              ok: false,
              error: 'Alat yang sama sudah dipanggil berulang. Selesaikan jawaban dengan data yang sudah ada.',
            }),
          });
          continue;
        }

        let output: unknown;
        try {
          if (call.toolName === 'list_projects') {
            rt.onTrail('Memeriksa daftar proyek');
            if (usedCursor) kilaCursor.setStatus('Memeriksa daftar proyek…');
            const items = await rt.listProjects();
            output = { ok: true, count: items.length, projects: items };
          } else if (call.toolName === 'open_project') {
            const query = String(call.input.query ?? '').trim();
            rt.onTrail('Membuka proyek ' + query);
            await ensureWorkspaceVisible();
            kilaCursor.setStatus('Membuka proyek ' + query + '…');
            output = await rt.openProject(query, rt.signal);
            await waitForUiSettle(300, rt.signal);
          } else if (call.toolName === 'read_workspace') {
            const section = String(call.input.section ?? 'overview');
            rt.onTrail('Membaca data ' + section);
            if (usedCursor) kilaCursor.setStatus('Membaca data ' + section + '…');
            const ctxNow = rt.getContext();
            output = readWorkspaceSection(ctxNow.doc, ctxNow.sid, call.input);
          } else if (call.toolName === 'inspect_screen') {
            rt.onTrail('Membaca elemen layar');
            await ensureWorkspaceVisible();
            kilaCursor.setStatus('Membaca elemen di layar…');
            output = { ok: true, ...summarizeSnapshot(scanScreenElements()) };
          } else if (call.toolName === 'cursor_click') {
            await ensureWorkspaceVisible();
            const id = Number(call.input.id);
            const target = resolveDomTarget(id);
            if (!target) {
              output = {
                ok: false,
                error: `Elemen #${id} sudah tidak tampil atau berubah. Gunakan tabel layar terbaru berikut.`,
                ...summarizeSnapshot(scanScreenElements()),
              };
            } else if (target.disabled) {
              output = {
                ok: false,
                error: `Elemen #${id} ("${target.name}") sedang nonaktif.`,
                ...summarizeSnapshot(scanScreenElements()),
              };
            } else {
              const caption = String(call.input.label || 'Klik ' + target.name).slice(0, 60);
              rt.onTrail(caption);
              kilaCursor.setStatus(caption, caption);
              await kilaCursor.moveTo(
                { x: target.cx, y: target.cy },
                { caption, rect: target.rect, signal: rt.signal },
              );
              if (target.destructive) {
                kilaCursor.setStatus('Menunggu konfirmasi: ' + target.name);
                const allowed = await kilaCursor.askConfirm(
                  target.rect,
                  target.name || caption,
                  rt.signal,
                );
                if (!allowed) {
                  output = {
                    ok: false,
                    cancelled: true,
                    message: 'Pengguna membatalkan klik pada tombol sensitif ini.',
                  };
                  messages.push({
                    role: 'tool',
                    toolCallId: call.toolCallId,
                    toolName: call.toolName,
                    output: JSON.stringify(output),
                  });
                  continue;
                }
              }
              await kilaCursor.pulseClick({ x: target.cx, y: target.cy }, target.rect, rt.signal);
              performDomClick(target.el);
              await waitForUiSettle(320, rt.signal);
              output = {
                ok: true,
                clicked: target.name,
                ...summarizeSnapshot(scanScreenElements()),
              };
            }
          } else if (call.toolName === 'cursor_type') {
            await ensureWorkspaceVisible();
            const id = Number(call.input.id);
            const text = String(call.input.text ?? '');
            const clear = call.input.clear !== false;
            const submit = call.input.submit === true;
            const target = resolveDomTarget(id);
            if (!target) {
              output = {
                ok: false,
                error: `Kolom #${id} tidak ditemukan. Gunakan tabel layar terbaru.`,
                ...summarizeSnapshot(scanScreenElements()),
              };
            } else {
              const caption = String(call.input.label || 'Ketik ' + text.slice(0, 28)).slice(0, 60);
              rt.onTrail(caption);
              kilaCursor.setStatus(caption, caption);
              await kilaCursor.moveTo(
                { x: target.cx, y: target.cy },
                { caption, rect: target.rect, signal: rt.signal },
              );
              await kilaCursor.pulseClick({ x: target.cx, y: target.cy }, target.rect, rt.signal);
              performDomType(target.el, text, { clear, submit });
              await waitForUiSettle(280, rt.signal);
              output = {
                ok: true,
                typed: text,
                target: target.name,
                ...summarizeSnapshot(scanScreenElements()),
              };
            }
          } else if (call.toolName === 'cursor_scroll') {
            await ensureWorkspaceVisible();
            const direction = (call.input.direction as 'up' | 'down' | 'left' | 'right') ?? 'down';
            const id = call.input.id !== undefined ? Number(call.input.id) : undefined;
            const target = id ? resolveDomTarget(id) : null;
            const caption = String(call.input.label || 'Gulir ' + direction).slice(0, 60);
            rt.onTrail(caption);
            kilaCursor.setStatus(caption, caption);
            if (target) {
              await kilaCursor.moveTo(
                { x: target.cx, y: target.cy },
                { caption, rect: target.rect, signal: rt.signal },
              );
            }
            performDomScroll(direction, target?.el);
            await waitForUiSettle(320, rt.signal);
            output = { ok: true, scrolled: direction, ...summarizeSnapshot(scanScreenElements()) };
          } else if (call.toolName === 'cursor_highlight') {
            await ensureWorkspaceVisible();
            const id = Number(call.input.id);
            const label = String(call.input.label || 'Lihat bagian ini').slice(0, 120);
            const target = resolveDomTarget(id);
            if (!target) {
              output = {
                ok: false,
                error: `Elemen #${id} tidak terlihat.`,
                ...summarizeSnapshot(scanScreenElements()),
              };
            } else {
              rt.onTrail('Menyorot ' + (target.name || '#' + id));
              kilaCursor.setStatus(label, label);
              await kilaCursor.moveTo(
                { x: target.cx, y: target.cy },
                { caption: label, rect: target.rect, signal: rt.signal },
              );
              kilaCursor.highlightElement(target.rect, label);
              output = { ok: true, highlighted: target.name, label };
            }
          } else if (call.toolName === 'cursor_key') {
            await ensureWorkspaceVisible();
            const key = String(call.input.key ?? 'Escape');
            rt.onTrail('Menekan ' + key);
            kilaCursor.setStatus('Menekan ' + key);
            performDomKey(key);
            await waitForUiSettle(240, rt.signal);
            output = { ok: true, key, ...summarizeSnapshot(scanScreenElements()) };
          } else if (call.toolName === 'propose_change' || call.toolName === 'export_report') {
            const ctxNow = rt.getContext();
            if (!ctxNow.doc) {
              output = {
                ok: false,
                error: 'Buka proyek dahulu sebelum menyiapkan perubahan atau laporan.',
              };
            } else {
              const instruction =
                call.toolName === 'export_report'
                  ? `Siapkan ${String(call.input.format ?? 'pdf')} ${String(call.input.report ?? '')}`
                  : String(call.input.instruction ?? '');
              rt.onTrail(
                call.toolName === 'export_report'
                  ? 'Menyiapkan laporan'
                  : 'Menyiapkan pratinjau perubahan',
              );
              const res = await askHongFilms(
                instruction,
                ctxNow.doc,
                ctxNow.sid,
                ctxNow.screen,
                async () => ({ answer: '' }),
                preview,
                [],
                undefined,
                (step) => rt.onTrail(step),
                undefined,
                { localOnly: true, signal: rt.signal },
              );
              if (res.result) {
                preview = res.result;
                if (usedCursor) rt.revealChat();
              }
              output = {
                ok: true,
                reply: res.reply.text,
                hasPreview: !!res.result?.changed,
                reportsPrepared: res.result?.reports.length ?? 0,
              };
            }
          } else {
            output = { ok: false, error: 'Alat tidak dikenal: ' + call.toolName };
          }
        } catch (err) {
          if (rt.signal.aborted) throw err;
          output = {
            ok: false,
            error: err instanceof Error ? err.message : 'Gagal menjalankan alat.',
          };
        }

        messages.push({
          role: 'tool',
          toolCallId: call.toolCallId,
          toolName: call.toolName,
          output: JSON.stringify(output).slice(0, 14000),
        });
      }
    }

    if (usedCursor) kilaCursor.finish(false);
    return {
      answer: 'Langkah Kila sudah selesai. Cek perubahan di layar atau lanjutkan perintahmu.',
      preview,
      usedCursor,
    };
  } catch (err) {
    kilaCursor.finish(true);
    throw err;
  }
}
