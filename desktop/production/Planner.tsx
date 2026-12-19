import { useState, useEffect, useRef, type CSSProperties } from 'react';
import {
  Rows,
  FilmSlate,
  CalendarBlank,
  UsersThree,
  Stack,
  Files,
  FloppyDisk,
  ArrowCounterClockwise,
  ArrowClockwise,
  CaretDown,
  CaretRight,
  CaretLeft,
  ArrowsDownUp,
  MagnifyingGlass,
  Plus,
  DotsThree,
  BookOpen,
  Flag,
  Scissors,
  Columns,
  Warning,
  CalendarPlus,
  FolderOpen,
  SlidersHorizontal,
  PencilSimple,
  X,
  CheckCircle,
  ArrowRight,
  ArrowSquareOut,
  DotsSixVertical,
  Copy,
  Minus,
  FileArrowUp,
  Archive,
} from '@phosphor-icons/react';
import logo from '../../assets/app-icon.png';
import {
  type View,
  type Scene,
  read,
  remember,
  label,
  dayKey,
  matches,
  duration,
  mod,
} from '../data';
import {
  type Doc,
  setUse,
  defaultUse,
  name,
  prod,
  members,
  sheet,
  sheets,
  fraction,
  castIds,
  minutes,
  update,
} from './model';
import { LanePanel } from './LanePanel';
import { laneOf, transfer } from './lanes';
import { element } from './projects';
import { days, board, calendarDate, dot, dayIssues, laneTitle, laneKey } from './schedule';
import { type Operation, type Proposal, propose } from './revisions';
import {
  sortFields,
  type SortRule,
  iso,
  saveBoard,
  fromTemplate,
  assignUnit,
  addBanner,
  duplicateSheet,
} from './planning';
import { shortDate, timeName } from './planReports';
import { CalendarPanel, WorkView, ElementsView, ReportView } from './PlanViews';
import { Modal } from './Modal';
import { ScriptImport } from './ScriptImport';
import { ReviewPanel } from './Board';
import type { Action } from './Documents';
import './planner.css';

const pages = ['Papan', 'Breakdown', 'Kalender', 'DOOD', 'Elemen', 'Laporan'] as const;
type Page = (typeof pages)[number];
const icons = [Rows, FilmSlate, CalendarBlank, UsersThree, Stack, Files];
const guideSteps: [string, string, string, Page, string?][] = [
  [
    '00:00',
    'Kenali proyek',
    'Periksa nama dan draf. Buka Proyek untuk membuat jadwal atau mencoba salinan contoh.',
    'Papan',
  ],
  [
    '01:34',
    'Baca papan jadwal',
    'Satu strip mewakili satu adegan. Pilih strip untuk membaca rinciannya. Seret untuk meninjau perubahan urutan.',
    'Papan',
  ],
  [
    '03:38',
    'Pilih hari kerja',
    'Pilih tanggal, lalu Hari kerja untuk mengatur hari pertama, libur mingguan dan perjalanan.',
    'Kalender',
  ],
  [
    '04:58',
    'Tutup hari',
    'Pilih strip terakhir suatu hari. Tinjau hasil dan tanggal berikutnya sebelum menerapkan.',
    'Papan',
    'Tutup hari',
  ],
  [
    '05:36',
    'Simpan dan tutup',
    'Simpan perubahan lalu kembali ke daftar proyek. Cadangkan JSON sebelum berpindah perangkat.',
    'Papan',
    'Simpan dan tutup',
  ],
  [
    '06:02',
    'Impor jadwal',
    'Buka salinan JSON HongScript dari Proyek. Untuk naskah, pilih Impor naskah lalu periksa nomor, set dan pemain.',
    'Papan',
    'Proyek lokal',
  ],
  [
    '07:00',
    'Sisipkan banner',
    'Pilih strip di papan. Beri penanda untuk pergantian lokasi, unit atau tahap produksi.',
    'Papan',
    'Tambah banner',
  ],
  [
    '08:30',
    'Atur tampilan strip',
    'Pilih kolom, warna dan kepadatan strip. Pengaturan ini hanya berlaku di perangkat ini.',
    'Papan',
    'Tampilan strip',
  ],
  [
    '09:27',
    'Bedah adegan',
    'Periksa set, lokasi syuting, halaman, pemain dan kebutuhan. Gunakan Edit untuk memperbaiki rincian.',
    'Breakdown',
  ],
  [
    '11:39',
    'Urutkan strip',
    'Buat alternatif terlebih dahulu. Urutkan menurut lokasi, set dan waktu cerita. Periksa susunan yang diusulkan.',
    'Papan',
    'Urutkan strip',
  ],
  [
    '12:05',
    'Periksa hari kerja',
    'Pilih kategori. Klik nama elemen untuk mengatur hari tunggu serta jadwal lepas dan panggil kembali.',
    'DOOD',
  ],
  [
    '14:23',
    'Masukkan agenda',
    'Klik tanggal dan tambah agenda fitting, latihan atau perjalanan. Tandai elemen yang tidak tersedia.',
    'Kalender',
  ],
  [
    '15:21',
    'Kelola elemen',
    'Buat kategori, tambahkan pemain atau benda ke adegan, periksa semua pemakaian dan tautkan kebutuhan.',
    'Elemen',
  ],
  [
    '17:48',
    'Siapkan laporan',
    'Pilih laporan, rentang tanggal dan pratinjau. Gunakan Lembar kru untuk memilih penerima dan versi.',
    'Laporan',
  ],
];
type Props = {
  v: View;
  s: Scene;
  pick: (id: string) => void;
  open: (key: string) => void;
  work: (tab: string) => void;
  copyProject: (doc: Doc) => void;
  apply: (doc: Doc, note?: string) => void;
  dirty: boolean;
  busy: boolean;
  store: () => void;
  leave: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  guide: boolean;
  setGuide: (x: boolean) => void;
};
export type PlannerProps = Props & {
  change: Action;
  show: (page: Page) => void;
  review: (op: Operation) => void;
  unit: string;
  unitChoice: React.ReactNode;
};
const tone = (s: Scene) =>
  /dawn|sunrise|pagi|subuh/i.test(s.time)
    ? 'rose'
    : /dusk|evening|sore|senja/i.test(s.time)
      ? 'peach'
      : /night|malam/i.test(s.time)
        ? /ext|luar/i.test(s.ie)
          ? 'green'
          : 'blue'
        : /ext|luar/i.test(s.ie)
          ? 'yellow'
          : 'hp-day';
