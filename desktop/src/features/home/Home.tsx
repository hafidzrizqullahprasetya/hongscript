import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarBlank,
  CaretRight,
  Check,
  CheckCircle,
  CursorClick,
  FileArrowUp,
  FilmSlate,
  FloppyDisk,
  FolderOpen,
  GoogleLogo,
  PencilLine,
  Plus,
  Rows,
} from '@phosphor-icons/react';
import logo from '../../../../assets/app-icon.png';
import ribbonUrl from '../../../ribbon.svg';
import type { Fill } from '../../domain/agent/hongAgent';
import { read, type Copy, type View } from '../../lib/data';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { signIn, signOut as endSession } from '../account/Account';
import { HongAgent } from '../assistant/AgentPanel';
import { WorkflowReader } from '../guide/WorkflowReader';
import { ControlHelp, screens, workspaceTabs } from '../workspace/ControlHelp';
import type { Action } from '../workspace/Documents';
import { Modal } from '../workspace/Modal';
import { RecordActions } from '../workspace/RecordActions';

type HomeProps = {
  signed: boolean;
  google: boolean;
  prepare: (fill: Fill) => void;
  project?: View;
  change: Action;
  undo?: () => void;
  copies: Copy[];
  busy: boolean;
  open: (name: string) => void;
  library: () => void;
  start: (key: string) => void;
  storageStatus: string;
  leave: () => void;
};

function SampleBoard() {
  return (
    <div
      className="cover-art pointer-events-none relative hidden min-h-[290px] items-center justify-center sm:flex"
      style={{ perspective: '1300px' }}
      aria-hidden="true"
    >
      <div
        className="cover-sheet relative w-[92%] max-w-[390px] rounded-[18px] bg-[#26272e] py-4 pr-4 pl-[26px] text-white lg:absolute lg:top-[14%] lg:right-[6%] lg:w-[90%] lg:min-w-[356px]"
        style={{
          boxShadow:
            '0 0 0 1px rgba(255,255,255,0.22), inset 0 1px 1px rgba(255,255,255,0.26), 0 10px 0 #101117, 0 12px 0 #696970, 0 30px 50px rgba(3,5,12,0.5)',
          transform: 'rotateY(-15deg) rotateZ(-6deg) rotateX(7deg)',
        }}
      >
        <div className="cover-spine absolute top-[24px] bottom-[22px] left-[6px] flex flex-col justify-between">
          {Array.from({ length: 15 }, (_, i) => (
            <i
              key={i}
              className="block h-[6px] w-[10px] rounded-[1px] bg-[#121319]"
              style={{ boxShadow: '0 1px rgba(255,255,255,0.24)' }}
            />
          ))}
        </div>
        <div className="cover-tab flex items-center gap-2.5 px-1 pt-1 pb-3.5 text-[17px] font-semibold tracking-[-0.025em]">
          <FilmSlate weight="fill" className="size-6 shrink-0 text-[#ff3551]" />
          <span>Papan syuting</span>
          <small className="ml-auto font-mono text-[10px] font-bold tracking-[0.06em] text-[#dedfe3]">
            DRAF 01
          </small>
        </div>
        <div className="cover-date flex items-center gap-2.5 rounded-[6px] bg-[#383941] px-3 py-2 text-[12.5px] font-medium text-white">
          <CalendarBlank className="size-4 shrink-0 text-[#dedfe3]" />
          <span>Senin, 11 Januari</span>
          <strong className="ml-auto font-mono text-[10px] font-bold tracking-[0.06em] text-[#dedfe3]">
            HARI 01
          </strong>
        </div>
        {[
          ['03', 'Kedai Ratih', 'Nara membuka toko', 'INT', '2j 00'],
          ['12', 'Kedai Ratih', 'Penyerahan kunci', 'INT', '3j 00'],
        ].map(([n, title, desc, space, time], i) => (
          <div
            key={n}
            className={
              'cover-strip cs-' +
              i +
              ' my-1.5 flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[12.5px] text-[#1d2027] shadow-[inset_0_-2px_0_rgba(17,19,28,0.08)] ' +
              (i === 0 ? 'bg-[#ffffff]' : 'bg-[#fff4c5]')
            }
          >
            <b className="font-mono text-sm font-bold text-[#14161e]">{n}</b>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {title}
              <small className="block truncate text-[11px] font-normal text-[#4d505e]">{desc}</small>
            </span>
            <strong className="text-[11px] font-bold tracking-wide text-[#2d303d]">{space}</strong>
            <span className="text-[11.5px] text-[#4d505e]">Siang</span>
            <b className="font-mono text-[12px] font-semibold text-[#191a20]">{time}</b>
          </div>
        ))}
        <div className="cover-date flex items-center gap-2.5 rounded-[6px] bg-[#383941] px-3 py-2 text-[12.5px] font-medium text-white">
          <Rows className="size-4 shrink-0 text-[#dedfe3]" />
          <span>2 adegan</span>
          <strong className="ml-auto font-mono text-[10px] font-bold tracking-[0.06em] text-[#dedfe3]">
            5 jam
          </strong>
        </div>
      </div>
    </div>
  );
}

