import { useState, type RefObject } from 'react';
import {
  CaretRight,
  Clock,
  FileArrowUp,
  FilmSlate,
  Hash,
  ListChecks,
  Plus,
  X,
} from '@phosphor-icons/react';
import { type Scene, dayKey, label, sceneCode } from '../../lib/data';
import { name, sheets } from '../../domain/model';
import { SceneInspector, type SceneInspectorProps } from './SceneInspector';

export type BreakdownViewProps = Omit<SceneInspectorProps, 'scene' | 'onBoard'> & {
  s: Scene;
  query: string;
  search: (q: string) => void;
  matchesInScript: Scene[];
  selectionRef: RefObject<HTMLDivElement | null>;
};

export function BreakdownView({
  s,
  query,
  search,
  matchesInScript: candidates,
  selectionRef,
  choose,
  open,
  dialog,
  ...inspectorProps
}: BreakdownViewProps) {
  const [filter, setFilter] = useState('');
  const script = sheets(inspectorProps.p);
  const episodes = new Map<string, string>();
  for (const row of script) {
    const episode = name(inspectorProps.p, row.sequence);
    if (episode && !episodes.has(episode)) episodes.set(episode, row.id);
  }
  const activeEpisode = filter === s.ep ? filter : '';
  const matchesInScript = activeEpisode
    ? candidates.filter((r) => r.ep === activeEpisode)
    : candidates;
  return (
    <div className="hp-breakdown">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <FilmSlate /> Daftar adegan <small>{matchesInScript.length}</small>
        </h2>
        {episodes.size > 1 && (
          <select
            aria-label="Filter episode"
            data-example="Episode 8"
            aria-description="Tampilkan satu episode atau seluruh naskah tanpa mengubah urutan adegan."
            value={activeEpisode}
            onChange={(event) => {
              const episode = event.target.value;
              setFilter(episode);
              search('');
              const first = episodes.get(episode);
              if (first) choose(first);
            }}
          >
            <option value="">Semua episode</option>
            {[...episodes.keys()].map((ep) => (
              <option key={ep} value={ep}>
                {ep}
              </option>
            ))}
          </select>
        )}
        <div className="hs-line">
          <input
            data-example="8.17A atau Nara"
            aria-description="Cari nomor adegan, pemain atau tempat di seluruh naskah."
            type="search"
            aria-label="Cari di naskah"
            placeholder="Cari di naskah"
            value={query}
            onChange={(e) => {
              if (/^\d+\./.test(e.target.value)) setFilter('');
              search(e.target.value);
            }}
          />
          <button
            aria-description="Masukkan satu adegan baru dan tentukan posisinya dalam naskah."
            aria-label="Tambah adegan"
            className="primary"
            onClick={() => open('Tambah scene')}
          >
            <Plus />
          </button>
        </div>
        <div className="hs-scene-select">
          {matchesInScript.length ? (
            <select
              data-example="Adegan 12A"
              aria-description="Buka rincian adegan pilihan. Ubah pencarian untuk memperluas daftar."
              aria-label="Pilih adegan"
              value={matchesInScript.some((r) => r.id === s.id) ? s.id : ''}
              onChange={(e) => choose(e.target.value)}
            >
              <option disabled value="">
                Pilih dari {matchesInScript.length} adegan
              </option>
              {matchesInScript.map((r) => (
                <option key={r.id} value={r.id}>
                  {sceneCode(r)} · {label(r)} · {dayKey(r)}
                </option>
              ))}
            </select>
          ) : (
            <button
              aria-description="Hapus kata pencarian dan tampilkan daftar adegan lagi."
              className="lined"
              onClick={() => search('')}
            >
              <X />
              Tidak ada hasil · Hapus pencarian
            </button>
          )}
        </div>
        <div className="hs-list" ref={selectionRef}>
          {query && !matchesInScript.length && (
            <button
              aria-description="Hapus kata pencarian dan tampilkan daftar adegan lagi."
              className="hs-reset"
              onClick={() => search('')}
            >
              <X />
              Tidak ada hasil · Reset pencarian
            </button>
          )}
          {matchesInScript.map((r) => (
            <button
              aria-description="Baca rincian dan periksa kebutuhan adegan yang dipilih."
              data-help-group="Daftar adegan"
              title={label(r)}
              aria-pressed={r.id === s.id}
              key={r.id}
              onClick={() => choose(r.id)}
            >
              <b>{sceneCode(r)}</b>
              <span>
                {label(r)}
                <small>
                  {r.ep && r.ep + ' · '}
                  {dayKey(r)}
                </small>
              </span>
            </button>
          ))}
        </div>
        <button
          aria-description="Masukkan beberapa adegan dari berkas atau teks."
          className="lined hc-import"
          onClick={() => dialog('Impor naskah')}
        >
          <FileArrowUp />
          Impor naskah
        </button>
      </div>
      <SceneInspector
        {...inspectorProps}
        episodeFilter={activeEpisode}
        scene={s}
        choose={choose}
        open={open}
        dialog={dialog}
      />
      <div className="hs-side">
        <div className="hs-pane-title hs-needs-title">
          <small>Adegan {sceneCode(s)}</small>
          <h2>Kebutuhan produksi</h2>
        </div>
        <p>Gunakan nama elemen yang sama agar jumlahnya akurat.</p>
        <div className="hs-line wrap">
          <button
            aria-description="Pilih atau buat kebutuhan untuk adegan ini. Cari nama yang sudah ada lebih dahulu."
            className="primary"
            onClick={() => open('Element Manager')}
          >
            <Plus />
            Tambah elemen
          </button>
          <button
            aria-description="Tentukan jumlah orang atau barang yang dihitung per hari syuting."
            className="lined"
            onClick={() => dialog('Jumlah harian')}
          >
            <Hash /> Jumlah & hitung harian
          </button>
        </div>
        <div className="hs-groups">
          {!s.groups.length && (
            <p className="hs-hint">
              Pilih Tambah elemen untuk mencatat pemain atau properti pertama.
            </p>
          )}
          {s.groups.map((g) => (
            <section key={g.label}>
              <h3>
                {g.label} <small>{g.items.length}</small>
              </h3>
              <ul>
                {g.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="hs-secondary-links">
          <button
            aria-description="Rinci pemakai, divisi, kondisi, jumlah dan durasi tiap kebutuhan."
            onClick={() => open('Pemakaian elemen')}
          >
            <ListChecks />
            Detail pemakaian elemen
            <CaretRight />
          </button>
          <button
            aria-description="Catat durasi layar serta waktu terbit dan terbenam matahari."
            onClick={() => dialog('Informasi tambahan')}
          >
            <Clock />
            Info layar & cahaya
            <CaretRight />
          </button>
        </div>
      </div>
    </div>
  );
}
