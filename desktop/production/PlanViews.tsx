import { useAddress, useRouteState } from './useAddress';
import { screensForTools } from './agentTools';
import { RecordActions } from './RecordActions';
import { ElementPicker, elementGroups } from './ElementPicker';
import { manageCategory, removeElement } from './manage';
import type { Action } from './Documents';
import type { EventTarget } from './planning';
import type { Focus } from './agentExecute';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  X,
  Palette,
  ArrowCounterClockwise,
  CalendarBlank,
  ArrowsCounterClockwise,
  Hash,
  Stack,
  UsersThree,
  FilmSlate,
  FileText,
  UploadSimple,
  CaretLeft,
  CheckCircle,
  ArrowsLeftRight,
  CaretRight,
  Plus,
  Warning,
  SlidersHorizontal,
  ArrowRight,
  Printer,
  DownloadSimple,
  PencilSimple,
  LinkSimple,
  ImageSquare,
  Trash,
} from '@phosphor-icons/react';
import { name, prod, sheet, sheets, type Doc, category } from './model';
import { days, board, laneClashes, calendarDate, slots, dot, planningIssues } from './schedule';
import {
  iso,
  compact,
  calendarTypes,
  calendarTypeOptions,
  eventNames,
  categoryIds,
  values,
  assigned,
  addEvent,
  attach,
} from './planning';
import { downloadExcel } from './workbook';
import { mergeElements, renumber } from './catalog';
import {
  planReport,
  doodSymbols,
  doodCode,
  displayDoodCode,
  reportNames,
  grid,
  castGroup,
  shortDate,
} from './planReports';
import { native } from '../data';
import { reportPdf } from './reportPdf';
import { output, Preview } from './Documents';
import { Modal } from './Modal';
import type { PlannerProps } from './Planner';
import { element } from './projects';
const fmt = (n: number) => String(n).padStart(2, '0');
const now = () => {
  const d = new Date();
  return [d.getFullYear(), fmt(d.getMonth() + 1), fmt(d.getDate())].join('-');
};
const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
function Categories({ p, value, set }: { p: Doc; value: string; set: (id: string) => void }) {
  return (
    <select
      data-example="Pemain"
      aria-description="Pilih kelompok yang akan diperiksa, misalnya Pemain atau Properti."
      aria-label="Kategori"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {categoryIds(p).map((id) => (
        <option value={id} key={id}>
          {p.contents.category[id].name} ({values(p, id).length})
        </option>
      ))}
    </select>
  );
}
export function CalendarPanel({
  v,
  s,
  change,
  review,
  pick,
  show,
  compactView = false,
  boardFocus = 0, focus,
}: PlannerProps & { compactView?: boolean; boardFocus?: number; focus?:{date:string} }) {
  const p = v.source,
    cal = board(p).main.calendar,
    list = days(p).list;
  const activeDate = s.slot?.date || list[0]?.date || iso(cal.prodStart) || now();
  const calendarRef = useRef<HTMLDivElement>(null);
  const [date, setDate] = useRouteState(r=>r.date??activeDate);
  const [withoutDate, setWithoutDate] = useState(compactView && !s.slot);
  const select = (next: string) => {
    setDate(next);
    setWithoutDate(false);
  };
  // The board can reselect the same scene after the calendar was browsed.
  useLayoutEffect(() => {
    if (!compactView) return;
    if (calendarRef.current) calendarRef.current.scrollTop = 0;
    if (s.slot?.date) {
      setDate(s.slot.date);
      setWithoutDate(false);
    } else {
      setWithoutDate(true);
    }
  }, [compactView, s.id, s.slot?.date, boardFocus]);
  const [modal, setModal] = useRouteState(r=>r.modal==='Atur kalender'||r.modal==='Tambah agenda'?r.modal:''),
    [person, setPerson] = useState(''),
    [filter, setFilter] = useState('all');
  useAddress({date,modal:modal||undefined});
  useEffect(()=>{
    if (!focus) return;
    select(focus.date);
    setPerson('');
    setFilter('all');
    const frame=requestAnimationFrame(()=>{
      const target=calendarRef.current?.querySelector<HTMLElement>('.hs-month [aria-pressed="true"][data-date]');
      if (target?.dataset.date===focus.date) {
        target.classList.add('hai-destination');
        target.scrollIntoView({block:'nearest'});
      }
    });
    const box=calendarRef.current;
    const clear=()=>box?.querySelector('[data-date].hai-destination')?.classList.remove('hai-destination');
    const timer=setTimeout(clear,2100);
    return ()=>{cancelAnimationFrame(frame);clearTimeout(timer);clear();};
  },[focus]);
  const first = date.slice(0, 7) + '-01';
  const last = new Date(first);
  const offset = (last.getUTCDay() + 6) % 7;
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const dayCount = last.getUTCDate();
  const cells = Math.ceil((offset + dayCount) / 7) * 7;
  const d = list.find((x) => x.date === date);
  const flags = Object.entries(p.contents.redflag);
  const hit = (sid: string) => !person || assigned(sheet(p, sid), person);
  const eventsAt = (k: string) =>
    cal.events.filter(
      (e) => (!person || e.elements.includes(person)) && e.startDate <= k && e.endDate >= k,
    );
  const flagsAt = (k: string) =>
    flags.filter(
      ([, f]) => (!person || f.elementId === person) && f.startDate <= k && f.endDate >= k,
    );
  const issuesAt = (day: number) =>
    planningIssues(p, day).filter((issue) => {
      if (!person) return true;
      const parts = issue.key.split('/');
      return (parts[0] === 'sub' ? parts[3] : parts[1]) === person;
    });
  const shift = (n: number) => {
    const x = new Date(first);
    x.setUTCMonth(x.getUTCMonth() + n);
    select(x.toISOString().slice(0, 10));
  };
  const issues = d && ['all', 'alert'].includes(filter) ? issuesAt(d.day) : [];
  return (
    <div ref={calendarRef} className={'hs-calendar' + (compactView ? ' small' : '')}>
      <div className="hs-month">
        <div className="hs-line">
          <button
            aria-description="Buka tanggal 1 bulan sebelumnya."
            aria-label="Bulan sebelumnya"
            onClick={() => shift(-1)}
          >
            <CaretLeft />
          </button>
          <h2>
            {new Date(first + 'T12:00:00Z').toLocaleDateString('id-ID', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </h2>
          <button
            aria-description="Buka tanggal 1 bulan berikutnya."
            aria-label="Bulan berikutnya"
            onClick={() => shift(1)}
          >
            <CaretRight />
          </button>
          <div className="hs-grow" />
          <button
            aria-description="Kembali ke tanggal adegan, hari syuting pertama atau awal produksi. Jika belum diatur, buka hari ini."
            className="hs-today"
            onClick={() => select(activeDate)}
          >
            <CalendarBlank />
            Hari aktif
          </button>
          {!compactView && (
            <select
              data-example="Nara"
              aria-description="Tampilkan kegiatan untuk satu pemain atau kebutuhan tertentu."
              aria-label="Filter elemen kalender"
              style={{ maxWidth: 165 }}
              value={person}
              onChange={(e) => setPerson(e.target.value)}
            >
              <option value="">Semua elemen</option>
              {categoryIds(p).map((id) => (
                <optgroup key={id} label={p.contents.category[id].name}>
                  {values(p, id).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
          {!compactView && (
            <select
              data-example="Kendala untuk mencari bentrok"
              aria-description="Saring isi kalender menurut jenis kegiatan."
              aria-label="Filter kalender"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Semua kegiatan</option>
              <option value="shoot">Syuting</option>
              <option value="extra">Agenda</option>
              <option value="alert">Kendala</option>
            </select>
          )}
        </div>
        <div className="hs-week">
          {weekdays.map((x) => (
            <b key={x}>{x}</b>
          ))}
        </div>
        <div className="hs-month-grid">
          {Array.from({ length: cells }, (_, i) => {
            const number = i - offset + 1;
            if (number < 1 || number > dayCount)
              return <span key={'blank-' + i} className="hs-month-blank" aria-hidden="true" />;
            const key = first.slice(0, 8) + String(number).padStart(2, '0'),
              k = compact(key),
              day = list.find((r) => r.date === key),
              special = cal.specialDays[k],
              kind =
                calendarTypes[special] || (!special && cal.daysOff & (1 << (i % 7)) ? 'Libur' : '');
            const events = eventsAt(k),
              count = flagsAt(k).length;
            const clashes = day && ['all', 'alert'].includes(filter) ? issuesAt(day.day).length : 0;
            return (
              <button
                aria-description="Pilih tanggal untuk melihat jadwal dan kendala. Klik kanan untuk menambah agenda."
                data-help-group="Tanggal kalender" data-date={key}
                key={key}
                aria-label={calendarDate(key)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  select(key);
                  setModal('Tambah agenda');
                }}
                onDragOver={(e) => {
                  if (day) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sid = e.dataTransfer.getData('application/x-hongscript');
                  if (day && v.scenes.some((s) => s.id === sid))
                    review({ kind: 'move', sid, before: day.boundary, reserve: false });
                }}
                aria-pressed={!withoutDate && date === key}
                className={kind === 'Libur' ? 'holiday' : ''}
                onClick={() => {
                  select(key);
                  const candidates = day?.ids.filter(hit) ?? [];
                  if (candidates.length && (compactView || !candidates.includes(s.id)))
                    pick(candidates.includes(s.id) ? s.id : candidates[0]);
                }}
              >
                <b>{number}</b>
                {day && (!person || day.ids.some(hit)) && ['all', 'shoot'].includes(filter) && (
                  <strong>
                    H{day.day}
                    <em> · {day.ids.filter(hit).length} adegan</em>
                  </strong>
                )}
                {kind && filter === 'all' && <small>{kind}</small>}
                {!!events.length && ['all', 'extra'].includes(filter) && (
                  <small
                    style={{
                      borderLeft: events[0].color ? '4px solid ' + events[0].color : undefined,
                      paddingLeft: 3,
                    }}
                  >
                    {eventNames[events[0].type] || 'Agenda'}
                    {events.length > 1 ? ' +' + (events.length - 1) : ''}
                  </small>
                )}
                {(count > 0 || clashes > 0) && ['all', 'alert'].includes(filter) && (
                  <i title={clashes ? clashes + ' kendala' : 'Batas ketersediaan'}>
                    {clashes ? (
                      <>
                        <span className="hs-flag-short">!</span>
                        {clashes}
                        <span className="hs-flag-text"> kendala</span>
                      </>
                    ) : (
                      'Batas'
                    )}
                  </i>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="hs-side">
        {withoutDate ? (
          <div className="hs-pane-title">
            <h2>Adegan {s.no}</h2>
            <small>{s.reserve ? 'Di Cadangan' : 'Belum terjadwal'}</small>
          </div>
        ) : (
          <>
            <div className="hs-pane-title">
              <h2>{calendarDate(date)}</h2>
              <small>
                {d
                  ? 'Hari ' + d.day + ' · ' + d.ids.filter(hit).length + ' adegan'
                  : calendarTypes[cal.specialDays[compact(date)]] || 'Tidak ada adegan terjadwal'}
              </small>
            </div>
            <div className="hs-line wrap">
              <button
                aria-description="Catat fitting, perjalanan, rapat atau waktu ketika pemain dan kebutuhan tidak tersedia."
                className="primary"
                data-agent-tool="Tambah agenda"
                onClick={() => setModal('Tambah agenda')}
              >
                <Plus /> Agenda
              </button>
              <button
                aria-description="Tentukan awal produksi, hari libur rutin dan pengecualian tanggal."
                data-hint="calendar"
                className="lined"
                data-agent-tool="Atur kalender"
                onClick={() => setModal('Atur kalender')}
              >
                <SlidersHorizontal /> Hari kerja
              </button>
            </div>
            {issues.map((x) => (
              <button
                aria-description="Telusuri adegan atau kebutuhan yang menyebabkan bentrok."
                data-help-group="Peringatan di kalender"
                className="hs-problem"
                key={x.key}
                onClick={() => {
                  if (x.key.startsWith('sub/')) {
                    pick(x.key.split('/')[1]);
                    show('Breakdown');
                    return;
                  }
                  const sid =
                    d?.ids.find((id) => assigned(sheet(p, id), x.key.split('/')[1])) ?? d?.ids[0];
                  if (sid) pick(sid);
                  show('Breakdown');
                }}
              >
                <Warning />
                {x.text}
              </button>
            ))}
            {['all', 'alert'].includes(filter) && flagsAt(compact(date)).map(([key, f]) => (
              <div className="hs-row" key={key}>
                <span>
                  <b>{name(p, f.elementId)}</b> Tidak tersedia
                  <br />
                  {f.note}
                </span>
                <EditEvent p={p} editing={{ flag: key }} change={change} select={select} />
                <button
                  aria-description="Cabut larangan pada tanggal terkait. Periksa lagi kendala di Papan."
                  aria-label="Hapus batas"
                  onClick={() =>
                    change((q) => {
                      delete q.contents.redflag[key];
                    })
                  }
                >
                  <Trash />
                </button>
              </div>
            ))}
            {['all', 'extra'].includes(filter) && eventsAt(compact(date)).map((e, i) => (
              <div key={i} className="hs-row">
                <span>
                  <b>{eventNames[e.type] || e.type}</b> · {e.note}
                  <br />
                  {e.elements.map((id) => name(p, id)).join(', ')}
                </span>
                <EditEvent
                  p={p}
                  editing={{ index: cal.events.indexOf(e) }}
                  change={change}
                  select={select}
                />
                <button
                  aria-description="Keluarkan kegiatan ini dari kalender. Gunakan Urungkan jika salah."
                  aria-label="Hapus agenda"
                  onClick={() =>
                    change((q) => {
                      board(q).main.calendar.events.splice(cal.events.indexOf(e), 1);
                    })
                  }
                >
                  <Trash />
                </button>
              </div>
            ))}
            {d && ['all', 'shoot'].includes(filter) &&
              slots(p, d.day)
                .timed.filter((x) => hit(x.s.id))
                .map((t) => (
                  <button
                    aria-description="Buka rincian adegan ini di Breakdown."
                    data-help-group="Jadwal pada tanggal ini"
                    className="hs-row"
                    aria-current={t.s.id === s.id ? 'true' : undefined}
                    key={t.s.id}
                    onClick={() => {
                      pick(t.s.id);
                      show('Breakdown');
                    }}
                  >
                    <b>{dot(t.start)}</b>
                    <span>
                      {t.s.scenes} · {name(p, t.s.set)}
                    </span>
                    <ArrowRight />
                  </button>
                ))}
            {!d && (
              <button
                aria-description="Buka Papan untuk menentukan adegan dan batas hari syuting."
                onClick={() => show('Papan')}
              >
                Susun dari papan <ArrowRight />
              </button>
            )}
          </>
        )}
      </div>
      {modal && (
        <Modal name={modal} close={() => setModal('')}>
          {modal === 'Atur kalender' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setModal('');
                review({
                  kind: 'calendar',
                  date,
                  value: String(f.get('kind')),
                  start: String(f.get('start')),
                  week: f.getAll('off').reduce<number>((a, n) => a + (1 << Number(n)), 0),
                });
              }}
            >
              <label>
                Mulai produksi
                <input
                  data-example="12 Januari 2027"
                  aria-description="Pilih tanggal yang menjadi acuan hari syuting pertama."
                  type="date"
                  name="start"
                  required
                  defaultValue={iso(cal.prodStart) || date}
                />
              </label>
              <label>
                {calendarDate(date)}
                <select
                  data-example="Kerja jika hari libur ini tetap dipakai syuting"
                  aria-description="Tetapkan pengecualian pada tanggal ini atau ikuti jadwal mingguan."
                  name="kind"
                  defaultValue={
                    cal.specialDays[compact(date)] === 'holiday'
                      ? 'offday'
                      : cal.specialDays[compact(date)] || ''
                  }
                >
                  <option value="">Ikuti minggu kerja</option>
                  {calendarTypeOptions.map(([key, title]) => (
                    <option key={key} value={key}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              <p>Libur setiap minggu</p>
              <div className="hs-line wrap">
                {weekdays.map((day, i) => (
                  <label className="inline" key={day}>
                    <input
                      data-example="Centang Min untuk libur setiap Minggu."
                      aria-description="Centang hari tanpa syuting yang berulang setiap minggu."
                      name="off"
                      type="checkbox"
                      value={i}
                      defaultChecked={!!(cal.daysOff & (1 << i))}
                    />
                    {day}
                  </label>
                ))}
              </div>
              <button
                aria-description="Periksa pengaruh hari libur dan tanggal mulai terhadap jadwal sebelum menerapkan."
                className="solid next"
              >
                Tinjau kalender
              </button>
            </form>
          ) : (
            <EventForm
              p={p}
              date={date}
              apply={(fn, start) => {
                const issue = change(fn);
                if (issue) return issue;
                select(start);
                setModal('');
              }}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
const colors = [
  ['Merah', '#cc2334'],
  ['Jingga', '#d7641d'],
  ['Hijau', '#128064'],
  ['Biru', '#2466cd'],
  ['Ungu', '#7147c7'],
  ['Abu gelap', '#424651'],
];

function AgendaColor({ initial }: { initial?: string }) {
  const [color, setColor] = useState(
    initial && /^#[0-9a-f]{6}$/i.test(initial) ? initial : colors[0][1],
  );
  return (
    <fieldset className="hs-swatches">
      <legend>Warna agenda</legend>
      <div>
        {colors.map(([title, value]) => (
          <button
            aria-description="Tandai kegiatan dengan warna agar mudah dikenali di kalender."
            data-help-group="Warna agenda"
            key={value}
            type="button"
            style={{ backgroundColor: value }}
            aria-pressed={color === value}
            aria-label={title}
            title={title}
            onClick={() => setColor(value)}
          >
            {color === value && <Check weight="bold" />}
          </button>
        ))}
        <label title="Pilih warna lain" style={{ borderColor: color }}>
          <Palette />
          <input
            data-example="Biru untuk rapat"
            aria-description="Tentukan warna khusus jika pilihan yang tersedia kurang sesuai."
            type="color"
            aria-label="Pilih warna lain"
            name="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </label>
      </div>
    </fieldset>
  );
}

function EventElements({ p, initial }: { p: Doc; initial: string[] }) {
  const [choice, select] = useState<string[]>(initial);
  const [term, query] = useState('');
  const search = term.toLowerCase().trim();
  const groups = elementGroups(p, Object.keys(p.contents.element))
    .map((g) => ({
      ...g,
      elements: g.elements.filter((x) => (x.name + ' ' + g.title).toLowerCase().includes(search)),
    }))
    .filter((g) => g.elements.length)
    .sort(
      (a, b) =>
        Number(p.contents.category[b.id].code === 'castMember') -
        Number(p.contents.category[a.id].code === 'castMember'),
    );
  const [expanded, expand] = useState(
    p.contents.element[initial[0]]?.category_id ||
      groups.find((g) => p.contents.category[g.id].code === 'castMember')?.id ||
      groups[0]?.id ||
      '',
  );
  const remove = (key: string) => select((prev) => prev.filter((x) => x !== key));
  return (
    <fieldset className="hs-associated">
      <legend>
        Elemen terkait <span>{choice.length} dipilih</span>
      </legend>
      {choice.length > 0 && (
        <div className="hs-picked">
          {choice.map((key) => (
            <button
              aria-description="Batalkan pilihan nama ini untuk kegiatan yang sedang disusun."
              data-help-group="Keluarkan dari agenda"
              key={key}
              type="button"
              onClick={() => remove(key)}
              aria-label={'Lepas ' + name(p, key)}
            >
              {name(p, key)}
              <X />
            </button>
          ))}
        </div>
      )}
      {choice.map((key) => (
        <input key={key} type="hidden" name="element" value={key} />
      ))}
      <input
        data-example="Nara"
        aria-description="Cari pemain, barang atau kategori yang terkait dengan agenda."
        type="search"
        autoComplete="off"
        aria-label="Cari elemen terkait"
        placeholder="Cari pemain, properti atau kategori"
        value={term}
        onChange={(e) => {
          query(e.target.value);
          expand('');
        }}
      />
      <div className="hs-associated-list">
        {groups.map((g) => {
          const open = expanded === g.id || (!!search && !expanded && groups[0]?.id === g.id);
          return (
            <div key={g.id} className="hs-element-group">
              <button
                type="button"
                aria-expanded={open}
                aria-description="Buka kategori untuk memilih elemen terkait."
                onClick={() => expand(open ? '-' : g.id)}
              >
                <span>{g.title}</span>
                <small>
                  {g.elements.filter((x) => choice.includes(x.id)).length} dipilih ·{' '}
                  {g.elements.length} elemen
                </small>
              </button>
              {open &&
                g.elements.map((x) => (
                  <label key={x.id}>
                    <input
                      data-example="Centang semua pemeran yang ikut fitting."
                      aria-description="Pilih nama yang terlibat agar kegiatan muncul di jadwalnya."
                      data-help-group="Peserta dan kebutuhan"
                      type="checkbox"
                      aria-label={x.name}
                      checked={choice.includes(x.id)}
                      onChange={(e) =>
                        e.target.checked ? select((prev) => [...prev, x.id]) : remove(x.id)
                      }
                    />
                    <span>{x.name}</span>
                  </label>
                ))}
            </div>
          );
        })}
        {!groups.length && <p>Tidak ada hasil. Coba nama atau kategori lain.</p>}
      </div>
    </fieldset>
  );
}
function EditEvent({
  p,
  editing,
  change,
  select,
}: {
  p: Doc;
  editing: EventTarget;
  change: Action;
  select?: (date: string) => void;
}) {
  const label = 'flag' in editing ? 'Edit batas' : 'Edit agenda';
  const event = 'flag' in editing ? editing.flag : String(editing.index);
  const [open,show]=useRouteState(r=>r.modal===label && r.event===event);
  useAddress({modal:label,event},open);
  return (
    <>
      <button
        type="button"
        className="hs-event-edit"
        aria-label={label}
        title={label}
        aria-description="Perbarui tanggal, elemen terkait atau catatan untuk seluruh rentang kegiatan ini."
        onClick={() => show(true)}
      >
        <PencilSimple />
      </button>
      {open && (
        <Modal name={label} close={() => show(false)}>
          <EventForm
            p={p}
            editing={editing}
            date=""
            apply={(fn, start) => {
              const issue = change(fn, 'Perubahan kalender disimpan di draf.');
              if (!issue) {
                select?.(start);
                show(false);
              }
              return issue;
            }}
          />
        </Modal>
      )}
    </>
  );
}
function EventForm({
  p,
  date,
  apply,
  id,
  editing,
}: {
  p: Doc;
  date: string;
  apply: (fn: (q: Doc) => void, start: string) => void | string;
  editing?: EventTarget;
  id?: string;
}) {
  const event =
    editing && 'index' in editing ? board(p).main.calendar.events[editing.index] : undefined;
  const flag = editing && 'flag' in editing ? p.contents.redflag[editing.flag] : undefined;
  const initial = flag || event;
  const [kind, set] = useState(event?.type || (flag || id ? 'flag' : 'fitting'));
  const [err, say] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const start = String(f.get('start')),
          end = String(f.get('end')) || start;
        if (end < start) {
          say(
            'Tanggal akhir tidak boleh mendahului tanggal mulai. Untuk satu hari, kosongkan kolom Sampai.',
          );
          return;
        }
        const ids = f.getAll('element').map(String);
        if ((kind === 'flag' || kind === 'unavailable') && !ids.length) {
          say(
            'Centang pemain atau kebutuhan di Elemen terkait agar ketidaktersediaan bisa diperiksa.',
          );
          return;
        }
        const issue = apply(
          (q) =>
            addEvent(
              q,
              kind,
              start,
              end,
              ids,
              String(f.get('note')),
              String(f.get('color') || ''),
              editing,
            ),
          start,
        );
        if (issue) say(issue);
      }}
    >
      <label>
        Jenis
        <select
          data-example="Red Flag saat pemeran berhalangan"
          aria-description="Pilih jenis kegiatan. Gunakan Red Flag saat pemain atau barang tidak tersedia."
          data-initial=""
          value={kind}
          onChange={(e) => set(e.target.value)}
        >
          <option value="flag">Batas ketersediaan · Red Flag</option>
          {event && !Object.hasOwn(eventNames, event.type) && (
            <option value={event.type}>{event.type}</option>
          )}
          {Object.entries(eventNames).map(([k, n]) => (
            <option value={k} key={k}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {kind !== 'flag' && <AgendaColor initial={event?.color} />}
      <div className="grid2">
        <label>
          Tanggal
          <input
            data-example="12 Januari 2027"
            aria-description="Tentukan hari pertama kegiatan atau batas ketersediaan."
            name="start"
            type="date"
            required
            defaultValue={initial ? iso(initial.startDate) : date}
          />
        </label>
        <label>
          Sampai (opsional)
          <input
            data-example="14 Januari untuk kegiatan tanggal 12–14 Januari"
            aria-description="Isi tanggal terakhir bila kegiatan berlangsung beberapa hari."
            name="end"
            defaultValue={
              initial && initial.endDate !== initial.startDate ? iso(initial.endDate) : ''
            }
            type="date"
          />
        </label>
      </div>
      <EventElements
        p={p}
        initial={event?.elements || (flag ? [flag.elementId] : id ? [id] : [])}
      />
      <label>
        Catatan internal
        <input
          data-example="Lokasi tutup untuk perawatan"
          aria-description="Jelaskan keperluan atau alasan batas waktu agar kru dapat menindaklanjuti."
          name="note"
          defaultValue={initial?.note}
          maxLength={300}
        />
      </label>
      {err && <p role="alert">{err}</p>}
      <button
        aria-description="Simpan rincian kegiatan di kalender lalu periksa apakah ada jadwal yang bentrok."
        className="solid"
      >
        {editing ? 'Simpan perubahan' : 'Simpan agenda'}
      </button>
    </form>
  );
}
export function WorkView({ v, pick, change, show, unit, unitChoice }: PlannerProps) {
  const p = v.source;
  const [cid, set] = useRouteState(r=>r.category && categoryIds(p).includes(r.category)?r.category:castGroup(p)),
    [id, edit] = useRouteState(r=>r.modal==='Aturan kerja' && r.element && Object.hasOwn(p.contents.element,r.element)?r.element:''),
    [vertical, flip] = useState(false);
  const rule = prod(p).dayRules?.[id],
    el = p.contents.element[id],
    cat = p.contents.category[cid];
  const g = grid(p, cid, unit);
  const [custom, configure] = useRouteState(r=>r.modal==='Kode dan urutan DOOD');
  useAddress({category:cid,element:id||undefined,modal:custom?'Kode dan urutan DOOD':id?'Aturan kerja':undefined});
  const options = [
    ['name', 'Nama A–Z'],
    ['work', 'Terbanyak bekerja'],
    ['id', 'ID papan'],
    ['first', 'Mulai terawal'],
  ];
  const sortKeys = new Set(options.map(([key]) => key));
  const savedSort = prod(p).doodSort ?? [];
  const order = sortKeys.has(savedSort[0]) ? savedSort[0] : 'name';
  const extra = [1, 2, 3].map((i) => (sortKeys.has(savedSort[i]) ? savedSort[i] : ''));
  const [invalid, explain] = useState('');
  const rows = g.rows.sort((a, b) => {
    for (const key of [order, ...extra]) {
      if (!key) continue;
      const cmp =
        key === 'work'
          ? b.work - a.work
          : key === 'id'
            ? String(p.contents.element[a.id].boardId).localeCompare(
                  String(p.contents.element[b.id].boardId),
                  'id',
                  { numeric: true },
                )
            : key === 'first'
              ? (a.days.findIndex((x) => x.includes('W')) + 1 || Infinity) -
                (b.days.findIndex((x) => x.includes('W')) + 1 || Infinity)
              : a.name.localeCompare(b.name, 'id');
      if (cmp) return cmp;
    }
    return 0;
  });
  const columns = g.columns.map((column, index) => ({ ...column, index })).filter((c) => c.day > 0);
  const cross = columns.map((c) => new Set(laneClashes(p, c.date).map((x) => x.element)));
  const cell = (r: (typeof rows)[number], c: (typeof columns)[number], i: number) => {
    const raw = r.days[c.day - 1] || '';
    const content = r.cells[c.index] || '';
    const code = doodCode(raw);
    const meaning = [...code].map((letter) => doodSymbols[letter as keyof typeof doodSymbols]).join(', ');
    const unavailable = content.split(' · ').includes('X');
    const warning = unavailable || cross[i].has(r.id);
    const sceneDay = days(p).list[c.day - 1];
    const sceneId = sceneDay?.ids.find(
      (sceneId) => assigned(sheet(p, sceneId), r.id) && (!unit || sheet(p, sceneId).unit === unit),
    );
    const title = [meaning, warning ? (unavailable ? 'Tidak tersedia' : 'Bentrok antarunit') : '']
      .filter(Boolean)
      .join(' · ');
    return (
      <td
        key={r.id + c.date}
        title={title || undefined}
        className={
          warning
            ? 'unavailable'
            : code.includes('W')
              ? 'working'
              : code
                ? 'extra'
                : ''
        }
      >
        {sceneId ? (
          <button
            aria-description="Buka adegan yang memakai nama ini pada tanggal tersebut. Tanda peringatan menunjukkan bentrok antarunit."
            data-help-group="Kode hari kerja"
            title={
              r.name +
              ' · ' +
              shortDate(c.date) +
              (title ? ' · ' + title : '') +
              ' · Buka adegan ' +
              sheet(p, sceneId).scenes
            }
            onClick={() => {
              pick(sceneId);
              show('Papan');
            }}
          >
            {warning && <Warning aria-label={unavailable ? 'Tidak tersedia' : 'Bentrok antarunit'} />}
            <span>{displayDoodCode(p, raw)}</span>
          </button>
        ) : warning ? (
          <Warning aria-label={unavailable ? 'Tidak tersedia' : 'Bentrok antarunit'} />
        ) : (
          '–'
        )}
      </td>
    );
  };
  const who = (r: (typeof rows)[number]) => (
    <button
      aria-description="Atur urutan nama di tabel hari kerja."
      data-help-group="Nama di tabel hari kerja"
      title={'Atur hari kerja ' + r.name}
      onClick={() => edit(r.id)}
    >
      {r.name} <PencilSimple />
    </button>
  );
  return (
    <div className="hs-page">
      <div className="hs-line wrap">
        <h2>
          <UsersThree /> Hari kerja <small>DOOD</small>
        </h2>
        {unitChoice}
        <Categories p={p} value={cid} set={set} />
        <select
          data-example="Terbanyak bekerja"
          aria-description="Urutkan daftar nama untuk membaca tabel sesuai keperluan divisi."
          aria-label="Urutan DOOD"
          value={order}
          onChange={(e) => {
            const primary = e.target.value;
            change((q) => {
              prod(q).doodSort = [primary, ...extra];
            });
          }}
        >
          {options.map(([k, title]) => (
            <option key={k} value={k}>
              {title}
            </option>
          ))}
        </select>
        <button
          data-agent-tool="Kode dan urutan DOOD"
          aria-description="Tentukan arti singkatan yang dipakai kru dan urutan tambahan bila nilainya sama."
          className="lined"
          onClick={() => {
            explain('');
            configure(true);
          }}
        >
          <SlidersHorizontal /> Kode & urutan
        </button>
        {custom && (
          <Modal name="Kode dan urutan DOOD" close={() => configure(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const entries = Object.keys(doodSymbols).map((k) => [
                  k,
                  String(f.get(k)).trim().toUpperCase(),
                ]);
                if (new Set(entries.map((x) => x[1])).size !== entries.length) {
                  explain('Gunakan kode yang berbeda untuk Mulai, Kerja, dan Selesai.');
                  return;
                }
                const nextSort = [order, ...[1, 2, 3].map((i) => String(f.get('sort' + i)))];
                change((q) => {
                  prod(q).codes = { ...prod(q).codes, ...Object.fromEntries(entries) };
                  prod(q).doodSort = nextSort;
                });
                configure(false);
              }}
            >
              <p className="desc">
                Jika nilai sama, lanjutkan dengan aturan berikutnya. Urutan utama saat ini adalah{' '}
                {options.find(([k]) => k === order)?.[1]}.
              </p>
              {extra.map((key, i) => (
                <label key={i}>
                  Urutan {i + 2}
                  <select
                    data-example="Nama A–Z setelah jumlah hari kerja"
                    aria-description="Pilih pembanding tambahan bila aturan urutan sebelumnya menghasilkan nilai sama."
                    name={'sort' + (i + 1)}
                    defaultValue={key}
                  >
                    <option value="">Lewati</option>
                    {options.map(([k, title]) => (
                      <option key={k} value={k}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <strong>Kode proyek</strong>
              <div className="grid3">
                {Object.entries(doodSymbols).map(([k, v]) => (
                  <label key={k}>
                    {v}
                    <input
                      data-example={k + ' untuk ' + v.toLowerCase()}
                      aria-description="Gunakan satu sampai empat huruf atau angka yang dikenali kru untuk status ini."
                      name={k}
                      required
                      pattern="[a-zA-Z0-9]{1,4}"
                      maxLength={4}
                      defaultValue={prod(p).codes?.[k] || k}
                    />
                  </label>
                ))}
              </div>
              {invalid && <p role="alert">{invalid}</p>}
              <button
                aria-description="Terapkan singkatan dan urutan ke tabel hari kerja."
                className="solid"
              >
                Simpan pengaturan
              </button>
            </form>
          </Modal>
        )}
        <button
          aria-description="Tukar posisi nama dan tanggal tanpa mengubah jadwal."
          className="lined"
          onClick={() => flip(!vertical)}
        >
          <ArrowsCounterClockwise /> {vertical ? 'Tanggal di atas' : 'Tanggal di kiri'}
        </button>
      </div>
      <p className="hs-hint">
        {displayDoodCode(p, 'S')} menandai hari pertama, {displayDoodCode(p, 'W')} hari kerja, dan{' '}
        {displayDoodCode(p, 'F')} hari terakhir. Satu hari dapat menampilkan beberapa kode. Ikon
        peringatan menandai bentrok atau ketidaktersediaan. Klik kode untuk membuka adegan.
      </p>
      <div className="hs-matrix" tabIndex={0} role="region" aria-label="Tabel hari kerja">
        <table>
          {!vertical ? (
            <>
              <thead>
                <tr>
                  <th>{cat.name}</th>
                  <th>Kerja</th>
                  {columns.map((c) => (
                    <th key={c.date}>
                      {shortDate(c.date)}
                      <br />
                      {c.day ? 'H' + c.day : 'Agenda'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{who(r)}</td>
                    <td>{r.work}</td>
                    {columns.map((c, i) => cell(r, c, i))}
                  </tr>
                ))}
              </tbody>
            </>
          ) : (
            <>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  {rows.map((r) => (
                    <th key={r.id}>{who(r)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {columns.map((c, i) => (
                  <tr key={c.date}>
                    <td>{calendarDate(c.date)}</td>
                    {rows.map((r) => cell(r, c, i))}
                  </tr>
                ))}
              </tbody>
            </>
          )}
        </table>
      </div>
      {(vertical ? rows.length : columns.length) > 3 && (
        <div className="hs-pan-hint">
          <ArrowsLeftRight />
          Geser tabel untuk melihat kolom berikutnya
        </div>
      )}
      {!rows.length && (
        <p>
          Belum ada elemen di kategori ini.{' '}
          <button
            aria-description="Periksa nama yang terdaftar dan hubungkan kebutuhan dengan adegan."
            onClick={() => show('Elemen')}
          >
            Buka Elemen
          </button>
        </p>
      )}
      <div className="hs-legend" aria-label="Arti kode hari kerja">
        {Object.entries(doodSymbols).map(([k, v]) => (
          <span key={k}>
            <b>{prod(p).codes?.[k] || k}</b>
            {v}
          </span>
        ))}
      </div>
      {id && (
        <Modal name={'Aturan kerja · ' + el.name} close={() => edit('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              change((q) => {
                (prod(q).dayRules ??= {})[id] = {
                  hold: f.has('hold'),
                  drop: f.has('drop'),
                  gap: Number(f.get('gap')),
                };
              });
              edit('');
            }}
          >
            <label className="inline">
              <input
                data-example="Senin dan Rabu syuting, Selasa menunggu."
                aria-description="Hitung hari di antara dua panggilan sebagai hari tunggu."
                type="checkbox"
                name="hold"
                defaultChecked={rule?.hold ?? (el.allowHoldDays || cat.allowHoldDays)}
              />
              Hitung hari tunggu (Hold)
            </label>
            <label className="inline">
              <input
                data-example="Aktifkan untuk jeda panjang antarjadwal pemain."
                aria-description="Tandai waktu ketika pemain boleh dilepas dan dipanggil kembali setelah jeda."
                type="checkbox"
                name="drop"
                defaultChecked={rule?.drop ?? (el.allowDrop || cat.allowDrop)}
              />
              Lepas dan panggil kembali (Drop / Pickup)
            </label>
            <label>
              Minimal jeda hari kerja
              <input
                data-example="3 untuk minimal tiga hari kerja"
                aria-description="Masukkan batas jumlah hari kerja agar jeda bisa dianggap pelepasan."
                type="number"
                min="1"
                name="gap"
                required
                defaultValue={rule?.gap || el.minDropDays || cat.minDropDays || 1}
              />
            </label>
            <button
              aria-description="Simpan aturan per nama lalu periksa perubahan kode pada tabel."
              className="solid"
            >
              Simpan aturan
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function PropertyFields({ properties }: { properties: Record<string, string> }) {
  const [rows, set] = useState(() => [
    ...Object.entries(properties).filter(([key]) => key !== 'actor'),
    ['', ''],
  ]);
  return (
    <fieldset className="hs-properties">
      <legend>Properti tambahan</legend>
      {rows.map(([key, value], i) => (
        <div className="hs-property" key={i}>
          <label>
            Nama properti
            <input
              name="property"
              maxLength={45}
              placeholder="Ukuran kostum"
              value={key}
              required={!!value}
              aria-description="Beri nama untuk informasi tambahan seperti ukuran kostum, atau ubah nama yang sudah ada."
              data-example="Ukuran kostum"
              onChange={(e) =>
                set(rows.map((pair, j) => (i === j ? [e.target.value, value] : pair)))
              }
            />
          </label>
          <label>
            Nilai
            <input
              name="value"
              maxLength={180}
              placeholder="M"
              value={value}
              required={!!key}
              aria-description="Catat rincian untuk properti di sampingnya. Gunakan ikon tempat sampah untuk melepas satu baris."
              data-example="M untuk ukuran kostum"
              onChange={(e) => set(rows.map((pair, j) => (i === j ? [key, e.target.value] : pair)))}
            />
          </label>
          <button
            type="button"
            className="lined"
            aria-label={'Hapus properti ' + (key || String(i + 1))}
            aria-description="Keluarkan baris ini dari isian. Perubahan berlaku setelah menekan Simpan. Tutup formulir untuk membatalkan."
            disabled={!key && !value && rows.length === 1}
            onClick={() => set(rows.length === 1 ? [['', '']] : rows.filter((_, j) => j !== i))}
          >
            <Trash />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="lined"
        aria-description="Tambahkan satu baris nama dan nilai properti sebelum menyimpan."
        onClick={() => set([...rows, ['', '']])}
      >
        <Plus />
        Tambah properti
      </button>
    </fieldset>
  );
}
export function ElementsView({ v, s, change, pick, show, focus }: PlannerProps & {focus?:Focus}) {
  const p = v.source,
    pr = prod(p);
  const [selectedCategory, set] = useRouteState(r=>r.category && categoryIds(p).includes(r.category)?r.category:castGroup(p)),
    [key, choose] = useRouteState(r=>r.element??''),
    [modal, popup] = useRouteState(r=>{
      const name=r.modal;
      if(!name || screensForTools[name as keyof typeof screensForTools]!=='Elemen')return '';
      if(['Kategori baru','Elemen baru'].includes(name))return name;
      const category=r.category && categoryIds(p).includes(r.category)?r.category:castGroup(p);
      return values(p,category).some(item=>item.id===r.element)?name:'';
    }),
    [query, search] = useState(''),
    [err, say] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const [point, highlight] = useState('');
  useEffect(() => {
    if (!focus) return;
    set(focus.cid);
    search('');
    const ids = matchMedia('(prefers-reduced-motion: reduce)').matches ? focus.ids.slice(-1) : focus.ids;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => { clearTimeout(timer); highlight(''); };
    function showNext() {
      const next = ids[i++];
      if (!next) { stop(); return; }
      choose(next);
      highlight(next);
      timer = setTimeout(showNext, i === ids.length ? 1800 : 900);
    }
    showNext();
    const area = listRef.current?.closest('.hs-elements');
    area?.addEventListener('pointerdown',stop);
    area?.addEventListener('keydown',stop);
    return () => {
      clearTimeout(timer);
      area?.removeEventListener('pointerdown',stop);
      area?.removeEventListener('keydown',stop);
    };
  }, [focus]);
  useEffect(() => {
    if (point) listRef.current?.querySelector('.hai-destination')?.scrollIntoView({block:'nearest'});
  },[point]);
  const cid = p.contents.category[selectedCategory] ? selectedCategory : castGroup(p);
  const group = p.contents.category[cid],
    list = values(p, cid).filter((e) =>
      (e.name + ' ' + (e.properties.actor || '')).toLowerCase().includes(query.toLowerCase()),
    );
  const item = list.find((e) => e.id === key) || list[0],
    id = item?.id;
  useAddress({category:cid,element:id,modal:modal||undefined});
  const canAttach = !group.code || group.code === 'castMember';
  const close = () => {
    popup('');
    say('');
  };
  const apply = (fn: (q: Doc) => void) => {
    const issue = change(fn);
    if (issue) say(issue);
    else close();
    return issue;
  };
  return (
    <div className="hs-elements">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <Stack /> Elemen <small>{list.length}</small>
        </h2>
        <div className="hs-line">
          <Categories
            p={p}
            value={cid}
            set={(k) => {
              set(k);
              search('');
            }}
          />
          <button
            aria-label="Kategori baru"
            aria-description="Buat kelompok kebutuhan baru untuk divisi yang belum tersedia."
            className="lined"
            data-agent-tool="Kategori baru"
            onClick={() => popup('Kategori baru')}
          >
            <Plus /> Kategori
          </button>
          {!group.code && (
            <RecordActions
              compact
              kind="kategori"
              name={group.name}
              change={change}
              example="Kendaraan khusus"
              rename={(q, title) => manageCategory(q, cid, title)}
              remove={(q) => manageCategory(q, cid)}
              impact="Kategori hanya bisa dihapus jika semua elemennya sudah dipindahkan atau dihapus."
            />
          )}
        </div>
        <div className="hs-line">
          <input
            data-example="Nara"
            aria-description="Temukan karakter, pemeran atau kebutuhan yang sudah ada."
            type="search"
            placeholder="Cari elemen atau pemeran"
            aria-label="Cari elemen atau pemeran"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            aria-label="Elemen baru"
            aria-description="Buat nama baru di kategori terpilih. Hubungkan ke adegan yang memerlukannya."
            className="primary"
            data-agent-tool="Elemen baru"
            onClick={() => popup('Elemen baru')}
          >
            <Plus /> Elemen
          </button>
        </div>
        <div className="hs-list" ref={listRef}>
          {list.map((e) => (
            <button className={point === e.id ? 'hai-destination' : undefined}
              aria-description="Lihat rincian, ketersediaan dan adegan yang memakai nama ini."
              data-help-group="Daftar elemen"
              key={e.id}
              aria-pressed={e.id === id}
              onClick={() => choose(e.id)}
            >
              <small>{e.boardId}</small>
              <span>
                <b>{e.name}</b>
                <small>{e.properties.actor}</small>
              </span>
              <small>{sheets(p).filter((sh) => assigned(sh, e.id)).length} adegan</small>
            </button>
          ))}
        </div>
      </div>
      {item ? (
        <div className="hs-side" key={id}>
          <div className="hs-pane-title">
            <small>
              {group.name} · ID {item.boardId}
            </small>
            <h2>{item.name}</h2>
            {item.properties.actor && <small>{item.properties.actor}</small>}
          </div>
          {Object.entries(item.properties)
            .filter(([k]) => k !== 'actor')
            .map(([k, v]) => (
              <p key={k}>
                {k} · {v}
              </p>
            ))}
          <div className="hs-line wrap hs-item-tools">
            {canAttach && (
              <button
                aria-description="Tambahkan kebutuhan ke adegan aktif. Tanda centang berarti sudah terhubung."
                className="primary"
                disabled={!!sheet(p, s.id).elements[id]}
                onClick={() => change((q) => attach(q, s.id, id))}
              >
                {sheet(p, s.id).elements[id] ? <CheckCircle /> : <Plus />}
                {sheet(p, s.id).elements[id] ? 'Ada di ' : 'Tambahkan ke '}
                {s.no}
              </button>
            )}
            <button
              aria-description="Ubah nama, pemeran atau sifat elemen pada semua adegan yang memakainya."
              className="lined"
              data-agent-tool="Edit elemen"
              onClick={() => popup('Edit elemen')}
            >
              <PencilSimple /> Edit
            </button>
            <button
              aria-description="Tandai kapan elemen tidak tersedia agar bentrok bisa ditemukan di Papan."
              data-hint="flag"
              className="lined"
              data-agent-tool="Batas ketersediaan"
              onClick={() => popup('Batas ketersediaan')}
            >
              <Warning /> Red Flag
            </button>
            {canAttach && (
              <button
                aria-description="Sertakan kebutuhan lain setiap kali elemen ini dipakai, misalnya kostum karakter."
                className="lined"
                data-agent-tool="Tautkan kebutuhan"
                onClick={() => popup('Tautkan kebutuhan')}
              >
                <LinkSimple /> Tautkan
              </button>
            )}
            <button
              aria-description="Tambahkan atau periksa foto rujukan untuk menjaga kesesuaian antaradegan."
              className="lined"
              data-agent-tool="Foto acuan"
              onClick={() => popup('Foto acuan')}
            >
              <ImageSquare /> Acuan
            </button>
            <button
              aria-description="Atur atau kunci nomor identitas yang muncul pada strip dan laporan."
              className="lined"
              data-agent-tool="Kelola ID"
              onClick={() => popup('Kelola ID')}
            >
              <Hash /> {pr.lockedIds?.includes(id) ? 'ID terkunci' : 'Kelola ID'}
            </button>
            {canAttach && values(p, cid).length > 1 && (
              <button
                aria-description="Satukan dua entri yang mewakili orang atau barang yang sama agar tidak dihitung ganda."
                className="lined"
                data-agent-tool="Gabungkan elemen"
                onClick={() => popup('Gabungkan elemen')}
              >
                <ArrowsLeftRight /> Gabungkan
              </button>
            )}
            <RecordActions
              kind="elemen"
              name={item.name}
              change={change}
              remove={(q) => removeElement(q, id)}
              impact={
                'Elemen ini dipakai di ' +
                sheets(p).filter((sh) => assigned(sh, id)).length +
                ' adegan. Rincian pemakaian, foto dan aturan elemen ikut terhapus. Untuk melepas dari satu adegan saja, buka Breakdown.'
              }
            />
          </div>
          {(pr.links?.[id] || []).map((x) => (
            <div className="hs-row" key={x}>
              {name(p, x)}
              <button
                aria-description="Putuskan hubungan otomatis antara kedua kebutuhan ini."
                aria-label="Lepas tautan"
                onClick={() =>
                  change((q) => {
                    prod(q).links![id] = pr.links![id].filter((k) => k !== x);
                  })
                }
              >
                <Trash />
              </button>
            </div>
          ))}
          {pr.references?.[id] &&
            /^data:image\/(png|jpeg|webp);base64,/.test(pr.references[id]) && (
              <img className="hs-reference" src={pr.references[id]} alt={'Acuan ' + item.name} />
            )}
          {Object.entries(p.contents.redflag)
            .filter(([, f]) => f.elementId === id)
            .map(([k, f]) => (
              <div className="hs-row" key={k}>
                <Warning /> {iso(f.startDate)} – {iso(f.endDate)} · {f.note}
                <EditEvent p={p} editing={{ flag: k }} change={change} />
                <button
                  aria-description="Cabut batas ketersediaan ini lalu cek kembali kendala jadwal."
                  aria-label="Hapus batas"
                  onClick={() =>
                    change((q) => {
                      delete q.contents.redflag[k];
                    })
                  }
                >
                  <Trash />
                </button>
              </div>
            ))}
          <h3 className="hs-subhead">
            <FilmSlate />
            Pemakaian di naskah
          </h3>
          {!v.scenes.some((x) => assigned(sheet(p, x.id), id)) && (
            <p className="hs-hint">Belum dipakai di adegan mana pun.</p>
          )}
          {v.scenes
            .filter((x) => assigned(sheet(p, x.id), id))
            .map((x) => (
              <button
                aria-description="Lihat posisi adegan yang menggunakan elemen ini di Papan."
                data-help-group="Adegan terkait"
                className="hs-row"
                key={x.id}
                onClick={() => {
                  pick(x.id);
                  show('Breakdown');
                }}
              >
                <b>{x.no}</b>
                <span>
                  {x.set}
                  <small>
                    {x.slot
                      ? 'Hari ' + x.slot.day + ' · ' + shortDate(x.slot.date)
                      : 'Di luar jadwal'}
                  </small>
                </span>
                <ArrowRight />
              </button>
            ))}
        </div>
      ) : (
        <div className="hs-empty">
          <Stack size={36} />
          <h3>{query ? 'Tidak ada hasil' : 'Kategori masih kosong'}</h3>
          {query ? (
            <button
              aria-description="Kosongkan kata pencarian agar seluruh daftar kembali terlihat."
              className="lined"
              onClick={() => search('')}
            >
              Hapus pencarian
            </button>
          ) : (
            <p>Pilih + Elemen di samping pencarian untuk mencatat kebutuhan pertama.</p>
          )}
        </div>
      )}
      {modal && (
        <Modal name={modal} close={close}>
          {modal === 'Kelola ID' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const number = String(f.get('boardId')).trim();
                if (!number || values(p, cid).some((el) => el.id !== id && el.boardId === number)) {
                  say('ID kosong atau sudah terpakai.');
                  return;
                }
                apply((q) => {
                  const data = prod(q);
                  data.lockedIds = (data.lockedIds ?? []).filter((k) => k !== id);
                  if (f.has('lock')) data.lockedIds.push(id);
                  q.contents.element[id].boardId = number;
                  if (f.has('renumber')) renumber(q, cid);
                });
              }}
            >
              <label>
                ID papan untuk {item.name}
                <input
                  data-example="12A"
                  aria-description="Nomor ini mewakili nama di papan dan laporan. Pilih nomor yang belum digunakan."
                  name="boardId"
                  readOnly={pr.lockedIds?.includes(id)}
                  required
                  maxLength={18}
                  defaultValue={item.boardId}
                />
              </label>
              <label className="inline">
                <input
                  data-example="Kunci ID pemain yang sudah dicetak di jadwal."
                  aria-description="Pertahankan nomor ini bila kategori dinomori ulang."
                  name="lock"
                  type="checkbox"
                  defaultChecked={pr.lockedIds?.includes(id)}
                />
                Kunci ID ini
              </label>
              <label className="inline">
                <input
                  data-example="Centang setelah memeriksa nomor yang dikunci."
                  aria-description="Atur kembali nomor dalam satu kategori. Nomor yang dikunci tetap sama."
                  name="renumber"
                  type="checkbox"
                />
                Nomori ulang semua ID yang tidak terkunci di {group.name}
              </label>
              <button
                aria-description="Terapkan perubahan nomor. Cocokkan daftar ID dengan laporan sebelum dibagikan."
                className="solid"
              >
                Simpan ID
              </button>
            </form>
          ) : modal === 'Gabungkan elemen' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const to = String(new FormData(e.currentTarget).get('target'));
                try {
                  mergeElements(structuredClone(p), id, to);
                } catch (err) {
                  say((err as Error).message);
                  return;
                }
                apply((q) => mergeElements(q, id, to));
                choose(to);
                search('');
              }}
            >
              <p>
                Semua adegan, agenda dan batas milik {item.name} akan beralih ke elemen tujuan. Nama
                sumber akan hilang dari daftar aktif.
              </p>
              <label>
                Gabungkan {item.name} ke
                <select
                  data-example="Pertahankan Nara saat menggabungkan NARA dan Nara."
                  aria-description="Pilih nama yang dipertahankan. Periksa ejaan dan kategori keduanya sebelum melanjutkan."
                  name="target"
                  required
                  defaultValue=""
                >
                  <option value="">Pilih elemen yang dipertahankan</option>
                  {values(p, cid)
                    .filter((x) => x.id !== id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.boardId} · {x.name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                aria-description="Alihkan pemakaian ke nama tujuan dan satukan entri ganda di draf."
                className="solid"
              >
                Gabungkan elemen
              </button>
            </form>
          ) : modal === 'Batas ketersediaan' ? (
            <EventForm p={p} date={s.slot?.date || now()} id={id} apply={apply} />
          ) : modal === 'Foto acuan' ? (
            <>
              <label className="hs-reference-picker">
                <UploadSimple /> Pilih foto acuan
                <small>JPG, PNG atau WebP hingga 1 MB. Hanya untuk proyek ini.</small>
                <input
                  data-example="Foto kostum saat latihan"
                  aria-description="Pilih gambar untuk dijadikan rujukan elemen ini."
                  aria-label="Foto acuan"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 1000000) {
                      say('Periksa format dan ukuran foto.');
                      return;
                    }
                    const r = new FileReader();
                    r.onload = () =>
                      apply((q) => {
                        (prod(q).references ??= {})[id] = String(r.result);
                      });
                    r.onerror = () => say('Foto gagal dibaca.');
                    r.readAsDataURL(f);
                  }}
                />
              </label>
              {pr.references?.[id] && (
                <button
                  aria-description="Lepaskan gambar rujukan ini dari elemen di proyek."
                  onClick={() =>
                    apply((q) => {
                      delete prod(q).references![id];
                    })
                  }
                >
                  Hapus foto
                </button>
              )}
            </>
          ) : modal === 'Tautkan kebutuhan' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = String(new FormData(e.currentTarget).get('target'));
                apply((q) => {
                  const links = (prod(q).links ??= {});
                  links[id] = [...new Set([...(links[id] || []), target])];
                  for (const sh of sheets(q)) if (sh.elements[id]) attach(q, sh.id, target);
                });
              }}
            >
              <p>
                Tambahkan kebutuhan ini ke semua adegan yang memakai {item.name} dan setiap kali
                elemen ini ditambahkan ke adegan baru.
              </p>
              <ElementPicker
                p={p}
                ids={Object.values(p.contents.element)
                  .filter((e) => e.id !== id && !category(p, e.id).code)
                  .map((e) => e.id)}
                label="Elemen pendamping"
                fieldName="target"
              />
              <button
                aria-description="Hubungkan kebutuhan dan tambahkan ke adegan yang memakai elemen utama."
                className="solid"
                disabled={
                  !Object.values(p.contents.element).some(
                    (e) => e.id !== id && !category(p, e.id).code,
                  )
                }
              >
                Tautkan ke adegan
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  text = String(f.get('name')).trim(),
                  actor = String(f.get('actor') || '').trim();
                const isCat = modal === 'Kategori baru',
                  editing = modal === 'Edit elemen';
                if (
                  !text ||
                  (isCat
                    ? Object.values(p.contents.category)
                    : values(p, cid).filter((x) => !editing || x.id !== id)
                  ).some((x) => x.name.toLowerCase() === text.toLowerCase())
                ) {
                  say('Nama kosong atau sudah digunakan.');
                  return;
                }
                const props: Record<string, string> = {};
                const vals = f.getAll('value').map((v) => String(v).trim());
                for (const [i, k] of f.getAll('property').entries()) {
                  const key = String(k).trim(),
                    value = vals[i];
                  if (!key && !value) continue;
                  if (
                    !key ||
                    !value ||
                    ['actor', '__proto__', 'constructor', 'prototype'].includes(
                      key.toLowerCase(),
                    ) ||
                    Object.keys(props).some((x) => x.toLowerCase() === key.toLowerCase())
                  ) {
                    say(
                      'Isi nama dan nilai tiap properti. Gunakan nama berbeda dan hindari kata khusus seperti actor.',
                    );
                    return;
                  }
                  props[key] = value;
                }
                apply((q) => {
                  if (isCat) {
                    const k = crypto.randomUUID();
                    q.contents.category[k] = {
                      name: text,
                      sortOrder: categoryIds(q).length + 1,
                      id: k,
                    };
                    set(k);
                  } else if (editing) {
                    const el = q.contents.element[id];
                    el.name = text;
                    el.properties =
                      group.code !== 'castMember' && el.properties.actor
                        ? { ...props, actor: el.properties.actor }
                        : props;
                    if (group.code === 'castMember') el.properties.actor = actor;
                  } else choose(element(q, cid, text, actor));
                  search('');
                });
              }}
            >
              <label>
                Nama
                <input
                  data-example={
                    modal === 'Kategori baru'
                      ? 'Kendaraan'
                      : group.code === 'castMember'
                        ? 'Nara'
                        : 'Motor merah'
                  }
                  aria-description="Gunakan nama yang mudah dikenali oleh seluruh divisi."
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={modal === 'Edit elemen' ? item.name : ''}
                />
              </label>
              {modal !== 'Kategori baru' && group.code === 'castMember' && (
                <label>
                  Pemeran
                  <input
                    data-example="Sari Putri untuk karakter Nara"
                    aria-description="Tulis nama orang yang memerankan karakter ini."
                    name="actor"
                    defaultValue={modal === 'Edit elemen' ? item.properties.actor : ''}
                  />
                </label>
              )}
              {modal === 'Edit elemen' && (
                <>
                  <PropertyFields properties={item.properties} />
                  <p>Nama akan berubah di semua adegan yang memakai ID ini.</p>
                </>
              )}
              <button
                aria-description="Simpan rincian yang diisi. Perubahan nama berlaku pada semua adegan pemakai."
                className="solid"
              >
                Simpan
              </button>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
const reportUses = [
  'Urutan harian untuk kru', 'Pemain per adegan', 'Jam dan kebutuhan di set',
  'Isi tiap adegan', 'Jadwal per tanggal', 'Kapan tiap orang bekerja',
  'Jumlah hari per nama', 'Daftar per divisi', 'Adegan per kebutuhan',
  'Jumlah kebutuhan per hari', 'Jadwal yang perlu diubah', 'Tanggal berhalangan',
];
const reportHints = [
  'Jadwal singkat untuk kru, berisi urutan adegan per hari syuting.',
  'Bandingkan rincian adegan dalam bentuk tabel.',
  'Ikuti urutan kerja kru dan kebutuhan tiap adegan.',
  'Lihat isi adegan beserta pemain, properti dan kebutuhan lainnya.',
  'Lihat hari syuting dan kegiatan produksi menurut tanggal.',
  'Cek kapan pemain atau barang dibutuhkan. DOOD adalah tabel hari kerja.',
  'Hitung jumlah hari kerja per pemain atau barang.',
  'Periksa daftar nama dalam satu kategori, misalnya pemain.',
  'Temukan adegan yang memakai setiap elemen produksi.',
  'Perkirakan jumlah kebutuhan tiap departemen per hari.',
  'Cari kendala yang perlu diselesaikan sebelum membagikan jadwal.',
  'Bandingkan jadwal dengan tanggal saat pemain atau barang tidak tersedia.',
];
export function ReportView({
  v,
  unit,
  unitChoice,
  schedule,
  initial = 0,
  selectReport,
}: PlannerProps & { schedule: () => void; initial?: number; selectReport: (n: number) => void }) {
  const p = v.source;
  const which = initial;
  const [cid, group] = useState(castGroup(p)),
    [from, start] = useState(''),
    [to, end] = useState(''),
    [msg, say] = useState(''),
    [preview, view] = useRouteState(r=>r.modal==='Pratinjau laporan');
  useAddress({report:which,modal:preview?'Pratinjau laporan':undefined});
  const [combine, join] = useState(false);
  const [department, limit] = useState(''),
    [groupDay, grouped] = useState(false),
    [clashes, onlyClashes] = useState(false),
    [summary, append] = useState(true);
  const makeReport = (numericMinutes = false) =>
    planReport(p, which, cid, which === 10 ? '' : unit, from, to, {
      numericMinutes,
      combine,
      department: which === 2 || which === 3 ? department : '',
      groupDay,
      clashes,
    });
  const report = makeReport();
  const docs = which === 5 && summary ? [report, planReport(p, 6, cid, unit, from, to)] : [report];
  const doc = { ...report, sections: docs.flatMap((d) => d.sections) };
  const invalid = !!(from && to && from > to);
  const [working, busy] = useState(false),
    [failed, fail] = useState(false);
  useEffect(() => {
    say('');
    fail(false);
  }, [which, from, to, unit, cid, combine, department, groupDay, clashes, summary]);
  const pending = days(p).unscheduled.length;
  const hasData = doc.sections.some((s) => s.rows.length);
  async function download() {
    busy(true);
    fail(false);
    say('');
    try {
      const paper = prod(p).template.paper;
      if (native) {
        say(await output(doc, paper, 'pdf'));
        return;
      }
      const bytes = await reportPdf(doc, paper);
      const href = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
      );
      const link = document.createElement('a');
      link.href = href;
      link.download = ('HongScript - ' + doc.title).replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 60000);
      }
      say('PDF siap. Periksa folder unduhan untuk ' + link.download);
    } catch {
      fail(true);
      say(
        native
          ? 'PDF belum tersimpan. Periksa folder unduhan dan coba lagi.'
          : 'PDF belum berhasil dibuat. Coba lagi atau gunakan pilihan cetak.',
      );
    } finally {
      busy(false);
    }
  }
  async function save(kind: 'csv' | 'pdf') {
    fail(false);
    try {
      const result = kind === 'csv' && which === 0 ? makeReport(true) : doc;
      say(await output(result, prod(p).template.paper, kind));
    } catch (error) {
      fail(true);
      say(String(error));
    }
  }
  return (
    <div className="hs-reports">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <FileText /> Laporan produksi <small>{reportNames.length}</small>
        </h2>
        <select
          data-example={reportNames[which][0]}
          aria-description={reportHints[which]}
          aria-label="Jenis laporan"
          className="hs-report-picker"
          value={which}
          onChange={(e) => {
            selectReport(+e.target.value);
            say('');
          }}
        >
          {reportNames.map(([title], i) => (
            <option key={title} value={i}>
              {title} · {reportUses[i]}
            </option>
          ))}
        </select>
        <div className="hs-list">
          {reportNames.map(([label], i) => (
            <button
              aria-description={reportHints[i]}
              key={label}
              onClick={() => {
                selectReport(i);
                say('');
              }}
              aria-pressed={which === i}
            >
              <small>{fmt(i + 1)}</small>
              <span>
                {label}
                <small>{reportUses[i]}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="hs-side">
        <div className="hs-line wrap">
          <label>
            Mulai
            <input
              data-example="12 Januari 2027"
              aria-description="Batasi laporan mulai tanggal ini. Kosongkan untuk menyertakan hari sebelumnya."
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            Sampai
            <input
              data-example="16 Januari 2027"
              aria-description="Batasi laporan hingga tanggal ini. Kosongkan untuk menyertakan hari berikutnya."
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
          {which !== 10 && unitChoice}
          {which === 0 && board(p).lanes.length > 1 && (
            <label className="hs-switch">
              <input
                data-example="Satukan Unit utama dan Unit kedua."
                aria-description="Tampilkan jadwal beberapa tim dalam satu laporan ringkas."
                type="checkbox"
                checked={combine}
                onChange={(e) => join(e.target.checked)}
              />
              Gabungkan subpapan
            </label>
          )}
          {(which === 2 || which === 3) && (
            <select
              data-example="Properti untuk tim artistik"
              aria-description="Pilih kategori kebutuhan untuk laporan divisi tertentu."
              aria-label="Filter kebutuhan"
              value={department}
              onChange={(e) => limit(e.target.value)}
            >
              <option value="">Semua kebutuhan</option>
              {categoryIds(p).map((id) => (
                <option key={id} value={id}>
                  {p.contents.category[id].name}
                </option>
              ))}
            </select>
          )}
          {which === 3 && (
            <label className="hs-switch">
              <input
                data-example="Kelompokkan semua adegan Hari 1."
                aria-description="Gabungkan rincian berdasarkan hari syuting."
                type="checkbox"
                checked={groupDay}
                onChange={(e) => grouped(e.target.checked)}
              />
              Kelompokkan per hari
            </label>
          )}
          {which === 5 && (
            <label className="hs-switch">
              <input
                data-example="Tampilkan jumlah hari kerja setiap pemain."
                aria-description="Tambahkan rekap per nama setelah tabel hari kerja."
                type="checkbox"
                checked={summary}
                onChange={(e) => append(e.target.checked)}
              />
              Sertakan ringkasan
            </label>
          )}
          {which === 11 && (
            <label className="hs-switch">
              <input
                data-example="Periksa pemain yang berhalangan saat dijadwalkan."
                aria-description="Batasi laporan pada kebutuhan yang dijadwalkan saat tidak tersedia."
                type="checkbox"
                checked={clashes}
                onChange={(e) => onlyClashes(e.target.checked)}
              />
              Hanya yang bentrok
            </label>
          )}
          {which >= 5 && which <= 8 && <Categories p={p} value={cid} set={group} />}
          {(from || to) && (
            <button
              aria-description="Kembalikan rentang laporan ke seluruh tanggal."
              className="lined hs-date-reset"
              onClick={() => {
                start('');
                end('');
              }}
            >
              <ArrowCounterClockwise />
              Reset tanggal
            </button>
          )}
          <div className="hs-exports">
            <button
              aria-description="Unduh tabel Excel. Jadwal ringkas memakai total menit agar mudah dijumlahkan."
              className="lined"
              disabled={working || invalid || !hasData}
              onClick={() => {
                fail(false);
                downloadExcel(which === 0 ? [makeReport(true)] : docs);
                say('Unduhan Excel disiapkan.');
              }}
            >
              <DownloadSimple /> Excel
            </button>
            <button
              aria-description="Unduh tabel CSV untuk aplikasi lain. Durasi pada Jadwal ringkas berupa total menit."
              className="lined"
              disabled={working || invalid || !hasData}
              onClick={() => save('csv')}
            >
              <DownloadSimple /> CSV
            </button>
            <button
              aria-description="Unduh PDF sesuai pratinjau dan filter yang aktif."
              className="primary"
              disabled={invalid || !hasData || working}
              onClick={download}
            >
              <DownloadSimple /> {working ? 'Menyiapkan…' : 'Unduh PDF'}
            </button>
          </div>
        </div>
        <div className="hs-report-help">
          <p>
            {reportHints[which]}{' '}
            {!native && hasData && !invalid && (
              <button
                aria-description="Perbesar pratinjau sebelum membuka pilihan printer perangkat."
                className="hs-print-view"
                onClick={() => view(true)}
              >
                <Printer /> Pratinjau cetak
              </button>
            )}
          </p>
          {msg && <p role={failed ? 'alert' : 'status'}>{msg}</p>}
          {pending > 0 && (
            <div>
              <span>
                {pending} adegan belum terjadwal di papan aktif. Jadwal per hari hanya memuat adegan
                yang sudah masuk hari syuting.
              </span>
              <button
                aria-description="Kembali ke Papan untuk membagi adegan yang belum mendapat hari syuting."
                className="lined"
                onClick={schedule}
              >
                Jadwalkan adegan
              </button>
            </div>
          )}
        </div>
        {invalid ? (
          <p role="alert">Periksa rentang tanggal.</p>
        ) : hasData ? (
          <div className="hs-preview">
            <Preview doc={doc} />
          </div>
        ) : (
          <p className="hs-empty">
            {pending && !from && !to && [0, 1, 2, 4, 5, 6, 9].includes(which)
              ? 'Setelah jadwal diterapkan, kembali ke Laporan untuk mengunduh PDF.'
              : which === 10
                ? 'Tidak ada kendala pada rentang ini.'
                : 'Tidak ada baris pada pilihan ini. Periksa jadwal, kategori dan tanggal.'}
          </p>
        )}
      </div>
      {preview && (
        <Modal name="Pratinjau laporan" close={() => view(false)}>
          <div className="hs-pdf-actions">
            <button
              aria-description="Buka pengaturan cetak perangkat untuk memilih printer atau menyimpan ke PDF."
              className="solid"
              onClick={() => save('pdf')}
            >
              <Printer /> Pengaturan cetak
            </button>
          </div>
          <Preview doc={doc} />
        </Modal>
      )}
    </div>
  );
}
