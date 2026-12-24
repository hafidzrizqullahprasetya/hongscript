import { accountRequest } from '../../lib/accountRequest';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Notification } from '../../components/layout/Notification';
import {
  Sparkle,
  SidebarSimple,
  ArrowsInSimple,
  ArrowsOutSimple,
} from '@phosphor-icons/react';
import { post } from '../account/Account';
import { AgentAccess } from './AgentContext';
import { AgentTrail, activityTrail, type Activity } from './AgentTrail';
import {
  AgentActionButton,
  AgentAuthGate,
  AgentChoiceBar,
  AgentComposer,
  AgentEmptyState,
  AgentHistorySkeleton,
  AgentPastTurn,
  AgentPendingTurn,
  AgentResultCard,
  AgentSceneForm,
  type LatestMessage,
} from './AgentViews';
import { ChatAnswer } from './ChatAnswer';
import { ChatSessions, sessionKey } from './ChatSessions';
import { destinationName, navigationTerm } from '../../domain/agent/agentDispatch';
import type { Focus } from '../../domain/agent/agentExecute';
import {
  readSessionMemory,
  rememberResult,
  writeSessionMemory,
  type SessionMemory,
} from '../../domain/agent/agentMemory';
import {
  attachments,
  highlightDestination,
  observed,
  progressMessage,
  saveFile,
} from '../../domain/agent/agentObserve';
import { askHongFilms, type Result, type Think } from '../../domain/agent/agentPlan';
import {
  buildAgentExamples,
  createThinkClient,
  readLocalTurns,
} from '../../domain/agent/agentSession';
import { projectRequest, type ProjectRequest } from '../../domain/agent/projectCommand';
import { approvePreview } from '../../domain/agent/agentTask';
import { destinations } from '../../domain/agent/agentTools';
import { receipt, type Turn } from '../../domain/conversation';
import type { Intent } from '../../domain/agent/hongAgent';
import { sheet, type Doc } from '../../domain/model';
import { reportNames } from '../../domain/planReports';
import type { SceneSpec } from '../../domain/projects';
import { calendarDate } from '../../domain/schedule';

import type { Screen } from '../../domain/workflow';

type AgentProps = {
  p?: Doc;
  sid?: string;
  screen?: Screen;
  activeReport?: number;
  run: (action: Intent) => void;
  reveal?: (focus: Focus) => void;
  busy: boolean;
};

export function HongAgent(props: AgentProps) {
  const { user, localOwner } = useContext(AgentAccess);
  const scope = (!user && localOwner ? localOwner + '/' : '') + 'assistant';
  const ownerKey = JSON.stringify([user ?? 'local', scope]);
  return <ProjectChat key={ownerKey} ownerKey={ownerKey} scope={scope} {...props} />;
}

