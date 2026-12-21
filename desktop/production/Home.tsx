import {useAddress,useRouteState} from './useAddress';
import type { Action } from './Documents';
import { RecordActions } from './RecordActions';
import { useState } from 'react';
import { ControlHelp, screens, workspaceTabs } from './ControlHelp';
import { HongAgent } from './AgentPanel';
import { WorkflowReader } from './WorkflowReader';
import { Modal } from './Modal';
import type { Fill } from './hongAgent';
import {
  GoogleLogo,
  ArrowRight,
  ArrowUpRight,
  CalendarBlank,
  CaretRight,
  CheckCircle,
  FilmSlate,
  FolderOpen,
  FileArrowUp,
  FloppyDisk,
  Plus,
  Rows,
  CursorClick,
  Check,
  ArrowLeft,
  PencilLine,
} from '@phosphor-icons/react';
import logo from '../../assets/app-icon.png';
import { signIn, signOut as endSession } from './Account';
import { read, remember, type Copy, type View } from '../data';

type HomeProps = {
  signed: boolean;
  google:boolean;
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
    <div className="cover-art" aria-hidden="true">
      <div className="cover-sheet">
        <div className="cover-spine">
          {Array.from({ length: 17 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="cover-tab">
          <FilmSlate weight="fill" /> Papan syuting <small>DRAF 01</small>
        </div>
        <div className="cover-date">
          <CalendarBlank /> Senin, 11 Januari <strong>HARI 01</strong>
        </div>
        {[
          ['03', 'Kedai Ratih', 'Nara membuka toko', 'INT', '2j 00'],
          ['12', 'Kedai Ratih', 'Penyerahan kunci', 'INT', '3j 00'],
        ].map(([n, title, desc, space, time], i) => (
          <div key={n} className={'cover-strip cs-' + i}>
            <b>{n}</b>
            <span>
              {title}
              <small>{desc}</small>
            </span>
            <strong>{space}</strong>
            <span>Siang</span>
            <b>{time}</b>
          </div>
        ))}
        <div className="cover-date">
          <Rows /> 2 adegan <strong>5 jam</strong>
        </div>
      </div>
    </div>
  );
}

export function Home({
  signed, google,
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
  const [steps, show] = useRouteState(r=>r.modal==='Alur kerja HongScript');
  useAddress({modal:'Alur kerja HongScript'},steps);
  const [signOutError, warn] = useState('');
  async function signOut() {
    try {
      await endSession();
    } catch { warn('Tidak bisa keluar. Periksa koneksi dan coba lagi.'); }
  }
  const accountControl=signed ? (
      <button className="hs-route" type="button" aria-description="Keluar dari akun Google di perangkat ini."
        disabled={busy || storageStatus.startsWith('Menyimpan') || storageStatus==='Gagal tersimpan'}
        onClick={signOut}>Keluar</button>
    ) : google ? <button className="hs-route" type="button" aria-description="Masuk ke akun Google untuk membuka proyek dan chat tersimpan."
      onClick={()=>void signIn('google').catch(()=>warn('Gagal membuka Google. Coba lagi.'))}><GoogleLogo/>Masuk dengan Google</button> : null;
  const [topic, setTopic] = useState<{ chapter: number; step: number }>();
  const dismiss = () => {
    show(false);
    setTopic(undefined);
  };
  const agent = (
    <HongAgent
      key={project?.key ?? "home"}
      p={project?.source}
      busy={busy}
      run={(action) => {
        if (action.kind === 'tool' && action.name === 'Proyek lokal') { library(); return; }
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
      <main className="hs-home hs-setup">
        <header>
          <div className="hs-home-bar">
            <div className="hs-sign">
              <img src={logo} alt="" />
              HongScript
            </div>
            {agent}
            <small role="status">{storageStatus}</small>
            {accountControl}
            <button
              aria-description="Kembali ke beranda setelah proyek tersimpan otomatis."
              className="hs-back"
              onClick={leave}
              disabled={busy || storageStatus === 'Menyimpan…'}
            >
              <ArrowLeft />
              Tutup proyek
            </button>
          </div>
        </header>
        {book}
        <div className="hs-setup-inner">
          {signOutError && <p role="alert">{signOutError}</p>}
          <div className="hs-steps" aria-label="Tahap proyek">
            <span>
              <Check weight="bold" />
              Buat proyek
            </span>
            <i />
            <span aria-current="step">
              <b>2</b>Isi naskah
            </span>
            <i />
            <span>
              <b>3</b>Atur jadwal
            </span>
          </div>
          <section className="hs-source">
            <div className="hs-source-title">
              <div className="hs-kicker">
                <FilmSlate weight="fill" />
                Proyek baru
              </div>
              <h1>{project.name}</h1>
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
            <div className="hs-source-body">
              {undo && (
                <button
                  className="lined hs-undo-delete"
                  disabled={busy}
                  onClick={undo}
                  aria-description="Kembalikan adegan beserta catatan, kebutuhan dan posisi di semua papan."
                >
                  Urungkan hapus adegan
                </button>
              )}
              <h2>Masukkan adegan pertama</h2>
              <p>
                Pilih Ketik adegan untuk mulai dari nol, atau impor naskah yang sudah ada. Sesudah
                itu, periksa rincian di Breakdown lalu ikuti petunjuk hingga laporan siap.
              </p>
              <div className="hs-source-actions">
                <button
                  aria-description="Catat satu adegan dari naskah. Mulai dengan nomor, tempat cerita dan durasi syuting."
                  aria-label="Ketik adegan"
                  onClick={() => open('Tambah scene')}
                  disabled={busy}
                >
                  <span>
                    <PencilLine weight="duotone" />
                  </span>
                  <strong>
                    Ketik adegan <ArrowRight />
                  </strong>
                  <small>Masukkan nomor, tempat dan estimasi waktu syuting.</small>
                </button>
                <button
                  aria-description="Tinjau naskah dari FDX, Fountain atau TXT, atau tempel teks untuk memilih adegan."
                  aria-label="Impor naskah"
                  onClick={() => open('Impor naskah')}
                  disabled={busy}
                >
                  <span>
                    <FileArrowUp weight="duotone" />
                  </span>
                  <strong>
                    Impor naskah <ArrowRight />
                  </strong>
                  <small>Buka FDX, Fountain, atau TXT. Kamu juga bisa menempelkan teks.</small>
                </button>
              </div>
            </div>
          </section>
          <div className="hs-home-tip">
            <CheckCircle weight="fill" />
            Proyek tersimpan di perangkat ini.
            <button
              aria-description="Baca urutan kerja dari pengisian naskah sampai ekspor dan pencadangan."
              className="hf-setup-help"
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
    <main className="hs-home">
      <header>
        <div className="hs-home-bar">
          <div className="hs-sign">
            <img src={logo} alt="" />
            HongScript
          </div>
          {agent}
          <ControlHelp context="Beranda" />
          {accountControl ?? <span className="hs-local"><FloppyDisk /> Penyimpanan lokal</span>}
        </div>
      </header>
      {book}
      <div className="hs-desk">
        {signOutError && <p role="alert">{signOutError}</p>}
        <section className="hs-cover">
          <div className="hs-cover-body">
            <div className="hs-kicker">
              <i />
              Penjadwalan produksi
            </div>
            <h1>
              Jadwal syuting<span>.</span>
            </h1>
            <p>
              Buat proyek untuk mengetik atau mengimpor naskah. Untuk melanjutkan jadwal, pilih Buka
              proyek.
            </p>
            <div className="hs-home-actions">
              <button
                aria-description="Buat jadwal kosong. Siapkan judul dan zona waktu lokasi syuting."
                className="hs-hot"
                onClick={() => open('Proyek baru')}
                disabled={busy}
              >
                <Plus weight="bold" />
                Buat proyek
              </button>
              <button
                aria-description="Lanjutkan proyek di perangkat ini, pulihkan berkas cadangan atau buka contoh serial."
                onClick={library}
                disabled={busy}
              >
                <FolderOpen />
                Buka proyek
              </button>
            </div>
            <button
              aria-description="Cari nama fitur atau telusuri setiap tahap, dari proyek baru sampai laporan kru."
              className="hs-route"
              onClick={() => show(true)}
            >
              <CursorClick weight="duotone" /> Alur kerja lengkap <CaretRight />
            </button>
          </div>
          <SampleBoard />
        </section>
        <nav className="hc-route" aria-label="Urutan kerja kru">
          <div>
            <h2>Urutan kerja kru</h2>
            <p>Setelah mengisi naskah, pilih tahap untuk membaca caranya.</p>
          </div>
          <ol>
            {workspaceTabs.map((name) => {
              const Icon = screens[name].Icon;
              const screen = screens[name];
              return (
                <li key={name}>
                  <button
                    type="button"
                    aria-label={name}
                    aria-description={'Baca cara memakai ' + name + '. ' + screen.purpose}
                    onClick={() => {
                      setTopic({ chapter: screen.chapter, step: 0 });
                      show(true);
                    }}
                  >
                    <Icon weight="duotone" />
                    <span>
                      <b>{name}</b>
                      <small>{screen.title}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <section className="hs-library">
          <div className="hs-titlebar">
            <h2>Proyek di perangkat ini{!!local.length && <small>{local.length}</small>}</h2>
            {local.length > 4 && (
              <button
                aria-description="Lihat dan cari semua salinan yang tersimpan di perangkat ini."
                onClick={library}
              >
                Lihat semua
                <CaretRight />
              </button>
            )}
          </div>
          {local.length ? (
            local.slice(0, 4).map((x, i) => (
              <button
                aria-description="Lanjutkan pekerjaan dari salinan ini. Periksa kode di bawah judul jika namanya sama."
                data-help-group="Proyek tersimpan"
                className="hs-file"
                key={x.key}
                onClick={() => start(x.key)}
                disabled={busy}
              >
                <span className="hs-file-icon">
                  <FilmSlate weight="duotone" />
                </span>
                <span>
                  <b>{x.name}</b>
                  <small>
                    {x.draft
                      ? 'Ada draf pemulihan'
                      : i === 0 && x.key === latest
                        ? 'Terakhir dibuka'
                        : 'Salinan lokal'}{' '}
                    · {x.key.slice(0, 6)}
                  </small>
                </span>
                <ArrowUpRight />
              </button>
            ))
          ) : (
            <div className="hs-empty-files">
              <div className="hs-empty-mark">
                <FolderOpen weight="duotone" />
              </div>
              <h3>Belum ada proyek lokal</h3>
              <p>
                Proyek baru akan muncul di sini. Untuk memulihkan berkas, pilih Buka proyek lalu
                Buka cadangan.
              </p>
            </div>
          )}
        </section>
        <div className="hs-home-tip">
          <CheckCircle weight="fill" />
          {signed ? 'Pilih Buka proyek untuk melihat versi yang tersimpan di akun Google.'
            : 'Proyek tersimpan di perangkat ini. Unduh cadangan sebelum berpindah perangkat.'}
        </div>
      </div>
    </main>
  );
}


export function GoogleGate({ checking, login, retry, failed }: {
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
    <main className="hs-home hs-welcome">
      <section className="hs-cover">
        <div className="hs-cover-body">
          <div className="hs-sign"><img src={logo} alt="" />HongScript</div>
          <h1>Ruang produksi<span>.</span></h1>
          <p>Masuk untuk membuka proyek, menyusun jadwal syuting dan mengobrol dengan Tanya HongFilms.</p>
          {checking ? <p role="status">Memeriksa akun…</p> : (
            <>
              <div className="hs-home-actions">
                <button type="button" className="hs-hot" disabled={opening}
                  aria-description="Masuk dengan Google untuk mengakses proyek dan asisten HongFilms."
                  onClick={start}>
                  {login && <GoogleLogo weight="bold" />}
                  {opening ? 'Tunggu sebentar…' : login ? 'Masuk dengan Google' : 'Coba lagi'}
                </button>
              </div>
              <small role="status">
                {error || (!login ? 'Koneksi ke layanan akun belum tersedia.'
                  : failed ? 'Login dibatalkan atau gagal. Silakan coba lagi.'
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
