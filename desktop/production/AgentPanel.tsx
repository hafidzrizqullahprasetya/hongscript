import { ChatSessions, sessionKey } from './ChatSessions';
import { useAddress, useRouteState } from './useAddress';
import { unrelatedQuestion, isGreeting, asksForHelp } from './agentScope';
import { AgentTrail, activityTrail, type Activity } from './AgentTrail';
import { taskScreen, approvePreview, cancelTask } from './agentTask';
import { readResult, rememberResult } from './agentMemory';
import type { Focus } from './agentExecute';
import { receipt, type Turn } from './conversation';
import { AgentActivity } from './AgentActivity';
import { ChatAnswer } from './ChatAnswer';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Sparkle,
  GoogleLogo,
  X,
  NotePencil,
  ArrowRight,
  PaperPlaneRight,
  ShieldCheck,
  CaretRight,
  CheckCircle,
  DownloadSimple,
  Stop,
  FilmSlate,
  CalendarCheck,
  BookOpen,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import { nextNumber, type Intent } from './hongAgent';
import type { SceneSpec } from './projects';
import { draftScene, askHongFilms, type Outcome, type Result, type Think } from './agentPlan';
import { prod, sheet, type Doc } from './model';
import { calendarDate, days } from './schedule';
import { post } from './Account';
import { ControlHelp } from './ControlHelp';
import { createPortal } from 'react-dom';
import type { Screen } from './workflow';
import { reportPdf } from './reportPdf';
import { csv } from './outputs';
import { workbook } from './workbook';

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

