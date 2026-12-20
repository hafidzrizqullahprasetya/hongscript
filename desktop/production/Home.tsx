import { useState } from 'react';
import { HongAgent } from './AgentPanel';
import { WorkflowReader } from './WorkflowReader';
import { Modal } from './Modal';
import type { Fill } from './hongAgent';
import {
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
import { walk } from './Guide';
import logo from '../../assets/app-icon.png';
import { read, type Copy, type View } from '../data';

type HomeProps = {
  prepare: (fill: Fill) => void;
  project?: View;
  copies: Copy[];
  busy: boolean;
  open: (name: string) => void;
  practice: () => void;
  library: () => void;
  start: (key: string) => void;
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
          <FilmSlate weight="fill" /> Kunci Terakhir <small>DRAF 01</small>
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
  project,
  copies,
  busy,
  open,
  practice,
  library,
  start,
  leave,
  prepare,
}: HomeProps) {
  const [steps, show] = useState(false);
  const [topic, setTopic] = useState<{ chapter: number; step: number }>();
  const dismiss = () => {
    show(false);
    setTopic(undefined);
  };
  const agent = (
    <HongAgent
      p={project?.source}
      busy={busy}
      run={(action) => {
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
            <button className="hs-back" onClick={leave} disabled={busy}>
              <ArrowLeft />
              Simpan dan tutup
            </button>
          </div>
        </header>
        {book}
        <div className="hs-setup-inner">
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
            </div>
            <div className="hs-source-body">
              <h2>Masukkan adegan pertama</h2>
              <p>
                Pilih Ketik adegan untuk mulai dari nol, atau impor naskah yang sudah ada. Setelah
                ini ikuti petunjuk di papan sampai PDF siap.
              </p>
              <div className="hs-source-actions">
                <button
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
            <button className="hf-setup-help" onClick={() => show(true)}>
              Alur kerja lengkap
            </button>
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
          <span className="hs-local">
            <FloppyDisk /> Penyimpanan lokal
          </span>
        </div>
      </header>
      {book}
      <div className="hs-desk">
        <section className="hs-cover">
          <div className="hs-cover-body">
            <div className="hs-kicker">
              <i />
              Penjadwalan produksi
            </div>
            <h1>
              Jadwal syuting<span>.</span>
            </h1>
            <p>Mulai dari adegan pertama, atur hari syuting, lalu unduh jadwal kru dalam PDF.</p>
            <div className="hs-home-actions">
              <button className="hs-hot" onClick={() => open('Proyek baru')} disabled={busy}>
                <Plus weight="bold" />
                Buat proyek
              </button>
              <button onClick={library} disabled={busy}>
                <FolderOpen />
                Buka proyek
              </button>
            </div>
            <button className="hs-route" onClick={() => show(true)}>
              <CursorClick weight="duotone" /> Alur kerja lengkap <CaretRight />
            </button>
          </div>
          <SampleBoard />
        </section>
        <div className="hs-home-floor">
          <section className="hs-library">
            <div className="hs-titlebar">
              <h2>Proyek di perangkat ini{!!local.length && <small>{local.length}</small>}</h2>
              {!!local.length && (
                <button onClick={library}>
                  Lihat semua
                  <CaretRight />
                </button>
              )}
            </div>
            {local.length ? (
              local.slice(0, 4).map((x, i) => (
                <button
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
                <p>Proyek yang kamu buat akan muncul di sini.</p>
                <button onClick={library} disabled={busy}>
                  <FileArrowUp /> Buka cadangan
                </button>
              </div>
            )}
          </section>
          <section className="hs-training">
            <div className="hs-kicker">
              <CursorClick weight="fill" /> Panduan interaktif · {walk.length} langkah
            </div>
            <h2>Latihan Kunci Terakhir</h2>
            <p>
              Bima berhalangan hari Senin. Ikuti petunjuk di layar untuk memindahkan adegan tanpa
              mengubah proyekmu.
            </p>
            <div className="hs-lesson-goals">
              {['Temukan bentrok', 'Pindahkan adegan', 'Ekspor laporan'].map((x, i) => (
                <span key={x}>
                  <i>{i + 1}</i>
                  {x}
                </span>
              ))}
            </div>
            <button className="hs-start" onClick={practice} disabled={busy}>
              Mulai panduan <ArrowRight weight="bold" />
            </button>
          </section>
        </div>
        <div className="hs-home-tip">
          <CheckCircle weight="fill" />
          Proyek tersimpan di perangkat ini. Unduh cadangan sebelum berpindah perangkat.
        </div>
      </div>
    </main>
  );
}
