import { Choice } from '../../components/ui/select';
import {
  Fragment,
  useRef,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Archive,
  ArrowRight,
  CalendarBlank,
  CalendarPlus,
  CaretDown,
  Copy,
  DotsSixVertical,
  DotsThree,
  Flag,
  MagnifyingGlass,
  Minus,
  PencilSimple,
  Plus,
  Warning,
  X,
} from '@phosphor-icons/react';
import {
  type Scene,
  type View,
  dayKey,
  duration,
  label,
  sceneCode,
  remember,
} from '../../lib/data';
import {
  type Doc,
  type Strip,
  castIds,
  fraction,
  minutes,
  name,
  prod,
  sheet,
  sheets,
} from '../../domain/model';
import {
  board,
  boardRows,
  calendarDate,
  days,
  dot,
  laneKey,
  laneTitle,
} from '../../domain/schedule';
import type { Operation } from '../../domain/revisions';
import { CalendarPanel } from '../calendar/CalendarPanel';
import { SceneInspector, type SceneInspectorProps } from '../breakdown/SceneInspector';
import {
  fields,
  tone,
  when,
  widths,
  type BoardLane,
  type CalendarData,
  type Page,
  type PlannerProps,
  type ScheduleIssue,
  type ShootDay,
} from '../planner/types';

function unitRecap(q: Doc, i: number) {
  let n = 0;
  let total = 0;
  for (const x of board(q).main.strips.slice(i + 1)) {
    if (x.type === 'day' || x.bannerKind === 'unit') break;
    if (x.sheet) {
      n++;
      total += minutes(sheet(q, x.sheet));
    } else total += x.duration || 0;
  }
  return 'Unit · ' + n + ' adegan · ' + duration(total);
}

export type StripboardViewProps = {
  v: View;
  s: Scene;
  p: Doc;
  main: BoardLane;
  reserve: BoardLane;
  lanes: BoardLane[];
  calendar: CalendarData;
  activeIds: Set<string>;
  allIds: string[];
  filtered: Scene[];
  ids: Set<string>;
  waiting: string[];
  multi: string[];
  group: string[];
  marked: boolean;
  issueList: { d: ShootDay; issue: ScheduleIssue }[];
  query: string;
  search: (q: string) => void;
  unit: string;
  filter: (u: string) => void;
  scope: string;
  scopeSet: (s: string) => void;
  layout: string;
  switchLayout: (key: string) => void;
  layoutChoice: ReactNode;
  plan: string;
  compare: (val: string) => void;
  compactRows: boolean;
  color: string;
  span: number;
  spanRef: MutableRefObject<number>;
  setPanelSize: (val: number, persist?: boolean) => void;
  mobilePanel: boolean;
  setMobilePanel: (open: boolean) => void;
  boardFocus: number;
  visible: string[];
  listRef: RefObject<HTMLDivElement | null>;
  selectionRef: RefObject<HTMLDivElement | null>;
  select: (ids: string[]) => void;
  choose: (id: string) => void;
  navigate: (tab: Page) => void;
  open: (key: string) => void;
  dialog: (key: string) => void;
  request: (key: string) => void;
  review: (op: Operation) => void;
  move: (before: string, parking?: boolean, ids?: string[]) => void;
  stage: (data: { ids: string[]; target: string; before: string } | null) => void;
  setContextMenu: (v: boolean) => void;
  editBanner: (id: string) => void;
  setBannerName: (v: string) => void;
  setExtraMinutes: (v: string) => void;
  setBannerType: (v: 'unit' | 'schedule') => void;
  viewProps: PlannerProps;
  inspectorProps: Omit<SceneInspectorProps, 'scene' | 'onBoard'>;
};

