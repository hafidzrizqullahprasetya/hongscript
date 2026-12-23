import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
  Palette,
  PencilSimple,
  Plus,
  SlidersHorizontal,
  Trash,
  Warning,
  X,
} from '@phosphor-icons/react';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { screensForTools } from '../../domain/agent/agentTools';
import type { Doc } from '../../domain/model';
import { name, prod, sheet } from '../../domain/model';
import {
  board,
  calendarDate,
  dayOffset,
  days,
  dot,
  laneClashes,
  planningIssues,
  slots,
} from '../../domain/schedule';
import {
  addEvent,
  assigned,
  calendarTypeOptions,
  calendarTypes,
  categoryIds,
  compact,
  eventNames,
  iso,
  values,
  type EventTarget,
} from '../../domain/planning';
import { shortDate } from '../../domain/planReports';
import { elementGroups } from '../breakdown/ElementPicker';
import type { Action } from '../workspace/Documents';
import { Modal } from '../workspace/Modal';
import { RecordActions } from '../workspace/RecordActions';
import type { PlannerProps } from '../planner/types';
import { fmt, now, weekdays } from '../planner/planHelpers';

export function CalendarPanel({
  v,
  s,
  change,
  review,
  pick,
  show,
  compactView = false,
  boardFocus = 0,
  focus,
}: PlannerProps & { compactView?: boolean; boardFocus?: number; focus?: { date: string } }) {
  const p = v.source,
    cal = board(p).main.calendar,
    list = days(p).list;
  const activeDate = s.slot?.date || list[0]?.date || iso(cal.prodStart) || now();
  const calendarRef = useRef<HTMLDivElement>(null);
  const [date, setDate] = useRouteState((r) => r.date ?? activeDate);
  const [period, setPeriod] = useState<'Hari' | 'Minggu' | 'Bulan'>('Bulan');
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
  const [modal, setModal] = useRouteState((r) =>
      r.modal === 'Atur kalender' || r.modal === 'Tambah agenda' ? r.modal : '',
    ),
    [person, setPerson] = useState(''),
    [filter, setFilter] = useState('all');
  useAddress({ date, modal: modal || undefined });
  useEffect(() => {
    if (!focus) return;
    select(focus.date);
    setPerson('');
    setFilter('all');
    const frame = requestAnimationFrame(() => {
      const target = calendarRef.current?.querySelector<HTMLElement>(
        '.hs-month [aria-pressed="true"][data-date]',
      );
      if (target?.dataset.date === focus.date) {
        target.classList.add('hai-destination');
        target.scrollIntoView({ block: 'nearest' });
      }
    });
    const box = calendarRef.current;
    const clear = () =>
      box?.querySelector('[data-date].hai-destination')?.classList.remove('hai-destination');
    const timer = setTimeout(clear, 2100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clear();
    };
  }, [focus]);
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
    if (period !== 'Bulan') {
      select(dayOffset(date, n * (period === 'Hari' ? 1 : 7) * 1440));
      return;
    }
    const x = new Date(first);
    x.setUTCMonth(x.getUTCMonth() + n);
    select(x.toISOString().slice(0, 10));
  };
  const startOfWeek = (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const periodDates =
    period === 'Hari'
      ? [date]
      : Array.from({ length: 7 }, (_, i) => dayOffset(date, (i - startOfWeek) * 1440));
  const issues = d && ['all', 'alert'].includes(filter) ? issuesAt(d.day) : [];
  return (
    <div ref={calendarRef} className={'hs-calendar' + (compactView ? ' small' : '')}>
      <div className="hs-month" data-period={period}>
        {!compactView && (
          <div className="calendar-switch" role="group" aria-label="Rentang kalender">
            {(['Hari', 'Minggu', 'Bulan'] as const).map((periodName) => (
              <button
                key={periodName}
                aria-description={
                  'Tampilkan jadwal dalam rentang ' + periodName.toLowerCase() + '.'
                }
                aria-pressed={periodName === period}
                onClick={() => setPeriod(periodName)}
              >
                {periodName}
              </button>
            ))}
          </div>
        )}
        <div className="hs-line">
          <button
            aria-description="Mundur satu periode kalender."
            aria-label={period + ' sebelumnya'}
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
            aria-description="Maju satu periode kalender."
            aria-label={period + ' berikutnya'}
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
        {period === 'Bulan' ? (
          <>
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
                    calendarTypes[special] ||
                    (!special && cal.daysOff & (1 << (i % 7)) ? 'Libur' : '');
                const events = eventsAt(k),
                  count = flagsAt(k).length;
                const clashes =
                  day && ['all', 'alert'].includes(filter) ? issuesAt(day.day).length : 0;
                return (
                  <button
                    aria-description="Pilih tanggal untuk melihat jadwal dan kendala. Klik kanan untuk menambah agenda."
                    data-help-group="Tanggal kalender"
                    data-date={key}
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
          </>
        ) : (
          <div className="period-agenda">
            {periodDates.map((key) => {
              const at = list.find((row) => row.date === key);
              const plan = at && slots(p, at.day);
              const moments =
                plan && ['all', 'shoot'].includes(filter)
                  ? plan.blocks.filter((b) => (!b.id ? !person : hit(b.id)))
                  : [];
              const events = ['all', 'extra'].includes(filter) ? eventsAt(compact(key)) : [];
              const count = ['all', 'alert'].includes(filter)
                ? flagsAt(compact(key)).length + (at ? issuesAt(at.day).length : 0)
                : 0;
              return (
                <section key={key}>
                  <button
                    data-date={key}
                    className="period-date"
                    aria-description="Buka rincian dan agenda tanggal ini."
                    aria-pressed={key === date}
                    onClick={() => select(key)}
                  >
                    {calendarDate(key)}
                    {at && <span>Hari {at.day}</span>}
                    <ArrowRight />
                  </button>
                  {count > 0 && <p className="period-warning">{count} batas atau kendala</p>}
                  {events.map((e, i) => (
                    <p key={i}>
                      {eventNames[e.type] || 'Agenda'} · {e.note}
                    </p>
                  ))}
                  {moments.map((block, i) => {
                    const row = block.id && sheet(p, block.id);
                    const interval = (
                      <time>
                        {dot(block.start)} – {dot(block.end)}
                      </time>
                    );
                    return row ? (
                      <button
                        key={i}
                        className="period-scene"
                        aria-description="Periksa rincian adegan ini di Breakdown."
                        onClick={() => {
                          pick(row.id);
                          show('Breakdown');
                        }}
                      >
                        {interval}
                        <span>
                          Adegan {row.scenes} · {name(p, row.set)}
                          <small>{name(p, row.location)}</small>
                        </span>
                      </button>
                    ) : (
                      <div key={i} className="period-gap">
                        {interval}
                        {block.label}
                      </div>
                    );
                  })}
                  {!count && !moments.length && !events.length && (
                    <p>Tidak ada kegiatan yang sesuai.</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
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
            {['all', 'alert'].includes(filter) &&
              flagsAt(compact(date)).map(([key, f]) => (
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
            {['all', 'extra'].includes(filter) &&
              eventsAt(compact(date)).map((e, i) => (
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
            {d &&
              ['all', 'shoot'].includes(filter) &&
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
              <div className="hs-days-off">
                {weekdays.map((day, i) => (
                  <label className="hs-check" key={day}>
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
                  <label key={x.id} className="hs-check">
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
export function EditEvent({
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
  const [open, show] = useRouteState((r) => r.modal === label && r.event === event);
  useAddress({ modal: label, event }, open);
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
export function EventForm({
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
