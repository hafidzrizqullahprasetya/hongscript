import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Sparkle, X } from '@phosphor-icons/react';
import { post } from '../account/Account';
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
import { ControlHelp } from '../workspace/ControlHelp';
import { destinationName, navigationTerm } from '../../domain/agent/agentDispatch';
import type { Focus } from '../../domain/agent/agentExecute';
import {
  readSessionMemory,
  rememberResult,
  writeSessionMemory,
  type SessionMemory,
} from '../../domain/agent/agentMemory';
import { attachments, highlightDestination, observed, progressMessage, saveFile } from '../../domain/agent/agentObserve';
import { askHongFilms, type Result, type Think } from '../../domain/agent/agentPlan';
import { buildAgentExamples, createThinkClient, readLocalTurns } from '../../domain/agent/agentSession';
import { approvePreview } from '../../domain/agent/agentTask';
import { destinations } from '../../domain/agent/agentTools';
import { receipt, type Turn } from '../../domain/conversation';
import type { Intent } from '../../domain/agent/hongAgent';
import { sheet, type Doc } from '../../domain/model';
import { reportNames } from '../../domain/planReports';
import type { SceneSpec } from '../../domain/projects';
import { calendarDate } from '../../domain/schedule';
import { useAddress, useRouteState } from '../../lib/useAddress';
import type { Screen } from '../../domain/workflow';

export const AgentAccess = createContext<{
  user?: string | null;
  checking: boolean;
  login?: () => Promise<void>;
  retry: () => Promise<void>;
  hosted: boolean;
  loggedIn: boolean;
  appendScene: (spec: SceneSpec) => void;
  apply: (draft: Result) => void;
}>({
  checking: false,
  retry: async () => {},
  hosted: false,
  loggedIn: false,
  appendScene: () => {
    throw Error('Proyek tidak tersedia.');
  },
  apply: () => {
    throw Error('Proyek tidak tersedia.');
  },
});

const qwen =
  import.meta.env.DEV && !!document.querySelector('meta[name="hongfilms-ai"][content="qwen-dev"]');
const local = !!document.querySelector('meta[name="hongfilms-ai"][content="local"]');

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
  const { user } = useContext(AgentAccess);
  const scope = props.p ? 'project-' + props.p.id : 'home';
  const ownerKey = JSON.stringify([user ?? 'local', scope]);
  return <ProjectChat key={ownerKey} ownerKey={ownerKey} scope={scope} {...props} />;
}

