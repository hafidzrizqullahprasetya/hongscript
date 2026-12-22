import { useEffect, useRef, useState } from 'react';
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowRight,
  BookOpen,
  CaretDown,
  CaretLeft,
  Columns,
  DotsThree,
  FileArrowUp,
  FolderOpen,
  ListChecks,
  MagnifyingGlass,
  UserCircle,
  X,
} from '@phosphor-icons/react';
import logo from '../../../../assets/app-icon.png';
import { read, remember, dayKey, matches, mod } from '../../lib/data';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { type Doc, name, prod, sheet, sheets, update } from '../../domain/model';
import { plannerModal, type Address } from '../../domain/routes';
import { screensForTools } from '../../domain/agent/agentTools';
import type { Focus } from '../../domain/agent/agentExecute';
import type { Intent } from '../../domain/agent/hongAgent';
import { board, days, laneKey, laneTitle, planningIssues } from '../../domain/schedule';
import { type Operation, type Proposal, propose } from '../../domain/revisions';
import { nextAction } from '../../domain/nextAction';
import { sceneFlow, type Destination } from '../../domain/sceneFlow';
import { workflow } from '../../domain/workflow';
import { served } from '../account/Account';
import { HongAgent } from '../assistant/AgentPanel';
import { BreakdownView } from '../breakdown/BreakdownView';
import { CalendarPanel } from '../calendar/CalendarPanel';
import { ElementsView } from '../elements/ElementsView';
import { ReportView } from '../reports/ReportView';
import { WorkView } from '../schedule/WorkView';
import { StripboardView } from '../stripboard/StripboardView';
import { ControlHelp, screens, workspaceTabs } from '../workspace/ControlHelp';
import { PlannerModals } from './PlannerModals';
import {
  fields,
  type Page,
  type PlannerBaseProps as Props,
  type PlannerProps,
} from './types';

export type { PlannerProps };

const stages = ['Rincian', 'Kalender', 'Dua papan', 'Papan penuh'];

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

