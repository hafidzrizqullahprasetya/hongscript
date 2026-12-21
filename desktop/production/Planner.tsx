import { served } from './Account';
import { useAddress, useRouteState } from './useAddress';
import { plannerModal, type Address } from './routes';
import { UserCircle } from '@phosphor-icons/react';
import { screensForTools } from './agentTools';
import { RecordActions } from './RecordActions';
import { removeScene, manageAlternative } from './manage';
import { readDuration, ShootDuration } from './ShootDuration';
import { Fragment, useState, useEffect, useRef, type CSSProperties } from 'react';
import {
  ListChecks,
  Clock,
  Hash,
  FilmSlate,
  CalendarBlank,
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
  type Strip,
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
import { ToolMenu } from './Tools';
import { elementGroups } from './ElementPicker';
import './boardControls.css';
import { LanePanel } from './LanePanel';
import { laneOf, transfer } from './lanes';
import { defaultSceneElementCategory, element, sceneCategories } from './projects';
import { days, board, boardRows, calendarDate, dot, planningIssues, laneTitle, laneKey } from './schedule';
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
import type { Focus } from './agentExecute';
import { HongAgent } from './AgentPanel';
import type { Fill, Intent } from './hongAgent';

type Page = keyof typeof screens;
import { workflow } from './workflow';
import { ControlHelp, screens, workspaceTabs } from './ControlHelp';
import { SceneFlow } from './SceneFlowReader';
import { sortDirections, StripSortPreview } from './StripSortPreview';
import { nextAction } from './nextAction';
import { sceneFlow, type Destination } from './sceneFlow';
import { WorkflowReader } from './WorkflowReader';
type Props = {
  accountName?: string;
  prepare: (seed: Fill) => void;
  v: View;
  s: Scene;
  pick: (id: string) => void;
  open: (key: string) => void;
  copyProject: (doc: Doc) => void;
  apply: (doc: Doc, note?: string) => void;
  dirty: boolean;
  busy: boolean;
  storageStatus: string;
  leave: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  firstScenes: boolean;
  reveal?: { scene: string; added?: boolean } | { chapter: number; step: number };
  notice: string;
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
const fields = ['Ruang', 'Waktu', 'Pemain', 'Halaman', 'Durasi', 'Jam syuting', 'Lokasi'];
const widths = [
  '54px',
  '72px',
  'minmax(100px,1fr)',
  '58px',
  '68px',
  '124px',
  'minmax(120px,1fr)',
];
export function Planner(props: Props) {
  const { v, s, pick, open, storageStatus, leave, dirty, canUndo, canRedo, undo, redo, busy } = props;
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
  const savedBanner=(r:Address)=>r.key===v.key && r.modal==='Edit banner'
    ? [...main.strips,...reserve.strips].find(st=>st.type==='banner' && st.id===r.banner) : undefined;
  const [bannerName, setBannerName] = useRouteState(r=>savedBanner(r)?.text??'');
  const [extraMinutes, setExtraMinutes] = useRouteState(r=>String(savedBanner(r)?.duration??0));
  const [bannerType, setBannerType] = useRouteState<'unit' | 'schedule'>(r=>savedBanner(r)?.bannerKind??'schedule');
  const [page, setPage] = useRouteState<Page>(r =>
    r.key===v.key && r.page ? r.page : props.firstScenes
      ? 'Breakdown'
      : workspaceTabs.find((x) => x === read('page-' + v.key)) || 'Papan',
  );
  const [contextMenu, setContextMenu] = useState(false);
  const [modal, setModal] = useRouteState(r=>savedBanner(r)?'Edit banner':r.key===v.key ? plannerModal(r):''),
    [error, say] = useState(''),
    [query, search] = useState(''),
    [unit, filter] = useState(''),
    [layout, layoutSet] = useState(read('planLayout') || 'Rincian'),
    [selected, select] = useState<string[]>([]),
    [op, preview] = useState<Proposal>(),
    [tip, setTip] = useState(-1),
    [showFlow, pinFlow] = useState(props.firstScenes),
    [flowStep, setFlowStep] = useState(() => {
      const saved = props.firstScenes ? null : read('flow-' + v.key);
      return Math.max(
        0,
        sceneFlow.findIndex((stage) => stage.id === saved),
      );
    }),
    [lesson, part] = useState(0),
    [plan, compare] = useState('schedule'),
    [compactRows, density] = useState(read('planCompact') === 'yes'),
    [color, palette] = useState(read('planColor') || 'Warna lembut'),
    [span, resize] = useState(Math.max(28, Math.min(52, Number(read('planSize')) || 34))),
    [viewOpen, setViewOpen] = useState(false),
    [mobilePanel, setMobilePanel] = useState(false),
    [boardFocus, refocusBoard] = useState(0),
    [visible, columns] = useState(
      () => (read('planColumns') ?? fields.slice(0, 6).join('|')).split('|')
        .map((k) => k === 'Jam' ? 'Jam syuting' : k).filter((k) => fields.includes(k)),
    ),
    [sorts, rules] = useState<SortRule[]>([{ key: 'location', desc: false }]),
    [sortRange, setSortRange] = useState('all'),
    [scope, scopeSet] = useState('Semua'),
    [banner, editBanner] = useRouteState(r=>savedBanner(r)?.id??''),
    [match, find] = useState(''),
    [replace, sub] = useState('');
  useAddress({page,modal:modal||undefined,banner:modal==='Edit banner'?banner:undefined});
  const selectionRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const spanRef = useRef(span);
  const setPanelSize = (value: number, persist = true) => {
    const next = Math.max(28, Math.min(52, Math.round(value)));
    spanRef.current = next;
    resize(next);
    if (persist) remember('planSize', String(next));
  };
  const proposals = pr.boards || [];
  const allIds = v.scenes.map((r) => r.id);
  const multi = allIds.filter((id) => selected.includes(id));
  const group = multi.length ? multi : [s.id];
  const marked = !!multi.length;
  const stages = ['Rincian', 'Kalender', 'Dua papan', 'Papan penuh'];
  const [calendarFocus, focusCalendar] = useState<{date:string}>();
  const [catalogFocus, focusCatalog] = useState<Focus>();
  const show = (tab: Page) => {
    if (tab !== 'Elemen') focusCatalog(undefined);
    if (tab !== 'Kalender') focusCalendar(undefined);
    setPage(tab);
    remember('page-' + v.key, tab);
  };
  const dialog = (key: string) => {
    if (key === 'Tampilan strip') {
      setViewOpen(true);
      return;
    }
    if (key === 'Urutkan strip')
      setSortRange(s.slot ? 'day:' + s.slot.day : calendar.unscheduled.length ? 'free' : 'all');
    say('');
    if (!key) setTopic(undefined);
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
      return (err as Error).message;
    }
  };
  const go = (id: string) => {
    pick(id);
    const target = v.scenes.find((x) => x.id === id);
    if (target && !filtered.some((x) => x.id === id)) {
      if (scope !== 'Semua') scopeSet('Semua');
      if (unit && target.unit !== unit) filter('');
      if (query && !matches(target, query)) search('');
    }
  };
  const choose = (id: string) => {
    go(id);
    select([]);
    refocusBoard((n) => n + 1);
    if (layout === 'Kalender' && window.innerWidth < 850) setMobilePanel(true);
  };
  const switchLayout = (key: string) => {
    if (key === 'Dua papan' && key !== layout) compare('schedule');
    layoutSet(key);
    setMobilePanel(key !== 'Papan penuh');
    remember('planLayout', key);
  };
  const filtered = v.scenes.filter(
    (sh) =>
      activeIds.has(sh.id) &&
      (!unit || sh.unit === unit) &&
      matches(sh, query) &&
      (scope === 'Semua' || dayKey(sh) === scope),
  );
  const sortOperation = {
    kind: 'sort' as const,
    rules: sorts,
    scope: sortRange.startsWith('day:') ? ('day' as const) : (sortRange as 'all' | 'free' | 'regroup'),
    day: sortRange.startsWith('day:') ? Number(sortRange.slice(4)) : 1,
  };
  const ids = new Set(filtered.map((x) => x.id));
  const waiting = calendar.unscheduled.filter((id) => ids.has(id));
  const matchesInScript =
    page === 'Breakdown'
      ? sheets(p)
          .map((x) => v.scenes.find((r) => r.id === x.id)!)
          .filter((r) => matches(r, query))
      : [];
  const allowed = visible.filter((x) => fields.includes(x));
  const standard = allowed.join('|') === fields.slice(0, 5).join('|');
  const formGrid =
    '25px 24px 58px minmax(165px,1.5fr) ' + allowed.map((x) => widths[fields.indexOf(x)]).join(' ');
  const narrowWidths = [
    '44px',
    '54px',
    'minmax(57px,1fr)',
    '56px',
    '57px',
    '107px',
    'minmax(90px,1fr)',
  ];
  const narrowCols =
    '17px 19px 44px minmax(112px,1.5fr) ' +
    allowed.map((x) => narrowWidths[fields.indexOf(x)]).join(' ');
  const minimum = (base: number, tracks: string[]) =>
    base +
    allowed.reduce((a, x) => a + Number(tracks[fields.indexOf(x)].match(/\d+/)?.[0] || 0), 0);
  const min = minimum(296, widths);
  const narrowMin = minimum(204, narrowWidths);
  const issueList = calendar.list.flatMap((d) =>
    planningIssues(p, d.day).map((issue) => ({ d, issue })),
  );
  const next = nextAction({
    page,
    active: activeIds.has(s.id),
    reserve: !!s.reserve,
    scene: s.no,
    day: s.slot?.day,
    hasNeeds: s.groups.length > 0,
    days: calendar.list.length,
    pending: calendar.unscheduled.length,
    issues: issueList.length,
  });
  const move = (before: string, parking = false, ids = group) => {
    if (ids.length === 1) review({ kind: 'move', sid: ids[0], before, reserve: parking });
    else review({ kind: 'many', ids, before, reserve: parking });
  };
  const request = (key: string) => {
    if (
      key === 'Proyek lokal' ||
      key === 'Tambah scene' ||
      key === 'Cadangkan proyek' ||
      key === 'Ruang kerja' ||
      key === 'Cari perintah atau scene'
    ) {
      close();
      open(key);
      return;
    }
    if (key === 'Tambah banner') {
      editBanner('');
      setBannerName('');
      setExtraMinutes('0');
      setBannerType('schedule');
    }
    if (key === 'Tutup hari' && main.calendar.prodStart) {
      review({ kind: 'break', sid: s.id });
      return;
    }
    dialog(key);
  };
  const chapter = workflow[tip];
  const currentStep = chapter?.steps[lesson];
  const nextTip = (n: number, index = 0) => {
    close();
    pinFlow(false);
    const next = workflow[n];
    if (!next) {
      setTip(-1);
      part(0);
      return;
    }
    setTip(n);
    part(index);
    if (next.screen !== page) {
      search('');
      select([]);
      scopeSet('Semua');
    }
    show(next.screen);
    if (n === 14 || n === 15)
      requestReport((prev) => ({ ...prev, number: n === 14 ? index : 5 + index }));
  };
  const follow = (tab: Page) => {
    if (tip < 0 || tab === chapter?.screen) return;
    if (tab === 'Laporan') {
      setTip(reportRequest.number < 5 ? 14 : 15);
      part(reportRequest.number < 5 ? reportRequest.number : reportRequest.number - 5);
      return;
    }
    setTip(
      tab === 'Papan' && tip >= 9 && tip <= 11
        ? 10
        : workflow.findIndex((c, i) => i >= 3 && c.screen === tab),
    );
    part(0);
  };
  const navigate = (tab: Page) => {
    show(tab);
    follow(tab);
    if (tab !== page) {
      search('');
      select([]);
      if (tab === 'Papan') scopeSet('Semua');
    }
  };
  const advance = (delta: number) => {
    const i = lesson + delta;
    if (i < 0) nextTip(tip - 1, workflow[tip - 1].steps.length - 1);
    else if (i >= chapter.steps.length) nextTip(tip + 1);
    else nextTip(tip, i);
  };
  useEffect(() => {
    if (page === 'Breakdown' || (page === 'Papan' && layout === 'Dua papan')) {
      const list = selectionRef.current;
      const row = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (list && row && row.offsetHeight) {
        const box = row.getBoundingClientRect(),
          view = list.getBoundingClientRect();
        if (box.top < view.top + (page === 'Papan' ? 75 : 0) || box.bottom > view.bottom)
          list.scrollTop += box.top - view.top - (view.height - box.height) / 2;
      }
    }
  }, [s.id, page, layout, plan, query, scope, unit, boardFocus, pr.revision]);
  useEffect(() => {
    if (page !== 'Papan') return;
    const wrap = listRef.current,
      node = wrap?.querySelector<HTMLElement>('[data-active="true"]');
    if (!wrap || !node) return;
    const r = node.getBoundingClientRect(),
      w = wrap.getBoundingClientRect();
    if (r.top < w.top + 34 || r.bottom > w.bottom - 15) {
      const rows = Array.from(
        wrap.querySelectorAll<HTMLElement>('.hp-strip, .hp-break, .hp-banner, .hs-unscheduled'),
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
  }, [s.id, page, layout, scope, boardFocus, pr.revision]);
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
  const side = (scene: Scene, onBoard = false) => {
    const sequence = onBoard
      ? [...main.strips, ...reserve.strips].flatMap((st) => (st.sheet ? [st.sheet] : []))
      : sheets(p).map((sh) => sh.id);
    const sh = sheet(p, scene.id),
      data = pr.sceneInfo?.[scene.id],
      index = sequence.indexOf(scene.id);
    const group = !onBoard || index < 0
      ? []
      : scene.slot
        ? calendar.list.find((d) => d.day === scene.slot?.day)?.ids ?? []
        : scene.reserve ? calendar.reserve : calendar.unscheduled;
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
            aria-description={onBoard ? 'Buka strip sebelumnya di Papan.' : 'Buka adegan sebelumnya dalam urutan naskah.'}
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
            aria-description={onBoard ? 'Buka strip berikutnya di Papan.' : 'Buka adegan berikutnya dalam urutan naskah.'}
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
            <strong>{scene.no}</strong>
          </div>
          <div className="hp-metrics">
            <div>
              <small>Halaman</small>
              <b>{scene.pages}</b>
            </div>
            <div>
              <small>Durasi syuting</small>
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
            <button
              aria-label="Jumlah & hitung harian"
              aria-description="Isi jumlah per adegan. Rekap hasilnya ada di Laporan, Total per kategori."
              className="hp-link"
              onClick={() => dialog('Jumlah harian')}
            >
              <span>
                <b>Jumlah & hitung harian</b>
                <small>Rekap hasil: Laporan → Total per kategori</small>
              </span>
              <ArrowRight />
            </button>
            <button
              aria-label="Info layar & cahaya"
              aria-description="Catat durasi hasil dan waktu cahaya. Nilainya tampil di rincian adegan; durasi hasil juga dapat dipakai untuk Bagi hari otomatis."
              className="hp-link"
              onClick={() => dialog('Informasi tambahan')}
            >
              <span>
                <b>Info layar & cahaya</b>
                <small>Tampil di rincian adegan · durasi layar untuk Bagi hari otomatis</small>
              </span>
              <ArrowRight />
            </button>
            <button
              aria-label="Detail pemakaian elemen"
              aria-description="Catat pemakai, divisi, waktu persiapan dan kondisi. Rekap jumlah ada di Laporan, Pemakaian elemen; detail kru ada di Papan, arsip hari, lembar Departemen."
              className="hp-link"
              onClick={() => open('Pemakaian elemen')}
            >
              <span>
                <b>Detail pemakaian elemen</b>
                <small>Rekap: Laporan → Pemakaian elemen · detail kru: Papan → arsip hari → Departemen</small>
              </span>
              <ArrowRight />
            </button>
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
        {!(showFlow && next && (next.target === 'Tutup hari' || next.target === 'Pindahkan strip' ||
          next.target === 'Bagi hari otomatis' || next.target === 'Kalender')) && (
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
            {scene.slot ? 'Lihat kalender · Hari ' + scene.slot.day
              : !activeIds.has(scene.id) ? 'Buka subpapan' : 'Masukkan ke jadwal'}
            <ArrowRight />
          </button>
        )}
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
          aria-description="Ubah isi, waktu tambahan atau hapus penanda di antara adegan."
          data-help-group="Penanda di papan"
          className="hp-banner"
          key={st.id}
          onClick={() => {
            editBanner(st.id);
            setBannerName(st.text || '');
            setExtraMinutes(String(st.duration ?? 0));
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
      const start = d.day === 1 ? 0 : main.strips.findIndex((x) => x.id === calendar.list[d.day - 2].boundary) + 1;
      const first = main.strips.slice(start, i).find((x) => x.sheet)?.id ?? st.id;
      return (
        <div
          key={st.id}
          className="hp-break"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, first)}
        >
          <button
            aria-description="Lihat kegiatan dan kendala hari ini di Kalender."
            data-help-group="Hari syuting"
            onClick={() => {
              if (sceneIds[0]) choose(sceneIds[0]);
              navigate('Kalender');
            }}
          >
            <CalendarBlank />
            Hari {d.day}
            <span>{calendarDate(d.date)}</span>
          </button>
          {count > 0 && (
            <button
              aria-description="Periksa peringatan dan temukan adegan yang perlu dipindahkan."
              data-help-group="Kendala hari ini"
              className="hp-warning"
              onClick={() => dialog('Kendala jadwal')}
            >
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
            aria-description="Tinjau penggabungan hari dan dampaknya pada tanggal berikutnya."
            data-help-group="Hapus batas hari"
            aria-label={'Hapus batas Hari ' + d.day}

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
      scene.slot ? dot(scene.slot.start) + '–' + dot(scene.slot.end) : '–',
      scene.place,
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
          setContextMenu(true);
          dialog('Aksi strip');
        }}
        onDoubleClick={() => {
          choose(scene.id);
          navigate('Breakdown');
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button,input')) return;
          choose(scene.id);
        }}
      >
        <DotsSixVertical className="hp-grip" weight="bold" />
        <input
          data-example="Pilih dua adegan untuk dipindahkan bersama."
          aria-description="Centang satu atau beberapa baris untuk memindahkannya atau mengatur unit bersama."
          data-help-group="Pilih strip"
          aria-label={'Pilih strip ' + scene.no}
          type="checkbox"
          checked={multi.includes(scene.id)}
          onChange={toggle}
        />
        <button
          aria-description="Pilih adegan untuk melihat rinciannya. Di ponsel, ketuk nomornya untuk membuka Breakdown."
          data-help-group="Nomor adegan"

          aria-pressed={scene.id === s.id}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) {
              toggle();
              return;
            }
            choose(scene.id);
            if (window.innerWidth < 850 && layout !== 'Kalender') navigate('Breakdown');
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
            className={k === 'Jam syuting' && scene.slot && scene.slot.end >= 1440 ? 'hs-overnight' : undefined}
            title={k === 'Pemain' ? cast.map((c) => c.name).join(', ')
              : k === 'Jam syuting' && !scene.slot ? dayKey(scene)
              : cells[fields.indexOf(k)]}
          >
            {cells[fields.indexOf(k)] || '–'}
          </span>
        ))}
      </div>
    );
  };
  const boardTable = (
    <div className="hp-table" ref={listRef} tabIndex={0} aria-label="Strip jadwal" role="region">
      <div
        className={
          'hp-strips' + (compactRows ? ' compact' : '') + (color === 'Kontras' ? ' contrast' : '')
        }
        data-standard={standard || undefined}
        data-expanded={min > 675 || undefined}
        style={
          {
            '--hp-cols': formGrid,
            '--hs-compact-cols': narrowCols,
            '--hs-compact-min': narrowMin + 'px',
            minWidth: min,
          } as CSSProperties
        }
      >
        <div className="hp-columns">
          <span />
          <input
            data-example="Saring satu lokasi sebelum memilih semua."
            aria-description="Centang semua baris yang terlihat atau batalkan pilihannya."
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
            <button
              aria-description="Cari adegan yang berada di jadwal tim lain."
              className="primary"
              onClick={() => dialog('Subpapan')}
            >
              Buka subpapan
            </button>
          </div>
        )}
        {boardRows(main.strips).map(({ strip: st, index }) => (
          <Fragment key={st.id}>
            {st.sheet && st.sheet === waiting[0] && (
              <div className="hp-bin hs-unscheduled">Belum terjadwal · {waiting.length} adegan</div>
            )}
            {strip(st, index, false)}
          </Fragment>
        ))}
        {scope === 'Semua' && !query && (
          <button
            aria-description="Pindahkan pilihan ke daftar aktif tanpa menentukan hari syuting."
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
            <button
              aria-description="Sisihkan pilihan ke Cadangan agar keluar dari urutan syuting tanpa menghapus adegan."
              onClick={() => move('', true)}
            >
              Pindah ke sini
            </button>
          </div>
        )}
        {reserve.strips.map((st, i) => strip(st, i, true))}
        {!filtered.length && (
          <div className="hs-empty">
            Tidak ada strip yang cocok.{' '}
            <button
              aria-description="Tampilkan semua hari dan unit, serta kosongkan pencarian."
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
  const comparison = sibling || alternate || plan === 'reserve' || plan === 'script' ? plan : 'schedule';
  const compared = new Map<string, string>();
  function comparisonRows(): Strip[] {
    if (sibling) return sibling.strips;
    if (comparison === 'reserve') return reserve.strips;
    if (alternate) {
      for (const lane of [alternate.main, ...(alternate.lanes ?? [])]) {
        const schedule = days(p, lane);
        for (const d of schedule.list)
          for (const id of d.ids) compared.set(id, 'Hari ' + d.day);
        for (const id of schedule.unscheduled) compared.set(id, 'Belum terjadwal');
      }
      for (const st of alternate.reserve.strips) if (st.sheet) compared.set(st.sheet, 'Cadangan');
      return [
        ...alternate.main.strips,
        ...(alternate.lanes ?? []).flatMap((l) => l.strips),
        ...alternate.reserve.strips,
      ];
    }
    if (comparison === 'script') return sheets(p).map(({ id }) => ({ id, sheet: id, type: 'breakdown' }));
    const rows: Strip[] = [];
    const addGroup = (id: string, title: string, group: string[], showEmpty = false) => {
      const visible = group.filter((sid) => ids.has(sid));
      if (!visible.length && !showEmpty) return;
      rows.push({ id, type: 'heading', text: title + (visible.length ? '' : ' · 0 adegan') });
      for (const sid of visible) rows.push({ id: sid, sheet: sid, type: 'breakdown' });
    };
    for (const d of calendar.list) {
      addGroup(d.boundary, 'Hari ' + d.day + ' · ' + calendarDate(d.date), d.ids,
        !query && !unit && scope === 'Semua');
    }
    addGroup('unscheduled', 'Belum terjadwal', calendar.unscheduled);
    addGroup('reserve', 'Cadangan', calendar.reserve);
    return rows;
  }
  const unitChoice = (
    <select
      data-example="Unit utama"
      aria-description="Batasi tampilan pada satu tim syuting. Pilih Semua unit untuk melihat tim lain."
      aria-label="Filter unit"
      value={unit}
      onChange={(e) => filter(e.target.value)}
    >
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
      data-example="Dua papan untuk membandingkan alternatif"
      aria-description="Pilih panel di samping papan, bandingkan dua susunan atau buka papan penuh."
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
    <button
      aria-description={
        reserve
          ? 'Sisihkan adegan ke Cadangan. Periksa dampaknya pada jadwal sebelum menerapkan.'
          : before
            ? 'Tempatkan adegan di akhir hari yang dipilih. Periksa pratinjau sebelum menerapkan.'
            : 'Kembalikan adegan ke papan aktif tanpa tanggal syuting.'
      }
      key={text}
      onClick={() => move(before, reserve)}
    >
      {text}
      <ArrowRight />
    </button>
  );
  const [topic, setTopic] = useState<{ chapter: number; step: number }>();
  function selectFlow(index: number) {
    setFlowStep(index);
    remember('flow-' + v.key, sceneFlow[index].id);
  }
  function startFlow() {
    setTip(-1);
    selectFlow(0);
    pinFlow(read('hideFlow-' + v.key) !== 'yes');
  }
  function hideFlow() {
    remember('hideFlow-' + v.key, 'yes');
    pinFlow(false);
  }
  function readFlow() {
    remember('hideFlow-' + v.key, '');
    setTip(-1);
    pinFlow(true);
    dialog('Alur adegan');
  }
  function launchFlow(target: Destination | 'Tutup hari') {
    close();
    // Actions launched from the guide address the displayed scene, never a hidden selection.
    clear();
    if (typeof target === 'number') {
      requestReport((prev) => ({ number: target, request: prev.request + 1 }));
      show('Laporan');
    } else if (target in screens) {
      show(target as Page);
    } else if (
      target === 'Edit scene' ||
      target === 'Element Manager' ||
      target === 'Pemakaian elemen'
    ) {
      show('Breakdown');
      open(target);
    } else if (target === 'Cadangkan proyek') {
      open(target);
    } else if (target === 'Jumlah harian' || target === 'Informasi tambahan') {
      show('Breakdown');
      request(target);
    } else {
      show('Papan');
      if (target === 'Bagi hari otomatis') schedule();
      else request(target);
    }
  }
  const lastReveal = useRef(props.reveal);
  useEffect(() => {
    const result = props.reveal;
    if (!result || lastReveal.current === result) return;
    lastReveal.current = result;
    if ('chapter' in result) {
      setTopic(result);
      dialog('Panduan penjadwalan');
    } else {
      clear();
      if (result.added) startFlow();
      else navigate('Breakdown');
    }
  }, [props.reveal]);
  const [reportRequest, requestReport] = useRouteState(r=>({number:r.report??0,request:0}));
  function schedule() {
    clear();
    show('Papan');
    if (tip >= 0) {
      setTip(10);
      part(3);
    }
    setBasis('minutes');
    request('Bagi hari otomatis');
  }
  const [pendingTool, setPendingTool] = useState('');
  useEffect(() => {
    if (!pendingTool) return;
    setPendingTool('');
    const button = Array.from(document.querySelectorAll<HTMLButtonElement>('.hp-app button[data-agent-tool]'))
      .find((el) => el.dataset.agentTool === pendingTool);
    if (button && !button.disabled) button.click();
    else say('Pilih elemen yang sesuai untuk membuka ' + pendingTool + '.');
  }, [pendingTool]);
  function runAgent(action: Intent) {
    switch (action.kind) {
      case 'tool': {
        clear();
        const key = action.name;
        const editor = new Map([
          ['Edit adegan', 'Edit scene'], ['Tambah adegan', 'Tambah scene'],
          ['Pecah adegan', 'Pecah scene'], ['Tambah elemen', 'Element Manager'],
          ['Pemakaian elemen', 'Pemakaian elemen'],
        ]).get(key);
        if (editor) { open(editor); return; }
        if (Object.hasOwn(screensForTools, key)) {
          navigate(screensForTools[key as keyof typeof screensForTools]);
          setPendingTool(key);
        } else if (key === 'Bagi hari otomatis') schedule();
        else if (key === 'Alur adegan') readFlow();
        else request(key);
        return;
      }
      case 'topic':
        setTopic(action);
        dialog('Panduan penjadwalan');
        return;
      case 'project':
        return;
      case 'scene':
        props.prepare(action);
        return;
      case 'guide':
        dialog('Panduan penjadwalan');
        return;
      case 'auto':
        schedule();
        return;
      case 'review':
        show('Papan');
        if (tip >= 0) {
          setTip(10);
          part(3);
        }
        review(action.op);
        return;
      case 'duration':
        saveChange((q) => {
          const row = sheet(q, action.sid);
          row.estHours = Math.floor(action.value / 60);
          row.estMinutes = action.value % 60;
        }, 'Durasi diubah. Periksa kembali jadwal.');
        return;
      case 'page':
        if (action.page==='Kalender' && action.date) focusCalendar({date:action.date});
        if (action.sid) {
          clear();
          choose(action.sid);
        }
        if (action.page === 'Laporan') {
          filter('');
          requestReport((prev) => ({ number: action.report ?? 0, request: prev.request + 1 }));
        }
        if (tip >= 0 && action.report !== undefined) {
          setTip(action.report >= 5 ? 15 : 14);
          part(action.report >= 5 ? action.report - 5 : action.report);
        } else follow(action.page);
        show(action.page);
        return;
    }
  }
  // Only point at the actual control for this step.
  const hint: Record<string, number> = {
    '2.0': 0,
    '3.1': 1,
    '5.8': 2,
    '9.1': 3,
    '9.2': 3,
    '9.3': 3,
    '10.1': 4,
    '13.2': 5,
    '16.1': 6,
    '16.3': 6,
  };
  const suggestedReport = tip === 14 ? lesson : tip === 15 ? lesson + 5 : undefined;
  const viewProps = { ...props, show: navigate, review, unit, unitChoice, change: saveChange };
  return (
    <div className="hp-app" data-screen={page}>
      <div className="hp-top">
        <div className="hp-brand">
          <img src={logo} alt="" />
          HongScript
        </div>
        <button
          aria-description="Buka daftar proyek di perangkat, cadangan dan contoh. Perubahan tersimpan otomatis."
          className="hp-project"
          onClick={() => request('Proyek lokal')}
          aria-label="Buka proyek"
        >
          <FolderOpen />
          <b>{v.name}</b>
          <CaretDown />
        </button>
        {lanes.length > 1 && (
          <button
            aria-description="Pilih jadwal tim aktif atau pindahkan adegan ke tim lain."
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
        <HongAgent
          screen={page}
          activeReport={page === 'Laporan' ? (suggestedReport ?? reportRequest.number) : undefined}
          p={p}
          sid={s.id}
          run={runAgent}
          busy={busy}
          reveal={(focus) => {
            navigate('Elemen');
            focusCatalog(focus);
          }}
        />
        <small className="hp-state" title={storageStatus === 'Tersimpan lokal' ? 'Simpan otomatis aktif di perangkat ini' : storageStatus} role="status" data-unsaved={dirty} data-state={storageStatus}>
          <span>Draf {pr.revision} · </span>{storageStatus}
        </small>
        <button
          aria-description={
            'Batalkan perubahan draf terakhir dengan ' + mod + '+Z. Aktif setelah ada perubahan.'
          }
          aria-label="Urungkan"
          disabled={!canUndo}
          onClick={undo}
        >
          <ArrowCounterClockwise />
        </button>
        <button
          aria-description={
            'Kembalikan perubahan yang baru diurungkan. Gunakan ' + mod + '+Shift+Z.'
          }
          aria-label="Ulangi"
          disabled={!canRedo}
          onClick={redo}
        >
          <ArrowClockwise />
        </button>
        <button
          aria-description="Baca alur lengkap, cari nama fitur atau lanjutkan langkah di proyek ini."
          aria-label="Panduan penjadwalan"
          onClick={() => dialog('Panduan penjadwalan')}
        >
          <BookOpen />
          <span>Panduan</span>
        </button>
        {served && (
          <button type="button" aria-label={props.accountName?'Akun Google':'Akun dan login'}
            aria-description="Buka Ruang kerja untuk masuk, memeriksa salinan akun atau keluar dari Google."
            onClick={()=>request('Ruang kerja')} className="hp-account">
            {props.accountName ? <b>{Array.from(props.accountName)[0].toUpperCase()}</b> : <UserCircle />}
          </button>
        )}
        <button
          aria-description="Buka perintah proyek, templat, pencadangan dan pilihan untuk menutup proyek."
          aria-label="Menu proyek"
          onClick={() => dialog('Menu proyek')}
        >
          <DotsThree weight="bold" />
        </button>
      </div>
      <div className="hp-nav" role="navigation" aria-label="Penjadwalan">
        {workspaceTabs.map((tab) => {
          const Icon = screens[tab].Icon;
          return (
            <button
              aria-description={screens[tab].purpose}
              data-tab={tab}
              data-next={(chapter?.screen === tab && page !== tab) || undefined}
              key={tab}
              aria-current={tab === page ? 'page' : undefined}
              onClick={() => {
                navigate(tab);
              }}
            >
              <Icon weight={tab === page ? 'fill' : 'regular'} />
              {tab}
            </button>
          );
        })}
        <span className="hs-grow" />
        <button
          aria-description="Temukan adegan atau perintah dari satu tempat. Gunakan Ctrl atau Cmd + K."

          className="hp-quick"
          onClick={() => open('Cari perintah atau scene')}
        >
          <MagnifyingGlass />
          Cari<kbd>{mod}+K</kbd>
        </button>
        <button
          aria-description="Masukkan naskah dari berkas atau teks dan periksa nomor sebelum menambahkannya."
          className="hp-share"
          hidden={page === 'Breakdown'}
          onClick={() => dialog('Impor naskah')}
        >
          <FileArrowUp />
          Impor naskah
        </button>
      </div>
      {showFlow && next && !modal && (
        <div className="hs-task hf-route">
          <button
            aria-label="Alur adegan"
            aria-description="Baca cara memakai fitur pada adegan ini, dampaknya dan langkah berikutnya."
            onClick={readFlow}
          >
            <ListChecks weight="bold" /> Alur adegan
          </button>
          <div>
            <strong>{next.title}</strong>
            <p>{next.detail}</p>
          </div>
          <button
            className="hf-read"
            aria-description={next.detail}
            onClick={() => launchFlow(next.target)}
          >
            {next.label} <ArrowRight />
          </button>
          <button
            aria-label="Tutup petunjuk"
            aria-description="Sembunyikan petunjuk. Alur adegan tetap bisa dibuka di bilah bawah."
            onClick={hideFlow}
          >
            <X />
          </button>
        </div>
      )}
      {!modal && currentStep && (
        <div className="hs-task hf-task">
          <button
            aria-description="Buka bab dan petunjuk yang sedang kamu ikuti."
            className="hf-chapter"
            onClick={() => dialog('Panduan penjadwalan')}
            aria-label="Baca alur kerja"
          >
            <BookOpen weight="duotone" />
            Bab {tip + 1} · {lesson + 1}/{chapter.steps.length}
          </button>
          <div aria-live="polite">
            <strong>{currentStep[0]}</strong>
            <p>{currentStep[1]}</p>
          </div>
          {tip === 10 && calendar.unscheduled.length > 0 && lesson === 3 && (
            <button
              aria-description="Atur kapasitas per hari agar adegan mendapat jadwal berdasarkan durasi atau halaman."
              className="hs-schedule"
              onClick={schedule}
            >
              Bagi hari otomatis
            </button>
          )}
          {(tip > 2 || lesson > 0) && (
            <button
              aria-description="Baca petunjuk sebelumnya. Data proyek tidak berubah."
              onClick={() => advance(-1)}
              aria-label="Sebelumnya"
            >
              <CaretLeft />
            </button>
          )}
          <button
            aria-description={
              tip === workflow.length - 1 && lesson === chapter.steps.length - 1
                ? 'Akhiri petunjuk. Perubahan tersimpan otomatis.'
                : 'Buka langkah berikutnya setelah memeriksa pekerjaan saat ini. Data tetap bisa diedit.'
            }
            onClick={() => advance(1)}
          >
            {tip === workflow.length - 1 && lesson === chapter.steps.length - 1
              ? 'Selesai'
              : 'Berikutnya'}
            <ArrowRight />
          </button>
          <button
            aria-description="Sembunyikan langkah kerja. Buka Panduan untuk menampilkannya lagi."
            onClick={() => setTip(-1)}
            aria-label="Tutup petunjuk"
          >
            <X />
          </button>
        </div>
      )}
      <div
        className="hp-space"
        data-task={page === chapter?.screen ? hint[tip + '.' + lesson] : undefined}
        key={laneKey(main)}
      >
        {page === 'Papan' && (
          <div className="hp-board-head">
            <div className="hs-line">
              <button
                aria-description="Simpan urutan, penanda dan kalender sebagai pilihan lain atau bandingkan alternatif yang ada."
                className="hp-board-name"
                onClick={() => dialog('Kelola papan')}
              >
                Papan utama
                <CaretDown />
              </button>
              <select
                data-example="Belum terjadwal"
                aria-description="Tampilkan satu hari, semua hari, adegan belum terjadwal atau cadangan."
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
              {unit && (
                <button
                  className="lined"
                  aria-description="Hapus filter unit untuk melihat semua strip."
                  onClick={() => filter('')}
                >
                  {name(p, unit)} <X />
                </button>
              )}
              <div className="hs-grow" />
              <button
                aria-description="Temukan jadwal yang bentrok dengan ketersediaan atau kebutuhan tim lain."
                data-ok={!issueList.length}
                className="hp-count"
                onClick={() => dialog('Kendala jadwal')}
              >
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
                  data-example="12A atau Kedai"
                  aria-description="Cari nomor, tempat atau pemain pada baris papan. Kosongkan untuk menampilkan semua."
                  type="search"
                  aria-label="Cari strip"
                  placeholder="Cari strip"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <button
                aria-description="Tambahkan adegan ke naskah dan pilih posisinya di jadwal."
                data-hint="add"
                className="primary"
                onClick={() => open('Tambah scene')}
              >
                <Plus weight="bold" /> Adegan
              </button>
              <button
                aria-description="Sisipkan penanda sebelum adegan, misalnya istirahat atau perpindahan lokasi."
                className="hp-more-tools"
                onClick={() => request('Tambah banner')}
              >
                <Flag />
                Banner
              </button>
              <button
                aria-description="Tandai adegan terpilih sebagai adegan terakhir hari ini. Lihat perubahan jadwal sebelum menerapkannya."
                data-hint="end"
                className="hp-more-tools"
                onClick={() => request('Tutup hari')}
              >
                <CalendarPlus />
                Akhiri hari
              </button>
              <button
                aria-description="Urutkan baris dengan sampai tiga aturan, misalnya lokasi lalu waktu cerita."
                className="hp-more-tools"
                onClick={() => dialog('Urutkan strip')}
              >
                <ArrowsDownUp />
                Urutkan
              </button>
              <button
                aria-description="Tinjau perubahan hari atau urutan untuk adegan yang dipilih."
                className="hp-more-tools"
                onClick={() => dialog('Pindahkan strip')}
              >
                <ArrowRight />
                Pindah{marked ? ' (' + group.length + ')' : ''}
              </button>
              <span className="hs-grow" />
              <button
                aria-description="Atur susunan panel, warna dan kolom langsung di papan."
                onClick={() => setViewOpen(!viewOpen)}
                aria-expanded={viewOpen}
                aria-controls="board-view-controls"
                aria-label="Tampilan strip"
              >
                <SlidersHorizontal />
                <span className="hp-label">Tampilan</span>
              </button>
              <button
                type="button"
                className="hp-mobile-panel-toggle"
                aria-expanded={mobilePanel && layout !== 'Papan penuh'}
                aria-description="Tampilkan atau sembunyikan panel kedua di bawah papan pada layar kecil."
                onClick={() => {
                  if (layout === 'Papan penuh') {
                    switchLayout('Rincian');
                    setMobilePanel(true);
                  } else setMobilePanel(!mobilePanel);
                }}
              >
                <Columns /> Panel
              </button>
              <button
                aria-description="Atur adegan, jadwal dan tim. Klik kanan baris juga membuka menu ini."
                data-hint="tools"
                onClick={() => {
                  setContextMenu(false);
                  dialog('Aksi strip');
                }}
                aria-label="Aksi strip"
              >
                <DotsThree weight="bold" />
                <span className="hp-label">Lainnya</span>
              </button>
            </div>
            {viewOpen && (
              <section
                id="board-view-controls"
                className="hp-view-controls"
                aria-label="Tampilan papan"
              >
                <div className="hp-view-title">
                  <strong>Tampilan papan</strong>
                  <button
                    type="button"
                    aria-label="Tutup tampilan papan"
                    aria-description="Sembunyikan pengaturan tampilan papan."
                    onClick={() => setViewOpen(false)}
                  >
                    <X />
                  </button>
                </div>
                <div className="hp-view-fields">
                  <label>Panel{layoutChoice}</label>
                  <label>
                    <span className="hp-size-wide">Lebar panel kanan · {span}%</span>
                    <span className="hp-size-small">Tinggi panel bawah · {span}%</span>
                    <input
                      data-example="40% untuk panel rincian"
                      aria-description="Atur ruang panel kedua. Pada layar kecil ukuran berlaku untuk panel di bawah papan."
                      type="range"
                      min={28}
                      max={52}
                      value={span}
                      onChange={(e) => {
                        setPanelSize(+e.target.value);
                      }}
                    />
                  </label>
                  <label>
                    Warna
                    <select
                      data-example="Warna lembut"
                      aria-description="Sesuaikan kontras dan warna baris untuk memudahkan pembacaan."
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
                      data-example="Aktifkan untuk melihat lebih banyak adegan."
                      aria-description="Ringkas tinggi baris agar lebih banyak adegan terlihat."
                      type="checkbox"
                      checked={compactRows}
                      onChange={(e) => {
                        density(e.target.checked);
                        remember('planCompact', e.target.checked ? 'yes' : 'no');
                      }}
                    />
                    Strip satu baris
                  </label>
                  <h3 className="hs-subhead">
                    <Columns />
                    Kolom strip
                  </h3>
                  <p className="hs-mobile-hint">
                    Geser papan ke samping untuk melihat seluruh kolom pilihan.
                  </p>
                  <div className="grid2">
                    {fields.map((k) => (
                      <label key={k} className="inline">
                        <input
                          data-example="Centang lokasi untuk melihat tempat syuting."
                          aria-description="Pilih informasi yang terlihat di tiap baris. Geser papan untuk membaca kolom tambahan."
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
                  {color !== 'Monokrom' && (
                    <ul className="hs-colors" aria-label="Warna strip">
                      {[
                        'INT · Siang',
                        'EXT · Siang',
                        'INT · Malam',
                        'EXT · Malam',
                        'Fajar',
                        'Senja',
                      ].map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
        {page === 'Papan' && (
          <div
            className={'hp-split ' + (layout === 'Papan penuh' ? 'full' : '')}
            data-mobile-panel={(mobilePanel && layout !== 'Papan penuh') || undefined}
            style={{ '--hp-detail-width': span + '%' } as CSSProperties}
          >
            {boardTable}
            {layout !== 'Papan penuh' && (
              <div
                className="hp-panel-resize"
                role="separator"
                aria-label="Lebar panel kanan"
                aria-description="Seret untuk mengubah lebar panel. Gunakan tombol panah saat fokus berada di sini."
                aria-orientation="vertical"
                aria-valuemin={28}
                aria-valuemax={52}
                aria-valuenow={span}
                tabIndex={0}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  e.currentTarget.focus();
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const rect = e.currentTarget.parentElement?.getBoundingClientRect();
                  if (rect?.width)
                    setPanelSize(((rect.right - e.clientX) * 100) / rect.width, false);
                }}
                onLostPointerCapture={() => remember('planSize', String(spanRef.current))}
                onKeyDown={(e) => {
                  const next =
                    e.key === 'ArrowLeft'
                      ? spanRef.current + 1
                      : e.key === 'ArrowRight'
                        ? spanRef.current - 1
                        : e.key === 'Home'
                          ? 28
                          : e.key === 'End'
                            ? 52
                            : null;
                  if (next === null) return;
                  e.preventDefault();
                  setPanelSize(next);
                }}
              />
            )}
            {layout === 'Rincian' && side(s, true)}
            {layout === 'Kalender' && (
              <CalendarPanel {...viewProps} pick={choose} compactView boardFocus={boardFocus} />
            )}
            {layout === 'Dua papan' && (
              <div className="hp-compare" ref={selectionRef} aria-label="Papan pembanding">
                <div className="hs-line">
                  <select
                    data-example="Rencana hujan"
                    aria-description="Urutan syuting mengikuti hari dan filter di kiri. Pilih Urutan naskah untuk membandingkan urutan cerita."
                    aria-label="Bandingkan papan"
                    value={comparison}
                    onChange={(e) => compare(e.target.value)}
                  >
                    <option value="schedule">Urutan syuting</option>
                    <option value="script">Urutan naskah</option>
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
                  <button
                    aria-description="Buat alternatif untuk dibandingkan dengan jadwal utama."
                    className="lined"
                    onClick={() => dialog('Kelola papan')}
                  >
                    <Copy /> Alternatif
                  </button>
                </div>
                {(sibling || plan === 'reserve') && (
                  <button
                    aria-description="Pilih tim tujuan bagi adegan terpilih."
                    className="hs-drop"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => swap(e, sibling ? laneKey(sibling) : 'reserve')}
                    onClick={() => dialog('Subpapan')}
                  >
                    Seret ke sini atau pilih tujuan
                  </button>
                )}
                {comparison === 'script' && (
                  <p className="hs-compare-note">Urutan cerita di naskah. Hari syuting bisa berbeda urutan.</p>
                )}
                {comparison === 'schedule' && !filtered.length && <p className="hs-compare-note">Tidak ada strip yang cocok.</p>}
                {comparisonRows().map((st) =>
                  st.sheet ? (
                    <button
                      aria-description="Pilih adegan di panel kedua untuk melihat atau memindahkannya."
                      data-help-group="Baris subpapan"
                      key={st.id}
                      className="hs-row"
                      aria-pressed={st.sheet === s.id}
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
                      <span>{name(p, sheet(p, st.sheet).set)}</span>
                      <small>
                        {sibling
                          ? laneTitle(sibling)
                          : compared.get(st.sheet) ||
                            (activeIds.has(st.sheet)
                              ? dayKey(v.scenes.find((x) => x.id === st.sheet)!)
                              : 'Di papan lain')}
                      </small>
                    </button>
                  ) : (
                    <b className={st.type === 'heading' ? 'hs-compare-day' : 'hp-bin'} key={st.id}>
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
              <h2 className="hs-list-title">
                <FilmSlate /> Daftar adegan <small>{matchesInScript.length}</small>
              </h2>
              <div className="hs-line">
                <input
                  data-example="12A atau Nara"
                  aria-description="Cari nomor adegan, pemain atau tempat di seluruh naskah."
                  type="search"
                  aria-label="Cari di naskah"
                  placeholder="Cari di naskah"
                  value={query}
                  onChange={(e) => search(e.target.value)}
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
                        {r.no} · {label(r)} · {dayKey(r)}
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
                    <b>{r.no}</b>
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
            {side(s)}
            <div className="hs-side">
              <div className="hs-pane-title hs-needs-title">
                <small>Adegan {s.no}</small>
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
        )}
        {page === 'Kalender' && <CalendarPanel {...viewProps} focus={calendarFocus} />}
        {page === 'DOOD' && <WorkView {...viewProps} />}
        {page === 'Elemen' && <ElementsView {...viewProps} focus={catalogFocus} />}
        {page === 'Laporan' && (
          <ReportView
            key={reportRequest.request}
            initial={suggestedReport ?? reportRequest.number}
            selectReport={(n) => {
              if (tip >= 0 && tip !== 16) {
                setTip(n < 5 ? 14 : 15);
                part(n < 5 ? n : n - 5);
              }
              requestReport((prev) => ({ ...prev, number: n }));
            }}
            schedule={schedule}
            {...viewProps}
          />
        )}
      </div>
      <div className="hp-status">
        <span className={props.notice ? 'hs-feedback' : undefined} role="status">
          {props.notice ||
            (marked ? (
              group.length + ' strip dipilih'
            ) : (
              <>
                <span className="hs-scene-count">{activeIds.size} adegan</span>
                <span className="hs-mobile-storage">
                  {storageStatus === 'Tersimpan lokal' ? 'Tersimpan' : storageStatus}
                </span>
              </>
            ))}
        </span>
        <span>{calendar.list.length} hari</span>
        <span>{calendar.unscheduled.length} belum terjadwal</span>
        <span>{calendar.reserve.length} cadangan</span>
        <span>{pr.zone || 'Periksa zona'}</span>
        {!!(query || unit || scope !== 'Semua' || marked) && (
          <button
            aria-description="Batalkan pilihan baris dan tampilkan semua hari serta unit."
            onClick={clear}
            className="hs-clear"
            title="Reset pilihan dan filter"
          >
            <X />
            Reset pilihan & filter
          </button>
        )}
        <span className="hs-grow" />
        {page === 'Papan' && (
          <button
            aria-description="Tinjau perubahan hari atau urutan untuk adegan yang dipilih."
            className="hp-mobile"
            onClick={() => dialog('Pindahkan strip')}
          >
            <ArrowRight />
            Pindah
          </button>
        )}
        {(!showFlow || !next) && (
          <button
            className="hf-open-flow"
            aria-label="Alur adegan"
            aria-description="Baca urutan kerja setelah menambahkan adegan, dari pemain sampai laporan kru."
            onClick={readFlow}
          >
            <ListChecks /> Alur adegan
          </button>
        )}
        <ControlHelp context={page} />
        <button
          aria-description="Kembali ke beranda setelah menyimpan pekerjaan di perangkat."
          className="hs-exit"
          onClick={() => dialog('Tutup proyek')}
        >
          Tutup proyek
        </button>
      </div>
      {error && !modal && (
        <button
          aria-description="Tutup pesan ini dan periksa kembali perubahan yang gagal."
          className="toast"
          role="alert"
          onClick={() => say('')}
        >
          {error}
        </button>
      )}
      {modal && (
        <Modal key={modal} name={modal} close={close}>
          {modal === 'Pindah antarbagian' && incoming && (
            <>
              <p>
                Pindahkan {incoming.ids.map((id) => sheet(p, id).scenes).join(', ')} ke{' '}
                {incoming.target === 'reserve'
                  ? 'Cadangan'
                  : laneTitle(lanes.find((g) => laneKey(g) === incoming.target)!)}
                . Periksa kembali batas hari dan jam mulai di kedua unit.
              </p>
              <button
                aria-description="Pindahkan baris terpilih ke subpapan tujuan dalam draf aktif."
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
                      throw Error('Perbarui ID figuran melalui Pemakaian elemen terlebih dahulu.');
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
                Adegan {s.no} · Ubah jumlah dan centang hitung harian di sini. Untuk mengubah
                beberapa elemen sekaligus, gunakan daftar ini; untuk rincian satu elemen, buka
                Detail pemakaian elemen. Total harian tersedia di Laporan → Total per kategori.
              </p>
              <div className="hs-quantity">
                {elementGroups(p, members(sheet(p, s.id))).map((g, index) => (
                  <details key={g.id} className="hp-quantity-group" open={index === 0 || undefined}>
                    <summary aria-description="Buka atau lipat rincian jumlah harian untuk kategori ini.">
                      {g.title} · {g.elements.length}
                    </summary>
                    {g.elements.map(({ id }) => (
                      <label key={id}>
                        <input
                          data-example="Hitung mobil yang dipakai bersama sekali per hari."
                          aria-description="Centang jika orang atau barang ini perlu dihitung dalam total hari tersebut."
                          data-help-group="Hitung harian"
                          type="checkbox"
                          name={'daily-' + id}
                          aria-label={'Hitung ' + name(p, id)}
                          defaultChecked={pr.details[s.id].uses[id].daily !== false}
                        />
                        <span className="hs-grow">{name(p, id)}</span>
                        <input
                          data-example="2 untuk dua unit barang"
                          aria-description="Masukkan banyaknya kebutuhan yang dipakai di adegan ini."
                          data-help-group="Jumlah per adegan"
                          type="number"
                          min={1}
                          required
                          name={'count-' + id}
                          aria-label={'Jumlah ' + name(p, id)}
                          defaultValue={pr.details[s.id].uses[id].quantity}
                        />
                      </label>
                    ))}
                  </details>
                ))}
              </div>
              <h3 className="hs-subhead">
                <Plus /> Tambah cepat
              </h3>
              <QuickElement p={p} />
              <div className="grid2">
                <label>
                  Jumlah
                  <input
                    data-example="2 untuk dua sepeda"
                    aria-description="Isi banyaknya orang atau barang yang akan ditambahkan."
                    type="number"
                    min={1}
                    required
                    defaultValue={1}
                    name="qty"
                  />
                </label>
              </div>
              <button
                aria-description="Terapkan jumlah dan pilihan hitung harian pada adegan aktif."
                className="solid"
              >
                Simpan kebutuhan
              </button>
            </form>
          )}
          {modal === 'Subpapan' && (
            <LanePanel
              p={p}
              ids={group}
              pick={pick}
              change={(fn, note) => {
                const issue = saveChange(fn, note);
                if (!issue) clear();
                return issue;
              }}
            />
          )}
          {modal === 'Tinjau jadwal' && op && (
            <ReviewPanel
              p={p}
              proposal={op}
              apply={(doc) => {
                props.apply(doc);
                if (tip >= 0 && ['auto', 'break'].includes(op.op.kind)) {
                  setTip(10);
                  part(7);
                }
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
                let first = '';
                const error = saveChange((q) => {
                  const existing = new Set(sheets(q).map((row) => row.id));
                  fn(q);
                  first = sheets(q).find((row) => !existing.has(row.id))?.id || '';
                });
                if (!error) {
                  clear();
                  if (first) {
                    pick(first);
                    startFlow();
                  }
                }
              }}
            />
          )}
          {modal === 'Menu proyek' && (
            <>
              <p className="desc">
                {v.name} · Draf {pr.revision} · {storageStatus}
                {storageStatus === 'Tersimpan lokal' && (
                  <>
                    <br />
                    Simpan otomatis aktif di perangkat ini.
                  </>
                )}
              </p>
              <button
                aria-description="Temukan adegan atau perintah dengan mengetik nama, lokasi atau nomor."
                className="hs-command-search"
                onClick={() => request('Cari perintah atau scene')}
              >
                <MagnifyingGlass />
                Cari perintah atau adegan<kbd>{mod}+K</kbd>
              </button>
              <RecordActions
                kind="judul proyek"
                name={v.name}
                change={saveChange}
                example="Senja di Glodok"
                rename={(q, title) => {
                  q.name = title;
                }}
              />
              <ToolMenu request={request} />
            </>
          )}
          {modal === 'Tutup proyek' && (
            <>
              <p className="desc">
                Draf {pr.revision} · {storageStatus}. Perubahan yang diterapkan tersimpan otomatis
                di perangkat ini.
              </p>
              <button
                aria-description="Kembali ke beranda setelah penyimpanan selesai."
                className="solid"
                disabled={busy || storageStatus === 'Menyimpan…'}
                onClick={() => {
                  close();
                  leave();
                }}
              >
                {storageStatus === 'Menyimpan…'
                  ? storageStatus
                  : dirty
                    ? 'Unduh salinan'
                    : 'Kembali ke beranda'}
              </button>
            </>
          )}
          {modal === 'Alur adegan' && (
            <SceneFlow
              v={v}
              s={s}
              storageStatus={storageStatus}
              issues={issueList.length}
              step={flowStep}
              select={selectFlow}
              launch={launchFlow}
              finish={() => {
                close();
                hideFlow();
                selectFlow(0);
              }}
            />
          )}
          {modal === 'Panduan penjadwalan' && (
            <WorkflowReader
              start={topic?.chapter ?? Math.max(0, tip)}
              step={topic?.step ?? (tip >= 0 ? lesson : 0)}
              inProject
              action={{ label: 'Ikuti di proyek', open: nextTip }}
            />
          )}
          {modal === 'Aksi strip' && (
            <>
              <div className="hs-action-filter">
                <b>
                  {marked ? group.length + ' strip dipilih' : 'Adegan ' + s.no + ' · ' + label(s)}
                </b>
                {unitChoice}
              </div>
              <ToolMenu board contextMenu={contextMenu} request={request} />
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
                <input
                  data-example="Senja di Glodok 2"
                  aria-description="Beri judul berbeda agar templat asal dan produksi baru mudah dibedakan."
                  name="title"
                  required
                  maxLength={120}
                />
              </label>
              <label>
                Mulai syuting (opsional)
                <input
                  data-example="12 Januari 2027"
                  aria-description="Pilih tanggal mulai untuk produksi baru."
                  name="date"
                  type="date"
                />
              </label>
              {dirty && <p role="alert">Tunggu hingga proyek aktif tersimpan.</p>}
              <button
                aria-description="Salin pengaturan ke proyek baru tanpa membawa naskah lama."
                className="solid"
                disabled={dirty || busy}
              >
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
                batas hari tetap dipakai bersama. Periksa kembali tanggal dan kebutuhan setiap unit.
              </p>
              <label>
                Unit produksi
                <input
                  data-example="Unit kedua"
                  aria-description="Pilih atau ketik nama tim yang akan mengerjakan adegan terpilih."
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
              <button
                aria-description="Tetapkan tim untuk adegan yang dipilih lalu periksa filter unit di papan."
                className="solid"
              >
                Terapkan ke draf
              </button>
            </form>
          )}
          {modal === 'Pindahkan strip' && (
            <>
              <p className="desc">
                Pilih adegan tujuan atau pindahkan{' '}
                {group.map((id) => sheet(p, id).scenes).join(', ')} ke akhir hari.
              </p>
              <div className="hp-commands">
                <label>
                  Sebelum adegan
                  <select
                    data-example="Pilih adegan 12 agar pilihan berada sebelum 12."
                    aria-description="Tempatkan pilihan tepat di atas baris tujuan lalu tinjau jadwalnya."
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
                <button
                  aria-description="Buka pembagian tim untuk memindahkan pilihan ke subpapan lain."
                  onClick={() => dialog('Subpapan')}
                >
                  Ke subpapan lain <ArrowRight />
                </button>
              </div>
              {!calendar.list.length && (
                <button
                  aria-description="Tentukan tanggal awal dan kapasitas untuk membentuk hari syuting pertama."
                  className="solid"
                  onClick={() => request('Bagi hari otomatis')}
                >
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
                  aria-description="Telusuri penyebab peringatan dan periksa jadwal terkait."
                  data-help-group="Daftar kendala"
                  key={d.day + x.key}
                  onClick={() => {
                    if (x.key.startsWith('sub/')) {
                      pick(x.key.split('/')[1]);
                      close();
                      navigate('Breakdown');
                      return;
                    }
                    const sid = x.sceneIds?.[0] ?? d.ids[0];
                    if (sid) pick(sid);
                    close();
                    navigate('Kalender');
                  }}
                >
                  H{d.day} · {x.text}
                  <ArrowRight />
                </button>
              ))}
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
                    minutes: basis === 'minutes' ? readDuration(f) : Number(get('target')),
                    start: get('start'),
                  });
                if (modal === 'Kelola papan')
                  saveChange(
                    (q) => saveBoard(q, get('name'), f.has('empty')),
                    'Alternatif papan disimpan di draf.',
                  );
                if (modal === 'Urutkan strip')
                  review(sortOperation);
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
                        aria-description="Lihat dua susunan berdampingan tanpa mengganti papan aktif."
                        data-help-group="Bandingkan"
                        type="button"
                        onClick={() => {
                          close();
                          switchLayout('Dua papan');
                          compare(b.id);
                        }}
                      >
                        Bandingkan
                      </button>
                      <button
                        aria-description="Periksa dampak mengganti susunan aktif dengan alternatif sebelum menerapkan."
                        data-help-group="Pakai"
                        type="button"
                        onClick={() => review({ kind: 'restore', id: b.id })}
                      >
                        Pakai
                      </button>
                      <RecordActions
                        compact
                        kind="alternatif"
                        name={b.title}
                        change={saveChange}
                        example="Rencana hujan"
                        rename={(q, title) => manageAlternative(q, b.id, title)}
                        remove={(q) => manageAlternative(q, b.id)}
                        impact="Hanya susunan alternatif ini yang akan dihapus. Papan aktif dan daftar adegan tetap tersimpan."
                      />
                    </div>
                  ))}
                  <label>
                    Nama alternatif
                    <input
                      data-example="Rencana hujan"
                      aria-description="Namai susunan ini sesuai skenario, misalnya Rencana hujan."
                      required
                      name="name"
                      maxLength={70}
                      placeholder="Rencana hujan"
                    />
                  </label>
                  <label className="inline">
                    <input
                      data-example="Centang untuk merancang jadwal dari nol."
                      aria-description="Buat alternatif dengan semua adegan di Cadangan agar bisa menyusun dari awal."
                      type="checkbox"
                      name="empty"
                    />
                    Mulai kosong dengan semua adegan di cadangan
                  </label>
                </>
              )}
              {modal === 'Urutkan strip' && (
                <>
                  <h3>1. Pilih bagian Papan</h3>
                  <label>
                    Cakupan
                    <select
                      data-example="Belum terjadwal untuk menjaga hari yang sudah ada"
                      aria-description="Pilih bagian yang akan diurutkan. Susun dari awal juga menghapus batas hari dan penanda unit."
                      name="range"
                      value={sortRange}
                      onChange={(e) => setSortRange(e.target.value)}
                    >
                      {calendar.list.map((d) => (
                        <option key={d.day} value={'day:' + d.day}>
                          Hari {d.day} · {calendarDate(d.date)}
                        </option>
                      ))}
                      <option value="all">Semua hari syuting</option>
                      <option value="free">Belum terjadwal</option>
                      <option value="regroup">Susun dari awal · hapus batas & banner unit</option>
                    </select>
                  </label>
                  <h3>2. Pilih aturan urutan</h3>
                  <p className="desc">Pilih contoh atau atur sendiri. Jika nilainya sama, aturan berikutnya menentukan urutan.</p>
                  <div className="hs-line wrap" aria-label="Contoh urutan">
                    <button type="button" aria-description="Urutkan berdasarkan nomor adegan dari kecil ke besar." onClick={() => rules([{ key: 'scenes', desc: false }])}>
                      Nomor adegan
                    </button>
                    <button type="button" aria-description="Kelompokkan lokasi lalu waktu cerita." onClick={() => rules([{ key: 'location', desc: false }, { key: 'dayNight', desc: false }])}>
                      Lokasi lalu waktu
                    </button>
                    <button type="button" aria-description="Urutkan menurut episode lalu nomor adegan." onClick={() => rules([{ key: 'sequence', desc: false }, { key: 'scenes', desc: false }])}>
                      Episode lalu nomor
                    </button>
                  </div>
                  {sorts.map((r, i) => (
                    <div className="hs-line hs-sort-rule" key={i}>
                      <b>{i + 1}</b>
                      <select
                        data-example="Lokasi, lalu waktu cerita"
                        aria-description="Tentukan kolom pembanding. Aturan berikutnya dipakai jika nilainya sama."
                        data-help-group="Aturan urutan"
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
                          <option key={k} value={k} disabled={sorts.some((x, j) => j !== i && x.key === k)}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select
                        data-example="A–Z untuk lokasi, Tersingkat untuk durasi"
                        aria-description="Pilih nilai yang ingin ditampilkan lebih dulu."
                        data-help-group="Arah urutan"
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
                        {sortDirections(r.key).map((direction, index) => (
                          <option key={index} value={index}>{direction}</option>
                        ))}
                      </select>
                      {i > 0 && (
                        <button
                          aria-description="Buang satu kriteria pengurutan."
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
                      aria-description="Tambahkan pembanding kedua atau ketiga bila ada nilai yang sama."
                      type="button"
                      onClick={() =>
                        rules([
                          ...sorts,
                          { key: (Object.keys(sortFields) as SortRule['key'][]).find((key) => !sorts.some((r) => r.key === key))!, desc: false },
                        ])
                      }
                    >
                      <Plus /> Tambah aturan
                    </button>
                  )}
                  <p className="desc">
                    {sortRange === 'regroup'
                      ? 'Batas hari dan banner unit akan dihapus. Banner jadwal pindah ke atas. Simpan alternatif untuk menjaga susunan lama.'
                      : sortRange === 'all'
                        ? 'Adegan bisa berpindah hari. Batas hari tetap di tempatnya.'
                        : sortRange === 'free'
                          ? 'Adegan yang sudah punya hari tetap di tempatnya.'
                          : 'Hanya urutan adegan dalam hari ini yang berubah.'}
                    {(query || unit || scope !== 'Semua') && ' Strip yang tersembunyi oleh filter tetap ikut diurutkan.'}
                  </p>
                  <StripSortPreview p={p} op={sortOperation} />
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
                    data-example={
                      modal === 'Duplikat adegan'
                        ? '12A'
                        : bannerType === 'unit'
                          ? 'Unit kedua'
                          : 'Pindah lokasi ke pasar'
                    }
                    pattern=".*\S.*"
                    aria-description={
                      modal === 'Duplikat adegan'
                        ? 'Gunakan nomor baru yang belum dipakai pada episode yang sama.'
                        : 'Tulis kegiatan atau nama unit yang akan terlihat pada baris penanda di Papan.'
                    }
                    required
                    name="name"
                    maxLength={120}
                    placeholder={
                      modal === 'Duplikat adegan'
                        ? '12A'
                        : bannerType === 'unit'
                          ? 'Unit kedua'
                          : 'Pindah lokasi ke pasar'
                    }
                    {...(modal === 'Duplikat adegan'
                      ? {}
                      : { value: bannerName, onChange: (e) => setBannerName(e.target.value) })}
                  />
                </label>
              )}
              {['Tambah banner', 'Edit banner'].includes(modal) && (
                <>
                  <label>
                    Jenis penanda
                    <select
                      data-example={
                        bannerType === 'unit'
                          ? 'Unit kedua untuk merangkum kelompok adegan'
                          : 'Jadwal untuk jeda makan siang'
                      }
                      aria-description={
                        bannerType === 'unit'
                          ? 'Unit merangkum adegan hingga penanda unit berikutnya atau akhir hari. Jam tetap sama.'
                          : 'Pilih Jadwal untuk menambah waktu atau Unit untuk mengelompokkan adegan.'
                      }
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
                          data-example="30 untuk pindah lokasi, 0 untuk penanda saja"
                          aria-description="Masukkan durasi jeda atau perpindahan lokasi untuk menghitung ulang jam adegan berikutnya."
                          name="duration"
                          type="number"
                          min="0"
                          max="1440"
                          value={extraMinutes}
                          onChange={(e) => setExtraMinutes(e.target.value)}
                        />
                      </label>
                    </>
                  ) : null}
                  <div className="hs-banner-preview" aria-label="Pratinjau penanda">
                    <Flag weight="fill" />
                    <b>{bannerName.trim() || 'Teks penanda'}</b>
                    <span>
                      {bannerType === 'unit'
                        ? 'Rekap unit'
                        : !Number.isInteger(+extraMinutes) ||
                            +extraMinutes < 0 ||
                            +extraMinutes > 1440
                          ? 'Periksa durasi'
                          : +extraMinutes
                            ? '+' + Number(extraMinutes) + ' menit'
                            : 'Tanpa tambahan waktu'}
                    </span>
                  </div>
                  <p className="desc">
                    {bannerType === 'unit'
                      ? 'Meringkas adegan sampai penanda unit berikutnya atau akhir hari. Jam syuting tetap sama.'
                      : 'Waktu tambahan menggeser jam adegan berikutnya pada hari yang sama.'}
                  </p>
                </>
              )}
              {modal === 'Edit banner' && (
                <button
                  aria-description="Buang baris penanda beserta waktu tambahannya dari draf."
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
                <p className="desc">
                  Durasi layar adalah perkiraan panjang adegan setelah diedit. Durasi syuting tetap
                  dipakai untuk jam di Papan. Waktu terbit dan terbenam hanya acuan cahaya dan tidak
                  menggeser jadwal.
                </p>
              )}
              {modal === 'Informasi tambahan' && (
                <label>
                  Halaman naskah
                  <input
                    data-example="15–17"
                    aria-description="Catat letak adegan di naskah. Isi panjang adegan dalam perdelapan halaman di Edit."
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
                      {['Durasi hasil (menit:detik)', 'Matahari terbit', 'Matahari terbenam'][i]}
                      <input
                        data-example={
                          ['01:30 untuk satu menit tiga puluh detik', '05.45', '17.50'][i]
                        }
                        aria-description={
                          i
                            ? 'Catat jam setempat sebagai acuan cahaya. Periksa sendiri jam syuting di Papan.'
                            : 'Perkirakan panjang adegan setelah disunting dalam menit dan detik, misalnya 01:30. Waktu ini terpisah dari durasi syuting.'
                        }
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
                      data-example="Sinopsis"
                      aria-description="Pilih bagian teks yang akan diperbarui pada adegan terpilih."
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
                    <input
                      data-example="Kedai lama"
                      aria-description="Masukkan teks yang akan diganti. Periksa daftar kecocokan sebelum menerapkan."
                      required
                      value={match}
                      onChange={(e) => find(e.target.value)}
                    />
                  </label>
                  <label>
                    Ganti dengan
                    <input
                      data-example="Kedai Ratih"
                      aria-description="Masukkan teks pengganti. Kosongkan hanya jika teks yang ditemukan memang akan dihapus."
                      value={replace}
                      onChange={(e) => sub(e.target.value)}
                    />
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
                      data-example="12 Januari 2027"
                      aria-description={
                        calendar.list.length
                          ? 'Hari syuting sudah dibuat. Ubah tanggal mulai melalui Kalender → Hari kerja.'
                          : 'Tentukan tanggal acuan hari pertama produksi.'
                      }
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
                          data-example="Waktu syuting untuk membatasi jam kerja"
                          aria-description="Pilih dasar pembagian hari, misalnya lama syuting atau panjang naskah."
                          value={basis}
                          onChange={(e) => setBasis(e.target.value as typeof basis)}
                        >
                          <option value="minutes">Waktu syuting</option>
                          <option value="pages">Panjang naskah</option>
                          <option value="screen">Durasi layar</option>
                        </select>
                      </label>
                      {basis === 'minutes' ? (
                        <ShootDuration title="Target syuting per hari" daily initial={360} />
                      ) : (
                        <label key={basis}>
                          {basis === 'pages'
                            ? 'Target per delapan halaman (8 = 1 halaman)'
                            : 'Target detik layar per hari'}
                          <input
                            data-example={
                              basis === 'pages'
                                ? '32 untuk empat halaman'
                                : '360 untuk enam menit di layar'
                            }
                            aria-description={
                              basis === 'pages'
                                ? 'Hitung seperdelapan halaman per hari. Kalikan jumlah halaman utuh dengan delapan.'
                                : 'Masukkan target durasi hasil akhir per hari dalam detik.'
                            }
                            name="target"
                            type="number"
                            required
                            min="1"
                            max="1440"
                            defaultValue={basis === 'pages' ? 32 : 360}
                          />
                        </label>
                      )}
                      <label className="inline">
                        <input
                          data-example="Centang hanya jika batas hari boleh berubah."
                          aria-description="Centang untuk menyusun ulang hari yang sudah ada. Biarkan kosong agar hanya adegan baru yang dijadwalkan."
                          name="reset"
                          type="checkbox"
                        />
                        Susun ulang seluruh batas hari di subpapan aktif
                      </label>
                      <p className="desc">
                        Biarkan kosong untuk hanya menjadwalkan {calendar.unscheduled.length} adegan
                        yang belum masuk hari syuting. Periksa jam selesai di pratinjau.
                      </p>
                    </>
                  ) : (
                    <p>
                      Adegan {s.no} menjadi adegan terakhir Hari 1. Berikutnya kamu melihat tanggal,
                      jam mulai dan selesai, serta adegan yang ikut berubah. Jadwal belum berubah
                      sampai kamu memilih Terapkan ke draf.
                    </p>
                  )}
                </>
              )}
              <button
                aria-description={
                  modal === 'Kelola papan'
                    ? 'Simpan susunan bernama agar bisa dibandingkan atau digunakan nanti.'
                    : ['Tutup hari', 'Urutkan strip', 'Bagi hari otomatis'].includes(modal)
                      ? 'Periksa tanggal, jam dan kendala dalam pratinjau sebelum menerapkan usulan.'
                      : modal === 'Cari dan ganti'
                        ? 'Ganti teks pada adegan terpilih. Isi kolom pencarian hingga ada kecocokan.'
                        : 'Masukkan perubahan ke draf aktif. Perubahan tersimpan otomatis setelah diterapkan.'
                }
                disabled={
                  modal === 'Cari dan ganti' &&
                  !group.some((id) => match && original(id).includes(match))
                }
                className="solid next"
              >
                {['Tutup hari', 'Urutkan strip', 'Bagi hari otomatis'].includes(modal)
                  ? modal === 'Tutup hari'
                    ? 'Lihat perubahan hari'
                    : 'Tinjau jadwal'
                  : modal === 'Kelola papan'
                    ? 'Simpan alternatif'
                    : 'Terapkan ke draf'}
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </div>
  );
}

function QuickElement({ p }: { p: Doc }) {
  const categories = sceneCategories(p);
  const [group, select] = useState(defaultSceneElementCategory(p));
  return (
    <>
      <label>
        Kategori / divisi
        <select
          name="category"
          value={group}
          required
          data-example="Properti"
          aria-description="Pilih kategori untuk mencari atau menambah elemen."
          onChange={(e) => select(e.target.value)}
        >
          {categories.map(([id, c]) => (
            <option key={id} value={id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nama elemen
        <input
          data-example="Sepeda merah"
          aria-description="Cari nama dalam kategori terpilih atau ketik nama baru."
          name="name"
          list="quick-elements"
          placeholder="Pilih atau ketik nama baru"
        />
        <datalist id="quick-elements">
          {Object.values(p.contents.element)
            .filter((el) => el.category_id === group)
            .map((el) => (
              <option key={el.id} value={el.name} />
            ))}
        </datalist>
      </label>
    </>
  );
}