function ProjectChat({
  ownerKey,
  scope,
  ...props
}: AgentProps & { ownerKey: string; scope: string }) {
  const key = 'hongscript:current-chat:' + ownerKey;
  const [session, select] = useState(() => {
    try {
      return sessionStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  });
  function switchTo(id: string) {
    try {
      sessionStorage.setItem(key, id);
    } catch {
      /* Current page can still switch sessions. */
    }
    select(id);
  }
  return (
    <AgentSession key={session} session={session} scope={scope} switchTo={switchTo} {...props} />
  );
}

function AgentSession({
  p,
  sid,
  screen,
  activeReport,
  run,
  busy,
  reveal,
  scope,
  session,
  switchTo,
}: AgentProps & { scope: string; session: string; switchTo: (id: string) => void }) {
  const { hosted, loggedIn, apply, appendScene, login, checking, retry, user } =
    useContext(AgentAccess);
  const live = useRef({ p, busy, run, apply, reveal, screen, activeReport });
  live.current = { p, busy, run, apply, reveal, screen, activeReport };
  const [activity, track] = useState<Activity>();
  const {
    visible,
    voiceMode,
    docked,
    liveRun,
    setVisible,
    setDocked,
    profile,
    connected,
    switchProject,
    handoff,
    consumed,
    runDynamicAgent,
    stopDynamicAgent,
  } = useContext(AgentAccess);
  // Keep the voice controller mounted independently from chat visibility.
  const mounted = visible || voiceMode !== 'off';
  const isOpen = useRef(visible);
  isOpen.current = visible;
  const panel = useRef<HTMLElement>(null);

  const latest = useRef<HTMLDivElement>(null);
  const [sessionsOpen, toggleSessions] = useState(() => {
    if (!matchMedia('(min-width: 1041px)').matches) return false;
    try {
      return sessionStorage.getItem('hs-history') !== 'closed';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (docked) toggleSessions(false);
  }, [docked]);

  useEffect(() => {
    const root = panel.current?.closest('.studio-root');
    if (!root || !visible) return;
    const observer = new ResizeObserver(([entry]) => {
      if (root.hasAttribute('data-messages') && entry.contentRect.width < 940)
        toggleSessions(false);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [visible]);
  const [query, type] = useState('');
  const localKey = sessionKey(scope, session);
  const [writes, setWrites] = useState(0);
  const memoryKey = 'hongscript:action:' + JSON.stringify([user ?? 'local', scope, session, p?.id]);
  const [sessionMem, setSessionMem] = useState<SessionMemory>(() =>
    readSessionMemory(memoryKey, p),
  );
  const [history, remember] = useState<Turn[]>(() => (user ? [] : readLocalTurns(localKey)));
  const [notice, notify] = useState('');
  const [historyError, historyWarning] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const loaded = useRef(false);
  const submitted = useRef(false);
  const [signingIn, setSigningIn] = useState(false);
  const [message, set] = useState<LatestMessage>();
  const [answerKey, setAnswerKey] = useState(0);
  const [typing, setTyping] = useState(false);
  const finishTyping = useCallback(() => setTyping(false), []);
  const [fresh, setFresh] = useState(false);
  const [progress, status] = useState('');
  const [failure, fail] = useState('');
  const controller = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const pendingFields = useRef<Partial<SceneSpec>>({});

  // Re-validate session working memory whenever the live draft changes (e.g. undo/delete).
  useEffect(() => {
    setSessionMem((prev) => writeSessionMemory(memoryKey, prev, p));
  }, [memoryKey, p]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 6500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const refresh = () => {
      if (!user || submitted.current) return;
      loaded.current = false;
      if (isOpen.current) {
        void post('chat', { account: user, action: 'read', scope, session })
          .then((data) => {
            loaded.current = true;
            if (!submitted.current) remember(data.turns);
          })
          .catch(() => {});
      }
    };
    window.addEventListener('hongscript-chat-refresh', refresh);
    return () => window.removeEventListener('hongscript-chat-refresh', refresh);
  }, [user, scope, session]);

  useEffect(() => {
    if (!mounted || !user || loaded.current) return;
    let active = true;
    setLoadingHistory(true);
    post('chat', { account: user, action: 'read', scope, session })
      .then((data) => {
        if (!active) return;
        loaded.current = true;
        if (!submitted.current) remember(data.turns);
      })
      .catch(() => {
        if (active) historyWarning('Riwayat belum dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [user, scope, session, mounted]);

  const turn = message && {
    project: p?.id,
    projectName: p?.name,
    question: message.question,
    answer: message.outcome.reply.text,
    destination: message.outcome.destination,
    recall: message.recall,
    trail: message.trail,
  };

  useEffect(() => {
    if (user) return;
    try {
      const all = turn ? [...history.slice(-19), turn] : history;
      sessionStorage.setItem(
        localKey,
        JSON.stringify(
          all.filter((t) => !t.answer.startsWith('Saya tidak menjalankan permintaan ini')),
        ),
      );
    } catch {
      historyWarning('Riwayat belum tersimpan di tab ini.');
    }
  }, [history, message, user, localKey]);

  const waiting = message?.outcome.question;
  const result = message?.outcome.result;
  const action = message?.outcome.reply.action;
  const enabled = hosted && loggedIn && !!user && connected;

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    if (visible && voiceMode === 'off' && matchMedia('(pointer:fine)').matches)
      field.current?.focus({ preventScroll: true });
    if (!visible) {
      setTyping(false);
      setFresh(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const alert = panel.current?.querySelector('.hai-error');
    const scroll = panel.current?.querySelector('.hai-scroll');
    const anchor = alert ?? latest.current;
    if (!scroll || !anchor) return;
    let following = true;
    function follow() {
      if (scroll && anchor && following) {
        if (typing || progress) scroll.scrollTop = scroll.scrollHeight;
        else
          scroll.scrollTop +=
            anchor.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 18;
      }
    }
    function onScroll() {
      if (scroll) following = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 24;
    }
    if (!message || !fresh || progress || typing || alert) follow();
    if (!message || !fresh || !latest.current || progress) return;
    const resize = new ResizeObserver(follow);
    resize.observe(latest.current);
    scroll.addEventListener('scroll', onScroll);
    return () => {
      resize.disconnect();
      scroll.removeEventListener('scroll', onScroll);
    };
  }, [message, progress, visible, failure, history, fresh, activity, typing]);

  useEffect(() => {
    if (visible && !progress && waiting) field.current?.focus({ preventScroll: true });
  }, [visible, progress, waiting]);

  function stop() {
    if (voiceMode !== 'off' && controller.current) type('');
    stopDynamicAgent?.();
    controller.current?.abort();
    controller.current = null;
    status('');
  }
  function reset(statusText?: string) {
    pendingFields.current = {};
    stop();
    type('');
    if (turn)
      remember((items) => [
        ...items.slice(-19),
        statusText ? { ...turn, recall: statusText } : turn,
      ]);
    set(undefined);
    fail('');
  }
  function close(force = false) {
    if (!force && voiceMode !== 'off') return;
    setTyping(false);
    setFresh(false);
    isOpen.current = false;
    setVisible(false);
  }
  function go(intent: Intent) {
    close();
    live.current.run(intent);
    highlightDestination(intent);
  }
  function commit(draft: Result) {
    if (live.current.busy || live.current.p !== draft.original)
      throw Error('Draf berubah selama proses. Kirim ulang perintah untuk memakai data terbaru.');
    if (draft.changed) live.current.apply(draft);
    rememberResult(memoryKey, draft, sessionMem);
    setSessionMem(readSessionMemory(memoryKey, draft.next));
    if (draft.focus && draft.destination === 'Elemen') {
      close();
      live.current.reveal?.(draft.focus);
    } else if (draft.destination && draft.original)
      go({ kind: 'page', page: draft.destination, date: draft.date });
  }
  const active = p && sid ? sheet(p, sid).scenes : '';
  const examples = buildAgentExamples(p, sid);

  useEffect(() => {
    if (
      !mounted ||
      busy ||
      !p ||
      !handoff ||
      handoff.project !== p.id ||
      handoff.session !== session ||
      controller.current
    )
      return;
    if (user && !loaded.current && !historyError) return;
    consumed?.();
    void send(handoff.original, handoff.command);
  }, [mounted, busy, p, handoff, session, user, historyError, history, loadingHistory]);

  async function send(value: string, transferred?: string) {
    const original = value.trim();
    let question = transferred ?? original;
    if (!original || controller.current) return;
    if (loggedIn && /^(?:tolong )?buka (?:messages|pesan tim|grup proyek)[.!]?$/i.test(question)) {
      type('');
      window.dispatchEvent(new Event('hongscript-messages'));
      return;
    }
    if (typing && result?.changed && approvePreview.test(question)) {
      finishTyping();
      fail('Periksa pratinjau yang tampil lalu kirim persetujuan sekali lagi.');
      return;
    }
    const prior = message?.outcome;
    if (waiting && message?.source !== p) {
      set(undefined);
      fail('Draf sudah berubah. Ulangi permintaan dari draf terbaru.');
      return;
    }
    const pending =
      prior?.newScene && message?.source === p
        ? { ...prior.newScene, ...pendingFields.current }
        : undefined;
    const handle = new AbortController();
    controller.current = handle;
    const { signal } = handle;
    type(question);
    fail('');
    setTyping(false);
    setFresh(false);
    notify('');
    track(undefined);
    status('running');

    const trail = activityTrail(signal, track);
    trail.add('Memeriksa permintaan');

    let responseData: Awaited<ReturnType<Think>> | undefined;
    const think: Think = !enabled
      ? async () => {
          throw Error(
            'Perintah ini memerlukan layanan AI. Di perangkat ini kamu bisa memeriksa jadwal atau membuka menu proyek.',
          );
        }
      : createThinkClient({
          request: accountRequest,
          account: user,
          project: p?.id,
          scope,
          signal,
          retry,
          onTrail: (step) => trail.add(step),
          hasOnlyInitialTrail: () => trail.steps.length === 1,
          onStatus: status,
          onResponse: (data) => {
            responseData = data;
          },
        });

    try {
      // Hermes-inspired multi-turn dynamic agent + Freefall live cursor path.
      // Preserves existing local preview approval, scene form, and offline deterministic flows.
      if (
        enabled &&
        user &&
        runDynamicAgent &&
        transferred === undefined &&
        !result?.changed &&
        !waiting &&
        !pending
      ) {
        submitted.current = true;
        const dynamicOutcome = await runDynamicAgent({
          question: original,
          scope,
          session,
          history: (turn ? [...history, turn] : history).slice(-6),
          onTrail: (step) => trail.add(step),
          onStatus: status,
        });
        if (signal.aborted) return;
        await trail.flush();
        const finalOutcome: Awaited<ReturnType<typeof askHongFilms>> = {
          reply: { text: dynamicOutcome.answer },
          result: dynamicOutcome.preview,
        };
        const files = dynamicOutcome.preview ? await attachments(finalOutcome) : [];
        const downloaded =
          !!dynamicOutcome.preview?.download &&
          files.length === 1 &&
          (!dynamicOutcome.preview.changed || !dynamicOutcome.preview.issues.length);
        if (downloaded) saveFile(files[0]);
        type('');
        if (turn) remember((items) => [...items.slice(-19), turn]);
        pendingFields.current = {};
        submitted.current = true;
        setTyping(!!isOpen.current);
        setFresh(!!isOpen.current);
        setAnswerKey((n) => n + 1);
        set({
          source: p,
          question: original,
          trail: trail.steps,
          outcome: finalOutcome,
          files,
          downloaded,
          unchanged: false,
          recall: dynamicOutcome.usedCursor ? 'Kila menyelesaikan aksi di layar.' : '',
        });
        return;
      }

      const request = transferred === undefined && switchProject && projectRequest(question);
      if (
        request &&
        switchProject &&
        (request.explicit ||
          (!p && !destinations.some((name) => name.toLowerCase() === request.title.toLowerCase())))
      ) {
        if (result?.changed) throw Error('Terapkan atau batalkan usulan sebelum berganti proyek.');
        const state = await switchProject(request, original, session, signal);
        if (state === 'opened') return;
        if (state === 'active') question = request.command;
      }
      if (!question && p && !sid) {
        close();
        return;
      }
      if (!question) question = 'Buka Dasbor';
      let outcome = await askHongFilms(
        question,
        p,
        sid,
        screen,
        think,
        result?.changed ? result : undefined,
        (turn ? [...history, turn] : history).filter((t) => t.project === p?.id),
        prior && { ...prior, newScene: pending },
        (step) => {
          signal.throwIfAborted();
          trail.add(step);
        },
        sessionMem.element,
        { activeReport, sessionMemory: sessionMem, signal, localOnly: !enabled },
      );
      if (signal.aborted) return;
      const unchanged = !!result && outcome.result === result;
      if (outcome.approved && !unchanged)
        throw Error('Pratinjau sudah berubah. Periksa kembali draf.');

      // Single verified navigation path: never navigate speculatively before validation,
      // and verify the actual DOM destination before reporting completion.
      const target = outcome.reply.action;
      const route =
        outcome.route ??
        (target &&
        (target.kind === 'page' || target.kind === 'tool') &&
        !outcome.result &&
        navigationTerm(question) !== undefined
          ? [target]
          : []);
      if (route.length > 6) throw Error('Batasi navigasi sampai enam langkah.');
      for (const step of route) {
        signal.throwIfAborted();
        if (live.current.busy || live.current.p !== p)
          throw Error('Proyek berubah selama proses. Ulangi perintah pada proyek aktif.');
        const title = destinationName(step);
        trail.add('Membuka ' + title);
        go(step);
        if (!(await observed(step, signal)))
          throw Error('Belum bisa membuka ' + title + '. Periksa pilihan aktif di proyek.');
        if (step === target) {
          const summary = outcome.reply.text.startsWith('## ');
          const text = summary
            ? outcome.reply.text
            : step.kind === 'tool'
              ? 'Formulir **' + title + '** sudah terbuka. Lengkapi isian lalu simpan.'
              : '**' + title + '** sudah terbuka.';
          outcome = { ...outcome, destination: title, reply: { text } };
        }
      }

      if (outcome.approved) trail.add('Memeriksa persetujuan dan versi draf');
      else if (outcome.question) trail.add('Menyiapkan pilihan lanjutan');
      else if (outcome.result?.changed && !unchanged) {
        const preview = outcome.result;
        if (preview.date && p && !live.current.busy) {
          trail.add('Memeriksa ' + calendarDate(preview.date));
        } else if (
          preview.destination &&
          preview.destination !== live.current.screen &&
          p &&
          !live.current.busy
        ) {
          trail.add('Meninjau ' + preview.destination);
        }
        if (preview.direct && preview.sceneIds.length) {
          for (const id of preview.sceneIds)
            trail.add('Menyiapkan adegan ' + sheet(preview.next, id).scenes);
        }
        trail.add(preview.direct ? 'Memvalidasi perubahan draf' : 'Menyiapkan pratinjau');
      }
      if (!unchanged && outcome.result?.reports.length) {
        status('reports');
        trail.add('Menyusun berkas laporan');
      }
      const files = unchanged ? message.files : await attachments(outcome);
      if (signal.aborted) return;
      await trail.flush();
      const downloaded =
        !!outcome.result?.download &&
        files.length === 1 &&
        (!outcome.result?.changed || !outcome.result?.issues.length) &&
        outcome.result !== result;
      let recall = outcome.destination
        ? 'Tujuan HongScript · ' + outcome.destination
        : receipt(outcome, responseData);
      const draft = outcome.result;

      let committedDoc: Doc | undefined;
      if (outcome.reveal && live.current.p === p) {
        live.current.reveal?.(outcome.reveal);
        recall = 'Elemen terakhir ditampilkan.';
        close();
      } else if (draft && ((draft.direct && !draft.changed && !unchanged) || outcome.approved)) {
        commit(draft);
        committedDoc = draft.next;
        recall =
          'Selesai diproses. ' + (draft.focus ? 'Katalog elemen diperbarui.' : 'Draf diperbarui.');
        trail.steps.push(
          draft.changed ? 'Menerapkan perubahan ke draf' : 'Menemukan data yang sudah ada',
        );
        const text =
          (draft.changed ? '**Selesai · Draf diperbarui**' : '**Sudah ada di katalog**') +
          '\n' +
          draft.steps.map((step) => '- ' + step).join('\n') +
          (draft.direct && draft.sceneIds.length
            ? '\n\nAdegan masuk ke **Belum terjadwal**.'
            : '') +
          (draft.changed ? '\n\nGunakan **Urungkan** untuk membatalkan.' : '');
        if (draft.focus) {
          close();
          notify('Selesai · ' + (draft.activities?.[0] ?? draft.steps[0]));
        }
        outcome = {
          destination: draft.destination,
          reply: { text },
          result: files.length ? { ...draft, changed: false, direct: false, steps: [] } : undefined,
        };
      }

      // Update validated session working memory against the latest doc (preserving newly committed refs).
      const memDoc = committedDoc ?? p;
      if (memDoc) {
        const nextMem: SessionMemory = { ...readSessionMemory(memoryKey, memDoc) };
        if (outcome.destination && destinations.includes(outcome.destination))
          nextMem.destination = outcome.destination;
        if (outcome.result?.reports.length) {
          const idx = reportNames.findIndex(
            ([title]) => title === outcome.result!.reports[0].report.title,
          );
          if (idx >= 0) nextMem.reportIndex = idx;
        }
        if (outcome.result?.date) nextMem.date = outcome.result.date;
        if (outcome.reply.action?.kind === 'page' && outcome.reply.action.date)
          nextMem.date = outcome.reply.action.date;
        setSessionMem(writeSessionMemory(memoryKey, nextMem, memDoc));
      }

      if (downloaded) saveFile(files[0]);
      if (voiceMode === 'off' && !isOpen.current && !route.length)
        notify(
          outcome.question
            ? outcome.question.prompt
            : outcome.result?.changed
              ? 'Pratinjau siap diperiksa'
              : draft?.direct
                ? 'Selesai · ' + (draft.activities?.[0] ?? draft.steps[0])
                : 'Jawaban siap diperiksa',
        );
      type('');
      if (turn) remember((items) => [...items.slice(-19), turn]);
      pendingFields.current = {};
      submitted.current = true;
      setTyping(!!isOpen.current);
      setFresh(!!isOpen.current);
      setAnswerKey((n) => n + 1);
      set({
        source: p,
        question: original,
        trail: trail.steps,
        outcome,
        files,
        downloaded,
        unchanged,
        recall,
      });
      if (
        user &&
        connected &&
        !outcome.reply.text.startsWith('Saya tidak menjalankan permintaan ini')
      ) {
        setWrites((count) => count + 1);
        void post('chat', {
          account: user,
          scope,
          session,
          action: 'append',
          project: p?.id,
          projectName: p?.name.slice(0, 160),
          question: original,
          answer: outcome.reply.text,
          recall: recall?.slice(0, 480),
          destination: outcome.destination,
        })
          .catch(() => historyWarning('Pesan belum tersimpan di akun.'))
          .finally(() => setWrites((count) => count - 1));
      }
    } catch (e) {
      if (voiceMode === 'off' && !signal.aborted && !isOpen.current) notify('Tugas terhenti. Periksa Kila AI.');
      if (!signal.aborted)
        fail(
          e instanceof Error && !(e instanceof TypeError) && !(e instanceof DOMException)
            ? e.message
            : 'Layanan belum merespons. Ulangi perintah atau periksa koneksi.',
        );
    } finally {
      if (controller.current === handle) {
        controller.current = null;
        status('');
      }
    }
  }

  const effectiveProgress = progress || liveRun?.status || '';
  const effectiveQuery = progress ? query : liveRun ? liveRun.question : query;
  const effectiveActivity: Activity | undefined =
    activity ??
    (liveRun && liveRun.steps.length
      ? { done: liveRun.steps.slice(0, -1), step: liveRun.steps[liveRun.steps.length - 1] }
      : undefined);
  const past = effectiveProgress && turn ? [...history, turn] : history;
  const placeholder =
    waiting?.placeholder ??
    (result?.changed ? 'Tulis lanjutkan, batal, atau revisi…' : 'Tanya Kila atau beri perintah…');

  return (
    <>
      {!mounted && (notice || progress) && (
        <Notification
          title="Kila AI"
          kind={progress ? 'loading' : 'assistant'}
          detail={notice || activity?.step || progressMessage(progress)}
          action={{
            label: 'Buka percakapan',
            run: () => {
              notify('');
              setVisible(true);
            },
          }}
          close={() => notify('')}
        />
      )}
      {mounted && (
        <main
          hidden={!visible}
          ref={panel}
          id="tanya-hongfilms"
          className="hai-panel"
          data-docked={docked || undefined}
          data-empty={
            (!message && !history.length && !effectiveProgress && !loadingHistory && !failure) || undefined
          }
          data-history={sessionsOpen || undefined}
          aria-labelledby="hai-title"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              e.preventDefault();
              close(true);
            }
          }}
        >
          <div className="hai-heading">
            <button
              type="button"
              aria-label={sessionsOpen ? 'Tutup riwayat percakapan' : 'Buka riwayat percakapan'}
              title="Riwayat percakapan"
              aria-description="Tampilkan atau sembunyikan riwayat tanpa meninggalkan percakapan."
              aria-controls="hs-history"
              aria-expanded={sessionsOpen}
              onClick={() => {
                toggleSessions(!sessionsOpen);
                if (!docked && matchMedia('(min-width: 1041px)').matches)
                  try {
                    sessionStorage.setItem('hs-history', sessionsOpen ? 'closed' : 'open');
                  } catch {
                    /* This tab still toggles. */
                  }
              }}
            >
              <SidebarSimple aria-hidden="true" />
            </button>
            <div className="hai-brand-badge" aria-hidden="true">
              <Sparkle weight="fill" />
            </div>
            <div>
              <h2 id="hai-title">{voiceMode === 'off' ? 'Kila' : 'Kila Live'}</h2>
              <p>
                {p
                  ? [p.name, screen, active && 'Adegan ' + active].filter(Boolean).join(' · ')
                  : 'Beranda HongScript'}
              </p>
            </div>
            {voiceMode === 'off' && <button
              type="button"
              className="max-lg:hidden"
              aria-label={docked ? 'Perluas layar penuh' : 'Pindahkan ke panel samping kanan'}
              title={docked ? 'Perluas layar penuh' : 'Panel samping kanan'}
              aria-description="Ubah tampilan Kila antara layar penuh dan panel samping kanan berdampingan dengan ruang kerja."
              onClick={() => {
                const next = !docked;
                if (next) window.dispatchEvent(new Event('hongscript-kila-dock'));
                setDocked(next);
              }}
            >
              {docked ? <ArrowsOutSimple aria-hidden="true" /> : <ArrowsInSimple aria-hidden="true" />}
            </button>}
            {docked && (
              <button
                type="button"
                aria-label="Tutup panel Kila"
                title="Tutup panel Kila"
                aria-description="Sembunyikan panel samping kanan Kila tanpa menghapus percakapan."
                onClick={() => close(true)}
              >
                <SidebarSimple className="rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
          <div
            className="hai-history-backdrop"
            aria-hidden="true"
            data-open={sessionsOpen}
            onClick={() => toggleSessions(false)}
          />
          <ChatSessions
            open={sessionsOpen}
            hide={() => toggleSessions(false)}
            user={user}
            scope={scope}
            session={session}
            memoryKey={memoryKey}
            switchTo={switchTo}
            locked={!!progress || writes > 0}
            current={history[0]?.question ?? message?.question ?? ''}
          />
          <div className="hs-chat">
            <div className="hai-scroll">
              {past.map((item, index) => (
                <AgentPastTurn key={index} item={item} />
              ))}
              <div className="hai-latest" ref={latest}>
                {effectiveProgress ? (
                  <AgentPendingTurn
                    query={effectiveQuery}
                    activity={effectiveActivity}
                    statusText={progressMessage(effectiveProgress)}
                  />
                ) : message ? (
                  <div className="hs-chat-thread" aria-live="polite">
                    {message.question.length > 125 ? (
                      <details className="hai-question">
                        <summary aria-description="Baca kembali perintah yang dikirim.">
                          Lihat perintah
                        </summary>
                        <p>{message.question}</p>
                      </details>
                    ) : (
                      <p>{message.question}</p>
                    )}
                    {message.trail.length > 2 && <AgentTrail steps={message.trail} compact />}
                    <div className="hai-reply">
                      <ChatAnswer
                        key={answerKey + ':' + message.outcome.reply.text}
                        text={message.outcome.reply.text}
                        animate={typing}
                        onDone={finishTyping}
                      />
                      {!typing && waiting && (
                        <AgentChoiceBar
                          waiting={waiting}
                          busy={busy}
                          onChoose={(option) => void send(option)}
                          onFocusInput={() => field.current?.focus()}
                        />
                      )}
                      {!typing && action && (
                        <AgentActionButton
                          action={action}
                          label={message.outcome.reply.label}
                          disabled={busy || message.source !== p}
                          onRun={go}
                        />
                      )}
                    </div>
                    {!typing && message.outcome.newScene && p && (
                      <AgentSceneForm
                        p={p}
                        source={message.source}
                        busy={busy}
                        newScene={message.outcome.newScene}
                        onDraftChange={(fields) => {
                          pendingFields.current = fields;
                        }}
                        onAppend={(spec) => {
                          appendScene(spec);
                          setFresh(false);
                          set({
                            ...message,
                            recall: 'Adegan baru ditambahkan ke bagian belum terjadwal.',
                            outcome: {
                              reply: {
                                text:
                                  'Adegan **' +
                                  spec.no +
                                  '** ditambahkan di **' +
                                  spec.set +
                                  '**. Masuk ke bagian belum terjadwal. Gunakan Urungkan untuk membatalkan.',
                              },
                            },
                          });
                          fail('');
                        }}
                        onError={fail}
                      />
                    )}
                    {!typing && result && (
                      <AgentResultCard
                        p={p}
                        busy={busy}
                        result={result}
                        files={message.files}
                        downloaded={message.downloaded}
                        fresh={fresh}
                        unchanged={message.unchanged}
                        onSaveFile={saveFile}
                        onApply={() => {
                          commit(result);
                          setFresh(false);
                          set({
                            ...message,
                            recall: 'Usulan terakhir sudah diterapkan ke draf.',
                            outcome: {
                              reply: {
                                text:
                                  '**Diterapkan ke draf**\n' +
                                  result.steps.map((x) => '- ' + x).join('\n'),
                              },
                              result: message.files.length
                                ? { ...result, changed: false, steps: [] }
                                : undefined,
                            },
                          });
                          close();
                        }}
                        onDiscard={() => reset('Usulan terakhir dibuang.')}
                      />
                    )}
                  </div>
                ) : history.length ? null : loadingHistory ? (
                  <AgentHistorySkeleton />
                ) : (
                  <AgentEmptyState
                    profile={profile}
                    hasProject={!!p}
                    examples={examples}
                    onPick={(value) => {
                      type(value);
                      field.current?.focus();
                    }}
                  />
                )}
                {failure && (
                  <p role="alert" className="hai-error">
                    {failure}
                  </p>
                )}
              </div>
            </div>
            {!enabled && (!loggedIn || connected) && (
              <AgentAuthGate
                checking={checking}
                loggedIn={loggedIn}
                signingIn={signingIn}
                busy={busy}
                login={login}
                retry={retry}
                onSignIn={async () => {
                  if (!login) return;
                  setSigningIn(true);
                  try {
                    await login();
                  } catch {
                    fail('Gagal masuk. Coba lagi.');
                  } finally {
                    setSigningIn(false);
                  }
                }}
              />
            )}
            <AgentComposer
              answerKey={answerKey}
              reply={waiting?.prompt || message?.outcome.reply.text || ''}
              failure={failure}
              fieldRef={field}
              review={!!result?.changed || !!message?.outcome.newScene}
              pending={busy || loadingHistory || !!handoff}
              query={query}
              progress={effectiveProgress}
              typing={typing}
              placeholder={placeholder}
              historyError={historyError}
              onChange={type}
              onVoice={(text) => {
                const command = text
                  .replace(/^kila[, ]+/i, '')
                  .replace(/[.!]+$/, '')
                  .trim();
                if (
                  approvePreview.test(command) ||
                  result?.changed ||
                  /^(?:unduh|ekspor|kirim|hapus)\b/i.test(command)
                ) {
                  type(command);
                  setVisible(true);
                } else void send(command);
              }}
              onSubmit={() => void send(query)}
              onStop={stop}
              onFinishTyping={finishTyping}
            />
          </div>
        </main>
      )}
    </>
  );
}