function ProjectChat({ ownerKey, scope, ...props }: AgentProps & { ownerKey: string; scope: string }) {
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
  return <AgentSession key={session} session={session} scope={scope} switchTo={switchTo} {...props} />;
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
  const { hosted, loggedIn, apply, appendScene, login, checking, retry, user } = useContext(AgentAccess);
  const live = useRef({ p, busy, run, apply, reveal, screen, activeReport });
  live.current = { p, busy, run, apply, reveal, screen, activeReport };
  const [activity, track] = useState<Activity>();
  const [visible, setVisible] = useRouteState((r) => !!r.chat);
  useAddress({ chat: visible });
  const [retained, keepMounted] = useState(visible);
  const mounted = visible || retained;
  const isOpen = useRef(visible);
  isOpen.current = visible;
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const [query, type] = useState('');
  const localKey = sessionKey(scope, session);
  const [writes, setWrites] = useState(0);
  const memoryKey = 'hongscript:action:' + JSON.stringify([user ?? 'local', scope, session]);
  const [sessionMem, setSessionMem] = useState<SessionMemory>(() => readSessionMemory(memoryKey, p));
  const [history, remember] = useState<Turn[]>(() => (!qwen || user ? [] : readLocalTurns(localKey)));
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
    if (!visible || !user || loaded.current) return;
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
  }, [user, scope, session, visible]);

  const turn = message && {
    question: message.question,
    answer: message.outcome.reply.text,
    destination: message.outcome.destination,
    recall: message.recall,
    trail: message.trail,
  };

  useEffect(() => {
    if (!qwen || user) return;
    try {
      const all = turn ? [...history.slice(-19), turn] : history;
      sessionStorage.setItem(
        localKey,
        JSON.stringify(all.filter((t) => !t.answer.startsWith('Saya tidak menjalankan permintaan ini'))),
      );
    } catch {
      historyWarning('Riwayat belum tersimpan di tab ini.');
    }
  }, [history, message, user, localKey]);

  const waiting = message?.outcome.question;
  const result = message?.outcome.result;
  const action = message?.outcome.reply.action;
  const enabled = local || qwen || (hosted && loggedIn);

  useEffect(() => () => controller.current?.abort(), []);

  useLayoutEffect(() => {
    const node = panel.current;
    if (!mounted || !node) return;
    const narrow = window.matchMedia('(max-width: 1099px)');
    function position() {
      if (!node) return;
      node.close();
      if (narrow.matches) node.showModal();
      else node.show();
    }
    position();
    narrow.addEventListener('change', position);
    return () => {
      narrow.removeEventListener('change', position);
      node.close();
    };
  }, [mounted]);

  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    if (visible) {
      field.current?.focus({ preventScroll: true });
      node.getBoundingClientRect();
      keepMounted(true);
      return;
    }
    const done = () => keepMounted(false);
    const fallback = window.setTimeout(done, 340);
    return () => clearTimeout(fallback);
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
    controller.current?.abort();
    controller.current = null;
    status('');
  }
  function reset(statusText?: string) {
    pendingFields.current = {};
    stop();
    type('');
    if (turn)
      remember((items) => [...items.slice(-19), statusText ? { ...turn, recall: statusText } : turn]);
    set(undefined);
    fail('');
  }
  function close() {
    setTyping(false);
    setFresh(false);
    isOpen.current = false;
    setVisible(false);
    trigger.current?.focus();
  }
  function go(intent: Intent) {
    if (matchMedia('(max-width: 1099px)').matches) close();
    live.current.run(intent);
    highlightDestination(intent);
  }
  function commit(draft: Result) {
    if (live.current.busy || live.current.p !== draft.original)
      throw Error('Draf berubah selama proses. Kirim ulang perintah untuk memakai data terbaru.');
    if (draft.changed) live.current.apply(draft);
    rememberResult(memoryKey, draft, sessionMem);
    setSessionMem(readSessionMemory(memoryKey, draft.next));
    if (draft.focus && draft.destination === 'Elemen') live.current.reveal?.(draft.focus);
    else if (draft.destination && draft.original)
      go({ kind: 'page', page: draft.destination, date: draft.date });
  }
  function closeHelp() {
    const button = panel.current?.querySelector<HTMLButtonElement>('.hc-sheet [aria-label="Tutup bantuan"]');
    if (!button) return false;
    button.click();
    return true;
  }

  const active = p && sid ? sheet(p, sid).scenes : '';
  const examples = buildAgentExamples(p, sid);

  async function send(value: string) {
    const question = value.trim();
    if (!enabled || !question || controller.current) return;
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
    const think = createThinkClient({
      local,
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
      let outcome = await askHongFilms(
        question,
        p,
        sid,
        screen,
        think,
        result?.changed ? result : undefined,
        turn ? [...history, turn] : history,
        prior && { ...prior, newScene: pending },
        (step) => {
          signal.throwIfAborted();
          trail.add(step);
        },
        sessionMem.element,
        { activeReport, sessionMemory: sessionMem, signal },
      );
      if (signal.aborted) return;
      const unchanged = !!result && outcome.result === result;
      if (outcome.approved && !unchanged) throw Error('Pratinjau sudah berubah. Periksa kembali draf.');

      // Single verified navigation path: never navigate speculatively before validation,
      // and verify the actual DOM destination before reporting completion.
      const target = outcome.reply.action;
      const route =
        outcome.route ??
        (target && (target.kind === 'page' || target.kind === 'tool') && !outcome.result && navigationTerm(question) !== undefined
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
          live.current.run({ kind: 'page', page: 'Kalender', date: preview.date });
          trail.add('Memeriksa ' + calendarDate(preview.date));
        } else if (preview.destination && preview.destination !== live.current.screen && p && !live.current.busy) {
          live.current.run({ kind: 'page', page: preview.destination });
          trail.add('Membuka ' + preview.destination);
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
        if (matchMedia('(max-width: 1099px)').matches) close();
      } else if (draft && ((draft.direct && !unchanged) || outcome.approved)) {
        commit(draft);
        committedDoc = draft.next;
        recall =
          'Selesai diproses. ' + (draft.focus ? 'Katalog elemen diperbarui.' : 'Draf diperbarui.');
        trail.steps.push(draft.changed ? 'Menerapkan perubahan ke draf' : 'Menemukan data yang sudah ada');
        const text =
          (draft.changed ? '**Selesai · Draf diperbarui**' : '**Sudah ada di katalog**') +
          '\n' +
          draft.steps.map((step) => '- ' + step).join('\n') +
          (draft.direct && draft.sceneIds.length ? '\n\nAdegan masuk ke **Belum terjadwal**.' : '') +
          (draft.changed ? '\n\nGunakan **Urungkan** untuk membatalkan.' : '');
        if (matchMedia('(max-width: 1099px)').matches && draft.focus) {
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
          const idx = reportNames.findIndex(([title]) => title === outcome.result!.reports[0].report.title);
          if (idx >= 0) nextMem.reportIndex = idx;
        }
        if (outcome.result?.date) nextMem.date = outcome.result.date;
        if (outcome.reply.action?.kind === 'page' && outcome.reply.action.date)
          nextMem.date = outcome.reply.action.date;
        setSessionMem(writeSessionMemory(memoryKey, nextMem, memDoc));
      }

      if (downloaded) saveFile(files[0]);
      if (!isOpen.current)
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
      set({ source: p, question, trail: trail.steps, outcome, files, downloaded, unchanged, recall });
      if (user && !outcome.reply.text.startsWith('Saya tidak menjalankan permintaan ini')) {
        setWrites((count) => count + 1);
        void post('chat', {
          account: user,
          scope,
          session,
          action: 'append',
          question,
          answer: outcome.reply.text,
          destination: outcome.destination,
        })
          .catch(() => historyWarning('Pesan belum tersimpan di akun.'))
          .finally(() => setWrites((count) => count - 1));
      }
    } catch (e) {
      if (!signal.aborted && !isOpen.current) notify('Tugas terhenti. Periksa pesan di panel.');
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

  const past = progress && turn ? [...history, turn] : history;
  const placeholder =
    waiting?.placeholder ??
    (result?.changed ? 'Tulis lanjutkan, batal, atau revisi…' : 'Tulis perintah atau pertanyaan…');

  return (
    <>
      <button
        aria-description="Buka panel Tanya HongFilms untuk mengelola jadwal, adegan, dan laporan."
        type="button"
        className="hs-agent"
        ref={trigger}
        aria-expanded={visible}
        aria-controls={visible ? 'tanya-hongfilms' : undefined}
        aria-label="Tanya HongFilms"
        onClick={() => (visible ? close() : setVisible(true))}
        disabled={busy}
      >
        <Sparkle weight="fill" aria-hidden="true" />
        <span>Tanya HongFilms</span>
      </button>
      {!visible &&
        (notice || progress) &&
        createPortal(
          <div className="hai-notice" role="status">
            <button
              type="button"
              onClick={() => {
                notify('');
                setVisible(true);
              }}
              aria-description="Buka kembali percakapan untuk memeriksa tugas ini."
            >
              {progress ? <Sparkle weight="fill" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
              <span>
                <strong>Tanya HongFilms</strong>
                {notice || activity?.step || progressMessage(progress)}
              </span>
            </button>
          </div>,
          document.body,
        )}
      {mounted &&
        createPortal(
          <dialog
            ref={panel}
            id="tanya-hongfilms"
            className="hai-panel"
            data-shown={visible && retained ? 'true' : undefined}
            inert={!visible}
            onTransitionEnd={(event) => {
              if (!visible && event.target === event.currentTarget && event.propertyName === 'opacity')
                keepMounted(false);
            }}
            aria-labelledby="hai-title"
            onCancel={(e) => {
              e.preventDefault();
              if (!closeHelp()) close();
            }}
            onKeyDown={(e) => {
              if ((e.target as HTMLElement).closest('.hc-sheet')) return;
              e.stopPropagation();
              if (e.key === 'Escape') {
                e.preventDefault();
                if (!closeHelp()) close();
              }
            }}
          >
            <div className="hai-heading">
              <div className="hai-brand-badge" aria-hidden="true">
                <Sparkle weight="fill" />
              </div>
              <div>
                <h2 id="hai-title">Tanya HongFilms</h2>
                <p>
                  {p
                    ? [p.name, screen, active && 'Adegan ' + active].filter(Boolean).join(' · ')
                    : 'Beranda HongScript'}
                </p>
              </div>
              <ControlHelp context="Tanya HongFilms" compact />
              <button
                type="button"
                aria-label="Tutup panel"
                aria-description="Sembunyikan percakapan dan kembali ke proyek."
                onClick={close}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            {enabled && (
              <ChatSessions
                user={user}
                scope={scope}
                session={session}
                memoryKey={memoryKey}
                switchTo={switchTo}
                locked={!!progress || writes > 0}
                current={history[0]?.question ?? message?.question ?? ''}
              />
            )}
            <div className="hs-chat">
              <div className="hai-scroll">
                {enabled && past.map((item, index) => <AgentPastTurn key={index} item={item} />)}
                <div className="hai-latest" ref={latest}>
                  {!enabled ? (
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
                        fail('');
                        try {
                          await login();
                        } catch (e) {
                          fail(e instanceof Error ? e.message : 'Gagal masuk. Coba lagi.');
                        } finally {
                          setSigningIn(false);
                        }
                      }}
                    />
                  ) : progress ? (
                    <AgentPendingTurn
                      query={query}
                      activity={activity}
                      statusText={progressMessage(progress)}
                      onStop={stop}
                    />
                  ) : message ? (
                    <div className="hs-chat-thread" aria-live="polite">
                      {message.question.length > 125 ? (
                        <details className="hai-question">
                          <summary aria-description="Baca kembali perintah yang dikirim.">Lihat perintah</summary>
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
                            if (matchMedia('(max-width: 1099px)').matches) close();
                          }}
                          onDiscard={() => reset('Usulan terakhir dibuang.')}
                        />
                      )}
                    </div>
                  ) : history.length ? null : loadingHistory ? (
                    <AgentHistorySkeleton />
                  ) : (
                    <AgentEmptyState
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
              {enabled && (
                <AgentComposer
                  fieldRef={field}
                  query={query}
                  progress={progress}
                  typing={typing}
                  placeholder={placeholder}
                  local={local}
                  historyError={historyError}
                  onChange={type}
                  onSubmit={() => void send(query)}
                  onFinishTyping={finishTyping}
                />
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
