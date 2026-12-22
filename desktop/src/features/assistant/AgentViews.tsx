import type { ComponentType, RefObject } from 'react';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CaretRight,
  CheckCircle,
  DownloadSimple,
  GoogleLogo,
  PaperPlaneRight,
  ShieldCheck,
  Stop,
} from '@phosphor-icons/react';
import { AgentActivity } from './AgentActivity';
import { AgentTrail, type Activity } from './AgentTrail';
import { ChatAnswer } from './ChatAnswer';
import type { Attachment } from '../../domain/agent/agentObserve';
import { draftScene, type Outcome, type Result } from '../../domain/agent/agentPlan';
import type { Question } from '../../domain/agent/agentClarify';
import type { Turn } from '../../domain/conversation';
import type { Intent } from '../../domain/agent/hongAgent';
import type { Doc } from '../../domain/model';
import type { SceneSpec } from '../../domain/projects';

export type ExampleShortcut = readonly [
  Icon: ComponentType<{ weight?: 'duotone' | 'fill' | 'regular' }>,
  label: string,
  value: string,
];

export function AgentAuthGate({
  checking,
  loggedIn,
  signingIn,
  busy,
  login,
  retry,
  onSignIn,
}: {
  checking: boolean;
  loggedIn: boolean;
  signingIn: boolean;
  busy: boolean;
  login?: () => Promise<void>;
  retry: () => Promise<void>;
  onSignIn: () => void;
}) {
  return (
    <div className="hai-connect">
      <h3>
        {checking
          ? 'Memeriksa akun…'
          : !loggedIn && login
            ? 'Masuk untuk menggunakan asisten'
            : 'AI belum tersambung'}
      </h3>
      {checking ? (
        <div className="sk-skeleton" aria-hidden="true">
          <span className="sk-skeleton-line sk-full" />
          <span className="sk-skeleton-line sk-mid" />
          <span className="sk-skeleton-pill" />
        </div>
      ) : !loggedIn && login ? (
          <>
            <p>Masuk dengan Google untuk menggunakan Tanya HongFilms.</p>
            <button
              type="button"
              className="solid"
              disabled={signingIn || busy}
              aria-description="Masuk ke HongScript dengan akun Google untuk menggunakan asisten."
              onClick={onSignIn}
            >
              <GoogleLogo aria-hidden="true" />
              {signingIn ? 'Membuka Google…' : 'Masuk dengan Google'}
            </button>
          </>
        ) : (
          <>
            <p>Periksa koneksi lalu coba lagi.</p>
            <button
              type="button"
              className="solid"
              onClick={retry}
              aria-description="Periksa kembali koneksi ke layanan asisten."
            >
              Coba lagi
            </button>
          </>
        )}
    </div>
  );
}