export function Planner(props: Props) {
  const { v, s, pick, open, storageStatus, leave, dirty, canUndo, canRedo, undo, redo, busy } =
    props;
  const p = v.source;
  const pr = prod(p);
  const calendar = days(p);
  const { main, reserve, lanes } = board(p);
  const activeIds = new Set(
    [...main.strips, ...reserve.strips].flatMap((st) => (st.sheet ? [st.sheet] : [])),
  );

  const [basis, setBasis] = useState<'minutes' | 'screen' | 'pages'>('minutes');
  const savedBanner = (r: Address) =>
    r.key === v.key && r.modal === 'Edit banner'
      ? [...main.strips, ...reserve.strips].find((st) => st.type === 'banner' && st.id === r.banner)
      : undefined;
  const [bannerName, setBannerName] = useRouteState((r) => savedBanner(r)?.text ?? '');
  const [extraMinutes, setExtraMinutes] = useRouteState((r) =>
    String(savedBanner(r)?.duration ?? 0),
  );
  const [bannerType, setBannerType] = useRouteState<'unit' | 'schedule'>(
    (r) => savedBanner(r)?.bannerKind ?? 'schedule',
  );
  const [page, setPage] = useRouteState<Page>((r) =>
    r.key === v.key && r.page
      ? r.page
      : props.firstScenes
        ? 'Breakdown'
        : workspaceTabs.find((x) => x === read('page-' + v.key)) || 'Papan',
  );
  const [contextMenu, setContextMenu] = useState(false);
  const [modal, setModal] = useRouteState((r) =>
    savedBanner(r) ? 'Edit banner' : r.key === v.key ? plannerModal(r) : '',
  );
  const [error, say] = useState('');
  const [query, search] = useState('');
  const [unit, filter] = useState('');
  const [layout, layoutSet] = useState(read('planLayout') || 'Rincian');
  const [selected, select] = useState<string[]>([]);
  const [op, preview] = useState<Proposal>();
  const [tip, setTip] = useState(-1);
  const [showFlow, pinFlow] = useState(props.firstScenes);
  const [flowStep, setFlowStep] = useState(() => {
    const saved = props.firstScenes ? null : read('flow-' + v.key);
    return Math.max(
      0,
      sceneFlow.findIndex((stage) => stage.id === saved),
    );
  });
  const [lesson, part] = useState(0);
  const [plan, compare] = useState('schedule');
  const [compactRows, density] = useState(read('planCompact') === 'yes');
  const [color, palette] = useState(read('planColor') || 'Warna lembut');
  const [span, resize] = useState(Math.max(28, Math.min(52, Number(read('planSize')) || 34)));
  const [viewOpen, setViewOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [boardFocus, refocusBoard] = useState(0);
  const [visible, columns] = useState(() =>
    (read('planColumns') ?? fields.slice(0, 6).join('|'))
      .split('|')
      .map((k) => (k === 'Jam' ? 'Jam syuting' : k))
      .filter((k) => fields.includes(k)),
  );
  const [sortRange, setSortRange] = useState('all');
  const [scope, scopeSet] = useState('Semua');
  const [banner, editBanner] = useRouteState((r) => savedBanner(r)?.id ?? '');
  const [incoming, stage] = useState<{ ids: string[]; target: string; before: string } | null>(
    null,
  );
  const [calendarFocus, focusCalendar] = useState<{ date: string }>();
  const [catalogFocus, focusCatalog] = useState<Focus>();
  const [topic, setTopic] = useState<{ chapter: number; step: number }>();
  const [reportRequest, requestReport] = useRouteState((r) => ({
    number: r.report ?? 0,
    request: 0,
  }));
  const [pendingTool, setPendingTool] = useState('');

  useAddress({
    page,
    modal: modal || undefined,
    banner: modal === 'Edit banner' ? banner : undefined,
  });

  const selectionRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const spanRef = useRef(span);
  const lastReveal = useRef(props.reveal);

  const setPanelSize = (value: number, persist = true) => {
    const next = Math.max(28, Math.min(52, Math.round(value)));
    spanRef.current = next;
    resize(next);
    if (persist) remember('planSize', String(next));
  };

  const allIds = v.scenes.map((r) => r.id);
  const multi = allIds.filter((id) => selected.includes(id));
  const group = multi.length ? multi : [s.id];
  const marked = !!multi.length;

  const filtered = v.scenes.filter(
    (sh) =>
      activeIds.has(sh.id) &&
      (!unit || sh.unit === unit) &&
      matches(sh, query) &&
      (scope === 'Semua' || dayKey(sh) === scope),
  );
  const ids = new Set(filtered.map((x) => x.id));
  const waiting = calendar.unscheduled.filter((id) => ids.has(id));
  const matchesInScript =
    page === 'Breakdown'
      ? sheets(p)
          .map((x) => v.scenes.find((r) => r.id === x.id)!)
          .filter((r) => matches(r, query))
      : [];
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
      const nextDoc = update(p, fn);
      days(nextDoc);
      props.apply(nextDoc, note);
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
  const clear = () => {
    search('');
    scopeSet('Semua');
    filter('');
    select([]);
  };
  const move = (before: string, parking = false, moveIds = group) => {
    if (moveIds.length === 1) review({ kind: 'move', sid: moveIds[0], before, reserve: parking });
    else review({ kind: 'many', ids: moveIds, before, reserve: parking });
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
    const targetChapter = workflow[n];
    if (!targetChapter) {
      setTip(-1);
      part(0);
      return;
    }
    setTip(n);
    part(index);
    if (targetChapter.screen !== page) {
      search('');
      select([]);
      scopeSet('Semua');
    }
    show(targetChapter.screen);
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

  function runAgent(action: Intent) {
    switch (action.kind) {
      case 'tool': {
        clear();
        const key = action.name;
        const editor = new Map([
          ['Edit adegan', 'Edit scene'],
          ['Tambah adegan', 'Tambah scene'],
          ['Pecah adegan', 'Pecah scene'],
          ['Tambah elemen', 'Element Manager'],
          ['Pemakaian elemen', 'Pemakaian elemen'],
        ]).get(key);
        if (editor) {
          open(editor);
          return;
        }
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
        if (action.page === 'Kalender' && action.date) focusCalendar({ date: action.date });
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

  useEffect(() => {
    if (page === 'Breakdown' || (page === 'Papan' && layout === 'Dua papan')) {
      const list = selectionRef.current;
      const row = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (list && row && row.offsetHeight) {
        const box = row.getBoundingClientRect();
        const view = list.getBoundingClientRect();
        if (box.top < view.top + (page === 'Papan' ? 75 : 0) || box.bottom > view.bottom)
          list.scrollTop += box.top - view.top - (view.height - box.height) / 2;
      }
    }
  }, [s.id, page, layout, plan, query, scope, unit, boardFocus, pr.revision]);

  useEffect(() => {
    if (page !== 'Papan') return;
    const wrap = listRef.current;
    const node = wrap?.querySelector<HTMLElement>('[data-active="true"]');
    if (!wrap || !node) return;
    const r = node.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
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

  useEffect(() => {
    if (!pendingTool) return;
    setPendingTool('');
    const button = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.hp-app button[data-agent-tool]'),
    ).find((el) => el.dataset.agentTool === pendingTool);
    if (button && !button.disabled) button.click();
    else say('Pilih elemen yang sesuai untuk membuka ' + pendingTool + '.');
  }, [pendingTool]);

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

  const suggestedReport = tip === 14 ? lesson : tip === 15 ? lesson + 5 : undefined;
  const viewProps: PlannerProps = {
    ...props,
    show: navigate,
    review,
    unit,
    unitChoice,
    change: saveChange,
  };
  const inspectorProps = {
    p,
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
  };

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
        <small
          className="hp-state"
          title={
            storageStatus === 'Tersimpan lokal'
              ? 'Simpan otomatis aktif di perangkat ini'
              : storageStatus
          }
          role="status"
          data-unsaved={dirty}
          data-state={storageStatus}
        >
          <span>Draf {pr.revision} · </span>
          {storageStatus}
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
          <button
            type="button"
            aria-label={props.accountName ? 'Akun Google' : 'Akun dan login'}
            aria-description="Buka Ruang kerja untuk masuk, memeriksa salinan akun atau keluar dari Google."
            onClick={() => request('Ruang kerja')}
            className="hp-account"
          >
            {props.accountName ? (
              <b>{Array.from(props.accountName)[0].toUpperCase()}</b>
            ) : (
              <UserCircle />
            )}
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
          <StripboardView
            v={v}
            s={s}
            p={p}
            main={main}
            reserve={reserve}
            lanes={lanes}
            calendar={calendar}
            activeIds={activeIds}
            allIds={allIds}
            filtered={filtered}
            ids={ids}
            waiting={waiting}
            multi={multi}
            group={group}
            marked={marked}
            issueList={issueList}
            query={query}
            search={search}
            unit={unit}
            filter={filter}
            scope={scope}
            scopeSet={scopeSet}
            layout={layout}
            switchLayout={switchLayout}
            layoutChoice={layoutChoice}
            plan={plan}
            compare={compare}
            compactRows={compactRows}
            density={density}
            color={color}
            palette={palette}
            span={span}
            spanRef={spanRef}
            setPanelSize={setPanelSize}
            viewOpen={viewOpen}
            setViewOpen={setViewOpen}
            mobilePanel={mobilePanel}
            setMobilePanel={setMobilePanel}
            boardFocus={boardFocus}
            visible={visible}
            columns={columns}
            listRef={listRef}
            selectionRef={selectionRef}
            select={select}
            choose={choose}
            navigate={navigate}
            open={open}
            dialog={dialog}
            request={request}
            review={review}
            move={move}
            stage={stage}
            setContextMenu={setContextMenu}
            editBanner={editBanner}
            setBannerName={setBannerName}
            setExtraMinutes={setExtraMinutes}
            setBannerType={setBannerType}
            viewProps={viewProps}
            inspectorProps={inspectorProps}
          />
        )}
        {page === 'Breakdown' && (
          <BreakdownView
            {...inspectorProps}
            s={s}
            query={query}
            search={search}
            matchesInScript={matchesInScript}
            selectionRef={selectionRef}
          />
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
      <PlannerModals
        modal={modal}
        v={v}
        s={s}
        p={p}
        main={main}
        lanes={lanes}
        calendar={calendar}
        group={group}
        marked={marked}
        dirty={dirty}
        busy={busy}
        storageStatus={storageStatus}
        error={error}
        say={say}
        query={query}
        unit={unit}
        scope={scope}
        unitChoice={unitChoice}
        contextMenu={contextMenu}
        incoming={incoming}
        op={op}
        issueList={issueList}
        tip={tip}
        lesson={lesson}
        topic={topic}
        flowStep={flowStep}
        basis={basis}
        setBasis={setBasis}
        sortRange={sortRange}
        setSortRange={setSortRange}
        banner={banner}
        bannerName={bannerName}
        setBannerName={setBannerName}
        extraMinutes={extraMinutes}
        setExtraMinutes={setExtraMinutes}
        bannerType={bannerType}
        setBannerType={setBannerType}
        close={close}
        clear={clear}
        pick={pick}
        filter={filter}
        dialog={dialog}
        request={request}
        review={review}
        move={move}
        saveChange={saveChange}
        apply={props.apply}
        copyProject={props.copyProject}
        leave={leave}
        navigate={navigate}
        switchLayout={switchLayout}
        compare={compare}
        startFlow={startFlow}
        hideFlow={hideFlow}
        selectFlow={selectFlow}
        launchFlow={launchFlow}
        nextTip={nextTip}
        setTip={setTip}
        part={part}
      />
    </div>
  );
}
