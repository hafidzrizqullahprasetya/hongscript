import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  Sparkle,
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
import { agentRun, type Outcome, type Result, type Think } from './agentPlan';
import { prod, type Doc } from './model';
import { days } from './schedule';
import { Modal } from './Modal';
import type { Screen } from './workflow';
import { reportPdf } from './reportPdf';
import { csv } from './outputs';
import { workbook } from './workbook';

export const AgentAccess = createContext<{
  hosted: boolean;
  loggedIn: boolean;
  apply: (draft: Result) => void;
}>({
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
  const { hosted, loggedIn, apply } = useContext(AgentAccess);
  const [visible, setVisible] = useState(false);
  const [query, type] = useState('');
  const [consent, allow] = useState(false);
  const [message, set] = useState<{
    question: string;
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
  const enabled = local || (hosted && loggedIn && consent);
  useEffect(() => () => controller.current?.abort(), []);
  function stop() {
    controller.current?.abort();
    controller.current = null;
    status('');
  }
  function reset() {
    stop();
    type('');
    set(undefined);
    fail('');
  }
  function close() {
    reset();
    allow(false);
    setVisible(false);
  }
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
    if (!question || controller.current) return;
    const handle = new AbortController();
    controller.current = handle;
    const { signal } = handle;
    type(question);
    fail('');
    status('running');
    field.current?.closest('.popup')?.scrollTo(0, 0);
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
      if (!response.ok)
        throw Error(
          response.status === 429
            ? 'Sedang sibuk. Coba lagi sebentar.'
            : response.status === 401
              ? 'Masuk ke akun HongScript lalu coba lagi.'
              : 'Belum berhasil menyusun jawaban. Coba lagi atau isi rincian adegan secara langsung.',
        );
      return await response.json();
    };
    try {
      const outcome = await agentRun(
        question,
        p,
        sid,
        screen,
        enabled ? think : undefined,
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
      set({ question, outcome, files, downloaded });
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
        aria-label="HongFilms AI"
        onClick={() => setVisible(true)}
        disabled={busy}
      >
        <Sparkle weight="fill" />
        <span>HongFilms AI</span>
      </button>
      {visible && (
        <Modal name="HongFilms AI" close={close}>
          <div className="hs-chat">
            {progress ? (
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
                        onClick={() => {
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
                      <div>
                        <b>Jadwal syuting</b>
                        {result.calendar.map((x, i) => (
                          <p key={i}>{x}</p>
                        ))}
                      </div>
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
                              ? result.save
                                ? 'Terapkan hasil yang sudah diperiksa lalu simpan perubahan proyek.'
                                : 'Masukkan usulan ke draf. Gunakan Urungkan jika ingin membatalkannya.'
                              : 'Simpan usulan ini sebagai proyek baru dan buka papannya.'
                          }
                          disabled={busy || p !== result.original}
                          className="solid"
                          onClick={() => {
                            apply(result);
                            close();
                          }}
                        >
                          {p
                            ? result.save
                              ? 'Terapkan dan simpan'
                              : 'Terapkan ke draf'
                            : 'Simpan dan buka proyek'}{' '}
                          <ArrowRight />
                        </button>
                        {p !== result.original && (
                          <p role="alert">Proyek berubah. Mulai ulang untuk menghitung ulang.</p>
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
                <h3 data-initial tabIndex={-1}>
                  {p ? 'Apa yang perlu dikerjakan?' : 'Mulai dengan satu perintah'}
                </h3>
                <p>
                  {enabled
                    ? 'Ceritakan idemu atau tulis rincian adegan. Saya bisa menyusun draf, memeriksa bentrok dan membuat laporan sekaligus.'
                    : 'Tuliskan rincian adegan, tanggal pertama dan laporan yang kamu perlukan. Saya akan mengerjakannya dalam satu draf.'}
                </p>
                <div className="hs-examples hai-examples">
                  <b>Coba satu alur</b>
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
            {hosted &&
              !local &&
              (loggedIn ? (
                <label className="hai-consent">
                  <input
                    data-example="Biarkan kosong untuk perintah lokal."
                    aria-description="Izinkan pengolahan teks ide cerita pada layanan penulisan. Perintah terstruktur tetap bisa dipakai tanpa izin ini."
                    type="checkbox"
                    checked={consent}
                    disabled={!!progress}
                    onChange={(e) => allow(e.target.checked)}
                  />
                  Izinkan server HongFilms memproses teks perintah untuk menulis cerita dan menjawab
                  pertanyaan kreatif.
                </label>
              ) : (
                <p>Masuk lewat Ruang kerja untuk menulis cerita dengan AI.</p>
              ))}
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
                rows={3}
                maxLength={2400}
                disabled={!!progress}
                placeholder={
                  result?.changed
                    ? 'Lanjutkan draf, misalnya ubah durasi adegan 1 menjadi 1 jam 20 menit…'
                    : 'Tulis perintah atau pilih contoh di atas…'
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
                aria-description="Jalankan perintah setelah teks terisi. Periksa hasil sebelum menerapkan perubahan proyek."
                type="submit"
                disabled={!query.trim() || !!progress}
                aria-label="Kirim perintah"
              >
                <PaperPlaneRight weight="fill" />
              </button>
            </form>
            <small>
              <ShieldCheck />
              {local
                ? 'AI di perangkat ini · Tanpa kredit API'
                : enabled
                  ? 'Hanya teks perintah yang dikirim. Hindari informasi pribadi.'
                  : 'Mode perintah lokal · Proyek tetap di perangkat'}
            </small>
          </div>
        </Modal>
      )}
    </>
  );
}
