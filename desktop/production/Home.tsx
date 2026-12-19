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
  X,
  PencilLine,
} from '@phosphor-icons/react';
import logo from '../../assets/app-icon.png';
import { read, type Copy, type View } from '../data';

type HomeProps = {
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

export function Home({ project, copies, busy, open, practice, library, start, leave }: HomeProps) {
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
          <span className="hs-local">
            <FloppyDisk /> Penyimpanan lokal
          </span>
        </div>
      </header>
      <div className="hs-desk">
        <section className="hs-cover">
          <div className="hs-cover-body">
            <div className="hs-kicker">
              <i />
              {project ? 'Proyek baru' : 'Penjadwalan produksi'}
            </div>
            <h1>
              {project ? (
                project.name
              ) : (
                <>
                  Jadwal syuting<span>.</span>
                </>
              )}
            </h1>
            <p>
              {project
                ? 'Mulai dengan satu adegan atau impor judul adegan dari naskah.'
                : 'Susun adegan, atur hari kerja, dan periksa jadwal pemain dalam satu proyek.'}
            </p>
            <div className="hs-home-actions">
              {project ? (
                <>
                  <button className="hs-hot" onClick={() => open('Tambah scene')}>
                    <PencilLine />
                    Ketik adegan
                  </button>
                  <button onClick={() => open('Impor naskah')}>
                    <FileArrowUp />
                    Impor naskah
                  </button>
                </>
              ) : (
                <>
                  <button className="hs-hot" onClick={() => open('Proyek baru')} disabled={busy}>
                    <Plus weight="bold" />
                    Buat proyek
                  </button>
                  <button onClick={library} disabled={busy}>
                    <FolderOpen />
                    Buka proyek
                  </button>
                </>
              )}
            </div>
          </div>
          <SampleBoard />
        </section>
        {project ? (
          <section className="hs-next">
            <div>
              <div className="hs-kicker">Langkah berikutnya</div>
              <h2>Masukkan adegan pertama</h2>
              <p>
                Pilih <b>Ketik adegan</b> untuk mengisi nomor dan set. Kalau sudah ada naskah, pilih{' '}
                <b>Impor naskah</b> lalu periksa hasilnya sebelum menyusun papan.
              </p>
            </div>
            <button onClick={leave}>
              <X />
              Simpan dan tutup
            </button>
          </section>
        ) : (
          <div className="hs-home-floor">
            <section className="hs-library">
              <div className="hs-titlebar">
                <h2>Proyek di perangkat ini</h2>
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
                <CursorClick weight="fill" /> Panduan interaktif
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
        )}
        <div className="hs-home-tip">
          <CheckCircle weight="fill" />
          Proyek tersimpan di perangkat ini. Unduh cadangan sebelum berpindah perangkat.
        </div>
      </div>
    </main>
  );
}
