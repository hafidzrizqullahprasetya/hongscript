import { ProjectSummarySkeleton } from '../../components/layout/Loading';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/button';
import { ProductionCredits } from '../production/ProductionCredits';
import { Dashboard, DayPicker, PanelTitle } from '../production/Dashboard';
import { days } from '../../domain/schedule';
import { examplePreview, load } from '../../lib/data';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle,
  FileArrowUp,
  FilmSlate,
  FloppyDisk,
  FolderOpen,
  GoogleLogo,
  PencilLine,
  Plus,
} from '@phosphor-icons/react';

import type { Fill } from '../../domain/agent/hongAgent';
import { read, type Copy, type View } from '../../lib/data';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { post, signIn, ProfileMenu, type Account } from '../account/Account';
import { HongAgent } from '../assistant/AgentPanel';
import { WorkflowReader } from '../guide/WorkflowReader';
import type { Action } from '../workspace/Documents';
import { Modal } from '../workspace/Modal';
import { RecordActions } from '../workspace/RecordActions';

type HomeProps = {
  sample: () => void;
  account?: Account;
  provider?: string;
  prepare: (fill: Fill) => void;
  project?: View;
  change: Action;
  undo?: () => void;
  copies: Copy[];
  busy: boolean;
  open: (name: string) => void;
  library: () => void;
  start: (key: string, scene?: string) => void;
  storageStatus: string;
  leave: () => void;
};