export function StripboardView({
  v,
  s,
  p,
  main,
  reserve,
  lanes,
  calendar,
  activeIds,
  allIds,
  filtered,
  ids,
  waiting,
  multi,
  group,
  marked,
  issueList,
  query,
  search,
  unit,
  filter,
  scope,
  scopeSet,
  layout,
  switchLayout,
  layoutChoice,
  plan,
  compare,
  compactRows,
  color,
  span,
  spanRef,
  setPanelSize,
  mobilePanel,
  setMobilePanel,
  boardFocus,
  visible,
  listRef,
  selectionRef,
  select,
  choose,
  navigate,
  open,
  dialog,
  request,
  review,
  move,
  stage,
  setContextMenu,
  editBanner,
  setBannerName,
  setExtraMinutes,
  setBannerType,
  viewProps,
  inspectorProps,
}: StripboardViewProps) {
  const pr = prod(p);
  const pan = useRef<{ x: number; left: number; pointer: number } | null>(null);
  const proposals = pr.boards || [];
  const allowed = visible.filter((x) => fields.includes(x));
  const standard = allowed.join('|') === fields.slice(0, 5).join('|');
  const formGrid =
    '25px 24px 58px minmax(270px,1.5fr) ' + allowed.map((x) => widths[fields.indexOf(x)]).join(' ');
  const narrowWidths = [
    '44px',
    '54px',
    'minmax(57px,1fr)',
    '68px',
    '57px',
    '107px',
    'minmax(90px,1fr)',
  ];
  const narrowCols =
    '17px 19px 54px minmax(176px,1.5fr) ' +
    allowed.map((x) => narrowWidths[fields.indexOf(x)]).join(' ');
  const minimum = (base: number, tracks: string[]) =>
    base +
    allowed.reduce((a, x) => a + Number(tracks[fields.indexOf(x)].match(/\d+/)?.[0] || 0), 0);
  const min = minimum(401, widths);
  const narrowMin = minimum(288, narrowWidths);

  const swap = (e: React.DragEvent, target: string, before = '') => {
    e.preventDefault();
    const id = e.dataTransfer.getData('application/x-hongscript');
    if (!allIds.includes(id)) return;
    stage({ ids: multi.includes(id) ? multi : [id], target, before });
    dialog('Pindah antarbagian');
  };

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
      const start =
        d.day === 1
          ? 0
          : main.strips.findIndex((x) => x.id === calendar.list[d.day - 2].boundary) + 1;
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
    const row = sheet(p, scene.id);
    const cast = castIds(p, row).map((id) => p.contents.element[id]);
    const cells = [
      scene.ie.toUpperCase().replace('INT/EXT', 'I/E'),
      when(scene),
      cast.map((c) => c.boardId).join(', '),
      scene.pages,
      scene.minutes > 0
        ? Math.floor(scene.minutes / 60) + 'j ' + String(scene.minutes % 60).padStart(2, '0') + 'm'
        : '–',
      scene.slot ? dot(scene.slot.start) + '–' + dot(scene.slot.end) : '–',
      scene.place,
    ];
    const toggle = () =>
      select(multi.includes(scene.id) ? multi.filter((x) => x !== scene.id) : [...multi, scene.id]);
    return (
      <div
        className={'hp-strip ' + (color === 'Monokrom' ? 'hp-day' : tone(scene))}
        key={st.id}
        data-active={scene.id === s.id}
        data-checked={multi.includes(scene.id)}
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
        <div
          className="hp-grip"
          draggable
          title="Seret untuk memindahkan adegan"
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-hongscript', scene.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
        >
          <DotsSixVertical weight="bold" />
        </div>
        <input
          data-example="Pilih dua adegan untuk dipindahkan bersama."
          aria-description="Centang satu atau beberapa baris untuk memindahkannya atau mengatur unit bersama."
          data-help-group="Pilih strip"
          aria-label={'Pilih strip ' + sceneCode(scene)}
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
          {sceneCode(scene)}
        </button>
        <div className="hp-set" title={scene.set + ' · ' + scene.synopsis}>
          <b>{label(scene)}</b>
          {!compactRows && <small>{scene.synopsis || scene.place || 'Belum ada sinopsis'}</small>}
        </div>
        {allowed.map((k) => (
          <span
            key={k}
            className={
              k === 'Jam syuting' && scene.slot && scene.slot.end >= 1440
                ? 'hs-overnight'
                : undefined
            }
            title={
              k === 'Durasi' && !scene.minutes
                ? 'Durasi belum diisi'
                : k === 'Pemain'
                  ? cast.map((c) => c.name).join(', ')
                  : k === 'Jam syuting' && !scene.slot
                    ? dayKey(scene)
                    : cells[fields.indexOf(k)]
            }
          >
            {cells[fields.indexOf(k)] || '–'}
          </span>
        ))}
      </div>
    );
  };

  const sibling = lanes.find((g) => 'lane-' + laneKey(g) === plan && g !== main);
  const alternate = proposals.find((b) => b.id === plan);
  const comparison =
    sibling || alternate || plan === 'reserve' || plan === 'script' ? plan : 'schedule';
  const compared = new Map<string, string>();
  function comparisonRows(): Strip[] {
    if (sibling) return sibling.strips;
    if (comparison === 'reserve') return reserve.strips;
    if (alternate) {
      for (const lane of [alternate.main, ...(alternate.lanes ?? [])]) {
        const schedule = days(p, lane);
        for (const d of schedule.list) for (const id of d.ids) compared.set(id, 'Hari ' + d.day);
        for (const id of schedule.unscheduled) compared.set(id, 'Belum terjadwal');
      }
      for (const st of alternate.reserve.strips) if (st.sheet) compared.set(st.sheet, 'Cadangan');
      return [
        ...alternate.main.strips,
        ...(alternate.lanes ?? []).flatMap((l) => l.strips),
        ...alternate.reserve.strips,
      ];
    }
    if (comparison === 'script')
      return sheets(p).map(({ id }) => ({ id, sheet: id, type: 'breakdown' }));
    const rows: Strip[] = [];
    const addGroup = (id: string, title: string, grp: string[], showEmpty = false) => {
      const vis = grp.filter((sid) => ids.has(sid));
      if (!vis.length && !showEmpty) return;
      rows.push({ id, type: 'heading', text: title + (vis.length ? '' : ' · 0 adegan') });
      for (const sid of vis) rows.push({ id: sid, sheet: sid, type: 'breakdown' });
    };
    for (const d of calendar.list) {
      addGroup(
        d.boundary,
        'Hari ' + d.day + ' · ' + calendarDate(d.date),
        d.ids,
        !query && !unit && scope === 'Semua',
      );
    }
    addGroup('unscheduled', 'Belum terjadwal', calendar.unscheduled);
    addGroup('reserve', 'Cadangan', calendar.reserve);
    return rows;
  }

  return (
    <>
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
          <Choice
            data-example="Belum terjadwal"
            aria-description="Tampilkan satu hari, semua hari, adegan belum terjadwal atau cadangan."
            aria-label="Bagian papan"
            value={scope}
            onValueChange={scopeSet}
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
          </Choice>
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
          {issueList.length > 0 && (
            <button
              aria-description="Tinjau bentrok jadwal di papan aktif."
              data-ok="false"
              className="hp-count"
              onClick={() => dialog('Kendala jadwal')}
            >
              <Warning weight="fill" /> {issueList.length} kendala
            </button>
          )}
          {layoutChoice}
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
            aria-description="Tandai adegan terpilih sebagai adegan terakhir hari ini. Lihat perubahan jadwal sebelum menerapkannya."
            data-hint="end"
            onClick={() => request('Tutup hari')}
          >
            <CalendarPlus />
            Akhiri hari
          </button>
          {marked && (
            <button
              className="hp-bulk"
              aria-description="Pindahkan semua strip yang dipilih."
              onClick={() => dialog('Pindahkan strip')}
            >
              <ArrowRight /> Pindah ({group.length})
            </button>
          )}
          <span className="hs-grow" />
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
            {mobilePanel && layout !== 'Papan penuh' ? 'Tutup panel' : 'Buka panel'}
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
      </div>
      <div
        className={'hp-split ' + (layout === 'Papan penuh' ? 'full' : '')}
        data-mobile-panel={(mobilePanel && layout !== 'Papan penuh') || undefined}
        style={{ '--hp-detail-width': span + '%' } as CSSProperties}
      >
        <div
          className="hp-table"
          ref={listRef}
          tabIndex={0}
          aria-label="Strip jadwal"
          aria-description="Seret baris ke kiri atau kanan untuk melihat kolom. Pindahkan adegan dengan gagang titik atau Alt dan panah atas atau bawah pada nomor."
          role="region"
          onPointerDown={(e) => {
            if (
              e.button !== 0 ||
              e.pointerType === 'touch' ||
              (e.target as HTMLElement).closest('input,button,.hp-grip,[draggable=true]')
            )
              return;
            const el = e.currentTarget;
            if (
              el.scrollWidth > el.clientWidth &&
              e.clientY < el.getBoundingClientRect().top + el.clientHeight
            )
              pan.current = { x: e.clientX, left: el.scrollLeft, pointer: e.pointerId };
          }}
          onPointerMove={(e) => {
            const start = pan.current;
            if (!start || start.pointer !== e.pointerId || !(e.buttons & 1)) return;
            const el = e.currentTarget;
            const delta = e.clientX - start.x;
            if (!el.hasPointerCapture(e.pointerId)) {
              if (Math.abs(delta) < 5) return;
              el.setPointerCapture(e.pointerId);
              el.dataset.panning = 'true';
            }
            el.scrollLeft = start.left - delta;
          }}
          onPointerUp={() => {
            pan.current = null;
          }}
          onPointerCancel={() => {
            pan.current = null;
          }}
          onLostPointerCapture={(e) => {
            delete e.currentTarget.dataset.panning;
            pan.current = null;
          }}
        >
          <div
            className={
              'hp-strips' +
              (compactRows ? ' compact' : '') +
              (color === 'Kontras' ? ' contrast' : '')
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
                  <div className="hp-bin hs-unscheduled">
                    Belum terjadwal · {waiting.length} adegan
                  </div>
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
              if (rect?.width) setPanelSize(((rect.right - e.clientX) * 100) / rect.width, false);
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
        {layout === 'Rincian' && <SceneInspector {...inspectorProps} scene={s} onBoard />}
        {layout === 'Kalender' && (
          <CalendarPanel {...viewProps} pick={choose} compactView boardFocus={boardFocus} />
        )}
        {layout === 'Dua papan' && (
          <div className="hp-compare" ref={selectionRef} aria-label="Papan pembanding">
            <div className="hs-line">
              <Choice
                data-example="Rencana hujan"
                aria-description="Urutan syuting mengikuti hari dan filter di kiri. Pilih Urutan naskah untuk membandingkan urutan cerita."
                aria-label="Bandingkan papan"
                value={comparison}
                onValueChange={compare}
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
              </Choice>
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
              <p className="hs-compare-note">
                Urutan cerita di naskah. Hari syuting bisa berbeda urutan.
              </p>
            )}
            {comparison === 'schedule' && !filtered.length && (
              <p className="hs-compare-note">Tidak ada strip yang cocok.</p>
            )}
            {comparisonRows().map((st) =>
              st.sheet ? (
                <button
                  aria-description="Pilih adegan di panel kedua untuk melihat atau memindahkannya."
                  data-help-group="Baris subpapan"
                  key={st.id}
                  className="hs-row"
                  aria-pressed={st.sheet === s.id}
                  draggable={!!sibling || plan === 'reserve'}
                  onDragStart={(e) => e.dataTransfer.setData('application/x-hongscript', st.sheet!)}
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
    </>
  );
}
