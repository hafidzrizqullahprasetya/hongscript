import {
  ArrowRight,
  CaretLeft,
  CaretRight,
  Copy,
  FilmSlate,
  PencilSimple,
  Plus,
  Scissors,
} from '@phosphor-icons/react';
import { type Scene, duration, dayKey, label, sceneCode } from '../../lib/data';
import { type Doc, members, prod, sheet, sheets } from '../../domain/model';
import { laneOf } from '../../domain/lanes';
import { removeScene } from '../../domain/manage';
import { dot, laneTitle } from '../../domain/schedule';
import { shortDate } from '../../domain/planReports';
import type { Destination } from '../../domain/sceneFlow';
import { RecordActions } from '../workspace/RecordActions';
import {
  type BoardLane,
  type CalendarData,
  type NextActionItem,
  type Page,
  when,
} from '../planner/types';

export type SceneInspectorProps = {
  p: Doc;
  scene: Scene;
  onBoard?: boolean;
  episodeFilter?: string;
  activeIds: Set<string>;
  calendar: CalendarData;
  main: BoardLane;
  reserve: BoardLane;
  showFlow: boolean;
  next: NextActionItem;
  choose: (id: string) => void;
  open: (key: string) => void;
  dialog: (key: string) => void;
  saveChange: (fn: (q: Doc) => void, note?: string) => string | undefined;
  navigate: (tab: Page) => void;
  launchFlow: (target: Destination | 'Tutup hari') => void;
  schedule: () => void;
};

