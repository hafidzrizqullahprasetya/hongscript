import { useState } from 'react';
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
import {
  days,
  board,
  laneClashes,
  calendarDate,
  dayOffset,
  slots,
  dot,
  planningIssues,
} from './schedule';
import {
  iso,
  compact,
  calendarTypes,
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
  displayCode,
  symbols,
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
    <select aria-label="Kategori" value={value} onChange={(e) => set(e.target.value)}>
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
}: PlannerProps & { compactView?: boolean }) {
  const p = v.source,
    cal = board(p).main.calendar,
    list = days(p).list;
  const [date, select] = useState(s.slot?.date || list[0]?.date || iso(cal.prodStart) || now());
  const [modal, setModal] = useState(''),
    [person, setPerson] = useState(''),
    [filter, setFilter] = useState('all');
  const first = date.slice(0, 7) + '-01';
  const monday = dayOffset(first, -1440 * ((new Date(first).getUTCDay() + 6) % 7));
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
  const shift = (n: number) => {
    const x = new Date(first);
    x.setUTCMonth(x.getUTCMonth() + n);
    select(x.toISOString().slice(0, 10));
  };
  const issues = d ? planningIssues(p, d.day) : [];
  return (
    <div className={'hs-calendar' + (compactView ? ' small' : '')}>
      <div className="hs-month">
        <div className="hs-line">
          <button aria-label="Bulan sebelumnya" onClick={() => shift(-1)}>
            <CaretLeft />
          </button>
          <h2>
            {new Date(first + 'T12:00:00Z').toLocaleDateString('id-ID', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </h2>
          <button aria-label="Bulan berikutnya" onClick={() => shift(1)}>
            <CaretRight />
          </button>
          <div className="hs-grow" />
          <button
            className="hs-today"
            onClick={() => select(s.slot?.date || list[0]?.date || now())}
          >
            <CalendarBlank />
            Hari aktif
          </button>
          {!compactView && (
            <select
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
          {Array.from({ length: 42 }, (_, i) => {
            const key = dayOffset(monday, 1440 * i),
              k = compact(key),
              day = list.find((r) => r.date === key),
              special = cal.specialDays[k],
              kind =
                calendarTypes[special] || (!special && cal.daysOff & (1 << (i % 7)) ? 'Libur' : '');
            const events = eventsAt(k),
              count = flagsAt(k).length;
            const clashes = day ? planningIssues(p, day.day).length : 0;
            return (
              <button
                key={key}
                data-learn={'date-' + key}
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
                aria-pressed={date === key}
                className={
                  key.slice(0, 7) !== date.slice(0, 7)
                    ? 'outside'
                    : kind === 'Libur'
                      ? 'holiday'
                      : ''
                }
                onClick={() => {
                  select(key);
                  if (day?.ids.some(hit)) pick(day.ids.find(hit)!);
                }}
              >
                <b>{Number(key.slice(-2))}</b>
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
        <div className="hs-pane-title">
          <h2>{calendarDate(date)}</h2>
          <small>
            {d
              ? 'Hari ' + d.day + ' · ' + d.ids.filter(hit).length + ' adegan'
              : calendarTypes[cal.specialDays[compact(date)]] || 'Tidak ada adegan terjadwal'}
          </small>
        </div>
        <div className="hs-line wrap">
          <button className="primary" onClick={() => setModal('Tambah agenda')}>
            <Plus /> Agenda
          </button>
          <button data-hint="calendar" className="lined" onClick={() => setModal('Atur kalender')}>
            <SlidersHorizontal /> Hari kerja
          </button>
        </div>
        {issues.map((x) => (
          <button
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
        {flagsAt(compact(date)).map(([key, f]) => (
          <div className="hs-row" key={key}>
            <span>
              <b>{name(p, f.elementId)}</b> Tidak tersedia
              <br />
              {f.note}
            </span>
            <button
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
        {eventsAt(compact(date)).map((e, i) => (
          <div key={i} className="hs-row">
            <span>
              <b>{eventNames[e.type] || e.type}</b> · {e.note}
              <br />
              {e.elements.map((id) => name(p, id)).join(', ')}
            </span>
            <button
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
        {d &&
          slots(p, d.day)
            .timed.filter((x) => hit(x.s.id))
            .map((t) => (
              <button
                className="hs-row"
                key={t.s.id}
                onClick={() => {
                  pick(t.s.id);
                  show('Papan');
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
          <button onClick={() => show('Papan')}>
            Susun dari papan <ArrowRight />
          </button>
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
                  type="date"
                  name="start"
                  required
                  defaultValue={iso(cal.prodStart) || date}
                />
              </label>
              <label>
                {calendarDate(date)}
                <select name="kind" defaultValue={cal.specialDays[compact(date)] || ''}>
                  <option value="">Ikuti minggu kerja</option>
                  {Object.entries(calendarTypes).map(([key, title]) => (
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
                      name="off"
                      type="checkbox"
                      value={i}
                      defaultChecked={!!(cal.daysOff & (1 << i))}
                    />
                    {day}
                  </label>
                ))}
              </div>
              <button className="solid next">Tinjau kalender</button>
            </form>
          ) : (
            <EventForm
              p={p}
              date={date}
              apply={(fn) => {
                change(fn);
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

function AgendaColor() {
  const [color, setColor] = useState(colors[0][1]);
  return (
    <fieldset className="hs-swatches">
      <legend>Warna agenda</legend>
      <div>
        {colors.map(([title, value]) => (
          <button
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

function EventElements({ p, id }: { p: Doc; id?: string }) {
  const [choice, select] = useState<string[]>(id ? [id] : []);
  const [term, query] = useState('');
  const search = term.toLowerCase().trim();
  const entries = categoryIds(p)
    .flatMap((cid) =>
      values(p, cid).map((x) => ({
        id: x.id,
        title: x.name,
        category: p.contents.category[cid].name,
        cast: p.contents.category[cid].code === 'castMember',
      })),
    )
    .filter((x) => (x.title + ' ' + x.category).toLowerCase().includes(search))
    .sort((a, b) => Number(b.cast) - Number(a.cast));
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
        type="search"
        autoComplete="off"
        aria-label="Cari elemen terkait"
        placeholder="Cari pemain, properti atau kategori"
        value={term}
        onChange={(e) => query(e.target.value)}
      />
      <div className="hs-associated-list" key={term}>
        {entries.map((x) => (
          <label key={x.id}>
            <input
              type="checkbox"
              aria-label={x.title}
              checked={choice.includes(x.id)}
              onChange={(e) =>
                e.target.checked ? select((prev) => [...prev, x.id]) : remove(x.id)
              }
            />
            <span>{x.title}</span>
            <small>{x.category}</small>
          </label>
        ))}
        {!entries.length && <p>Tidak ada hasil. Coba nama atau kategori lain.</p>}
      </div>
    </fieldset>
  );
}
function EventForm({
  p,
  date,
  apply,
  id,
}: {
  p: Doc;
  date: string;
  apply: (fn: (q: Doc) => void) => void;
  id?: string;
}) {
  const [kind, set] = useState(id ? 'flag' : 'fitting');
  const [err, say] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const start = String(f.get('start')),
          end = String(f.get('end')) || start;
        if (end < start) {
          say('Periksa urutan tanggal.');
          return;
        }
        const ids = f.getAll('element').map(String);
        if (kind === 'flag' && !ids.length) {
          say('Pilih elemen terlebih dahulu.');
          return;
        }
        apply((q) =>
          addEvent(q, kind, start, end, ids, String(f.get('note')), String(f.get('color') || '')),
        );
      }}
    >
      <label>
        Jenis
        <select data-initial="" value={kind} onChange={(e) => set(e.target.value)}>
          <option value="flag">Batas ketersediaan · Red Flag</option>
          {Object.entries(eventNames).map(([k, n]) => (
            <option value={k} key={k}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {kind !== 'flag' && <AgendaColor />}
      <div className="grid2">
        <label>
          Tanggal
          <input name="start" type="date" required defaultValue={date} />
        </label>
        <label>
          Sampai (opsional)
          <input name="end" type="date" />
        </label>
      </div>
      <EventElements p={p} id={id} />
      <label>
        Catatan internal
        <input name="note" maxLength={300} />
      </label>
      {err && <p role="alert">{err}</p>}
      <button className="solid">Simpan agenda</button>
    </form>
  );
}
export function WorkView({ v, pick, change, show, unit, unitChoice }: PlannerProps) {
  const p = v.source;
  const [cid, set] = useState(castGroup(p)),
    [order, sort] = useState('name'),
    [id, edit] = useState(''),
    [vertical, flip] = useState(false);
  const rule = prod(p).dayRules?.[id],
    el = p.contents.element[id],
    cat = p.contents.category[cid];
  const g = grid(p, cid, unit);
  const [custom, configure] = useState(false),
    [extra, setExtra] = useState(['', '', '']);
  const [invalid, explain] = useState('');
  const options = [
    ['name', 'Nama A–Z'],
    ['work', 'Terbanyak bekerja'],
    ['hold', 'Terbanyak menunggu'],
    ['id', 'ID papan'],
    ['first', 'Mulai terawal'],
  ];
  const rows = g.rows.sort((a, b) => {
    for (const key of [order, ...extra]) {
      if (!key) continue;
      const cmp =
        key === 'work'
          ? b.work - a.work
          : key === 'hold'
            ? b.hold - a.hold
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
  const cross = g.columns.map((c) => new Set(laneClashes(p, c.date).map((x) => x.element)));
  const cell = (r: (typeof rows)[number], i: number) => {
    const content = r.cells[i];
    const sid = days(p).list[g.columns[i].day - 1]?.ids.find(
      (sid) => assigned(sheet(p, sid), r.id) && (!unit || sheet(p, sid).unit === unit),
    );
    return (
      <td
        key={r.id + i}
        className={
          content.includes('X') || cross[i].has(r.id)
            ? 'unavailable'
            : content.includes('W')
              ? 'working'
              : content
                ? 'extra'
                : ''
        }
      >
        {sid ? (
          <button
            title={
              r.name +
              ' · ' +
              shortDate(g.columns[i].date) +
              ' · Buka adegan ' +
              sheet(p, sid).scenes
            }
            onClick={() => {
              pick(sid);
              show('Papan');
            }}
          >
            {cross[i].has(r.id) && <Warning aria-label="Bentrok antarunit" />}
            <span>{displayCode(p, content)}</span>
          </button>
        ) : content ? (
          <span>{displayCode(p, content)}</span>
        ) : (
          '–'
        )}
      </td>
    );
  };
  const who = (r: (typeof rows)[number]) => (
    <button title={'Atur hari kerja ' + r.name} onClick={() => edit(r.id)}>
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
        <select aria-label="Urutan DOOD" value={order} onChange={(e) => sort(e.target.value)}>
          {options.map(([k, title]) => (
            <option key={k} value={k}>
              {title}
            </option>
          ))}
        </select>
        <button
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
                const entries = Object.keys(symbols).map((k) => [
                  k,
                  String(f.get(k)).trim().toUpperCase(),
                ]);
                if (new Set(entries.map((x) => x[1])).size !== entries.length) {
                  explain('Gunakan kode yang berbeda untuk setiap status.');
                  return;
                }
                setExtra([1, 2, 3].map((i) => String(f.get('sort' + i))));
                change((q) => {
                  prod(q).codes = Object.fromEntries(entries);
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
                  <select name={'sort' + (i + 1)} defaultValue={key}>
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
                {Object.entries(symbols).map(([k, v]) => (
                  <label key={k}>
                    {v}
                    <input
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
              <button className="solid">Simpan pengaturan</button>
            </form>
          </Modal>
        )}
        <button className="lined" onClick={() => flip(!vertical)}>
          <ArrowsCounterClockwise /> {vertical ? 'Tanggal di atas' : 'Tanggal di kiri'}
        </button>
      </div>
      <p className="hs-hint">
        DOOD menunjukkan hari kerja tiap pemain atau kebutuhan. Klik kode untuk melihat adegannya. X
        berarti tidak tersedia.
      </p>
      <div className="hs-matrix" tabIndex={0} role="region" aria-label="Tabel hari kerja">
        <table>
          {!vertical ? (
            <>
              <thead>
                <tr>
                  <th>{cat.name}</th>
                  <th>Kerja</th>
                  <th>Hold</th>
                  {g.columns.map((c) => (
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
                    <td>{r.hold}</td>
                    {g.columns.map((_, i) => cell(r, i))}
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
                {g.columns.map((c, i) => (
                  <tr key={c.date}>
                    <td>{calendarDate(c.date)}</td>
                    {rows.map((r) => cell(r, i))}
                  </tr>
                ))}
              </tbody>
            </>
          )}
        </table>
      </div>
      {(vertical ? rows.length : g.columns.length) > 3 && (
        <div className="hs-pan-hint">
          <ArrowsLeftRight />
          Geser tabel untuk melihat kolom berikutnya
        </div>
      )}
      {!rows.length && (
        <p>
          Belum ada elemen di kategori ini.{' '}
          <button onClick={() => show('Elemen')}>Buka Elemen</button>
        </p>
      )}
      <div className="hs-legend" aria-label="Arti kode hari kerja">
        {Object.entries(symbols).map(([k, v]) => (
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
                type="checkbox"
                name="hold"
                defaultChecked={rule?.hold ?? (el.allowHoldDays || cat.allowHoldDays)}
              />
              Hitung hari tunggu (Hold)
            </label>
            <label className="inline">
              <input
                type="checkbox"
                name="drop"
                defaultChecked={rule?.drop ?? (el.allowDrop || cat.allowDrop)}
              />
              Lepas dan panggil kembali (Drop / Pickup)
            </label>
            <label>
              Minimal jeda hari kerja
              <input
                type="number"
                min="1"
                name="gap"
                required
                defaultValue={rule?.gap || el.minDropDays || cat.minDropDays || 1}
              />
            </label>
            <button className="solid">Simpan aturan</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function ElementsView({ v, s, change, pick, show }: PlannerProps) {
  const p = v.source,
    pr = prod(p);
  const [cid, set] = useState(castGroup(p)),
    [key, choose] = useState(''),
    [modal, popup] = useState(''),
    [query, search] = useState(''),
    [err, say] = useState('');
  const group = p.contents.category[cid],
    list = values(p, cid).filter((e) =>
      (e.name + ' ' + (e.properties.actor || '')).toLowerCase().includes(query.toLowerCase()),
    );
  const item = list.find((e) => e.id === key) || list[0],
    id = item?.id;
  const canAttach = !group.code || group.code === 'castMember';
  const close = () => {
    popup('');
    say('');
  };
  const apply = (fn: (q: Doc) => void) => {
    change(fn);
    close();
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
          <button className="lined" onClick={() => popup('Kategori baru')}>
            <Plus /> Kategori
          </button>
        </div>
        <div className="hs-line">
          <input
            type="search"
            placeholder="Cari elemen atau pemeran"
            aria-label="Cari elemen atau pemeran"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button className="primary" onClick={() => popup('Elemen baru')}>
            <Plus /> Elemen
          </button>
        </div>
        <div className="hs-list">
          {list.map((e) => (
            <button key={e.id} aria-pressed={e.id === id} onClick={() => choose(e.id)}>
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
                className="primary"
                disabled={!!sheet(p, s.id).elements[id]}
                onClick={() => change((q) => attach(q, s.id, id))}
              >
                {sheet(p, s.id).elements[id] ? <CheckCircle /> : <Plus />}
                {sheet(p, s.id).elements[id] ? 'Ada di ' : 'Tambahkan ke '}
                {s.no}
              </button>
            )}
            <button className="lined" onClick={() => popup('Edit elemen')}>
              <PencilSimple /> Edit
            </button>
            <button data-hint="flag" className="lined" onClick={() => popup('Batas ketersediaan')}>
              <Warning /> Red Flag
            </button>
            {canAttach && (
              <button className="lined" onClick={() => popup('Tautkan kebutuhan')}>
                <LinkSimple /> Tautkan
              </button>
            )}
            <button className="lined" onClick={() => popup('Foto acuan')}>
              <ImageSquare /> Acuan
            </button>
            <button className="lined" onClick={() => popup('Kelola ID')}>
              <Hash /> {pr.lockedIds?.includes(id) ? 'ID terkunci' : 'Kelola ID'}
            </button>
            {canAttach && values(p, cid).length > 1 && (
              <button className="lined" onClick={() => popup('Gabungkan elemen')}>
                <ArrowsLeftRight /> Gabungkan
              </button>
            )}
          </div>
          {(pr.links?.[id] || []).map((x) => (
            <div className="hs-row" key={x}>
              {name(p, x)}
              <button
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
                <button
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
            <button className="lined" onClick={() => search('')}>
              Hapus pencarian
            </button>
          ) : (
            <button className="primary" onClick={() => popup('Elemen baru')}>
              <Plus />
              Tambah elemen
            </button>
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
                  name="boardId"
                  readOnly={pr.lockedIds?.includes(id)}
                  required
                  maxLength={18}
                  defaultValue={item.boardId}
                />
              </label>
              <label className="inline">
                <input name="lock" type="checkbox" defaultChecked={pr.lockedIds?.includes(id)} />
                Kunci ID ini
              </label>
              <label className="inline">
                <input name="renumber" type="checkbox" />
                Nomori ulang semua ID yang tidak terkunci di {group.name}
              </label>
              <button className="solid">Simpan ID</button>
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
                <select name="target" required defaultValue="">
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
              <button className="solid">Gabungkan elemen</button>
            </form>
          ) : modal === 'Batas ketersediaan' ? (
            <EventForm p={p} date={s.slot?.date || now()} id={id} apply={apply} />
          ) : modal === 'Foto acuan' ? (
            <>
              <label className="hs-reference-picker">
                <UploadSimple /> Pilih foto acuan
                <small>JPG, PNG atau WebP hingga 1 MB. Hanya untuk proyek ini.</small>
                <input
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
              <label>
                Elemen pendamping
                <select name="target" required>
                  {Object.values(p.contents.element)
                    .filter((e) => e.id !== id && !category(p, e.id).code)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {category(p, e.id).name} · {e.name}
                      </option>
                    ))}
                </select>
              </label>
              <button className="solid">Tautkan ke adegan</button>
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
                    const property = String(f.get('property') || '').trim();
                    if (
                      property &&
                      !['actor', '__proto__', 'constructor', 'prototype'].includes(property)
                    ) {
                      const value = String(f.get('value') || '').trim();
                      if (value) el.properties[property] = value;
                      else delete el.properties[property];
                    }
                    if (group.code === 'castMember') el.properties.actor = actor;
                  } else choose(element(q, cid, text, actor));
                  search('');
                });
              }}
            >
              <label>
                Nama
                <input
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
                    name="actor"
                    defaultValue={modal === 'Edit elemen' ? item.properties.actor : ''}
                  />
                </label>
              )}
              {modal === 'Edit elemen' && (
                <>
                  <div className="grid2">
                    <label>
                      Properti tambahan
                      <input
                        name="property"
                        list="hs-props"
                        maxLength={45}
                        placeholder="Ukuran kostum"
                      />
                      <datalist id="hs-props">
                        {[...new Set(values(p, cid).flatMap((x) => Object.keys(x.properties)))]
                          .filter((k) => k !== 'actor')
                          .map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                      </datalist>
                    </label>
                    <label>
                      Nilai
                      <input name="value" maxLength={180} placeholder="Kosongkan untuk hapus" />
                    </label>
                  </div>
                  <p>Nama akan berubah di semua adegan yang memakai ID ini.</p>
                </>
              )}
              <button className="solid">Simpan</button>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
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
  guide,
  takeStep,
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
    [preview, view] = useState(false);
  const [combine, join] = useState(false);
  const [department, limit] = useState(''),
    [groupDay, grouped] = useState(false),
    [clashes, onlyClashes] = useState(false),
    [summary, append] = useState(true);
  const report = planReport(p, which, cid, which === 10 ? '' : unit, from, to, {
    combine,
    department: which === 2 || which === 3 ? department : '',
    groupDay,
    clashes,
  });
  const docs = which === 5 && summary ? [report, planReport(p, 6, cid, unit, from, to)] : [report];
  const doc = { ...report, sections: docs.flatMap((d) => d.sections) };
  const invalid = !!(from && to && from > to);
  const [working, busy] = useState(false),
    [receipt, confirm] = useState(''),
    [failed, fail] = useState(false);
  const pending = days(p).unscheduled.length;
  const hasData = doc.sections.some((s) => s.rows.length);
  async function download() {
    busy(true);
    fail(false);
    confirm('');
    try {
      const paper = prod(p).template.paper;
      if (native) {
        confirm(await output(doc, paper, 'pdf'));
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
      confirm('PDF siap. Periksa folder unduhan untuk ' + link.download);
    } catch {
      fail(true);
      confirm(
        native
          ? 'PDF belum tersimpan. Periksa folder unduhan dan coba lagi.'
          : 'PDF belum berhasil dibuat. Coba lagi atau gunakan pilihan cetak.',
      );
    } finally {
      busy(false);
    }
  }
  const save = (kind: string) =>
    output(doc, prod(p).template.paper, kind)
      .then(say)
      .catch((e) => say(String(e)));
  return (
    <div className="hs-reports">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <FileText /> Laporan produksi <small>{reportNames.length}</small>
        </h2>
        <select
          data-learn="working"
          aria-label="Jenis laporan"
          className="hs-report-picker"
          value={which}
          onChange={(e) => {
            selectReport(+e.target.value);
            if (+e.target.value === 5) takeStep('working');
            say('');
          }}
        >
          {reportNames.map(([title, en], i) => (
            <option key={title} value={i} disabled={guide && i !== 5}>
              {i + 1}. {title} · {en}
            </option>
          ))}
        </select>
        <div className="hs-list">
          {reportNames.map(([label, en], i) => (
            <button
              key={label}
              data-learn={i === 5 ? 'working' : undefined}
              onClick={() => {
                selectReport(i);
                if (i === 5) takeStep('working');
                say('');
              }}
              aria-pressed={which === i}
            >
              <small>{fmt(i + 1)}</small>
              <span>
                {label}
                <small>{en}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="hs-side">
        <div className="hs-line wrap">
          <label>
            Mulai
            <input type="date" value={from} onChange={(e) => start(e.target.value)} />
          </label>
          <label>
            Sampai
            <input type="date" value={to} onChange={(e) => end(e.target.value)} />
          </label>
          {which !== 10 && unitChoice}
          {which === 0 && board(p).lanes.length > 1 && (
            <label className="hs-switch">
              <input type="checkbox" checked={combine} onChange={(e) => join(e.target.checked)} />
              Gabungkan subpapan
            </label>
          )}
          {(which === 2 || which === 3) && (
            <select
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
                type="checkbox"
                checked={groupDay}
                onChange={(e) => grouped(e.target.checked)}
              />
              Kelompokkan per hari
            </label>
          )}
          {which === 5 && (
            <label className="hs-switch">
              <input type="checkbox" checked={summary} onChange={(e) => append(e.target.checked)} />
              Sertakan ringkasan
            </label>
          )}
          {which === 11 && (
            <label className="hs-switch">
              <input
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
              className="lined"
              data-learn="excel"
              disabled={invalid || !hasData}
              onClick={() => {
                downloadExcel(docs);
                takeStep('excel');
                say('Unduhan Excel disiapkan.');
              }}
            >
              <DownloadSimple /> Excel
            </button>
            <button className="lined" disabled={invalid || !hasData} onClick={() => save('csv')}>
              <DownloadSimple /> CSV
            </button>
            <button
              className="primary"
              disabled={invalid || !hasData}
              onClick={() => {
                confirm('');
                view(true);
              }}
            >
              <Printer /> Cetak / PDF
            </button>
          </div>
        </div>
        <div className="hs-report-help">
          <p>
            {reportHints[which]}{' '}
            {hasData && !invalid && (
              <>
                Pilih <b>Cetak / PDF</b> lalu <b>Unduh PDF</b> untuk menyimpan berkas.
              </>
            )}
          </p>
          {pending > 0 && !guide && (
            <div>
              <span>
                {pending} adegan belum terjadwal di papan aktif. Jadwal per hari hanya memuat adegan
                yang sudah masuk hari syuting.
              </span>
              <button className="lined" onClick={schedule}>
                Jadwalkan adegan
              </button>
            </div>
          )}
        </div>
        {msg && <p role="status">{msg}</p>}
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
            <button className="solid" onClick={download} disabled={working}>
              <DownloadSimple />
              {working ? 'Menyiapkan…' : 'Unduh PDF'}
            </button>
            {!native && (
              <button className="lined" onClick={() => save('pdf')}>
                <Printer />
                Cetak / simpan PDF
              </button>
            )}
            {receipt && <p role={failed ? 'alert' : 'status'}>{receipt}</p>}
          </div>
          <Preview doc={doc} />
        </Modal>
      )}
    </div>
  );
}