type Attachment = { blob: Blob; name: string };
async function attachments(outcome: Outcome) {
  const list: Attachment[] = [];
  const result = outcome.result;
  if (!result) return list;
  for (const { report, format } of result.reports) {
    const blob =
      format === 'pdf'
        ? new Blob([new Uint8Array(await reportPdf(report, prod(result.next).template.paper))], {
            type: 'application/pdf',
          })
        : format === 'csv'
          ? new Blob([csv(report)], { type: 'text/csv;charset=utf-8' })
          : workbook([report]);
    const name =
      ('HongScript - ' + report.title).replace(/[\\/:*?"<>|]/g, '-') +
      '.' +
      (format === 'excel' ? 'xlsx' : format);
    list.push({ blob, name });
  }
  return list;
}
function saveFile(file: Attachment) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file.blob);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const qwen =
  import.meta.env.DEV && !!document.querySelector('meta[name="hongfilms-ai"][content="qwen-dev"]');
const local = !!document.querySelector('meta[name="hongfilms-ai"][content="local"]');
function progressMessage(t: string) {
  return t === 'writing'
    ? 'Menulis adegan dan mengisi rincian…'
    : t === 'thinking'
      ? 'Sedang berpikir…'
      : t === 'answer'
        ? 'Menyusun jawaban…'
        : t === 'reports'
          ? 'Membuat laporan…'
          : 'Memahami pesan…';
}

// Point to the actual destination after navigation.
// No screen capture or simulated input outside of HongScript.
function highlightDestination(action: Intent) {
  if (action.kind !== 'tool' && action.kind !== 'page') return;
  const start = performance.now();
  function reveal() {
    const target =
      action.kind === 'page'
        ? document.querySelector<HTMLElement>('.hp-nav [data-tab][aria-current="page"]')
        : document.querySelector<HTMLElement>('.popup[data-tool] .hs-dialog-title');
    if (!target || (action.kind === 'page' && target.dataset.tab !== action.page)) {
      if (performance.now() - start < 1000) requestAnimationFrame(reveal);
      return;
    }
    target.classList.add('hai-destination');
    setTimeout(() => target.classList.remove('hai-destination'), 1850);
  }
  requestAnimationFrame(reveal);
}

type AgentProps = {
  p?: Doc;
  sid?: string;
  screen?: Screen;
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
  run,
  busy,
  reveal,
  scope,
  session,
  switchTo,
}: AgentProps & { scope: string; session: string; switchTo: (id: string) => void }) {
  const { hosted, loggedIn, apply, appendScene, login, checking, retry, user } = useContext(AgentAccess);
  const live = useRef({ p, busy, run, apply, reveal });
  live.current = { p, busy, run, apply, reveal };
  const [activity, track] = useState<Activity>();
  const [visible, setVisible] = useRouteState((r) => !!r.chat);
  useAddress({ chat: visible });
  // Keep the native dialog mounted until its exit transition finishes.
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
  const [lastFocus, retain] = useState(() => readResult(memoryKey, p));
  const [history, remember] = useState<Turn[]>(() => {
    if (!qwen || user) return [];
    try {
      const saved = JSON.parse(sessionStorage.getItem(localKey) ?? '[]');
      return Array.isArray(saved)
        ? saved
            .filter(
              (t) =>
                typeof t?.question === 'string' &&
                typeof t.answer === 'string' &&
                (!t.recall || typeof t.recall === 'string') &&
                (!t.trail ||
                  (Array.isArray(t.trail) &&
                    t.trail.every((line: unknown) => typeof line === 'string'))),
            )
            .slice(-20)
        : [];
    } catch {
      return [];
    }
  });
  const [notice, notify] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 6500);
    return () => clearTimeout(timer);
  }, [notice]);
  const [historyError, historyWarning] = useState('');
  const loaded = useRef(false);
  const submitted = useRef(false);
  useEffect(() => {
    if (!visible || !user || loaded.current) return;
    let active = true;
    post('chat', { account: user, action: 'read', scope, session })
      .then((data) => {
        if (!active) return;
        loaded.current = true;
        if (!submitted.current) remember(data.turns);
      })
      .catch(() => {
        if (active) historyWarning('Riwayat belum dapat dimuat.');
      });
    return () => {
      active = false;
    };
  }, [user, scope, session, visible]);
  const [signingIn, setSigningIn] = useState(false);
  const [message, set] = useState<{
    question: string;
    trail: string[];
    recall?: string;
    source?: Doc;
    outcome: Outcome;
    files: Attachment[];
    downloaded: boolean;
    unchanged: boolean;
  }>();
  const turn = message && {
    question: message.question,
    answer: message.outcome.reply.text,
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
  const [typing, setTyping] = useState(false);
  const finishTyping = useCallback(() => setTyping(false), []);
  const [fresh, setFresh] = useState(false);
  const [progress, status] = useState('');
  const [failure, fail] = useState('');
  const controller = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const pendingFields = useRef<Partial<SceneSpec>>({});
  const waiting = message?.outcome.question;
  const result = message?.outcome.result,
    action = message?.outcome.reply.action;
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
      // Establish a closed frame before the first paint, including in WebKit.
      node.getBoundingClientRect();
      keepMounted(true);
      return;
    }
    const done = () => keepMounted(false);
    // Backstop for interrupted transitions or a hidden browser tab.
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
  function go(action: Intent) {
    if (matchMedia('(max-width: 1099px)').matches) close();
    live.current.run(action);
    highlightDestination(action);
  }
  function commit(result: Result) {
    if (live.current.busy || live.current.p !== result.original)
      throw Error('Draf berubah selama proses. Kirim ulang perintah untuk memakai data terbaru.');
    if (result.changed) live.current.apply(result);
    const selected = rememberResult(memoryKey, result);
    if (selected) retain(selected);
    if (result.focus && result.destination === 'Elemen') live.current.reveal?.(result.focus);
    else if (result.destination && result.original)
      go({ kind: 'page', page: result.destination, date: result.date });
  }
  function closeHelp() {
    const button = panel.current?.querySelector<HTMLButtonElement>('.hc-sheet [aria-label="Tutup bantuan"]');
    if (!button) return false;
    button.click();
    return true;
  }
  const active = p && sid ? sheet(p, sid).scenes : '';
  const n = p ? nextNumber(p) : '1';
  const project = p ? '' : 'Buat proyek Senja di Glodok. ';
  const plan =
    p && days(p).list.length
      ? 'Jadwalkan semua, 6 jam per hari'
      : 'Jadwalkan mulai 12 Januari 2027, 6 jam per hari';
  const ideas =
    project +
    'Buatkan 2 adegan tentang Nara mencari Bima di stasiun tua, 45 menit per adegan. ' +
    plan +
    '. Cek bentrok dan siapkan PDF jadwal ringkas.';
  const manual =
    project +
    'Tambah adegan ' +
    n +
    ' di Halte Glodok, EXT, pagi, 1 jam, pemain Nara. Tambah adegan di Kedai Ratih, INT, pagi, 45 menit, pemain Nara dan Bima. ' +
    plan +
    '. Cek bentrok dan siapkan PDF jadwal ringkas.';
  const examples = [
    ...(sid ? [[BookOpen, 'Daftar fitur', 'Daftar fitur'] as const] : []),
    ...(p ? [[BookOpen, 'Ringkas proyek', 'Ringkas proyek ini'] as const] : []),
    ...(active
      ? [
          [
            NotePencil,
            'Ubah lokasi adegan ' + active,
            'Ubah lokasi adegan ' + active + ' jadi Bandung',
          ] as const,
          [
            FilmSlate,
            'Ubah durasi adegan ' + active,
            'Ubah durasi adegan ' + active + ' jadi 45 menit',
          ] as const,
        ]
      : []),
    ...(enabled ? [[FilmSlate, 'Tulis cerita dan susun jadwal', ideas] as const] : []),
    [CalendarCheck, 'Susun dua adegan sampai PDF', manual] as const,
    ...(sid
      ? [
          [
            DownloadSimple,
            'Periksa kendala dan hari kerja',
            'Cek bentrok dan siapkan PDF hari kerja',
          ] as const,
        ]
      : []),
    [
      BookOpen,
      'Pelajari langkah berikutnya',
      p ? 'Apa fungsi halaman ini?' : 'Mulai dari mana?',
    ] as const,
  ];
  async function send(value: string) {
    const question = value.trim();
    if (!enabled || !question || controller.current) return;
    if (typing && result?.changed && approvePreview.test(question)) {
      finishTyping();
      fail('Periksa pratinjau yang baru tampil, lalu kirim persetujuan sekali lagi.');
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
    const targetPage = taskScreen(question) ?? (waiting && taskScreen(waiting.request));
    const moving =
      !unrelatedQuestion(question) &&
      !isGreeting(question) &&
      !asksForHelp(question) &&
      targetPage &&
      p &&
      screen !== targetPage &&
      !busy &&
      !cancelTask.test(question) &&
      !approvePreview.test(question);
    trail.add('Memeriksa permintaan');
    if (moving && targetPage) {
      const intent: Intent = { kind: 'page', page: targetPage };
      live.current.run(intent);
      highlightDestination(intent);
      trail.add('Membuka ' + targetPage);
    }
    let responseData: Awaited<ReturnType<Think>> | undefined;
    const think: Think = async (data) => {
      signal.throwIfAborted();
      if (data.mode === 'scenes') trail.add('Menulis ' + data.count + ' adegan contoh');
      else if (data.mode === 'explain')
        trail.add(
          data.topic === 'percakapan' ? 'Membaca konteks percakapan' : 'Memeriksa konteks proyek',
        );
      else if (trail.steps.length === 1) trail.add('Memproses pesan dengan AI');
      status(data.mode === 'scenes' ? 'writing' : 'thinking');
      const response = await fetch(local ? '/local-ai' : '/api/hongfilms-ai', {
        method: 'POST',
        signal: AbortSignal.any([signal, AbortSignal.timeout(95000)]),
        headers: { 'Content-Type': 'application/json', 'X-HongScript': 'local' },
        credentials: 'same-origin',
        redirect: 'error',
        body: JSON.stringify(local ? data : { ...data, consent: true }),
      });
      if (response.status === 401 || response.status === 403) void retry();
      if (!response.ok)
        throw Error(
          response.status === 429
            ? 'Sedang sibuk. Coba lagi sebentar.'
            : response.status === 401
              ? 'Masuk ke akun HongScript lalu coba lagi.'
              : 'AI belum tersambung. Kirim ulang pesan ini untuk mencoba lagi.',
        );
      responseData = await response.json();
      if (responseData?.answer && !responseData.command && !responseData.tool) status('answer');
      signal.throwIfAborted();
      return responseData!;
    };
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
        lastFocus,
      );
      if (signal.aborted) return;
      const unchanged = !!result && outcome.result === result;
      if (outcome.approved && !unchanged) throw Error('Pratinjau sudah berubah. Periksa kembali draf.');
      if (outcome.approved) trail.add('Memeriksa persetujuan dan versi draf');
      else if (outcome.question) trail.add('Memeriksa isian yang dibutuhkan');
      else if (outcome.result?.changed && !unchanged) {
        const preview = outcome.result;
        if (preview.destination && preview.destination !== targetPage && p && !live.current.busy) {
          live.current.run({ kind: 'page', page: preview.destination, date: preview.date });
          trail.add('Membuka ' + preview.destination);
        }
        if (preview.date && p && !live.current.busy) {
          live.current.run({ kind: 'page', page: 'Kalender', date: preview.date });
          trail.add('Memeriksa ' + calendarDate(preview.date));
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
        !outcome.result?.issues.length &&
        outcome.result !== result;
      let recall = receipt(outcome, responseData);
      const target = outcome.reply.action;
      const draft = outcome.result;
      if (outcome.reveal && live.current.p === p) {
        live.current.reveal?.(outcome.reveal);
        recall = 'Elemen terakhir ditampilkan.';
        if (matchMedia('(max-width: 1099px)').matches) close();
      } else if (draft && ((draft.direct && !unchanged) || outcome.approved)) {
        commit(draft);
        recall =
          'Selesai diproses. ' + (draft.focus ? 'Katalog elemen diperbarui.' : 'Draf diperbarui.');
        trail.steps.push(
          draft.changed ? 'Menerapkan perubahan ke draf' : 'Menemukan data yang sudah ada',
        );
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
          reply: { text },
          result: files.length ? { ...draft, changed: false, direct: false, steps: [] } : undefined,
        };
      } else if (
        target &&
        (target.kind === 'page' || target.kind === 'tool') &&
        !draft &&
        live.current.p === p &&
        !live.current.busy &&
        /\b(?:buka(?:kan|in)?|tampilkan|arahkan|pindah ke|pergi ke|menuju|masuk ke)\b|^ke /i.test(
          question,
        ) &&
        !/^(?:cara|apa|gimana|bagaimana|kenapa|jelaskan)\b/i.test(question)
      ) {
        go(target);
        const title =
          target.kind === 'tool'
            ? target.name
            : (outcome.reply.label?.replace(/^Buka /, '') ?? target.page);
        recall = 'Membuka ' + title;
        trail.steps.push(recall);
        outcome = { reply: { text: 'Membuka **' + title + '**.' } };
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
                : 'Jawaban sudah siap',
        );
      type('');
      if (turn) remember((items) => [...items.slice(-19), turn]);
      pendingFields.current = {};
      submitted.current = true;
      setTyping(!!isOpen.current);
      setFresh(!!isOpen.current);
      set({ source: p, question, trail: trail.steps, outcome, files, downloaded, unchanged, recall });
      if (user && !outcome.reply.text.startsWith('Saya tidak menjalankan permintaan ini')) {
        setWrites((n) => n + 1);
        void post('chat', {
          account: user,
          scope,
          session,
          action: 'append',
          question,
          answer: outcome.reply.text,
        })
          .catch(() => historyWarning('Pesan belum tersimpan di akun.'))
          .finally(() => setWrites((n) => n - 1));
      }
    } catch (e) {
      if (!signal.aborted && !isOpen.current) notify('Tugas terhenti. Periksa pesan di chat.');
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
  return (
    <>
      <button
        aria-description="Minta bantuan dengan bahasa sehari-hari. Misalnya, “Cek bentrok jadwal dan siapkan PDF”."
        type="button"
        className="hs-agent"
        ref={trigger}
        aria-expanded={visible}
        aria-controls={visible ? 'tanya-hongfilms' : undefined}
        aria-label="Tanya HongFilms"
        onClick={() => (visible ? close() : setVisible(true))}
        disabled={busy}
      >
        <Sparkle weight="fill" />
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
              {progress ? <Sparkle weight="fill" /> : <ArrowRight />}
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
              <Sparkle weight="fill" />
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
                <X />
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
                {enabled &&
                  past.map((item, index) => (
                    <div className="hs-chat-thread hai-past" key={index}>
                      <p>{item.question}</p>
                      {item.trail && item.trail.length > 2 && <AgentTrail steps={item.trail} compact />}
                      <div>
                        <Sparkle weight="fill" />
                        <ChatAnswer
                          text={
                            /^Fitur [a-z]+_[a-z_]+$/.test(item.answer)
                              ? 'Hasil lama tidak tersedia. Kirim ulang pertanyaannya untuk membaca draf terbaru.'
                              : item.answer
                          }
                        />
                      </div>
                    </div>
                  ))}
                <div className="hai-latest" ref={latest}>
                  {!enabled ? (
                    <div className="hai-connect">
                      <h3>
                        {checking
                          ? 'Memeriksa akun…'
                          : !loggedIn && login
                            ? 'Masuk untuk mulai mengobrol'
                            : 'AI belum tersambung'}
                      </h3>
                      {!checking &&
                        (!loggedIn && login ? (
                          <>
                            <p>
                              Tanya HongFilms bisa membantu menyusun adegan, memeriksa jadwal, dan
                              menyiapkan laporan.
                            </p>
                            <button
                              type="button"
                              className="solid"
                              disabled={signingIn || busy}
                              aria-description="Masuk ke HongScript dengan akun Google untuk menggunakan asisten."
                              onClick={async () => {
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
                            >
                              <GoogleLogo />
                              {signingIn ? 'Membuka Google…' : 'Masuk dengan Google'}
                            </button>
                          </>
                        ) : (
                          <>
                            <p>
                              Periksa koneksi internet dan coba lagi. Kamu tetap bisa mengedit proyek.
                            </p>
                            <button
                              type="button"
                              className="solid"
                              onClick={retry}
                              aria-description="Periksa kembali koneksi ke asisten."
                            >
                              Coba lagi
                            </button>
                          </>
                        ))}
                    </div>
                  ) : progress ? (
                    <div className="hs-chat-thread hai-pending">
                      <p>{query}</p>
                      {activity && <AgentTrail steps={[...activity.done, activity.step]} running />}
                      <div className="hai-wait" role="status">
                        <span className="hai-dots" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                        <span>{progressMessage(progress)}</span>
                        <button
                          aria-description="Hentikan permintaan yang sedang diproses."
                          onClick={stop}
                          type="button"
                        >
                          <Stop weight="fill" /> Hentikan
                        </button>
                      </div>
                    </div>
                  ) : message ? (
                    <div className="hs-chat-thread" aria-live="polite">
                      {message.question.length > 125 ? (
                        <details className="hai-question">
                          <summary aria-description="Baca kembali teks yang dipakai untuk membuat usulan ini.">
                            Lihat perintah
                          </summary>
                          <p>{message.question}</p>
                        </details>
                      ) : (
                        <p>{message.question}</p>
                      )}
                      {message.trail.length > 2 && <AgentTrail steps={message.trail} compact />}
                      <div>
                        <Sparkle weight="fill" />
                        <div>
                          <ChatAnswer
                            key={message.outcome.reply.text}
                            text={message.outcome.reply.text}
                            animate={typing}
                            onDone={finishTyping}
                          />
                          {!typing && waiting && (
                            <section className="hai-choices" aria-label="Jawaban cepat">
                              {waiting.choices.map((option) => (
                                <button
                                  type="button"
                                  key={option}
                                  disabled={busy}
                                  aria-description="Gunakan jawaban ini untuk melanjutkan tugas."
                                  onClick={() => void send(option)}
                                >
                                  {option}
                                </button>
                              ))}
                              <button
                                type="button"
                                aria-description="Tulis pilihan sendiri di kotak pesan."
                                onClick={() => field.current?.focus()}
                              >
                                Tulis sendiri
                              </button>
                              <button
                                type="button"
                                aria-description="Hentikan tugas ini tanpa mengubah draf."
                                onClick={() => void send('Batal')}
                              >
                                Batal
                              </button>
                            </section>
                          )}
                          {!typing && action && (
                            <button
                              aria-description={
                                'Lanjutkan ke ' +
                                message.outcome.reply.label +
                                ' untuk memeriksa saran ini.'
                              }
                              className="solid"
                              disabled={busy || message.source !== p}
                              onClick={() => {
                                go(action);
                              }}
                            >
                              {message.outcome.reply.label}
                              <ArrowRight />
                            </button>
                          )}
                        </div>
                      </div>
                      {!typing && message.outcome.newScene && p && (
                        <form
                          className="hai-add-scene"
                          aria-label="Adegan baru"
                          onChange={(e) => {
                            const data = new FormData(e.currentTarget);
                            pendingFields.current = {
                              no: String(data.get('no')),
                              set: String(data.get('set')),
                              minutes: Number(data.get('minutes')),
                            };
                          }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (busy || p !== message.source) return;
                            const data = new FormData(e.currentTarget);
                            try {
                              const spec = draftScene(
                                {
                                  ...message.outcome.newScene,
                                  no: String(data.get('no')).trim(),
                                  set: String(data.get('set')).trim(),
                                  minutes: Number(data.get('minutes')),
                                },
                                p,
                              );
                              appendScene(spec);
                              setFresh(false);
                              set({
                                ...message,
                                recall: 'Adegan baru sudah ditambahkan ke bagian belum terjadwal.',
                                outcome: {
                                  reply: {
                                    text:
                                      'Adegan **' +
                                      spec.no +
                                      '** ditambahkan di **' +
                                      spec.set +
                                      '**. Belum terjadwal. Gunakan Urungkan untuk membatalkan.',
                                  },
                                },
                              });
                              fail('');
                            } catch (error) {
                              fail(error instanceof Error ? error.message : 'Periksa isian adegan.');
                            }
                          }}
                        >
                          <label>
                            Nomor adegan
                            <input
                              name="no"
                              data-example="12A"
                              required
                              maxLength={20}
                              aria-description="Nomor adegan dalam naskah. Nomor kosong berikutnya sudah disiapkan."
                              defaultValue={message.outcome.newScene.no}
                            />
                          </label>
                          <label>
                            Durasi (menit)
                            <input
                              name="minutes"
                              data-example="45"
                              type="number"
                              min={1}
                              max={1440}
                              aria-description="Estimasi syuting dalam menit."
                              required
                              defaultValue={message.outcome.newScene.minutes}
                            />
                          </label>
                          <label>
                            Tempat dalam cerita
                            <input
                              name="set"
                              data-example="Kedai Ratih"
                              defaultValue={message.outcome.newScene.set}
                              placeholder="Misalnya, Kedai Ratih"
                              aria-description="Tulis nama set sesuai naskah."
                              required
                              maxLength={120}
                            />
                          </label>
                          <button
                            type="submit"
                            className="solid"
                            disabled={busy || p !== message.source}
                            aria-description="Tambahkan adegan tanpa menjadwalkannya dan simpan ke draf aktif."
                          >
                            Tambahkan adegan <ArrowRight />
                          </button>
                          {p !== message.source && <small>Proyek berubah. Ulangi permintaan.</small>}
                        </form>
                      )}
                      {!typing && result?.changed && p === result.original && (
                        <AgentActivity result={result} fresh={fresh && !message.unchanged} />
                      )}
                      {!typing && result && (
                        <section className="hai-result">
                          {result.changed && <b>Pratinjau perubahan</b>}
                          <ol>
                            {result.steps.map((x, i) => (
                              <li key={i}>
                                <CheckCircle weight="fill" />
                                {x}
                              </li>
                            ))}
                          </ol>
                          {result.generated && (
                            <p className="hai-note">
                              Periksa kembali cerita, pemain dan estimasi usulan AI.
                            </p>
                          )}
                          {!!result.scenes.length && (
                            <div>
                              <b>Rincian adegan</b>
                              {result.scenes.map((x, i) => (
                                <p key={i}>{x}</p>
                              ))}
                            </div>
                          )}
                          {!!result.calendar.length && (
                            <details open={result.calendar.length <= 4} className="hai-calendar">
                              <summary aria-description="Periksa jam syuting setiap hari dari draf ini.">
                                Jadwal syuting · {result.calendar.length} hari
                              </summary>
                              {result.calendar.map((x, i) => (
                                <p key={i}>{x}</p>
                              ))}
                            </details>
                          )}
                          {!!result.issues.length && (
                            <div className="hai-warn">
                              <b>Perlu ditinjau</b>
                              {result.issues.map((x, i) => (
                                <p key={i}>{x}</p>
                              ))}
                            </div>
                          )}
                          {message.files.map((f) => (
                            <button
                              aria-description="Unduh laporan dari usulan ini. Menyimpan laporan dan menerapkan usulan adalah dua tindakan berbeda."
                              data-help-group="Berkas hasil"
                              key={f.name}
                              className="hai-file"
                              onClick={() => saveFile(f)}
                            >
                              <DownloadSimple />
                              {f.name}
                            </button>
                          ))}
                          {message.downloaded && <p>Unduhan dimulai. Periksa folder unduhan.</p>}
                          {result.changed && (
                            <>
                              {p && (
                                <small>
                                  Ketik “lanjutkan” untuk menerapkan atau “batal” untuk membuang usulan.
                                </small>
                              )}
                              <button
                                aria-description={
                                  p
                                    ? 'Terapkan usulan ke draf. Proyek tersimpan otomatis. Gunakan Urungkan untuk membatalkan.'
                                    : 'Simpan usulan ini sebagai proyek baru dan buka papannya.'
                                }
                                disabled={busy || p !== result.original}
                                className="solid"
                                onClick={() => {
                                  commit(result);
                                  setFresh(false);
                                  set({
                                    ...message,
                                    recall: 'Pengguna sudah menerapkan usulan terakhir.',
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
                              >
                                {p ? 'Terapkan ke draf' : 'Simpan dan buka proyek'} <ArrowRight />
                              </button>
                              {p !== result.original && (
                                <p role="alert">Proyek berubah. Mulai ulang untuk menghitung ulang.</p>
                              )}
                            </>
                          )}
                        </section>
                      )}
                      {!typing && result?.changed && (
                        <button
                          aria-description="Batalkan usulan yang belum diterapkan dan mulai permintaan baru."
                          className="hs-more-examples"
                          onClick={() => reset('Pengguna membuang usulan terakhir.')}
                        >
                          <ArrowCounterClockwise />
                          Buang usulan dan mulai lagi
                        </button>
                      )}
                    </div>
                  ) : history.length ? null : (
                    <>
                      <h3>{p ? 'Mau mengubah apa?' : 'Mau mulai dari mana?'}</h3>
                      <p>
                        Ceritakan idemu atau tulis rincian adegan. Saya bisa menyusun draf, memeriksa
                        bentrok dan menyiapkan laporan.
                      </p>
                      <div className="hs-examples hai-examples">
                        <b>Contoh perintah</b>
                        {examples.map(([Icon, label, value]) => (
                          <button
                            aria-description="Salin contoh ke kotak perintah, sesuaikan dengan produksi, lalu kirim."
                            data-help-group="Contoh perintah"
                            key={label}
                            onClick={() => {
                              type(value);
                              field.current?.focus();
                            }}
                          >
                            <Icon weight="duotone" />
                            <span>{label}</span>
                            <CaretRight />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {failure && (
                    <p role="alert" className="hai-error">
                      {failure}
                    </p>
                  )}
                </div>
              </div>
              {historyError && <small role="status">{historyError}</small>}
              {enabled && (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(query);
                    }}
                  >
                    <textarea
                      data-example="Ubah durasi adegan 1 menjadi 45 menit."
                      data-field-kind="Perintah"
                      aria-description="Tulis tujuan, nomor adegan, durasi dan tanggal yang diperlukan. Shift + Enter membuat baris baru."
                      ref={field}
                      rows={2}
                      maxLength={2400}
                      disabled={!!progress}
                      placeholder={
                        waiting?.placeholder ??
                        (result?.changed
                          ? 'Ketik lanjutkan, batal, atau tulis revisi…'
                          : 'Tanya atau tulis perubahan…')
                      }
                      aria-label="Perintah untuk asisten"
                      value={progress ? '' : query}
                      onChange={(e) => type(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          void send(query);
                        }
                      }}
                    />
                    {typing && !query ? (
                      <button
                        type="button"
                        aria-label="Tampilkan jawaban lengkap"
                        aria-description="Lewati animasi dan tampilkan seluruh jawaban."
                        onClick={finishTyping}
                      >
                        <Stop weight="fill" />
                      </button>
                    ) : (
                      <button
                        aria-description="Kirim teks pesan ke AI. Periksa hasil sebelum menerapkan perubahan proyek."
                        type="submit"
                        disabled={!query.trim() || !!progress}
                        aria-label="Kirim perintah"
                      >
                        <PaperPlaneRight weight="fill" />
                      </button>
                    )}
                  </form>
                  <small>
                    <ShieldCheck />
                    {local
                      ? 'AI di perangkat ini'
                      : 'AI memakai hingga 6 pesan terakhir. Hindari data pribadi.'}
                  </small>
                </>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