export function AgentEmptyState({
  hasProject,
  examples,
  onPick,
}: {
  hasProject: boolean;
  examples: ExampleShortcut[];
  onPick: (value: string) => void;
}) {
  return (
    <div className="hai-empty">
      <div className="hai-empty-head">
        <h3>{hasProject ? 'Tanya HongFilms' : 'Mulai di HongScript'}</h3>
      </div>
      <div className="hs-examples hai-examples">
        <b>Perintah cepat</b>
        {examples.map(([Icon, label, value]) => (
          <button
            type="button"
            aria-description="Salin contoh perintah ke kotak pesan untuk disesuaikan lalu dikirim."
            data-help-group="Contoh perintah"
            key={label}
            onClick={() => onPick(value)}
          >
            <Icon weight="duotone" />
            <span>{label}</span>
            <CaretRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function AgentPastTurn({ item }: { item: Turn }) {
  return (
    <div className="hs-chat-thread hai-past">
      <p>{item.question}</p>
      {item.trail && item.trail.length > 2 && <AgentTrail steps={item.trail} compact />}
      <div className="hai-reply">
        <ChatAnswer
          text={
            /^Fitur [a-z]+_[a-z_]+$/.test(item.answer)
              ? 'Hasil lama tidak tersedia. Kirim ulang perintah untuk membaca draf terbaru.'
              : item.answer
          }
        />
      </div>
    </div>
  );
}

export function AgentPendingTurn({
  query,
  activity,
  statusText,
  onStop,
}: {
  query: string;
  activity?: Activity;
  statusText: string;
  onStop: () => void;
}) {
  return (
    <div className="hs-chat-thread hai-pending">
      <p>{query}</p>
      {activity && <AgentTrail steps={[...activity.done, activity.step]} running />}
      <div className="hai-wait" role="status">
        <span className="hai-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>{statusText}</span>
        <button
          aria-description="Hentikan permintaan yang sedang diproses."
          onClick={onStop}
          type="button"
        >
          <Stop weight="fill" aria-hidden="true" /> Hentikan
        </button>
      </div>
      <div className="hai-reply hai-skeleton-card" aria-hidden="true">
        <div className="sk-skeleton">
          <span className="sk-skeleton-line sk-lg" />
          <span className="sk-skeleton-line sk-full" />
          <span className="sk-skeleton-line sk-mid" />
          <span className="sk-skeleton-line sk-short" />
        </div>
      </div>
    </div>
  );
}

export function AgentHistorySkeleton() {
  return (
    <div className="hs-chat-thread hai-skeleton-thread" role="status" aria-label="Memuat riwayat percakapan">
      <div className="hai-reply hai-skeleton-card" aria-hidden="true">
        <div className="sk-skeleton">
          <span className="sk-skeleton-line sk-lg" />
          <span className="sk-skeleton-line sk-full" />
          <span className="sk-skeleton-line sk-mid" />
        </div>
      </div>
      <div className="hai-reply hai-skeleton-card" aria-hidden="true">
        <div className="sk-skeleton">
          <span className="sk-skeleton-line sk-full" />
          <span className="sk-skeleton-line sk-short" />
        </div>
      </div>
    </div>
  );
}

export function AgentChoiceBar({
  waiting,
  busy,
  onChoose,
  onFocusInput,
}: {
  waiting: Question;
  busy: boolean;
  onChoose: (value: string) => void;
  onFocusInput: () => void;
}) {
  return (
    <section className="hai-choices" aria-label="Jawaban cepat">
      {waiting.choices.map((option) => (
        <button
          type="button"
          key={option}
          disabled={busy}
          aria-description="Gunakan pilihan ini untuk melanjutkan perintah."
          onClick={() => onChoose(option)}
        >
          {option}
        </button>
      ))}
      <button
        type="button"
        aria-description="Tulis pilihan sendiri di kotak pesan."
        onClick={onFocusInput}
      >
        Tulis sendiri
      </button>
      <button
        type="button"
        aria-description="Hentikan perintah ini tanpa mengubah draf."
        onClick={() => onChoose('Batal')}
      >
        Batal
      </button>
    </section>
  );
}

export function AgentSceneForm({
  p,
  source,
  busy,
  newScene,
  onDraftChange,
  onAppend,
  onError,
}: {
  p: Doc;
  source?: Doc;
  busy: boolean;
  newScene: Partial<SceneSpec>;
  onDraftChange: (fields: Partial<SceneSpec>) => void;
  onAppend: (spec: SceneSpec) => void;
  onError: (msg: string) => void;
}) {
  return (
    <form
      className="hai-add-scene"
      aria-label="Adegan baru"
      onChange={(e) => {
        const data = new FormData(e.currentTarget);
        onDraftChange({
          no: String(data.get('no')),
          set: String(data.get('set')),
          minutes: Number(data.get('minutes')),
        });
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || p !== source) return;
        const data = new FormData(e.currentTarget);
        try {
          const spec = draftScene(
            {
              ...newScene,
              no: String(data.get('no')).trim(),
              set: String(data.get('set')).trim(),
              minutes: Number(data.get('minutes')),
            },
            p,
          );
          onAppend(spec);
        } catch (error) {
          onError(error instanceof Error ? error.message : 'Periksa isian adegan.');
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
          defaultValue={newScene.no}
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
          defaultValue={newScene.minutes}
        />
      </label>
      <label>
        Tempat dalam cerita
        <input
          name="set"
          data-example="Kedai Ratih"
          defaultValue={newScene.set}
          placeholder="Contoh: Kedai Ratih"
          aria-description="Tulis nama set sesuai naskah."
          required
          maxLength={120}
        />
      </label>
      <button
        type="submit"
        className="solid"
        disabled={busy || p !== source}
        aria-description="Tambahkan adegan tanpa menjadwalkannya dan simpan ke draf aktif."
      >
        Tambahkan adegan <ArrowRight aria-hidden="true" />
      </button>
      {p !== source && <small>Proyek berubah. Ulangi permintaan.</small>}
    </form>
  );
}

export function AgentResultCard({
  p,
  busy,
  result,
  files,
  downloaded,
  fresh,
  unchanged,
  onSaveFile,
  onApply,
  onDiscard,
}: {
  p?: Doc;
  busy: boolean;
  result: Result;
  files: Attachment[];
  downloaded: boolean;
  fresh: boolean;
  unchanged: boolean;
  onSaveFile: (file: Attachment) => void;
  onApply: () => void;
  onDiscard: () => void;
}) {
  return (
    <>
      {result.changed && p === result.original && (
        <AgentActivity result={result} fresh={fresh && !unchanged} />
      )}
      <section className="hai-result">
        {result.changed && <b>Pratinjau perubahan</b>}
        <ol>
          {result.steps.map((x, i) => (
            <li key={i}>
              <CheckCircle weight="fill" aria-hidden="true" />
              {x}
            </li>
          ))}
        </ol>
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
        {files.map((f) => (
          <button
            type="button"
            aria-description="Unduh laporan dari draf ini. Menyimpan berkas dan menerapkan perubahan adalah dua tindakan terpisah."
            data-help-group="Berkas hasil"
            key={f.name}
            className="hai-file"
            onClick={() => onSaveFile(f)}
          >
            <DownloadSimple aria-hidden="true" />
            {f.name}
          </button>
        ))}
        {downloaded && <p className="hai-note">Berkas diunduh.</p>}
        {result.changed && (
          <>
            {p && <small>Tulis "lanjutkan" untuk menerapkan atau "batal" untuk membuang usulan.</small>}
            <button
              type="button"
              aria-description={
                p
                  ? 'Terapkan usulan ke draf. Proyek tersimpan otomatis. Gunakan Urungkan untuk membatalkan.'
                  : 'Simpan usulan ini sebagai proyek baru dan buka papannya.'
              }
              disabled={busy || p !== result.original}
              className="solid"
              onClick={onApply}
            >
              {p ? 'Terapkan ke draf' : 'Simpan dan buka proyek'} <ArrowRight aria-hidden="true" />
            </button>
            {p !== result.original && <p role="alert">Proyek berubah. Ulangi perintah dari draf terbaru.</p>}
          </>
        )}
      </section>
      {result.changed && (
        <button
          type="button"
          aria-description="Batalkan usulan yang belum diterapkan dan mulai permintaan baru."
          className="hs-more-examples"
          onClick={onDiscard}
        >
          <ArrowCounterClockwise aria-hidden="true" />
          Buang usulan dan mulai lagi
        </button>
      )}
    </>
  );
}

export function AgentComposer({
  fieldRef,
  query,
  progress,
  typing,
  placeholder,
  local,
  historyError,
  onChange,
  onSubmit,
  onFinishTyping,
}: {
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  query: string;
  progress: string;
  typing: boolean;
  placeholder: string;
  local: boolean;
  historyError: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onFinishTyping: () => void;
}) {
  return (
    <div className="hai-dock">
      {historyError && (
        <small role="status" className="hai-history-warn">
          {historyError}
        </small>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <textarea
          data-example="Ubah durasi adegan 1 menjadi 45 menit."
          data-field-kind="Perintah"
          aria-description="Tulis perintah, nomor adegan, durasi, atau laporan. Shift + Enter membuat baris baru."
          ref={fieldRef}
          rows={2}
          maxLength={2400}
          disabled={!!progress}
          placeholder={placeholder}
          aria-label="Perintah untuk asisten"
          value={progress ? '' : query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        {typing && !query ? (
          <button
            type="button"
            aria-label="Tampilkan jawaban lengkap"
            aria-description="Lewati animasi dan tampilkan seluruh jawaban."
            onClick={onFinishTyping}
          >
            <Stop weight="fill" aria-hidden="true" />
          </button>
        ) : (
          <button
            aria-description="Kirim perintah ke asisten. Periksa pratinjau sebelum menerapkan perubahan."
            type="submit"
            disabled={!query.trim() || !!progress}
            aria-label="Kirim perintah"
          >
            <PaperPlaneRight weight="fill" aria-hidden="true" />
          </button>
        )}
      </form>
      <small>
        <ShieldCheck aria-hidden="true" />
        {local ? 'Mode lokal.' : 'Konteks 6 giliran · tanpa data pribadi.'}
      </small>
    </div>
  );
}

export function AgentActionButton({
  action,
  label,
  disabled,
  onRun,
}: {
  action: Intent;
  label?: string;
  disabled: boolean;
  onRun: (action: Intent) => void;
}) {
  return (
    <button
      type="button"
      aria-description={'Lanjutkan ke ' + label + ' untuk memeriksa tujuan ini.'}
      className="solid"
      disabled={disabled}
      onClick={() => onRun(action)}
    >
      {label}
      <ArrowRight aria-hidden="true" />
    </button>
  );
}

export type LatestMessage = {
  question: string;
  trail: string[];
  recall?: string;
  source?: Doc;
  outcome: Outcome;
  files: Attachment[];
  downloaded: boolean;
  unchanged: boolean;
};