export function Home({
  sample,
  account,
  provider,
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
  const [loginError, warn] = useState('');

  const accountControl = account ? (
    <ProfileMenu
      account={account}
      locked={busy || storageStatus.startsWith('Menyimpan') || storageStatus === 'Gagal tersimpan'}
      library={library}
    />
  ) : provider ? (
    <button
      className="hs-route"
      type="button"
      aria-description="Buka akun untuk melihat proyek tersimpan."
      onClick={() =>
        void signIn(provider).catch(() => warn('Layanan akun belum tersedia. Coba lagi.'))
      }
    >
      {provider === 'google' && <GoogleLogo size={16} weight="bold" aria-hidden="true" />}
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
      <AppShell
        home={leave}
        projects={library}
        create={() => open('Proyek baru')}
        guide={() => show(true)}
        assistant={agent}
        header={
          <>
            <span className="hs-grow" />
            <small role="status" className="hidden text-xs sm:inline">
              {storageStatus}
            </small>
            <Button
              aria-description="Kembali ke beranda setelah proyek tersimpan otomatis."
              onClick={leave}
              disabled={busy || storageStatus === 'Menyimpan…'}
            >
              <ArrowLeft /> Tutup proyek
            </Button>
            {accountControl}
          </>
        }
      >
        <main className="hp-space hs-setup">
          <div className="studio-scroll">
            {book}
            <div className="hs-setup-inner mx-auto grid max-w-[820px] gap-5 px-4 py-6 sm:px-6 sm:py-10">
              {loginError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--sk-danger-edge)] bg-[var(--sk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--sk-danger)]"
                >
                  {loginError}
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
                <span className="hidden shrink-0 items-center gap-2 sm:inline-flex">
                  <b className="inline-grid size-5 place-items-center rounded-full bg-[var(--sk-well)] text-[11px] font-bold text-[var(--sk-muted)]">
                    3
                  </b>
                  Breakdown
                </span>
              </div>
              <section className="hs-source tactile-surface overflow-hidden rounded-2xl">
                <div className="hs-source-title flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sk-divider)] bg-[linear-gradient(180deg,#ffffff_0%,#f5f6fa_100%)] px-5 py-4 sm:px-6 sm:py-5">
                  <div className="min-w-0 flex-1">
                    <div className="hs-kicker mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] text-[var(--sk-accent-bot)] uppercase">
                      <FilmSlate size={15} weight="fill" aria-hidden="true" />
                      Proyek baru
                    </div>
                    <h1 className="truncate text-xl font-bold tracking-[-0.025em] text-[var(--sk-ink)] sm:text-2xl">
                      {project.name}
                    </h1>
                  </div>
                  <ProductionCredits p={project.source} change={change} disabled={busy} />
                  <RecordActions
                    compact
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
                      Impor naskah atau ketik satu adegan. Di Breakdown, periksa durasi, pemain dan
                      kebutuhan tiap departemen.
                    </p>
                  </div>
                  <div className="hs-source-actions grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      aria-description="Catat satu adegan dari naskah. Mulai dengan nomor, tempat cerita dan durasi syuting."
                      aria-label="Ketik adegan"
                      onClick={() => open('Tambah scene')}
                      disabled={busy}
                      className="tactile-control flex min-h-[120px] flex-col items-start gap-2 rounded-xl p-4 text-left"
                    >
                      <span className="inline-grid size-10 place-items-center rounded-lg border border-[var(--sk-accent-edge)] bg-[var(--sk-accent-tint)] text-[var(--sk-accent-bot)]">
                        <PencilLine size={20} weight="duotone" aria-hidden="true" />
                      </span>
                      <strong className="flex w-full items-center justify-between text-[15px] font-bold text-[var(--sk-ink)]">
                        Ketik adegan
                        <ArrowRight size={16} aria-hidden="true" />
                      </strong>
                      <small className="text-xs leading-relaxed text-[var(--sk-muted)]">
                        Isi nomor dan tempat. Atur durasi saat breakdown.
                      </small>
                    </button>
                    <button
                      type="button"
                      aria-description="Tinjau naskah PDF, FDX, Fountain atau TXT, atau tempel teks untuk memilih adegan."
                      aria-label="Impor naskah"
                      onClick={() => open('Impor naskah')}
                      disabled={busy}
                      className="tactile-control flex min-h-[120px] flex-col items-start gap-2 rounded-xl p-4 text-left"
                    >
                      <span className="inline-grid size-10 place-items-center rounded-lg border border-[var(--sk-divider)] bg-[var(--sk-well)] text-[var(--sk-ink)]">
                        <FileArrowUp size={20} weight="duotone" aria-hidden="true" />
                      </span>
                      <strong className="flex w-full items-center justify-between text-[15px] font-bold text-[var(--sk-ink)]">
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
                  aria-description="Baca urutan kerja dari pengisian naskah sampai penetapan call sheet."
                  className="hf-setup-help tactile-control ml-auto inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
                  onClick={() => show(true)}
                >
                  Alur kerja lengkap
                </button>
              </div>
            </div>
          </div>
        </main>
      </AppShell>
    );

  return (
    <AppShell
      home={() => document.querySelector('.studio-scroll')?.scrollTo({ top: 0 })}
      projects={library}
      create={() => open('Proyek baru')}
      assistant={agent}
      guide={() => show(true)}
      header={
        <>
          <span className="hs-grow" />
          {accountControl ?? (
            <span className="local-label">
              <FloppyDisk />
              Penyimpanan lokal
            </span>
          )}
        </>
      }
    >
      {book}
      <main className="hp-space">
        <div className="studio-scroll">
          {loginError && <p role="alert">{loginError}</p>}
          <div className="studio-heading">
            <div>
              <h1>Ruang produksi</h1>
              <p>{localCount(copies.length)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={library}
                aria-description="Pilih proyek tersimpan atau impor cadangan JSON."
              >
                <FolderOpen />
                Buka proyek
              </Button>
              <Button
                variant="primary"
                onClick={() => open('Proyek baru')}
                aria-description="Buat film atau serial baru."
              >
                <Plus />
                Buat proyek
              </Button>
            </div>
          </div>
          {account?.collaboration && <TeamInbox/>}
          <ProjectOverview
            copies={copies}
            start={start}
            sample={sample}
            busy={busy}
            library={library}
          />
        </div>
      </main>
    </AppShell>
  );
}

function localCount(n: number) {
  return n
    ? n + ' proyek di perangkat ini'
    : 'Belum ada proyek lokal. Jelajahi jadwal contoh atau buat proyek pertama.';
}

function ProjectOverview({
  copies,
  start,
  sample,
  busy,
  library,
}: Pick<HomeProps, 'copies' | 'start' | 'sample' | 'busy' | 'library'>) {
  const latest = read('recent-project') || read('last-web') || read('last');
  const local = [...copies].sort((a, b) => Number(b.key === latest) - Number(a.key === latest));
  const key = local[0]?.key;
  const demo = useMemo(() => (key ? undefined : examplePreview()), [key]);
  const [preview, setPreview] = useState<View>();
  const [failed, fail] = useState(false);
  const [date, selectDate] = useState('');
  useEffect(() => {
    let cancelled = false;
    fail(false);
    if (key)
      void load(key, undefined, true)
        .then((view) => {
          if (!cancelled) setPreview(view);
        })
        .catch(() => {
          if (!cancelled) fail(true);
        });
    return () => {
      cancelled = true;
    };
  }, [key]);
  const view = key ? (preview?.key === key ? preview : undefined) : demo;
  const list = view ? days(view.source).list : [];
  const selected = list.find((d) => d.date === date) ?? list[0];
  const libraryPanel = (
    <section className="dash-panel dash-library">
      <PanelTitle title="Proyek saya" action="Semua" onClick={library} />
      {local.slice(0, 4).map((x) => (
        <button
          key={x.key}
          disabled={busy}
          aria-description="Buka proyek ini di editor."
          onClick={() => start(x.key)}
        >
          <FilmSlate />
          <span>
            <b>{x.name}</b>
            <small>
              {x.draft ? 'Ada draf pemulihan' : x.key === latest ? 'Terakhir dibuka' : 'Lokal'} ·{' '}
              {x.key.slice(0, 6)}
            </small>
          </span>
          <ArrowUpRight />
        </button>
      ))}
      {!key && <p className="dash-empty">Proyek yang kamu buat akan muncul di sini.</p>}
      {key && (
        <button
          disabled={busy}
          aria-description="Buat salinan contoh yang bisa diedit di perangkat ini."
          onClick={sample}
        >
          <FilmSlate />
          <span>Buka proyek contoh</span>
          <ArrowUpRight />
        </button>
      )}
    </section>
  );
  if (!view && !failed) return <ProjectSummarySkeleton />;
  return (
    <>
      <div className="overview-title">
        <div className="min-w-0">
          <h2>{view?.name || local[0]?.name}</h2>
          <span>{key ? 'Terakhir dibuka' : 'Pratinjau contoh'}</span>
        </div>
        {selected && <DayPicker list={list} day={selected} choose={(d) => selectDate(d.date)} />}
        {!key && (
          <Button
            onClick={sample}
            disabled={busy}
            aria-description="Buat salinan contoh yang bisa diedit di perangkat ini."
          >
            Buka proyek contoh <ArrowRight />
          </Button>
        )}
        {key && (
          <Button
            aria-description="Lanjutkan pekerjaan di proyek terakhir."
            disabled={busy}
            onClick={() => start(key, selected?.ids[0])}
          >
            Lanjutkan <ArrowRight />
          </Button>
        )}
      </div>
      {view?.scenes.length ? (
        <Dashboard v={view} selected={selected?.date ?? ''} choose={(d) => selectDate(d.date)}>
          {libraryPanel}
        </Dashboard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {libraryPanel}
          <div className="dash-panel">
            <h2>{failed ? 'Pratinjau tidak tersedia' : 'Siapkan naskah'}</h2>
            <p className="dash-empty">
              {failed
                ? 'Buka daftar proyek untuk memeriksa salinan yang tersimpan.'
                : 'Pilih Lanjutkan untuk mengimpor naskah atau mengetik adegan pertama.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

function TeamInbox(){
  const [rows,set]=useState<{id:string;label:string;division:string;state:string}[]>([]);
  useEffect(()=>{
    let live=true;
    const refresh=()=>void post('team',{action:'inbox'}).then(({rows})=>{if(live)set(rows??[])}).catch(()=>{if(live)set([])});
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{live=false;window.removeEventListener('focus',refresh)};
  },[]);
  if(!rows.length)return null;
  return <section className="dash-panel mb-4">
    <h2 className="font-semibold mb-2">Proyek tim</h2>
    {rows.map(row=><a key={row.id} href={'/akses/'+row.id} className="flex flex-wrap justify-between gap-2 border-t py-3 text-sm">
      <b>{row.label}</b><span>{row.division} · {row.state==='pending'?'Lihat undangan':row.state==='waiting'?'Menunggu persetujuan':'Buka tugas'}</span>
    </a>)}
  </section>;
}
