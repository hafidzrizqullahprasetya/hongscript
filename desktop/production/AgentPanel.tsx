import { createContext, useContext, useEffect, useRef, useState } from 'react';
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
import { askHongFilms, type Outcome, type Result, type Think } from './agentPlan';
import { prod, sheet, type Doc } from './model';
import { days } from './schedule';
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
  apply: (draft: Result) => void;
}>({
  checking: false,
  retry: async () => {},
  hosted: false,
  loggedIn: false,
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
      ? 'Menyusun jawaban…'
      : t === 'reports'
        ? 'Membuat laporan…'
        : 'Memeriksa langkah dan jadwal…';
}

export function HongAgent({
  p,
  sid,
  screen,
  run,
  busy,
}: {
  p?: Doc;
  sid?: string;
  screen?: Screen;
  run: (action: Intent) => void;
  busy: boolean;
}) {
  const { hosted, loggedIn, apply, login, checking, retry, user } = useContext(AgentAccess);
  const [visible, setVisible] = useState(() => new URL(location.href).searchParams.get('tanya') === '1');
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('tanya') === '1') {
      url.searchParams.delete('tanya');
      window.history.replaceState(null, '', url);
    }
  }, []);
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const [history, remember] = useState<{ question: string; answer: string }[]>([]);
  const [query, type] = useState('');
  const scope = p ? 'project-' + p.id : 'home';
  const [historyError, historyWarning] = useState('');
  const loaded = useRef(false);
  const submitted = useRef(false);
  useEffect(() => {
    if (!visible || !user || loaded.current) return;
    let active = true;
    post('chat', {account:user, action:'read', scope}).then(data => {
      if (!active) return;
      loaded.current = true;
      if (!submitted.current) remember(data.turns);
    }).catch(() => {
      if (active) historyWarning('Riwayat belum dapat dimuat.');
    });
    return () => { active = false; };
  }, [user, scope, visible]);
  const [signingIn, setSigningIn] = useState(false);
  const [message, set] = useState<{
    question: string;
    source?: Doc;
    outcome: Outcome;
    files: Attachment[];
    downloaded: boolean;
  }>();
  const [progress, status] = useState('');
  const [failure, fail] = useState('');
  const controller = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const result = message?.outcome.result,
    action = message?.outcome.reply.action;
  const enabled = local || qwen || (hosted && loggedIn);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const node = panel.current;
    if (!visible || !node) return;
    const narrow = window.matchMedia('(max-width: 1099px)');
    function position() {
      if (!node) return;
      node.close();
      if (narrow.matches) node.showModal();
      else {
        node.show();
        field.current?.focus({ preventScroll: true });
      }
    }
    position();
    narrow.addEventListener('change', position);
    return () => {
      narrow.removeEventListener('change', position);
      node.close();
    };
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const alert = panel.current?.querySelector('.hai-error');
    (alert ?? latest.current)?.scrollIntoView({ block: 'start' });
  }, [message, progress, visible, failure]);
  function stop() {
    controller.current?.abort();
    controller.current = null;
    status('');
  }
  function reset() {
    stop();
    type('');
    if (!user) remember([]);
    else if (message) remember(items => [...items.slice(-19), {
      question:message.question, answer:message.outcome.reply.text,
    }]);
    set(undefined);
    fail('');
  }
  function close() {
    stop();
    setVisible(false);
    trigger.current?.focus();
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
    const handle = new AbortController();
    controller.current = handle;
    const { signal } = handle;
    type(question);
    fail('');
    status('running');

    const think: Think = async (data) => {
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
      return await response.json();
    };
    try {
      const outcome = await askHongFilms(
        question,
        p,
        sid,
        screen,
        think,
        result?.changed ? result : undefined,
      );
      if (signal.aborted) return;
      if (outcome.result?.reports.length) status('reports');
      const files = await attachments(outcome);
      if (signal.aborted) return;
      const downloaded =
        !!outcome.result?.download &&
        files.length === 1 &&
        !outcome.result?.issues.length &&
        outcome.result !== result;
      if (downloaded) saveFile(files[0]);
      type('');
      if (message)
        remember((items) => [
          ...items.slice(-19),
          { question: message.question, answer: message.outcome.reply.text },
        ]);
      submitted.current = true;
      set({ source: p, question, outcome, files, downloaded });
      if (user && !outcome.reply.text.startsWith('Saya tidak menjalankan permintaan ini')) {
        void post('chat', { account:user, scope, action:'append', question, answer:outcome.reply.text })
          .catch(() => historyWarning('Pesan belum tersimpan di akun.'));
      }
    } catch (e) {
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
      {visible &&
        createPortal(
          <dialog
            ref={panel}
            id="tanya-hongfilms"
            className="hai-panel"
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
            <div className="hs-chat">
              <div className="hai-scroll">
                {enabled && history.map((item, index) => (
                  <div className="hs-chat-thread hai-past" key={index}>
                    <p>{item.question}</p>
                    <div>
                      <Sparkle weight="fill" />
                      <p>{item.answer}</p>
                    </div>
                  </div>
                ))}
                <div className="hai-latest" ref={latest}>
                  {!enabled ? (
                    <div className="hai-connect">
                      <h3>{checking ? 'Memeriksa akun…' : !loggedIn && login ? 'Masuk untuk mulai mengobrol' : 'AI belum tersambung'}</h3>
                      {!checking && (!loggedIn && login ? (
                        <>
                          <p>Tanya HongFilms bisa membantu menyusun adegan, memeriksa jadwal, dan menyiapkan laporan.</p>
                          <button type="button" className="solid" disabled={signingIn || busy}
                            aria-description="Masuk ke HongScript dengan akun Google untuk menggunakan asisten."
                            onClick={async () => {
                              setSigningIn(true);
                              fail('');
                              try { await login(); }
                              catch (e) { fail(e instanceof Error ? e.message : 'Gagal masuk. Coba lagi.'); }
                              finally { setSigningIn(false); }
                            }}>
                            <GoogleLogo />{signingIn ? 'Membuka Google…' : 'Masuk dengan Google'}
                          </button>
                        </>
                      ) : (
                        <>
                          <p>Periksa koneksi internet dan coba lagi. Kamu tetap bisa mengedit proyek.</p>
                          <button type="button" className="solid" onClick={retry}
                            aria-description="Periksa kembali koneksi ke asisten.">Coba lagi</button>
                        </>
                      ))}
                    </div>
                  ) : progress ? (
                    <div className="hai-wait" role="status">
                      <Sparkle weight="fill" />
                      <strong>{progressMessage(progress)}</strong>
                      <button
                        aria-description="Hentikan permintaan yang sedang diproses."
                        onClick={stop}
                        type="button"
                      >
                        <Stop weight="fill" /> Hentikan
                      </button>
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
                      <div>
                        <Sparkle weight="fill" />
                        <div>
                          <p>{message.outcome.reply.text}</p>
                          {action && (
                            <button
                              aria-description={
                                'Lanjutkan ke ' +
                                message.outcome.reply.label +
                                ' untuk memeriksa saran ini.'
                              }
                              className="solid"
                              disabled={busy || message.source !== p}
                              onClick={() => {
                                reset();
                                close();
                                run(action);
                              }}
                            >
                              {message.outcome.reply.label}
                              <ArrowRight />
                            </button>
                          )}
                        </div>
                      </div>
                      {result && (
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
                              {p && <small>Perubahan berlaku setelah kamu menyetujuinya.</small>}
                              <button
                                aria-description={
                                  p
                                    ? 'Terapkan usulan ke draf. Proyek tersimpan otomatis. Gunakan Urungkan untuk membatalkan.'
                                    : 'Simpan usulan ini sebagai proyek baru dan buka papannya.'
                                }
                                disabled={busy || p !== result.original}
                                className="solid"
                                onClick={() => {
                                  apply(result);
                                  reset();
                                  close();
                                }}
                              >
                                {p ? 'Terapkan ke draf' : 'Simpan dan buka proyek'} <ArrowRight />
                              </button>
                              {p !== result.original && (
                                <p role="alert">
                                  Proyek berubah. Mulai ulang untuk menghitung ulang.
                                </p>
                              )}
                            </>
                          )}
                        </section>
                      )}
                      <button
                        aria-description="Bersihkan percakapan dan usulan yang belum diterapkan untuk menulis permintaan baru."
                        className="hs-more-examples"
                        onClick={reset}
                      >
                        <ArrowCounterClockwise />
                        {result?.changed ? 'Buang usulan dan mulai lagi' : 'Lihat contoh lain'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <h3>{p ? 'Mau mengubah apa?' : 'Mau mulai dari mana?'}</h3>
                      <p>Ceritakan idemu atau tulis rincian adegan. Saya bisa menyusun draf, memeriksa bentrok dan menyiapkan laporan.</p>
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
              {enabled && <>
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
                    result?.changed
                      ? 'Lanjutkan draf, misalnya ubah durasi adegan 1 menjadi 1 jam 20 menit…'
                      : 'Tanya atau tulis perubahan…'
                  }
                  aria-label="Perintah untuk asisten"
                  value={query}
                  onChange={(e) => type(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void send(query);
                    }
                  }}
                />
                <button
                  aria-description="Kirim teks pesan ke AI. Periksa hasil sebelum menerapkan perubahan proyek."
                  type="submit"
                  disabled={!query.trim() || !!progress}
                  aria-label="Kirim perintah"
                >
                  <PaperPlaneRight weight="fill" />
                </button>
              </form>
              <small>
                <ShieldCheck />
                {local ? 'AI di perangkat ini' : 'Pesan dikirim ke AI. Hindari informasi pribadi.'}
              </small>
              </>}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