export function SceneInspector({
  p,
  scene,
  onBoard = false,
  episodeFilter,
  activeIds,
  calendar,
  main,
  reserve,
  showFlow,
  next,
  choose,
  open,
  dialog,
  saveChange,
  navigate,
  launchFlow,
  schedule,
}: SceneInspectorProps) {
  const pr = prod(p);
  const sh = sheet(p, scene.id);
  const sequence = onBoard
    ? [...main.strips, ...reserve.strips].flatMap((st) => (st.sheet ? [st.sheet] : []))
    : sheets(p)
        .filter((row) => !episodeFilter || row.sequence === sh.sequence)
        .map((sh) => sh.id);
  const data = pr.sceneInfo?.[scene.id];
  const index = sequence.indexOf(scene.id);
  const group =
    !onBoard || index < 0
      ? []
      : scene.slot
        ? (calendar.list.find((d) => d.day === scene.slot?.day)?.ids ?? [])
        : scene.reserve
          ? calendar.reserve
          : calendar.unscheduled;
  const groupIndex = group.indexOf(scene.id);

  return (
    <div className="hp-detail" key={scene.id}>
      <div className="hp-detail-bar">
        <FilmSlate weight="duotone" aria-hidden="true" />
        <div className="hp-detail-heading">
          <b>Breakdown</b>
          {onBoard && (
            <small className="hp-detail-day">
              {scene.slot
                ? 'Hari ' + scene.slot.day
                : scene.reserve
                  ? 'Cadangan'
                  : index < 0 && laneOf(p, scene.id)
                    ? laneTitle(laneOf(p, scene.id)!)
                    : 'Belum terjadwal'}
            </small>
          )}
        </div>
        <span className="hs-grow" />
        <button
          aria-description={
            onBoard
              ? 'Buka strip sebelumnya di Papan.'
              : 'Buka adegan sebelumnya dalam urutan naskah.'
          }
          aria-label="Adegan sebelumnya"
          disabled={index <= 0}
          onClick={() => choose(sequence[index - 1])}
        >
          <CaretLeft />
        </button>
        <small title={onBoard ? 'Posisi strip dalam kelompok ini' : 'Posisi adegan dalam naskah'}>
          {index < 0
            ? 'Di subpapan lain'
            : onBoard
              ? `Strip ${groupIndex + 1} / ${group.length}`
              : `Naskah ${index + 1} / ${sequence.length}`}
        </small>
        <button
          aria-description={
            onBoard
              ? 'Buka strip berikutnya di Papan.'
              : 'Buka adegan berikutnya dalam urutan naskah.'
          }
          aria-label="Adegan berikutnya"
          disabled={index < 0 || index >= sequence.length - 1}
          onClick={() => choose(sequence[index + 1])}
        >
          <CaretRight />
        </button>
      </div>
      <div className="hp-detail-content">
        <div className="hp-title">
          <small>
            {[scene.ep, scene.ie.toUpperCase(), when(scene)].filter(Boolean).join('   /   ') ||
              dayKey(scene)}
          </small>
          <h2>{label(scene)}</h2>
          <strong>{sceneCode(scene)}</strong>
        </div>
        <div className="hp-metrics">
          <div>
            <small>Halaman</small>
            <b>{scene.pages}</b>
          </div>
          <div>
            <small>Durasi syuting</small>
            <b>{scene.minutes > 0 ? duration(scene.minutes) : 'Belum diisi'}</b>
          </div>
          <div>
            <small>Hari cerita</small>
            <b>{scene.story.replace(/^Hari Cerita /i, '') || '–'}</b>
          </div>
        </div>
        <div className="hp-copy">
          <div className="hs-line">
            <h3>Rincian adegan</h3>
            <div className="hs-grow" />
            <button
              aria-description="Perbarui rincian adegan seperti tempat, sinopsis dan perkiraan waktu syuting."
              data-hint="edit"
              onClick={() => open('Edit scene')}
            >
              <PencilSimple /> Edit
            </button>
          </div>
          <div className="hp-meta">
            <span>Lokasi</span>
            <b>{scene.place || 'Belum ditentukan'}</b>
            <span>Jam syuting</span>
            <b>
              {scene.slot
                ? 'H' +
                  scene.slot.day +
                  ' · ' +
                  shortDate(scene.slot.date) +
                  ' · ' +
                  dot(scene.slot.start) +
                  '–' +
                  dot(scene.slot.end)
                : !activeIds.has(scene.id) && laneOf(p, scene.id)
                  ? 'Lihat ' + laneTitle(laneOf(p, scene.id)!)
                  : dayKey(scene)}
            </b>
            {data?.pages && (
              <>
                <span>Hal. naskah</span>
                <b>{data.pages}</b>
              </>
            )}
          </div>
          <p>{scene.synopsis || 'Tambahkan sinopsis lewat Edit.'}</p>
          {data && (
            <small>
              {[
                data.screen && 'Durasi layar ' + data.screen,
                data.sunrise && 'Terbit ' + data.sunrise,
                data.sunset && 'Terbenam ' + data.sunset,
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          )}
        </div>
        <div className="hp-copy">
          <div className="hs-line">
            <h3>
              Kebutuhan <small>{members(sh).length}</small>
            </h3>
            <div className="hs-grow" />
            <button
              aria-description="Pilih atau buat kebutuhan yang dipakai di adegan aktif, seperti pemain dan properti."
              onClick={() => open('Element Manager')}
            >
              <Plus /> Tambah elemen
            </button>
          </div>
          {scene.groups.map((g) => (
            <div className="hp-need" key={g.label}>
              <span>{g.label}</span>
              <b>{g.items.join(', ')}</b>
            </div>
          ))}
        </div>
        <div className="hs-line wrap">
          <button
            aria-description="Buat salinan dengan nomor baru ketika rincian sebagian besar sama."
            className="lined"
            onClick={() => dialog('Duplikat adegan')}
          >
            <Copy /> Salin
          </button>
          <button
            aria-description="Bagi adegan menjadi tiga bagian. Atur durasi dan pemain masing-masing."
            className="lined"
            onClick={() => open('Pecah scene')}
          >
            <Scissors /> Pecah
          </button>
          <RecordActions
            kind="adegan"
            name={'Adegan ' + scene.no + ' · ' + label(scene)}
            change={saveChange}
            remove={(q) => removeScene(q, scene.id)}
            impact="Sinopsis, catatan, rincian kebutuhan dan strip adegan ini akan dihapus dari seluruh papan, termasuk alternatif. Daftar elemen tetap tersimpan."
          />
        </div>
      </div>
      {!(
        showFlow &&
        next &&
        (next.target === 'Tutup hari' ||
          next.target === 'Pindahkan strip' ||
          next.target === 'Bagi hari otomatis' ||
          next.target === 'Kalender')
      ) && (
        <button
          aria-description={
            scene.slot
              ? 'Buka tanggal syuting adegan ini untuk melihat agenda dan kendala.'
              : 'Pilih posisi atau hari syuting. Jika belum ada hari, buat batas hari pertama.'
          }
          className="hp-call"
          onClick={() => {
            if (scene.slot) navigate('Kalender');
            else if (!activeIds.has(scene.id)) dialog('Subpapan');
            else if (!scene.reserve && !calendar.list.length) {
              if (calendar.unscheduled.length === 1) launchFlow('Tutup hari');
              else schedule();
            } else launchFlow('Pindahkan strip');
          }}
        >
          {scene.slot
            ? 'Lihat kalender · Hari ' + scene.slot.day
            : !activeIds.has(scene.id)
              ? 'Buka subpapan'
              : 'Masukkan ke jadwal'}
          <ArrowRight />
        </button>
      )}
    </div>
  );
}
