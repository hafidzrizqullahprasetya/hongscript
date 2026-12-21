import { prod, sheet, minutes, type Doc, type Segment, type LaneState } from './model.ts';
import { board, days, laneKey, laneTitle, assertSchedulable } from './schedule.ts';
import { checkDate } from './projects.ts';

export function crewData(p: Doc): LaneState {
  const { settings, transport, availability, meeting, divisionCalls, archives, decisions } =
    prod(p);
  return {
    settings,
    transport,
    availability,
    meeting,
    divisionCalls,
    archives,
    decisions,
    metaDays: p.contents.meta.days,
  };
}
export function loadCrew(p: Doc, g: Segment) {
  const c = g.crewState;
  Object.assign(prod(p), {
    settings: c?.settings ?? {},
    transport: c?.transport ?? {},
    availability: c?.availability ?? {},
    meeting: c?.meeting,
    divisionCalls: c?.divisionCalls,
    archives: c?.archives,
    decisions: c?.decisions,
  });
  p.contents.meta.days = c?.metaDays ?? {};
  delete g.crewState;
}
export function activateLane(p: Doc, id: string) {
  const { main, lanes } = board(p);
  const g = lanes.find((l) => laneKey(l) === id);
  if (!g) throw Error('Subpapan tidak ada.');
  if (main === g) return;
  main.crewState = crewData(p);
  prod(p).activeLane = id;
  loadCrew(p, g);
  days(p);
}
export function addLane(p: Doc, label: string, date: string) {
  checkDate(date);
  const { container, lanes, main } = board(p);
  const title = label.trim();
  if (!title || lanes.some((g) => laneTitle(g).toLowerCase() === title.toLowerCase()))
    throw Error('Gunakan nama subpapan yang berbeda.');
  const laneId = crypto.randomUUID();
  container.segments.push({
    laneId,
    type: 'normal',
    title,
    strips: [],
    calendar: {
      prodStart: date.replaceAll('-', ''),
      daysOff: main.calendar.daysOff,
      events: [],
      specialDays: {},
    },
  });
  return laneId;
}
export function transfer(p: Doc, ids: string[], target: string, before = '', close = false) {
  const { lanes, reserve } = board(p),
    sources = [...lanes, reserve];
  const dest = target === 'reserve' ? reserve : lanes.find((l) => laneKey(l) === target);
  if (!dest || !ids.length || new Set(ids).size !== ids.length)
    throw Error('Pilih strip dan tujuan.');
  const strips = ids.map((id) => {
    const src = sources.find((l) => l.strips.some((s) => s.sheet === id));
    if (!src || src === dest) throw Error('Pilih adegan dari subpapan lain atau Cadangan.');
    return src.strips.find((s) => s.sheet === id)!;
  });
  const pos = before ? dest.strips.findIndex((s) => s.id === before) : dest.strips.length;
  if (pos < 0) throw Error('Batas tujuan tidak ditemukan.');
  const next = [...dest.strips];
  next.splice(pos, 0, ...strips);
  if (close && dest !== reserve) next.push({ id: crypto.randomUUID(), type: 'day' });
  if (dest !== reserve) {
    for (const st of strips) {
      const at = next.findIndex((item) => item.id === st.id);
      if (
        st.sheet &&
        minutes(sheet(p, st.sheet)) < 1 &&
        next.slice(at + 1).some((item) => item.type === 'day')
      )
        throw Error('Isi durasi lewat Breakdown → Edit sebelum menjadwalkan adegan.');
    }
  }
  for (const src of sources) src.strips = src.strips.filter((s) => !strips.includes(s));
  dest.strips = next;
  for (const g of lanes) days(p, g);
}
export function laneOf(p: Doc, id: string) {
  return board(p).lanes.find((l) => l.strips.some((s) => s.sheet === id));
}
export function laneText(p: Doc, g: Segment) {
  const schedule = days(p, g);
  return (
    schedule.list.length +
    ' hari · ' +
    g.strips.filter((s) => s.sheet).length +
    ' adegan · ' +
    schedule.unscheduled.length +
    ' belum terjadwal'
  );
}
export function stripTitle(p: Doc, id: string) {
  const sh = sheet(p, id);
  return [sh.scenes, p.contents.element[sh.set]?.name].filter(Boolean).join(' · ');
}
