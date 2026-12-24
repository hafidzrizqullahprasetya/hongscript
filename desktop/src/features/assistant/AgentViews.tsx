import { useContext, useLayoutEffect, useState } from 'react';
import { VoiceInput, macVoice } from './VoiceInput';
import { KilaLive, LiveStart } from './KilaLive';
import { AgentAccess } from './AgentContext';
import { LoadingRows } from '../../components/layout/Loading';
import type { ComponentType, RefObject } from 'react';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CheckCircle,
  DownloadSimple,
  GoogleLogo,
  ArrowUp,
  Sparkle,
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
    <div className="hai-access">
      {checking ? (
        <LoadingRows label="Memeriksa akun…" rows={1} />
      ) : login && !loggedIn ? (
        <button
          type="button"
          disabled={busy || signingIn}
          aria-description="Hubungkan akun Google untuk pertanyaan yang memerlukan layanan AI."
          onClick={onSignIn}
        >
          <GoogleLogo />
          {signingIn ? 'Membuka Google…' : 'Masuk untuk memakai AI'}
        </button>
      ) : loggedIn ? (
        <button type="button" aria-description="Periksa kembali layanan AI." onClick={retry}>
          Sambungkan kembali
        </button>
      ) : null}
    </div>
  );
}

export function AgentEmptyState({
  profile,
  hasProject,
  examples,
  onPick,
}: {
  profile?: string | null;
  hasProject: boolean;
  examples: ExampleShortcut[];
  onPick: (value: string) => void;
}) {
  return (
    <div className="hai-empty">
      <div className="hai-empty-head">
        <Sparkle className="chat-star" weight="fill" aria-hidden="true" />
        <h3>{profile ? 'Halo, ' + profile.split(' ')[0] : 'Halo, aku Kila'}</h3>
        <p>
          {hasProject
            ? 'Apa yang ingin kamu kerjakan hari ini?'
            : 'Sebutkan proyek dan apa yang perlu dikerjakan.'}
        </p>
      </div>
      <div className="hs-examples hai-examples">
        {examples.slice(0, 3).map(([Icon, label, value]) => (
          <button
            type="button"
            aria-description="Salin contoh perintah ke kotak pesan untuk disesuaikan lalu dikirim."
            data-help-group="Contoh perintah"
            title={value}
            key={label}
            onClick={() => onPick(value)}
          >
            <Icon weight="duotone" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AgentPastTurn({ item }: { item: Turn }) {
  return (
    <div className="hs-chat-thread hai-past">
      {item.projectName && (
        <small className="text-xs text-muted-foreground">{item.projectName}</small>
      )}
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
}: {
  query: string;
  activity?: Activity;
  statusText: string;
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
    <div
      className="hs-chat-thread hai-skeleton-thread"
      role="status"
      aria-label="Memuat riwayat percakapan"
    >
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
            {p && (
              <small>Tulis "lanjutkan" untuk menerapkan atau "batal" untuk membuang usulan.</small>
            )}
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
            {p !== result.original && (
              <p role="alert">Proyek berubah. Ulangi perintah dari draf terbaru.</p>
            )}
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
  answerKey,
  reply,
  failure,
  fieldRef,
  review,
  pending,
  query,
  progress,
  typing,
  placeholder,
  historyError,
  onChange,
  onSubmit,
  onStop,
  onVoice,
  onFinishTyping,
}: {
  answerKey: number;
  reply: string;
  failure: string;
  review: boolean;
  pending: boolean;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  query: string;
  progress: string;
  typing: boolean;
  placeholder: string;
  historyError: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  onVoice: (text: string) => void;
  onFinishTyping: () => void;
}) {
  const [dictated, setDictated] = useState<string>();
  const { voiceMode } = useContext(AgentAccess);
  const speaking = dictated !== undefined;
  const blocked = progress ? 'Kila memproses…' : pending ? 'Menunggu…'
    : review ? 'Tinjau usulan' : query.trim() ? 'Periksa perintah' : '';
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = Math.min(130, field.scrollHeight) + 'px';
  }, [fieldRef, query, progress, dictated]);
  return (
    <div className="hai-dock">
      {historyError && (
        <small role="status" className="hai-history-warn">
          {historyError}
        </small>
      )}
      {macVoice && (
        <KilaLive blocked={blocked} preview={setDictated} submit={onVoice} stop={onStop}
          transcript={dictated || (progress ? query : '')} review={review || (!progress && !!query.trim())}
          answerKey={answerKey} reply={reply} failure={failure} />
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
          rows={1}
          maxLength={2400}
          disabled={!!progress || speaking}
          placeholder={speaking ? 'Ucapkan perintah…' : placeholder}
          aria-label="Perintah untuk asisten"
          value={progress ? '' : dictated ?? query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        {macVoice ? (
          voiceMode === 'off' && <LiveStart disabled={!!blocked} />
        ) : <VoiceInput
          disabled={!!progress || !!query.trim()}
          onVoice={onVoice}
          change={(busy, text) => setDictated(busy ? text ?? '' : undefined)}
        />}
        {progress ? (
          <button
            type="button"
            aria-label="Hentikan Kila"
            aria-description="Hentikan permintaan yang sedang diproses."
            onClick={onStop}
          >
            <Stop weight="fill" aria-hidden="true" />
          </button>
        ) : typing && !query ? (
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
            disabled={!query.trim() || speaking}
            aria-label="Kirim perintah"
          >
            <ArrowUp weight="bold" aria-hidden="true" />
          </button>
        )}
      </form>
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