const coverBgStyle = {
  background:
    'radial-gradient(ellipse at 88% 100%, rgba(159, 18, 36, 0.92) 0%, transparent 48%), #16161b',
};

export function Home({
  signed,
  google,
  change,
  undo,
  project,
  copies,
  busy,
  open,
  library,
  start,
  storageStatus,
  leave,
  prepare,
}: HomeProps) {
  const [steps, show] = useRouteState((r) => r.modal === 'Alur kerja HongScript');
  useAddress({ modal: 'Alur kerja HongScript' }, steps);
  const [signOutError, warn] = useState('');

  async function signOut() {
    try {
      await endSession();
    } catch {
      warn('Tidak bisa keluar. Periksa koneksi dan coba lagi.');
    }
  }

  const accountControl = signed ? (
    <button
      className="hs-route inline-flex min-h-10 items-center gap-1.5 rounded-[9px] border border-white/20 bg-white/[0.06] px-3 text-xs font-semibold text-white transition hover:bg-white/15 sm:min-h-9 sm:text-[13px]"
      type="button"
      aria-description="Keluar dari akun Google di perangkat ini."
      disabled={busy || storageStatus.startsWith('Menyimpan') || storageStatus === 'Gagal tersimpan'}
      onClick={signOut}
    >
      Keluar
    </button>
  ) : google ? (
    <button
      className="hs-route inline-flex min-h-10 items-center gap-2 rounded-[9px] border border-white/20 bg-white/[0.06] px-3 text-xs font-semibold text-white transition hover:bg-white/15 sm:min-h-9 sm:text-[13px]"
      type="button"
      aria-description="Masuk ke akun Google untuk membuka proyek dan chat tersimpan."
      onClick={() => void signIn('google').catch(() => warn('Gagal membuka Google. Coba lagi.'))}
    >
      <GoogleLogo size={16} weight="bold" aria-hidden="true" />
      <span>Masuk dengan Google</span>
    </button>
  ) : null;

  const [topic, setTopic] = useState<{ chapter: number; step: number }>();
  const dismiss = () => {
    show(false);
    setTopic(undefined);
  };

  const agent = (
    <HongAgent
      key={project?.key ?? 'home'}
      p={project?.source}
      busy={busy}
      run={(action) => {
        if (action.kind === 'tool' && action.name === 'Proyek lokal') {
          library();
          return;
        }
        if (action.kind === 'topic') {
          setTopic(action);
          show(true);
          return;
        }
        if (action.kind === 'project' || action.kind === 'scene') prepare(action);
      }}
    />
  );

  const book = steps && (
    <Modal name="Alur kerja HongScript" close={dismiss}>
      <WorkflowReader
        start={topic?.chapter ?? (project ? 1 : 0)}
        step={topic?.step ?? 0}
        action={{
          label: project ? 'Ketik adegan' : 'Buat proyek',
          open: () => {
            dismiss();
            open(project ? 'Tambah scene' : 'Proyek baru');
          },
        }}
      />
    </Modal>
  );

  if (project)
    return (
      <main className="hs-home hs-setup min-h-[100dvh] w-full overflow-x-clip bg-[#f5f5f7]">
        <header className="safe-top sticky top-0 z-20 bg-[#15151a] text-white">
          <div className="hs-home-bar mx-auto flex min-h-[64px] max-w-[1120px] flex-wrap items-center gap-2.5 px-4 py-2 sm:h-[72px] sm:gap-4 sm:px-6">
            <div className="hs-sign mr-auto flex items-center gap-2.5 text-[21px] font-bold tracking-[-0.04em] text-white">
              <img src={logo} alt="" className="size-9 rounded-[10px]" />
              HongScript
            </div>
            {agent}
            <small
              role="status"
              className="hidden text-xs font-medium text-[#d2d2d6] sm:inline-flex"
            >
              {storageStatus}
            </small>
            {accountControl}
            <button
              type="button"
              aria-description="Kembali ke beranda setelah proyek tersimpan otomatis."
              className="hs-back inline-flex min-h-10 items-center gap-1.5 rounded-[9px] border border-white/20 bg-white/[0.06] px-3 text-xs font-semibold text-white transition hover:bg-white/15 sm:min-h-9 sm:text-[13px]"
              onClick={leave}
              disabled={busy || storageStatus === 'Menyimpan…'}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Tutup proyek
            </button>
          </div>
        </header>
        {book}
        <div className="hs-setup-inner mx-auto grid max-w-[820px] gap-5 px-4 py-6 sm:px-6 sm:py-10">
          {signOutError && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--sk-danger-edge)] bg-[var(--sk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--sk-danger)]"
            >
              {signOutError}
            </p>
          )}
          <div
            className="hs-steps tactile-surface flex items-center gap-2 overflow-x-auto rounded-xl px-4 py-3 text-xs font-semibold text-[var(--sk-muted)] sm:gap-3 sm:text-[13px]"
            aria-label="Tahap proyek"
          >
            <span className="inline-flex shrink-0 items-center gap-2 text-[var(--sk-success)]">
              <span className="inline-grid size-5 place-items-center rounded-full bg-[var(--sk-success-bg)] text-[var(--sk-success)]">
                <Check size={12} weight="bold" aria-hidden="true" />
              </span>
              Buat proyek
            </span>
            <i className="h-px min-w-4 flex-1 bg-[var(--sk-divider)]" />
            <span
              aria-current="step"
              className="inline-flex shrink-0 items-center gap-2 font-bold text-[var(--sk-ink)]"
            >
              <b className="inline-grid size-5 place-items-center rounded-full bg-[var(--sk-accent)] text-[11px] font-bold text-white">
                2
              </b>
              Isi naskah
            </span>
            <i className="h-px min-w-4 flex-1 bg-[var(--sk-divider)]" />
            <span className="inline-flex shrink-0 items-center gap-2">
              <b className="inline-grid size-5 place-items-center rounded-full bg-[var(--sk-well)] text-[11px] font-bold text-[var(--sk-muted)]">
                3
              </b>
              Atur jadwal
            </span>
          </div>
          <section className="hs-source tactile-surface overflow-hidden rounded-2xl">
            <div className="hs-source-title flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sk-divider)] bg-[linear-gradient(180deg,#ffffff_0%,#f5f6fa_100%)] px-5 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <div className="hs-kicker mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] text-[var(--sk-accent-bot)] uppercase">
                  <FilmSlate size={15} weight="fill" aria-hidden="true" />
                  Proyek baru
                </div>
                <h1 className="truncate text-xl font-bold tracking-[-0.025em] text-[var(--sk-ink)] sm:text-2xl">
                  {project.name}
                </h1>
              </div>
              <RecordActions
                kind="judul proyek"
                name={project.name}
                change={change}
                example="Senja di Glodok"
                rename={(q, title) => {
                  q.name = title;
                }}
              />
            </div>
            <div className="hs-source-body grid gap-4 p-5 sm:p-6">
              {undo && (
                <div>
                  <button
                    type="button"
                    className="lined hs-undo-delete"
                    disabled={busy}
                    onClick={undo}
                    aria-description="Kembalikan adegan beserta catatan, kebutuhan dan posisi di semua papan."
                  >
                    Urungkan hapus adegan
                  </button>
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold tracking-[-0.02em] text-[var(--sk-ink)]">
                  Masukkan adegan pertama
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--sk-muted)]">
                  Pilih Ketik adegan untuk mulai dari nol, atau impor naskah yang sudah ada. Sesudah
                  itu, periksa rincian di Breakdown lalu ikuti petunjuk hingga laporan siap.
                </p>
              </div>
              <div className="hs-source-actions grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  aria-description="Catat satu adegan dari naskah. Mulai dengan nomor, tempat cerita dan durasi syuting."
                  aria-label="Ketik adegan"
                  onClick={() => open('Tambah scene')}
                  disabled={busy}
                  className="tactile-control group flex min-h-[120px] flex-col items-start gap-2 rounded-xl p-4 text-left"
                >
                  <span className="inline-grid size-10 place-items-center rounded-lg border border-[var(--sk-accent-edge)] bg-[var(--sk-accent-tint)] text-[var(--sk-accent-bot)]">
                    <PencilLine size={20} weight="duotone" aria-hidden="true" />
                  </span>
                  <strong className="flex w-full items-center justify-between text-[15px] font-bold text-[var(--sk-ink)] group-hover:text-[var(--sk-accent-bot)]">
                    Ketik adegan
                    <ArrowRight size={16} aria-hidden="true" />
                  </strong>
                  <small className="text-xs leading-relaxed text-[var(--sk-muted)]">
                    Masukkan nomor, tempat dan estimasi waktu syuting.
                  </small>
                </button>
                <button
                  type="button"
                  aria-description="Tinjau naskah PDF, FDX, Fountain atau TXT, atau tempel teks untuk memilih adegan."
                  aria-label="Impor naskah"
                  onClick={() => open('Impor naskah')}
                  disabled={busy}
                  className="tactile-control group flex min-h-[120px] flex-col items-start gap-2 rounded-xl p-4 text-left"
                >
                  <span className="inline-grid size-10 place-items-center rounded-lg border border-[var(--sk-divider)] bg-[var(--sk-well)] text-[var(--sk-ink)]">
                    <FileArrowUp size={20} weight="duotone" aria-hidden="true" />
                  </span>
                  <strong className="flex w-full items-center justify-between text-[15px] font-bold text-[var(--sk-ink)] group-hover:text-[var(--sk-accent-bot)]">
                    Impor naskah
                    <ArrowRight size={16} aria-hidden="true" />
                  </strong>
                  <small className="text-xs leading-relaxed text-[var(--sk-muted)]">
                    Buka PDF, FDX, Fountain, atau TXT. Kamu juga bisa menempelkan teks.
                  </small>
                </button>
              </div>
            </div>
          </section>
          <div className="hs-home-tip tactile-well flex flex-wrap items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium text-[var(--sk-muted)] sm:text-[13px]">
            <CheckCircle
              size={18}
              weight="fill"
              className="shrink-0 text-[var(--sk-success)]"
              aria-hidden="true"
            />
            <span>Proyek tersimpan di perangkat ini.</span>
            <button
              type="button"
              aria-description="Baca urutan kerja dari pengisian naskah sampai ekspor dan pencadangan."
              className="hf-setup-help tactile-control ml-auto inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
              onClick={() => show(true)}
            >
              Alur kerja lengkap
            </button>
            <ControlHelp context="Isi naskah" />
          </div>
        </div>
      </main>
    );

  const latest = read('recent-project') || read('last-web') || read('last');
  const local = [...copies].sort((a, b) => Number(b.key === latest) - Number(a.key === latest));

  return (
    <main className="hs-home min-h-[100dvh] w-full overflow-x-clip bg-[#f5f5f7]">
      <header className="safe-top sticky top-0 z-20 bg-[#15151a] text-white">
        <div className="hs-home-bar mx-auto flex min-h-[64px] max-w-[1120px] flex-wrap items-center gap-2.5 px-4 py-2 sm:h-[72px] sm:gap-3.5 sm:px-6">
          <div className="hs-sign mr-auto flex items-center gap-2.5 text-[21px] font-bold tracking-[-0.04em] text-white">
            <img src={logo} alt="" className="size-9 rounded-[10px]" />
            HongScript
          </div>
          {agent}
          <ControlHelp context="Beranda" />
          {accountControl ?? (
            <span className="hs-local hidden items-center gap-2 text-[13px] font-medium text-[#d2d2d6] sm:inline-flex">
              <FloppyDisk size={17} aria-hidden="true" /> Penyimpanan lokal
            </span>
          )}
        </div>
      </header>
      {book}
      <div className="hs-desk mx-auto grid max-w-[1160px] gap-6 px-4 py-6 sm:gap-7 sm:px-6 sm:py-10">
        {signOutError && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--sk-danger-edge)] bg-[var(--sk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--sk-danger)]"
          >
            {signOutError}
          </p>
        )}
        <section
          className="hs-cover relative isolate grid grid-cols-1 items-center overflow-hidden rounded-[22px] border border-[#2a2c36] shadow-[0_14px_34px_rgba(18,20,30,0.16)] lg:grid-cols-[54%_46%]"
          style={coverBgStyle}
        >
          <img
            src={ribbonUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 -z-10 h-[120%] w-[85%] object-contain object-right-bottom opacity-85 select-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'linear-gradient(90deg, #18181e 3%, rgba(24,24,30,0.88) 40%, transparent 74%)',
            }}
          />
          <div className="hs-cover-body relative z-10 min-w-0 p-6 sm:p-10 lg:py-12 lg:pr-2 lg:pl-12">
            <div className="hs-kicker inline-flex items-center gap-2.5 text-[11px] font-bold tracking-[0.13em] text-[#e2e2e9] uppercase">
              <i className="block h-[3px] w-6 rounded-full bg-[#ec2c46]" />
              Penjadwalan produksi
            </div>
            <h1 className="mt-4 mb-3.5 text-[38px] leading-[1.05] font-bold tracking-[-0.045em] text-white sm:text-[52px] lg:text-[60px]">
              Jadwal syuting<span className="text-[#fa344c]">.</span>
            </h1>
            <p className="max-w-[410px] text-[15px] leading-relaxed text-[#cfd1da] sm:text-base">
              Kelola breakdown, papan jadwal, kalender, dan laporan produksi.
            </p>
            <div className="hs-home-actions mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                aria-description="Buat jadwal kosong. Siapkan judul dan zona waktu lokasi syuting."
                className="hs-hot tactile-primary inline-flex min-h-12 items-center gap-2 rounded-[11px] px-5 text-[15px] font-semibold text-white"
                onClick={() => open('Proyek baru')}
                disabled={busy}
              >
                <Plus size={18} weight="bold" aria-hidden="true" />
                Buat proyek
              </button>
              <button
                type="button"
                aria-description="Lanjutkan proyek di perangkat ini, pulihkan berkas cadangan atau buka contoh serial."
                className="inline-flex min-h-12 items-center gap-2 rounded-[11px] border border-white/30 bg-white/8 px-5 text-[15px] font-semibold text-white transition hover:bg-white/15 active:translate-y-px disabled:opacity-50"
                onClick={library}
                disabled={busy}
              >
                <FolderOpen size={18} aria-hidden="true" />
                Buka proyek
              </button>
            </div>
            <button
              type="button"
              aria-description="Cari nama fitur atau telusuri setiap tahap, dari proyek baru sampai laporan kru."
              className="hs-route mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-[13.5px] font-semibold text-[#e2e4ec] transition hover:bg-white/10 hover:text-white"
              onClick={() => show(true)}
            >
              <CursorClick size={17} weight="duotone" className="text-[#ff576e]" aria-hidden="true" />
              <span>Alur kerja lengkap</span>
              <CaretRight size={14} aria-hidden="true" />
            </button>
          </div>
          <SampleBoard />
        </section>

        <nav className="hc-route tactile-surface overflow-hidden rounded-2xl" aria-label="Urutan kerja kru">
          <div className="flex items-center justify-between border-b border-[var(--sk-divider)] px-5 py-3.5">
            <h2 className="text-sm font-bold tracking-[-0.015em] text-[var(--sk-ink)] sm:text-[15px]">
              Urutan kerja kru
            </h2>
            <span className="text-xs font-medium text-[var(--sk-muted)]">6 tahap produksi</span>
          </div>
          <ol className="grid list-none grid-cols-2 divide-y divide-[var(--sk-divider)]/70 p-0 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
            {workspaceTabs.map((name, idx) => {
              const Icon = screens[name].Icon;
              const screen = screens[name];
              return (
                <li key={name} className="min-w-0">
                  <button
                    type="button"
                    aria-label={name}
                    aria-description={'Baca cara memakai ' + name + '. ' + screen.purpose}
                    onClick={() => {
                      setTopic({ chapter: screen.chapter, step: 0 });
                      show(true);
                    }}
                    className="group flex h-full min-h-[76px] w-full flex-col items-start gap-2 bg-transparent px-4 py-3.5 text-left transition hover:bg-[var(--sk-accent-tint)]/75 focus-visible:bg-[var(--sk-accent-tint)]/75"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="inline-grid size-8 place-items-center rounded-lg border border-[var(--sk-divider)] bg-[linear-gradient(180deg,#ffffff_0%,#f3f4f8_100%)] text-[var(--sk-accent-bot)] shadow-xs group-hover:border-[var(--sk-accent-edge)]">
                        <Icon size={18} weight="duotone" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[var(--sk-muted)]">
                        0{idx + 1}
                      </span>
                    </div>
                    <span className="min-w-0">
                      <b className="block truncate text-[13.5px] font-bold text-[var(--sk-ink)] group-hover:text-[var(--sk-accent-bot)]">
                        {name}
                      </b>
                      <small className="mt-0.5 block text-xs leading-snug text-[var(--sk-muted)]">
                        {screen.title}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <section className="hs-library tactile-surface overflow-hidden rounded-2xl">
          <div className="hs-titlebar flex items-center justify-between gap-3 border-b border-[var(--sk-divider)] px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-[-0.015em] text-[var(--sk-ink)] sm:text-[15px]">
              Proyek di perangkat ini
              {!!local.length && (
                <small className="rounded-md border border-[var(--sk-divider)] bg-[var(--sk-well)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--sk-muted)]">
                  {local.length}
                </small>
              )}
            </h2>
            {local.length > 4 && (
              <button
                type="button"
                aria-description="Lihat dan cari semua salinan yang tersimpan di perangkat ini."
                onClick={library}
                className="tactile-control inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
              >
                Lihat semua
                <CaretRight size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          {local.length ? (
            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5">
              {local.slice(0, 4).map((x, i) => (
                <button
                  type="button"
                  aria-description="Lanjutkan pekerjaan dari salinan ini. Periksa kode di bawah judul jika namanya sama."
                  data-help-group="Proyek tersimpan"
                  className="hs-file tactile-control group flex min-h-[68px] w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left"
                  key={x.key}
                  onClick={() => start(x.key)}
                  disabled={busy}
                >
                  <span className="hs-file-icon inline-grid size-10 shrink-0 place-items-center rounded-lg border border-[var(--sk-accent-edge)] bg-[var(--sk-accent-tint)] text-[var(--sk-accent-bot)]">
                    <FilmSlate size={20} weight="duotone" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-bold text-[var(--sk-ink)] group-hover:text-[var(--sk-accent-bot)]">
                      {x.name}
                    </b>
                    <small className="mt-0.5 block truncate text-xs text-[var(--sk-muted)]">
                      {x.draft
                        ? 'Ada draf pemulihan'
                        : i === 0 && x.key === latest
                          ? 'Terakhir dibuka'
                          : 'Salinan lokal'}{' '}
                      · <span className="font-mono">{x.key.slice(0, 6)}</span>
                    </small>
                  </span>
                  <ArrowUpRight
                    size={18}
                    className="shrink-0 text-[var(--sk-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--sk-accent-bot)]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="hs-empty-files flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
              <div className="hs-empty-mark tactile-well inline-grid size-12 place-items-center rounded-xl text-[var(--sk-muted)]">
                <FolderOpen size={24} weight="duotone" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-[var(--sk-ink)]">Belum ada proyek lokal</h3>
              <p className="text-xs text-[var(--sk-muted)]">
                Buat proyek baru atau pilih Buka proyek.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export function GoogleGate({
  checking,
  login,
  retry,
  failed,
}: {
  checking: boolean;
  login?: () => Promise<void>;
  retry: () => Promise<void>;
  failed: boolean;
}) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setOpening(true);
    setError('');
    try {
      if (login) await login();
      else await retry();
    } catch {
      setError('Gagal membuka Google. Coba lagi.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <main className="hs-home hs-welcome tactile-chassis safe-top safe-bottom grid min-h-[100dvh] place-items-center px-4 py-6 sm:px-6">
      <section
        className="hs-cover relative isolate grid w-full max-w-[1040px] grid-cols-1 items-center overflow-hidden rounded-[24px] border border-[#2a2c36] shadow-[0_20px_50px_rgba(16,18,28,0.22)] lg:grid-cols-[54%_46%]"
        style={coverBgStyle}
      >
        <img
          src={ribbonUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 -z-10 h-[120%] w-[85%] object-contain object-right-bottom opacity-85 select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              'linear-gradient(90deg, #18181e 3%, rgba(24,24,30,0.88) 40%, transparent 74%)',
          }}
        />
        <div className="hs-cover-body relative z-10 min-w-0 p-6 sm:p-10 lg:py-14 lg:pr-2 lg:pl-12">
          <div className="hs-sign mb-8 flex items-center gap-2.5 text-[15px] font-bold tracking-[-0.02em] text-white">
            <img src={logo} alt="" className="size-7 rounded-lg" />
            HongScript
          </div>
          <h1 className="mb-3.5 text-[34px] leading-[1.06] font-bold tracking-[-0.045em] text-white sm:text-[48px] lg:text-[54px]">
            Ruang produksi<span className="text-[#fa344c]">.</span>
          </h1>
          <p className="max-w-[410px] text-[15px] leading-relaxed text-[#cfd1da] sm:text-base">
            Masuk untuk membuka proyek, menyusun jadwal syuting dan mengobrol dengan Tanya
            HongFilms.
          </p>
          {checking ? (
            <p role="status" className="mt-7 text-sm font-medium text-[#cfd1da]">
              Memeriksa akun…
            </p>
          ) : (
            <>
              <div className="hs-home-actions mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="hs-hot tactile-primary inline-flex min-h-12 items-center gap-2.5 rounded-[11px] px-5 text-[15px] font-semibold text-white"
                  disabled={opening}
                  aria-description="Masuk dengan Google untuk mengakses proyek dan asisten HongFilms."
                  onClick={start}
                >
                  {login && <GoogleLogo size={18} weight="bold" aria-hidden="true" />}
                  {opening ? 'Tunggu sebentar…' : login ? 'Masuk dengan Google' : 'Coba lagi'}
                </button>
              </div>
              <small
                role="status"
                className="mt-4 block max-w-[430px] text-xs leading-relaxed text-[#b7bac7]"
              >
                {error ||
                  (!login
                    ? 'Koneksi ke layanan akun belum tersedia.'
                    : failed
                      ? 'Login dibatalkan atau gagal. Silakan coba lagi.'
                      : 'Proyek baru, termasuk catatan dan foto, serta riwayat chat otomatis tersimpan di akun. AI hanya memproses pesan yang kamu kirim.')}
              </small>
            </>
          )}
        </div>
        <SampleBoard />
      </section>
    </main>
  );
}