const when = (s: Scene) => timeName(s.time);
const fields = ['Ruang', 'Waktu', 'Pemain', 'Halaman', 'Durasi', 'Lokasi', 'Unit', 'Jam'];
const widths = [
  '54px',
  '72px',
  'minmax(100px,1fr)',
  '58px',
  '68px',
  'minmax(120px,1fr)',
  '88px',
  '68px',
];
export function Planner(props: Props) {
  const {
    v,
    s,
    pick,
    open,
    work,
    store,
    leave,
    dirty,
    canUndo,
    canRedo,
    undo,
    redo,
    busy,
    guide,
    setGuide,
  } = props;
  const p = v.source,
    pr = prod(p),
    calendar = days(p),
    { main, reserve, lanes } = board(p);
  const activeIds = new Set(
    [...main.strips, ...reserve.strips].flatMap((st) => (st.sheet ? [st.sheet] : [])),
  );
  const [basis, setBasis] = useState<'minutes' | 'screen' | 'pages'>('minutes');
  const [field, setField] = useState<'synopsis' | 'set' | 'location'>('synopsis');
  const original = (id: string) =>
    field === 'synopsis' ? sheet(p, id).synopsis : name(p, sheet(p, id)[field]);
  const [bannerType, setBannerType] = useState<'unit' | 'schedule'>('schedule');
  const [page, setPage] = useState<Page>(() =>
    guide ? 'Papan' : pages.find((x) => x === read('page-' + v.key)) || 'Papan',
  );
  const [modal, setModal] = useState(''),
    [error, say] = useState(''),
    [query, search] = useState(''),
    [unit, filter] = useState(''),
    [layout, layoutSet] = useState(read('planLayout') || 'Rincian'),
    [selected, select] = useState<string[]>([]),
    [op, preview] = useState<Proposal>(),
    [step, jump] = useState(0),
    [plan, compare] = useState(''),
    [compactRows, density] = useState(read('planCompact') === 'yes'),
    [color, palette] = useState(read('planColor') || 'Warna lembut'),
    [span, resize] = useState(Number(read('planSize')) || 34),
    [visible, columns] = useState(
      (read('planColumns') ?? fields.slice(0, 5).join('|')).split('|').filter(Boolean),
    ),
    [sorts, rules] = useState<SortRule[]>([{ key: 'location', desc: false }]),
    [scope, scopeSet] = useState('Semua'),
    [banner, editBanner] = useState(''),
    [match, find] = useState(''),
    [replace, sub] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const proposals = pr.boards || [];
  const allIds = v.scenes.map((r) => r.id);
  const multi = allIds.filter((id) => selected.includes(id));
  const group = multi.length ? multi : [s.id];
  const marked = !!multi.length;
  const stages = ['Rincian', 'Kalender', 'Dua papan', 'Papan penuh'];
  const show = (tab: Page) => {
    setPage(tab);
    remember('page-' + v.key, tab);
  };
  const dialog = (key: string) => {
    say('');
    setModal(key);
  };
  const close = () => {
    dialog('');
    preview(undefined);
  };
  const review = (operation: Operation) => {
    preview(propose(p, operation));
    dialog('Tinjau jadwal');
  };
  const saveChange = (fn: (q: Doc) => void, note?: string) => {
    try {
      const next = update(p, fn);
      days(next);
      props.apply(next, note);
      close();
      select([]);
    } catch (err) {
      say((err as Error).message);
    }
  };
  const go = (id: string) => {
    pick(id);
    if (scope !== 'Semua' && !filtered.some((x) => x.id === id)) scopeSet('Semua');
  };
  const choose = (id: string) => {
    go(id);
    select([]);
  };
  const switchLayout = (key: string) => {
    layoutSet(key);
    remember('planLayout', key);
  };
  const filtered = v.scenes.filter(
    (sh) =>
      activeIds.has(sh.id) &&
      (!unit || sh.unit === unit) &&
      matches(sh, query) &&
      (scope === 'Semua' || dayKey(sh) === scope),
  );
  const ids = new Set(filtered.map((x) => x.id));
  const allowed = visible.filter((x) => fields.includes(x));
  const formGrid =
    '25px 24px 58px minmax(165px,1.5fr) ' + allowed.map((x) => widths[fields.indexOf(x)]).join(' ');
  const min =
    272 + allowed.reduce((a, x) => a + Number(widths[fields.indexOf(x)].match(/\d+/)?.[0] || 0), 0);
  const issueList = calendar.list.flatMap((d) =>
    dayIssues(p, d.day).map((issue) => ({ d, issue })),
  );
  const move = (before: string, parking = false, ids = group) => {
    if (ids.length === 1) review({ kind: 'move', sid: ids[0], before, reserve: parking });
    else review({ kind: 'many', ids, before, reserve: parking });
  };
  const request = (key: string) => {
    if (
      key === 'Proyek lokal' ||
      key === 'Tambah scene' ||
      key === 'Arsip revisi' ||
      key === 'Reports' ||
      key === 'Ruang kerja' ||
      key === 'Menu produksi' ||
      key === 'Cari perintah atau scene'
    ) {
      close();
      open(key);
      return;
    }
    if (key === 'Tambah banner') {
      editBanner('');
      setBannerType('schedule');
    }
    if (key === 'Tutup hari' && main.calendar.prodStart) {
      review({ kind: 'break', sid: s.id });
      return;
    }
    dialog(key);
  };
  const current = guideSteps[step];
  const jumpTo = (i: number) => {
    jump(i);
    show(guideSteps[i][3]);
    setGuide(true);
  };

  useEffect(() => {
    if (page !== 'Papan') return;
    const wrap = listRef.current,
      node = wrap?.querySelector<HTMLElement>('[data-active="true"]');
    if (!wrap || !node) return;
    const r = node.getBoundingClientRect(),
      w = wrap.getBoundingClientRect();
    if (r.top < w.top + 34 || r.bottom > w.bottom - 15) {
      const rows = Array.from(
        wrap.querySelectorAll<HTMLElement>('.hp-strip, .hp-break, .hp-banner'),
      );
      const anchor =
        rows[
          Math.max(
            0,
            rows.indexOf(node) - Math.floor((wrap.clientHeight - 36) / (compactRows ? 80 : 114)),
          )
        ];
      if (anchor) wrap.scrollTop += anchor.getBoundingClientRect().top - w.top - 34;
    }
  }, [s.id, page, layout, guide, scope]);
  useEffect(() => {
    select([]);
  }, [v.source]);
  function onDrop(e: React.DragEvent, before: string, parking = false) {
    e.preventDefault();
    const drag = e.dataTransfer.getData('application/x-hongscript');
    if (!allIds.includes(drag)) return;
    if (!activeIds.has(drag)) {
      swap(e, parking ? 'reserve' : laneKey(main), before);
      return;
    }
    move(before, parking, multi.includes(drag) ? multi : [drag]);
  }
  const side = (scene: Scene) => {
    const sh = sheet(p, scene.id),
      data = pr.sceneInfo?.[scene.id],
      index = sheets(p).findIndex((x) => x.id === scene.id);
    return (
      <div className="hp-detail" key={scene.id}>
        <div className="hp-detail-bar">
          <b>Breakdown</b>
          <span className="hs-grow" />
          <button
            aria-label="Adegan sebelumnya"
            disabled={!index}
            onClick={() => choose(sheets(p)[index - 1].id)}
          >
            <CaretLeft />
          </button>
          <small>
            {index + 1} / {v.scenes.length}
          </small>
          <button
            aria-label="Adegan berikutnya"
            disabled={!sheets(p)[index + 1]}
            onClick={() => choose(sheets(p)[index + 1].id)}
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
            <strong>{scene.no}</strong>
          </div>
          <div className="hp-metrics">
            <div>
              <small>Halaman</small>
              <b>{scene.pages}</b>
            </div>
            <div>
              <small>Estimasi</small>
              <b>{duration(scene.minutes)}</b>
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
              <button onClick={() => open('Edit scene')}>
                <PencilSimple /> Edit
              </button>
            </div>
            <div className="hp-meta">
              <span>Lokasi</span>
              <b>{scene.place || 'Belum ditentukan'}</b>
              <span>Jadwal</span>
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
              <span>Unit</span>
              <b>{name(p, sh.unit) || '–'}</b>
              {lanes.length > 1 && (
                <>
                  <span>Subpapan</span>
                  <b>{laneTitle(laneOf(p, scene.id) ?? main)}</b>
                </>
              )}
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
              <button onClick={() => open('Element Manager')}>
                <Plus /> Elemen
              </button>
            </div>
            {scene.groups.map((g) => (
              <div className="hp-need" key={g.label}>
                <span>{g.label}</span>
                <b>{g.items.join(', ')}</b>
              </div>
            ))}
            <button className="hp-link" onClick={() => dialog('Jumlah harian')}>
              Jumlah harian & tambah cepat <ArrowRight />
            </button>
            <button className="hp-link" onClick={() => open('Rincian divisi')}>
              Atur pemakaian per divisi <ArrowRight />
            </button>
          </div>
          <div className="hs-line wrap">
            <button className="lined" onClick={() => dialog('Duplikat adegan')}>
              <Copy /> Salin
            </button>
            <button className="lined" onClick={() => open('Pecah scene')}>
              <Scissors /> Pecah
            </button>
            <button className="lined" onClick={() => work('Continuity')}>
              Continuity
            </button>
          </div>
        </div>
        <button
          className="hp-call"
          onClick={() => (scene.slot ? work('Call sheet') : dialog('Pindahkan strip'))}
        >
          {scene.slot ? 'Jadwal panggilan · Hari ' + scene.slot.day : 'Masukkan ke jadwal'}
          <ArrowRight />
        </button>
      </div>
    );
  };
  function unitRecap(q: Doc, i: number) {
    let n = 0,
      total = 0;
    for (const x of board(q).main.strips.slice(i + 1)) {
      if (x.type === 'day' || x.bannerKind === 'unit') break;
      if (x.sheet) {
        n++;
        total += minutes(sheet(q, x.sheet));
      } else total += x.duration || 0;
    }
    return 'Unit · ' + n + ' adegan · ' + duration(total);
  }
  const strip = (st: (typeof main.strips)[number], i: number, parking: boolean) => {
    if (st.type === 'banner')
      return query || unit || scope !== 'Semua' ? null : (
        <button
          className="hp-banner"
          key={st.id}
          onClick={() => {
            editBanner(st.id);
            setBannerType(st.bannerKind ?? 'schedule');
            dialog('Edit banner');
          }}
        >
          <Flag weight="fill" />
          {st.text}
          {st.bannerKind === 'unit' ? (
            <b>{unitRecap(p, i)}</b>
          ) : st.duration ? (
            <b>+{st.duration} menit</b>
          ) : null}
          <PencilSimple />
        </button>
      );
    if (st.type === 'day') {
      const d = calendar.list.find((d) => d.boundary === st.id)!;
      if ((query || unit || scope !== 'Semua') && !d.ids.some((id) => ids.has(id))) return null;
      const count = issueList.filter((x) => x.d.day === d.day).length;
      const sceneIds = d.ids.filter((id) => ids.has(id));
      const pieces = sceneIds.map((id) => sheet(p, id));
      return (
        <div
          key={st.id}
          className="hp-break"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, st.id)}
        >
          <button
            onClick={() => {
              if (sceneIds[0]) choose(sceneIds[0]);
              show('Kalender');
            }}
          >
            <CalendarBlank />
            Hari {d.day}
            <span>{calendarDate(d.date)}</span>
          </button>
          {count > 0 && (
            <button className="hp-warning" onClick={() => dialog('Kendala jadwal')}>
              <Warning weight="fill" />
              {count}
            </button>
          )}
          <span className="hs-grow" />
          <small>
            {pieces.length} adegan · {fraction(pieces.reduce((a, b) => a + b.eigths, 0))} hal. ·{' '}
            {duration(
              pieces.reduce((a, b) => a + minutes(b), 0) +
                main.strips
                  .slice(
                    d.day === 1
                      ? 0
                      : main.strips.findIndex((x) => x.id === calendar.list[d.day - 2].boundary) +
                          1,
                    i,
                  )
                  .reduce((n, x) => n + (x.duration || 0), 0),
            )}
          </small>
          <button
            aria-label={'Hapus batas Hari ' + d.day}
            title="Hapus batas hari"
            onClick={() => review({ kind: 'join', boundary: st.id })}
          >
            <Minus />
          </button>
        </div>
      );
    }
    const scene = v.scenes.find((x) => x.id === st.sheet);
    if (!scene || !ids.has(scene.id)) return null;
    const row = sheet(p, scene.id),
      cast = castIds(p, row).map((id) => p.contents.element[id]);
    const cells = [
      scene.ie.toUpperCase().replace('INT/EXT', 'I/E'),
      when(scene),
      cast.map((c) => c.boardId).join(', '),
      scene.pages,
      Math.floor(scene.minutes / 60) + 'j ' + String(scene.minutes % 60).padStart(2, '0') + 'm',
      scene.place,
      name(p, scene.unit),
      scene.slot ? dot(scene.slot.start) : '',
    ];
    const toggle = () =>
      select(multi.includes(scene.id) ? multi.filter((x) => x !== scene.id) : [...multi, scene.id]);
    return (
      <div
        className={'hp-strip ' + (color === 'Monokrom' ? 'hp-day' : tone(scene))}
        key={st.id}
        draggable
        data-active={scene.id === s.id}
        data-checked={multi.includes(scene.id)}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-hongscript', scene.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => onDrop(e, st.id, parking)}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!multi.includes(scene.id)) choose(scene.id);
          dialog('Aksi strip');
        }}
        onDoubleClick={() => {
          choose(scene.id);
          show('Breakdown');
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button,input')) return;
          choose(scene.id);
        }}
      >
        <DotsSixVertical className="hp-grip" weight="bold" />
        <input
          aria-label={'Pilih strip ' + scene.no}
          type="checkbox"
          checked={multi.includes(scene.id)}
          onChange={toggle}
        />
        <button
          title={'Buka adegan ' + scene.no}
          aria-pressed={scene.id === s.id}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) {
              toggle();
              return;
            }
            choose(scene.id);
            if (window.innerWidth < 850) show('Breakdown');
          }}
          onKeyDown={(e) => {
            if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
            e.preventDefault();
            const seq = parking ? reserve.strips : main.strips;
            const up = e.key === 'ArrowUp';
            if ((up && i === 0) || (!up && i === seq.length - 1)) return;
            move(seq[i + (up ? -1 : 2)]?.id || '', parking, [scene.id]);
          }}
        >
          {scene.no}
        </button>
        <div className="hp-set" title={scene.set + ' · ' + scene.synopsis}>
          <b>{label(scene)}</b>
          {!compactRows && <small>{scene.synopsis || scene.place || 'Belum ada sinopsis'}</small>}
        </div>
        {allowed.map((k) => (
          <span
            key={k}
            title={k === 'Pemain' ? cast.map((c) => c.name).join(', ') : cells[fields.indexOf(k)]}
          >
            {cells[fields.indexOf(k)] || '–'}
          </span>
        ))}
      </div>
    );
  };
  const boardTable = (
    <div className="hp-table" ref={listRef}>
      <div
        className={
          'hp-strips' + (compactRows ? ' compact' : '') + (color === 'Kontras' ? ' contrast' : '')
        }
        style={{ '--hp-cols': formGrid, minWidth: min } as CSSProperties}
      >
        <div className="hp-columns">
          <span />
          <input
            type="checkbox"
            aria-label="Pilih semua strip terlihat"
            checked={!!filtered.length && filtered.every((x) => multi.includes(x.id))}
            onChange={(e) => select(e.target.checked ? filtered.map((x) => x.id) : [])}
          />
          <span>No.</span>
          <span>Set & sinopsis</span>
          {allowed.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        {!main.strips.length && (
          <div className="hs-empty-lane">
            <b>Belum ada strip di {laneTitle(main)}</b>
            <p>Pilih adegan di Cadangan atau pindahkan dari subpapan lain.</p>
            <button className="primary" onClick={() => dialog('Subpapan')}>
              Buka subpapan
            </button>
          </div>
        )}
        {main.strips.map((st, i) => strip(st, i, false))}
        {scope === 'Semua' && !query && (
          <button
            className="hp-end"
            onClick={() => move('')}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, '')}
          >
            <Plus /> Pindah ke belum terjadwal
          </button>
        )}
        {(scope === 'Semua' || scope === 'Cadangan') && (
          <div
            className="hp-bin"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, '', true)}
          >
            <Archive />
            Cadangan · Boneyard <b>{calendar.reserve.length}</b>
            <span className="hs-grow" />
            <button onClick={() => move('', true)}>Pindah ke sini</button>
          </div>
        )}
        {reserve.strips.map((st, i) => strip(st, i, true))}
        {!filtered.length && (
          <div className="hs-empty">
            Tidak ada strip yang cocok.{' '}
            <button
              onClick={() => {
                search('');
                filter('');
                scopeSet('Semua');
              }}
            >
              Reset filter
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const tools = (items: string[]) => (
    <div className="hp-commands">
      {items.map((k) => (
        <button key={k} onClick={() => request(k)}>
          {k} <CaretRight />
        </button>
      ))}
    </div>
  );
  const sibling = lanes.find((g) => 'lane-' + laneKey(g) === plan && g !== main);
  const [incoming, stage] = useState<{ ids: string[]; target: string; before: string } | null>(
    null,
  );
  const swap = (e: React.DragEvent, target: string, before = '') => {
    e.preventDefault();
    const id = e.dataTransfer.getData('application/x-hongscript');
    if (!allIds.includes(id)) return;
    stage({ ids: multi.includes(id) ? multi : [id], target, before });
    dialog('Pindah antarbagian');
  };
  const alternate = proposals.find((b) => b.id === plan);
  const compared = new Map<string, string>();
  if (alternate) {
    let n = 1;
    for (const st of alternate.main.strips) {
      if (st.type === 'day') n++;
      if (st.sheet) compared.set(st.sheet, 'Hari ' + n);
    }
    for (const [id, caption] of compared)
      if (caption === 'Hari ' + n) compared.set(id, 'Belum terjadwal');
    for (const st of alternate.reserve.strips) if (st.sheet) compared.set(st.sheet, 'Cadangan');
  }
  const unitChoice = (
    <select aria-label="Filter unit" value={unit} onChange={(e) => filter(e.target.value)}>
      <option value="">Semua unit</option>
      {[...new Set(v.scenes.map((x) => x.unit).filter(Boolean))].map((k) => (
        <option value={k} key={k}>
          {name(p, k)}
        </option>
      ))}
    </select>
  );
  const layoutChoice = (
    <select
      value={layout}
      aria-label="Susunan panel"
      onChange={(e) => switchLayout(e.target.value)}
    >
      {stages.map((t, i) => (
        <option key={t} value={t}>
          {['Papan + breakdown', 'Papan + kalender', 'Dua papan', 'Papan penuh'][i]}
        </option>
      ))}
    </select>
  );
  const clear = () => {
    search('');
    scopeSet('Semua');
    filter('');
    select([]);
  };
  const destination = (text: string, before: string, reserve = false) => (
    <button key={text} onClick={() => move(before, reserve)}>
      {text}
      <ArrowRight />
    </button>
  );
  const viewProps = { ...props, show, review, unit, unitChoice, change: saveChange };
  return (
    <div className="hp-app">
      <div className="hp-top">
        <div className="hp-brand">
          <img src={logo} alt="" />
          HongScript
        </div>
        <button className="hp-project" onClick={() => request('Proyek lokal')} title="Buka proyek">
          <FolderOpen />
          <b>{v.name}</b>
          <CaretDown />
        </button>
        {lanes.length > 1 && (
          <button
            className="hs-current-lane"
            title={laneTitle(main)}
            onClick={() => dialog('Subpapan')}
          >
            <Columns />
            <b>{laneTitle(main)}</b>
            <CaretDown />
          </button>
        )}
        {pr.example && <small className="hp-sample">Contoh</small>}
        <span className="hs-grow" />
        <small className="hp-state">
          Draf {pr.revision} ·{' '}
          {v.key === 'volatile' ? 'Sementara' : dirty ? 'Belum disimpan' : 'Tersimpan lokal'}
        </small>
        <button
          title={'Urungkan · ' + mod + '+Z'}
          aria-label="Urungkan"
          disabled={!canUndo}
          onClick={undo}
        >
          <ArrowCounterClockwise />
        </button>
        <button title="Ulangi" aria-label="Ulangi" disabled={!canRedo} onClick={redo}>
          <ArrowClockwise />
        </button>
        <button className="hp-save" onClick={store} disabled={!dirty || busy} aria-label="Simpan">
          <FloppyDisk weight="bold" />
          <span>Simpan</span>
        </button>
        <button
          title="Panduan penjadwalan"
          aria-label="Panduan penjadwalan"
          onClick={() => dialog('Panduan penjadwalan')}
        >
          <BookOpen />
          <span>Panduan</span>
        </button>
        <button aria-label="Menu proyek" onClick={() => dialog('Menu proyek')}>
          <DotsThree weight="bold" />
        </button>
      </div>
      <div className="hp-nav" role="navigation" aria-label="Penjadwalan">
        {pages.map((tab, i) => {
          const Icon = icons[i];
          return (
            <button
              key={tab}
              aria-current={tab === page ? 'page' : undefined}
              onClick={() => show(tab)}
            >
              <Icon weight={tab === page ? 'fill' : 'regular'} />
              {tab}
            </button>
          );
        })}
        <span className="hs-grow" />
        <button onClick={() => work('Call sheet')}>
          <FilmSlate />
          Di set
        </button>
        <button className="hp-share" onClick={() => open('Lembar set')}>
          Lembar kru <ArrowSquareOut />
        </button>
      </div>
      {guide && (
        <div className="hp-coach">
          <button title="Daftar bab" onClick={() => dialog('Panduan penjadwalan')}>
            <BookOpen /> {step + 1} / {guideSteps.length}
          </button>
          <div>
            <b>{current[1]}</b>{' '}
            <a
              href={
                'https://www.youtube.com/watch?v=X0GX_EUNe88&t=' +
                current[0].split(':').reduce((a, b) => a * 60 + Number(b), 0) +
                's'
              }
              target="_blank"
              rel="noreferrer"
            >
              {current[0]} ↗
            </a>
            <p>{current[2]}</p>
          </div>
          <div className="hs-line">
            {current[4] && (
              <button className="lined" onClick={() => request(current[4]!)}>
                {current[4]}
              </button>
            )}
            <button disabled={!step} onClick={() => jumpTo(step - 1)} aria-label="Bab sebelumnya">
              <CaretLeft />
            </button>
            <button
              className="primary"
              onClick={() => (step < guideSteps.length - 1 ? jumpTo(step + 1) : setGuide(false))}
            >
              {step === guideSteps.length - 1 ? 'Selesai' : 'Lanjut'}
              <CaretRight />
            </button>
            <button aria-label="Tutup panduan" onClick={() => setGuide(false)}>
              <X />
            </button>
          </div>
        </div>
      )}
      <div className="hp-space" key={laneKey(main)}>
        {page === 'Papan' && (
          <div className="hp-board-head">
            <div className="hs-line">
              <button className="hp-board-name" onClick={() => dialog('Kelola papan')}>
                Papan utama
                <CaretDown />
              </button>
              <select
                aria-label="Bagian papan"
                value={scope}
                onChange={(e) => scopeSet(e.target.value)}
              >
                {[
                  'Semua',
                  ...new Set([
                    ...calendar.list.map((d) => 'Hari ' + d.day),
                    'Belum terjadwal',
                    'Cadangan',
                  ]),
                ].map((k) => (
                  <option key={k} value={k}>
                    {k === 'Semua' ? 'Semua hari' : k}
                  </option>
                ))}
              </select>
              {unitChoice}
              <button className="hp-lane-button lined" onClick={() => dialog('Subpapan')}>
                <Columns /> Subpapan
              </button>
              <div className="hs-grow" />
              <button className="hp-count" onClick={() => dialog('Kendala jadwal')}>
                {issueList.length ? <Warning weight="fill" /> : <CheckCircle />}
                {issueList.length} kendala
              </button>
              <div className="hp-layout">
                <Columns />
                {layoutChoice}
              </div>
            </div>
            <div className="hp-toolbar">
              <div className="hp-search">
                <MagnifyingGlass />
                <input
                  aria-label="Cari strip"
                  placeholder="Cari strip"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <button className="primary" onClick={() => open('Tambah scene')}>
                <Plus weight="bold" /> Adegan
              </button>
              <button className="hp-more-tools" onClick={() => request('Tambah banner')}>
                <Flag />
                Banner
              </button>
              <button className="hp-more-tools" onClick={() => request('Tutup hari')}>
                <CalendarPlus />
                Tutup hari
              </button>
              <button className="hp-more-tools" onClick={() => dialog('Urutkan strip')}>
                <ArrowsDownUp />
                Urutkan
              </button>
              <button className="hp-more-tools" onClick={() => dialog('Pindahkan strip')}>
                <ArrowRight />
                Pindah{marked ? ' (' + group.length + ')' : ''}
              </button>
              <span className="hs-grow" />
              <button
                onClick={() => dialog('Tampilan strip')}
                aria-label="Tampilan strip"
                title="Tampilan strip"
              >
                <SlidersHorizontal />
                <span className="hp-label">Tampilan</span>
              </button>
              <button
                onClick={() => dialog('Aksi strip')}
                aria-label="Aksi strip"
                title="Aksi strip"
              >
                <DotsThree weight="bold" />
                <span className="hp-label">Lainnya</span>
              </button>
            </div>
          </div>
        )}
        {page === 'Papan' && (
          <div
            className={'hp-split ' + (layout === 'Papan penuh' ? 'full' : '')}
            style={{ '--hp-detail-width': span + '%' } as CSSProperties}
          >
            {boardTable}
            {layout === 'Rincian' && side(s)}
            {layout === 'Kalender' && <CalendarPanel {...viewProps} compactView />}
            {layout === 'Dua papan' && (
              <div className="hp-compare">
                <div className="hs-line">
                  <select
                    aria-label="Bandingkan papan"
                    value={plan}
                    onChange={(e) => compare(e.target.value)}
                  >
                    <option value="">Urutan naskah</option>
                    <option value="reserve">Cadangan · Boneyard</option>
                    {lanes
                      .filter((g) => g !== main)
                      .map((g) => (
                        <option key={laneKey(g)} value={'lane-' + laneKey(g)}>
                          {laneTitle(g)}
                        </option>
                      ))}
                    {proposals.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <button className="lined" onClick={() => dialog('Kelola papan')}>
                    <Copy /> Alternatif
                  </button>
                </div>
                {(sibling || plan === 'reserve') && (
                  <button
                    className="hs-drop"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => swap(e, sibling ? laneKey(sibling) : 'reserve')}
                    onClick={() => dialog('Subpapan')}
                  >
                    Seret ke sini atau pilih tujuan
                  </button>
                )}
                {(sibling
                  ? sibling.strips
                  : plan === 'reserve'
                    ? reserve.strips
                    : plan && alternate
                      ? [
                          ...alternate.main.strips,
                          ...(alternate.lanes ?? []).flatMap((l) => l.strips),
                          ...alternate.reserve.strips,
                        ]
                      : sheets(p).map((x) => ({
                          id: x.id,
                          sheet: x.id,
                          type: 'breakdown',
                          text: '',
                        }))
                ).map((st) =>
                  st.sheet ? (
                    <button
                      key={st.id}
                      className="hs-row"
                      draggable={!!sibling || plan === 'reserve'}
                      onDragStart={(e) =>
                        e.dataTransfer.setData('application/x-hongscript', st.sheet!)
                      }
                      onDragOver={(e) => {
                        if (sibling) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (sibling) swap(e, laneKey(sibling), st.id);
                      }}
                      onClick={() => choose(st.sheet!)}
                    >
                      <b>{sheet(p, st.sheet).scenes}</b>
                      {name(p, sheet(p, st.sheet).set)}
                      <small>
                        {sibling
                          ? laneTitle(sibling)
                          : compared.get(st.sheet) ||
                            dayKey(v.scenes.find((x) => x.id === st.sheet)!)}
                      </small>
                    </button>
                  ) : (
                    <b className="hp-bin" key={st.id}>
                      {st.text || 'Akhir hari'}
                    </b>
                  ),
                )}
              </div>
            )}
          </div>
        )}
        {page === 'Breakdown' && (
          <div className="hp-breakdown">
            <div className="hs-panel">
              <div className="hs-line">
                <input
                  type="search"
                  aria-label="Cari di naskah"
                  placeholder="Cari di naskah"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <button
                  aria-label="Tambah adegan"
                  className="primary"
                  onClick={() => open('Tambah scene')}
                >
                  <Plus />
                </button>
              </div>
              <div className="hs-list">
                {sheets(p)
                  .map((x) => v.scenes.find((r) => r.id === x.id)!)
                  .filter((r) => matches(r, query))
                  .map((r) => (
                    <button aria-pressed={r.id === s.id} key={r.id} onClick={() => choose(r.id)}>
                      <b>{r.no}</b>
                      <span>
                        {label(r)}
                        <small>
                          {r.ep} · {dayKey(r)}
                        </small>
                      </span>
                    </button>
                  ))}
              </div>
              <button className="lined" onClick={() => dialog('Impor naskah')}>
                <FileArrowUp />
                Impor naskah
              </button>
            </div>
            {side(s)}
            <div className="hs-side">
              <h2>Kebutuhan produksi</h2>
              <p>
                Tambahkan elemen ke adegan {s.no}. Pakai nama yang sudah ada untuk menjaga rekap.
              </p>
              <button className="primary" onClick={() => open('Element Manager')}>
                <Plus />
                Tambah elemen
              </button>
              <button
                className="lined"
                style={{ marginLeft: 5, marginTop: 6 }}
                onClick={() => dialog('Jumlah harian')}
              >
                Jumlah harian & tambah cepat
              </button>
              {s.groups.map((g) => (
                <div className="hp-copy" key={g.label}>
                  <h3>{g.label}</h3>
                  <p>{g.items.join(', ')}</p>
                </div>
              ))}
              <button className="lined" onClick={() => dialog('Informasi tambahan')}>
                Durasi layar & matahari
              </button>
              <button className="lined" onClick={() => work('Departemen')}>
                Rekap departemen
              </button>
            </div>
          </div>
        )}
        {page === 'Kalender' && <CalendarPanel {...viewProps} />}
        {page === 'DOOD' && <WorkView {...viewProps} />}
        {page === 'Elemen' && <ElementsView {...viewProps} />}
        {page === 'Laporan' && <ReportView {...viewProps} />}
      </div>
      <div className="hp-status">
        <span>{marked ? group.length + ' strip dipilih' : activeIds.size + ' adegan'}</span>
        <span>{calendar.list.length} hari</span>
        <span>{calendar.unscheduled.length} belum terjadwal</span>
        <span>{calendar.reserve.length} cadangan</span>
        <span>{pr.zone || 'Periksa zona'}</span>
        {!!(query || unit || scope !== 'Semua' || marked) && (
          <button onClick={clear}>Reset pilihan & filter</button>
        )}
        <span className="hs-grow" />
        <button onClick={() => dialog('Impor naskah')}>
          <FileArrowUp />
          Impor naskah
        </button>
        <button onClick={() => open('Cari perintah atau scene')}>Cari perintah · {mod}+K</button>
        {marked && (
          <button className="hp-mobile" onClick={() => dialog('Pindahkan strip')}>
            Pindah
          </button>
        )}
        <button className="hp-mobile" onClick={() => work('Call sheet')}>
          Di set
        </button>
        <button className="hp-mobile" onClick={() => open('Lembar set')} aria-label="Lembar kru">
          Lembar kru <ArrowSquareOut />
        </button>
      </div>
      {error && !modal && (
        <button className="toast" role="alert" onClick={() => say('')}>
          {error}
        </button>
      )}
      {modal && (
        <Modal name={modal} close={close}>
          {modal === 'Pindah antarbagian' && incoming && (
            <>
              <p>
                Pindahkan {incoming.ids.map((id) => sheet(p, id).scenes).join(', ')} ke{' '}
                {incoming.target === 'reserve'
                  ? 'Cadangan'
                  : laneTitle(lanes.find((g) => laneKey(g) === incoming.target)!)}
                . Periksa kembali batas hari dan jam panggilan di kedua unit.
              </p>
              <button
                className="solid"
                onClick={() =>
                  saveChange(
                    (q) => transfer(q, incoming.ids, incoming.target, incoming.before),
                    'Strip dipindahkan.',
                  )
                }
              >
                Pindahkan strip
              </button>
            </>
          )}
          {modal === 'Jumlah harian' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                saveChange((q) => {
                  for (const id of members(sheet(q, s.id))) {
                    const u = prod(q).details[s.id].uses[id];
                    const quantity = Number(f.get('count-' + id));
                    if (u.people?.length && quantity !== u.quantity)
                      throw Error('Perbarui ID figuran melalui Rincian divisi terlebih dahulu.');
                    setUse(q, s.id, id, { ...u, quantity, daily: f.has('daily-' + id) });
                  }
                  const title = String(f.get('name') || '').trim();
                  if (title) {
                    const id = element(q, String(f.get('category')), title);
                    if (sheet(q, s.id).elements[id])
                      throw Error('Elemen sudah ada. Ubah jumlah pada barisnya.');
                    setUse(q, s.id, id, { ...defaultUse(q, id), quantity: Number(f.get('qty')) });
                  }
                }, 'Kebutuhan adegan disimpan.');
              }}
            >
              <p className="desc">
                Adegan {s.no} · Centang untuk menghitung jumlah hari ini. Jika enam orang yang sama
                hadir di dua adegan, hitung sekali saja.
              </p>
              <div className="hs-quantity">
                {members(sheet(p, s.id)).map((id) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      name={'daily-' + id}
                      aria-label={'Hitung ' + name(p, id)}
                      defaultChecked={pr.details[s.id].uses[id].daily !== false}
                    />
                    <span className="hs-grow">{name(p, id)}</span>
                    <input
                      type="number"
                      min={1}
                      required
                      name={'count-' + id}
                      aria-label={'Jumlah ' + name(p, id)}
                      defaultValue={pr.details[s.id].uses[id].quantity}
                    />
                  </label>
                ))}
              </div>
              <strong>Tambah cepat</strong>
              <label>
                Nama elemen
                <input name="name" list="quick-elements" placeholder="Pilih atau ketik nama baru" />
                <datalist id="quick-elements">
                  {Object.values(p.contents.element).map((el) => (
                    <option key={el.id} value={el.name}>
                      {p.contents.category[el.category_id].name}
                    </option>
                  ))}
                </datalist>
              </label>
              <div className="grid2">
                <label>
                  Kategori
                  <select
                    name="category"
                    defaultValue={Object.keys(p.contents.category).find(
                      (k) => p.contents.category[k].code === 'castMember',
                    )}
                  >
                    {Object.entries(p.contents.category)
                      .filter(([, c]) => !c.code || c.code === 'castMember')
                      .map(([key, c]) => (
                        <option key={key} value={key}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Jumlah
                  <input type="number" min={1} required defaultValue={1} name="qty" />
                </label>
              </div>
              <button className="solid">Simpan kebutuhan</button>
            </form>
          )}
          {modal === 'Subpapan' && (
            <LanePanel
              p={p}
              ids={group}
              pick={pick}
              change={(fn, note) => {
                saveChange(fn, note);
                clear();
              }}
            />
          )}
          {modal === 'Tinjau jadwal' && op && (
            <ReviewPanel
              p={p}
              proposal={op}
              apply={(doc) => {
                props.apply(doc);
                close();
                clear();
              }}
              cancel={close}
            />
          )}
          {modal === 'Impor naskah' && (
            <ScriptImport
              p={p}
              apply={(fn) => {
                saveChange(fn);
                clear();
              }}
            />
          )}
          {modal === 'Menu proyek' && (
            <>
              <p className="desc">
                {v.name} · Draf {pr.revision} · {dirty ? 'Belum disimpan' : 'Salinan lokal'}
              </p>
              <div className="hp-commands">
                <button
                  onClick={() => {
                    close();
                    work('Call sheet');
                  }}
                >
                  Kerja di set · Call sheet, continuity dan divisi <CaretRight />
                </button>
                <button
                  onClick={() => {
                    close();
                    open('Lembar set');
                  }}
                >
                  Lembar kru <CaretRight />
                </button>
              </div>
              {tools([
                'Proyek lokal',
                'Impor naskah',
                'Gunakan sebagai templat',
                'Kelola papan',
                'Arsip revisi',
                'Ruang kerja',
                'Simpan dan tutup',
                'Panduan penjadwalan',
              ])}
              <div className="hp-commands">
                <button onClick={() => request('Reports')}>
                  Ekspor & cadangkan JSON <CaretRight />
                </button>
                <button onClick={() => request('Menu produksi')}>
                  Alat lanjutan <CaretRight />
                </button>
              </div>
            </>
          )}
          {modal === 'Simpan dan tutup' && (
            <>
              <p className="desc">
                Simpan proyek di perangkat ini sebelum kembali ke halaman awal.
              </p>
              <button
                className="solid"
                disabled={busy}
                onClick={() => {
                  close();
                  leave();
                }}
              >
                {dirty ? 'Simpan dan tutup' : 'Tutup proyek'}
              </button>
            </>
          )}
          {modal === 'Panduan penjadwalan' && (
            <>
              <p className="desc">
                Latihan mengikuti urutan video Movie Magic Scheduling 10 dari Entertainment
                Partners. Perubahan berlaku di proyek aktif. Gunakan proyek contoh untuk berlatih.
              </p>
              <div className="hp-lessons">
                <a
                  className="hs-tutorial"
                  href="./tutorial/index.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  Tonton tutorial HongScript <ArrowSquareOut />
                </a>
                {guideSteps.map(([stamp, title, help], i) => (
                  <button
                    key={stamp}
                    onClick={() => {
                      close();
                      jumpTo(i);
                    }}
                  >
                    <small>{stamp}</small>
                    <span>
                      <b>{title}</b>
                      <small>{help}</small>
                    </span>
                    <CaretRight />
                  </button>
                ))}
              </div>
            </>
          )}
          {modal === 'Aksi strip' && (
            <>
              <label>Filter papan per unit{unitChoice}</label>
              <p className="desc">{marked ? group.length + ' strip dipilih' : 'Adegan ' + s.no}</p>
              {tools([
                'Pindahkan strip',
                'Subpapan',
                'Atur unit',
                'Tambah banner',
                'Tutup hari',
                'Bagi hari otomatis',
                'Urutkan strip',
                'Cari dan ganti',
                'Duplikat adegan',
                'Informasi tambahan',
                'Tampilan strip',
                'Impor naskah',
                'Kelola papan',
              ])}
              <button
                onClick={() => {
                  close();
                  open('Stripboard');
                }}
              >
                Buka papan versi ringkas
              </button>
            </>
          )}
          {modal === 'Gunakan sebagai templat' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                try {
                  props.copyProject(fromTemplate(p, String(f.get('title')), String(f.get('date'))));
                  close();
                } catch (err) {
                  say((err as Error).message);
                }
              }}
            >
              <p className="desc">
                Mulai proyek baru dengan kategori, unit, zona waktu, libur mingguan dan tata letak
                laporan proyek ini. Naskah, pemeran, gambar, kontak dan arsip tetap di proyek asal.
              </p>
              <label>
                Judul proyek baru
                <input name="title" required maxLength={120} />
              </label>
              <label>
                Mulai syuting (opsional)
                <input name="date" type="date" />
              </label>
              {dirty && <p role="alert">Simpan proyek aktif dahulu.</p>}
              <button className="solid" disabled={dirty || busy}>
                Buat dari templat
              </button>
            </form>
          )}
          {modal === 'Atur unit' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const title = String(new FormData(e.currentTarget).get('unit')).trim();
                saveChange((q) => {
                  assignUnit(q, group, title);
                });
                filter('');
              }}
            >
              <p>
                Atur unit untuk {group.map((id) => sheet(p, id).scenes).join(', ')}. Kalender dan
                batas hari tetap dipakai bersama. Periksa ulang pemesanan lintas unit sesudahnya.
              </p>
              <label>
                Unit produksi
                <input
                  name="unit"
                  required
                  maxLength={100}
                  list="hp-units"
                  placeholder="Unit kedua"
                  defaultValue={name(p, s.unit)}
                />
              </label>
              <datalist id="hp-units">
                {[...new Set(v.scenes.map((sh) => sh.unit).filter(Boolean))].map((id) => (
                  <option key={id} value={name(p, id)} />
                ))}
              </datalist>
              <button className="solid">Terapkan ke draf</button>
            </form>
          )}
          {modal === 'Pindahkan strip' && (
            <>
              <p className="desc">
                Pindahkan {group.map((id) => sheet(p, id).scenes).join(', ')} ke akhir bagian yang
                dipilih.
              </p>
              <div className="hp-commands">
                <label>
                  Sebelum adegan
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) move(e.target.value);
                    }}
                  >
                    <option value="">Pilih strip tujuan</option>
                    {main.strips
                      .filter((st) => st.sheet && !group.includes(st.sheet))
                      .map((st) => (
                        <option key={st.id} value={st.id}>
                          {sheet(p, st.sheet!).scenes} · {name(p, sheet(p, st.sheet!).set)}
                        </option>
                      ))}
                  </select>
                </label>
                {calendar.list.map((d) =>
                  destination('Hari ' + d.day + ' · ' + calendarDate(d.date), d.boundary),
                )}
                {destination('Belum terjadwal', '')}
                {destination('Cadangan · Boneyard', '', true)}
                <button onClick={() => dialog('Subpapan')}>
                  Ke subpapan lain <ArrowRight />
                </button>
              </div>
              {!calendar.list.length && (
                <button className="solid" onClick={() => request('Bagi hari otomatis')}>
                  Buat hari pertama
                </button>
              )}
            </>
          )}
          {modal === 'Kendala jadwal' && (
            <div className="hp-commands">
              {!issueList.length && <p>Tidak ada kendala pemblokir saat ini.</p>}
              {issueList.map(({ d, issue: x }) => (
                <button
                  key={d.day + x.key}
                  onClick={() => {
                    if (x.key.startsWith('sub/')) {
                      pick(x.key.split('/')[1]);
                      close();
                      show('Breakdown');
                      return;
                    }
                    if (d.ids.length) pick(d.ids[0]);
                    close();
                    open(x.person ? 'Panggilan|' + x.person : x.target);
                  }}
                >
                  H{d.day} · {x.text}
                  <ArrowRight />
                </button>
              ))}
              <button
                onClick={() => {
                  close();
                  open('Lintas unit');
                }}
              >
                Periksa pemesanan lintas unit <CaretRight />
              </button>
            </div>
          )}

          {[
            'Tambah banner',
            'Edit banner',
            'Duplikat adegan',
            'Informasi tambahan',
            'Tutup hari',
            'Bagi hari otomatis',
            'Kelola papan',
            'Urutkan strip',
            'Cari dan ganti',
          ].includes(modal) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  get = (k: string) => String(f.get(k) || '').trim();
                if (modal === 'Tambah banner')
                  saveChange((q) =>
                    addBanner(q, s.id, get('name'), Number(get('duration')), bannerType),
                  );
                if (modal === 'Edit banner')
                  saveChange((q) => {
                    Object.assign(
                      board(q).main.strips.find((x) => x.id === banner)!,
                      {
                        text: get('name'),
                        bannerKind: bannerType,
                        duration: bannerType === 'unit' ? 0 : Number(get('duration')),
                      },
                    );
                  });
                if (modal === 'Duplikat adegan')
                  saveChange((q) => {
                    duplicateSheet(q, s.id, get('name'));
                  }, 'Salinan masuk ke Belum terjadwal.');
                if (modal === 'Informasi tambahan')
                  saveChange((q) => {
                    (prod(q).sceneInfo ??= {})[s.id] = {
                      pages: get('pages'),
                      screen: get('screen'),
                      sunrise: get('sunrise'),
                      sunset: get('sunset'),
                    };
                  });
                if (modal === 'Tutup hari')
                  review({ kind: 'break', sid: s.id, start: get('start') });
                if (modal === 'Bagi hari otomatis')
                  review({
                    kind: 'auto',
                    by: basis,
                    reset: f.has('reset'),
                    minutes: Number(get('minutes')),
                    start: get('start'),
                  });
                if (modal === 'Kelola papan')
                  saveChange(
                    (q) => saveBoard(q, get('name'), f.has('empty')),
                    'Alternatif papan disimpan di draf.',
                  );
                if (modal === 'Urutkan strip')
                  review({
                    kind: 'sort',
                    rules: sorts,
                    day: s.slot?.day || 1,
                    scope: get('range') as 'day' | 'all' | 'free' | 'regroup',
                  });
                if (modal === 'Cari dan ganti')
                  saveChange((q) => {
                    for (const sh of sheets(q))
                      if (group.includes(sh.id) && original(sh.id).includes(match)) {
                        const text = original(sh.id).replaceAll(match, () => replace);
                        if (field === 'synopsis') sh.synopsis = text;
                        else
                          sh[field] = element(q, q.contents.element[sh[field]].category_id, text);
                      }
                  });
              }}
            >
              {modal === 'Kelola papan' && (
                <>
                  <p className="desc">
                    Simpan urutan, banner dan kalender sebagai alternatif. Breakdown tetap dipakai
                    bersama. Tinjau perubahan sebelum memakai susunan lain.
                  </p>
                  {proposals.map((b) => (
                    <div className="hs-row" key={b.id}>
                      <b>{b.title}</b>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          switchLayout('Dua papan');
                          compare(b.id);
                        }}
                      >
                        Bandingkan
                      </button>
                      <button type="button" onClick={() => review({ kind: 'restore', id: b.id })}>
                        Pakai
                      </button>
                    </div>
                  ))}
                  <label>
                    Nama alternatif
                    <input required name="name" maxLength={70} placeholder="Rencana hujan" />
                  </label>
                  <label className="inline">
                    <input type="checkbox" name="empty" />
                    Mulai kosong dengan semua adegan di cadangan
                  </label>
                </>
              )}
              {modal === 'Urutkan strip' && (
                <>
                  <label>
                    Cakupan
                    <select name="range">
                      {s.slot && <option value="day">Hari {s.slot.day}</option>}
                      <option value="all">Semua hari syuting</option>
                      <option value="free">Belum terjadwal</option>
                      <option value="regroup">Susun dari awal · hapus batas & banner unit</option>
                    </select>
                  </label>
                  {sorts.map((r, i) => (
                    <div className="hs-line" key={i}>
                      <b>{i + 1}</b>
                      <select
                        aria-label={'Aturan ' + (i + 1)}
                        value={r.key}
                        onChange={(e) =>
                          rules(
                            sorts.map((x, j) =>
                              i === j ? { ...x, key: e.target.value as SortRule['key'] } : x,
                            ),
                          )
                        }
                      >
                        {Object.entries(sortFields).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={'Urutan ' + (i + 1)}
                        value={Number(r.desc)}
                        onChange={(e) =>
                          rules(
                            sorts.map((x, j) =>
                              i === j ? { ...x, desc: e.target.value === '1' } : x,
                            ),
                          )
                        }
                      >
                        <option value="0">Naik</option>
                        <option value="1">Turun</option>
                      </select>
                      {i > 0 && (
                        <button
                          type="button"
                          aria-label="Hapus aturan"
                          onClick={() => rules(sorts.filter((_, j) => i !== j))}
                        >
                          <X />
                        </button>
                      )}
                    </div>
                  ))}
                  {sorts.length < 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        rules([
                          ...sorts,
                          { key: sorts.length === 1 ? 'set' : 'dayNight', desc: false },
                        ])
                      }
                    >
                      <Plus /> Tambah aturan
                    </button>
                  )}
                  <p className="desc">
                    Semua strip dalam cakupan ikut diurutkan, termasuk yang tersembunyi. Hanya Susun
                    dari awal yang menghapus batas hari dan banner unit, lalu memindahkan banner
                    jadwal ke atas. Simpan alternatif terlebih dahulu.
                  </p>
                </>
              )}
              {['Tambah banner', 'Edit banner', 'Duplikat adegan'].includes(modal) && (
                <label>
                  {modal === 'Duplikat adegan'
                    ? 'Nomor baru untuk salinan ' + s.no
                    : banner
                      ? 'Isi banner'
                      : 'Teks penanda sebelum adegan ' + s.no}
                  <input
                    required
                    name="name"
                    maxLength={120}
                    defaultValue={
                      banner && modal === 'Edit banner'
                        ? main.strips.find((x) => x.id === banner)?.text
                        : ''
                    }
                  />
                </label>
              )}
              {['Tambah banner', 'Edit banner'].includes(modal) && (
                <>
                  <label>
                    Jenis penanda
                    <select
                      value={bannerType}
                      onChange={(e) => setBannerType(e.target.value as typeof bannerType)}
                    >
                      <option value="schedule">Jadwal · tambah waktu</option>
                      <option value="unit">Unit · rekap strip di bawah</option>
                    </select>
                  </label>
                  {bannerType === 'schedule' ? (
                    <>
                      <label>
                        Durasi tambahan (menit)
                        <input
                          name="duration"
                          type="number"
                          min="0"
                          max="1440"
                          defaultValue={main.strips.find((x) => x.id === banner)?.duration || 0}
                        />
                      </label>
                      <p className="desc">
                        Masuk ke jam kru. Jangan hitung ulang jeda yang sudah ada di Jam kerja.
                      </p>
                    </>
                  ) : (
                    <p className="desc">
                      Meringkas adegan sampai penanda unit atau akhir hari. Kalender tetap sama.
                    </p>
                  )}
                </>
              )}
              {modal === 'Edit banner' && (
                <button
                  type="button"
                  onClick={() =>
                    saveChange((q) => {
                      const m = board(q).main;
                      m.strips = m.strips.filter((x) => x.id !== banner);
                    })
                  }
                >
                  Hapus penanda
                </button>
              )}
              {modal === 'Informasi tambahan' && (
                <label>
                  Halaman naskah
                  <input
                    name="pages"
                    maxLength={55}
                    placeholder="15–17"
                    defaultValue={pr.sceneInfo?.[s.id]?.pages}
                  />
                </label>
              )}
              {modal === 'Informasi tambahan' && (
                <>
                  {['screen', 'sunrise', 'sunset'].map((key, i) => (
                    <label key={key}>
                      {['Durasi layar (menit:detik)', 'Matahari terbit', 'Matahari terbenam'][i]}
                      <input
                        name={key}
                        type={i ? 'time' : 'text'}
                        pattern={i ? undefined : '[0-9]+:[0-5][0-9]'}
                        defaultValue={
                          pr.sceneInfo?.[s.id]?.[key as 'screen' | 'sunrise' | 'sunset']
                        }
                      />
                    </label>
                  ))}
                </>
              )}
              {modal === 'Cari dan ganti' && (
                <>
                  <label>
                    Kolom
                    <select
                      value={field}
                      onChange={(e) => setField(e.target.value as typeof field)}
                    >
                      <option value="synopsis">Sinopsis</option>
                      <option value="location">Lokasi</option>
                      <option value="set">Set</option>
                    </select>
                  </label>
                  <label>
                    Cari dalam {group.length} adegan
                    <input required value={match} onChange={(e) => find(e.target.value)} />
                  </label>
                  <label>
                    Ganti dengan
                    <input value={replace} onChange={(e) => sub(e.target.value)} />
                  </label>
                  {group
                    .map((id) => sheet(p, id))
                    .filter((x) => match && original(x.id).includes(match))
                    .map((x) => (
                      <p key={x.id}>
                        {x.scenes} · {original(x.id).replaceAll(match, () => replace)}
                      </p>
                    ))}
                </>
              )}
              {['Tutup hari', 'Bagi hari otomatis'].includes(modal) && (
                <>
                  <label>
                    Tanggal syuting pertama
                    <input
                      required
                      readOnly={!!calendar.list.length}
                      type="date"
                      name="start"
                      defaultValue={iso(main.calendar.prodStart)}
                    />
                  </label>
                  {modal === 'Bagi hari otomatis' ? (
                    <>
                      <label>
                        Patokan pembagian
                        <select
                          value={basis}
                          onChange={(e) => setBasis(e.target.value as typeof basis)}
                        >
                          <option value="minutes">Waktu syuting</option>
                          <option value="pages">Panjang naskah</option>
                          <option value="screen">Durasi layar</option>
                        </select>
                      </label>
                      <label key={basis}>
                        {basis === 'pages'
                          ? 'Target per delapan halaman (8 = 1 halaman)'
                          : basis === 'screen'
                            ? 'Target detik layar per hari'
                            : 'Target menit syuting per hari'}
                        <input
                          name="minutes"
                          type="number"
                          required
                          min="1"
                          max="1440"
                          defaultValue={basis === 'pages' ? 32 : 360}
                        />
                      </label>
                      <label className="inline">
                        <input name="reset" type="checkbox" />
                        Susun ulang seluruh batas hari di subpapan aktif
                      </label>
                      <p className="desc">
                        Tanpa centang, hanya {calendar.unscheduled.length} strip belum terjadwal
                        yang dibagi. Periksa jam kru di pratinjau.
                      </p>
                    </>
                  ) : (
                    <p>Batasi hari setelah adegan {s.no}.</p>
                  )}
                </>
              )}
              <button
                disabled={
                  modal === 'Cari dan ganti' &&
                  !group.some((id) => match && original(id).includes(match))
                }
                className="solid next"
              >
                {['Tutup hari', 'Urutkan strip', 'Bagi hari otomatis'].includes(modal)
                  ? 'Tinjau jadwal'
                  : modal === 'Kelola papan'
                    ? 'Simpan alternatif'
                    : 'Terapkan ke draf'}
              </button>
            </form>
          )}
          {modal === 'Tampilan strip' && (
            <>
              <label>Panel{layoutChoice}</label>
              <label>
                Lebar panel kanan · {span}%
                <input
                  type="range"
                  min={28}
                  max={52}
                  value={span}
                  onChange={(e) => {
                    resize(+e.target.value);
                    remember('planSize', e.target.value);
                  }}
                />
              </label>
              <label>
                Warna
                <select
                  value={color}
                  onChange={(e) => {
                    palette(e.target.value);
                    remember('planColor', e.target.value);
                  }}
                >
                  {['Warna lembut', 'Kontras', 'Monokrom'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={compactRows}
                  onChange={(e) => {
                    density(e.target.checked);
                    remember('planCompact', e.target.checked ? 'yes' : 'no');
                  }}
                />
                Strip satu baris
              </label>
              <h3>Kolom strip</h3>
              <div className="grid2">
                {fields.map((k) => (
                  <label key={k} className="inline">
                    <input
                      type="checkbox"
                      checked={visible.includes(k)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...visible, k]
                          : visible.filter((x) => x !== k);
                        columns(next);
                        remember('planColumns', next.join('|'));
                      }}
                    />
                    {k}
                  </label>
                ))}
              </div>
              <p className="desc">
                Putih untuk interior siang, kuning untuk eksterior siang, biru untuk interior malam,
                hijau untuk eksterior malam, merah muda untuk fajar dan jingga untuk senja.
              </p>
              <button className="solid" onClick={close}>
                Selesai
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </div>
  );
}
