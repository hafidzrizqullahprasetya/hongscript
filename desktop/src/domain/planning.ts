import {
  type Doc,
  type Sheet,
  type Strip,
  name,
  sheets,
  sheet,
  prod,
  minutes,
  members,
  defaultUse,
  setUse,
} from './model.ts';
import { activateLane } from './lanes.ts';
import { board, days, move, laneKey, assertSchedulable } from './schedule.ts';
import { checkDate, addScene, element, newProject, type SceneSpec } from './projects.ts';

export const sortFields = {
  location: 'Lokasi',
  set: 'Set',
  dayNight: 'Waktu cerita',
  intExt: 'INT / EXT',
  scenes: 'Nomor adegan',
  sequence: 'Episode',
  unit: 'Unit',
  minutes: 'Durasi',
  eigths: 'Halaman',
};
export type SortRule = { key: keyof typeof sortFields; desc: boolean };
export type PlanOp =
  | { kind: 'many'; ids: string[]; before: string; reserve: boolean }
  | { kind: 'sort'; rules: SortRule[]; scope: 'day' | 'all' | 'free' | 'regroup'; day: number }
  | { kind: 'calendar'; date: string; value: string; week: number; start: string }
  | { kind: 'restore'; id: string }
  | { kind: 'join'; boundary: string }
  | {
      kind: 'auto';
      minutes: number;
      start: string;
      by?: 'minutes' | 'pages' | 'screen';
      reset?: boolean;
    };
export type SortOp = Extract<PlanOp, { kind: 'sort' }>;
const sortCollator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });
const storyTimeOrder: Record<string, number> = {
  dawn: 0, subuh: 0, sunrise: 1, morning: 1, pagi: 1,
  day: 2, siang: 2, afternoon: 3, evening: 3, sore: 3,
  dusk: 4, senja: 4, night: 5, malam: 5,
};
export function compareStripValues(key: SortRule['key'], a: string | number, b: string | number) {
  if (key === 'dayNight') {
    const left = storyTimeOrder[String(a).trim().toLowerCase()];
    const right = storyTimeOrder[String(b).trim().toLowerCase()];
    if (left !== undefined && right !== undefined) return left - right;
    if (left !== undefined || right !== undefined) return left === undefined ? 1 : -1;
  }
  return sortCollator.compare(String(a), String(b));
}

export function stripSortValue(p: Doc, id: string, key: SortRule['key']) {
  const sh = sheet(p, id);
  return key === 'minutes' ? minutes(sh) : key === 'eigths' || key === 'scenes' ? sh[key] : name(p, sh[key]);
}

function sortSelection(p: Doc, op: SortOp) {
  const { main } = board(p);
  const schedule = days(p);
  return op.scope === 'regroup'
    ? main.strips.flatMap((st) => (st.sheet ? [st.sheet] : []))
    : op.scope === 'free'
      ? schedule.unscheduled
      : op.scope === 'day'
        ? schedule.list.find((d) => d.day === op.day)?.ids ?? []
        : schedule.list.flatMap((d) => d.ids);
}

export function stripSortPreview(p: Doc, op: SortOp) {
  const before = sortSelection(p, op);
  const positions = new Map(before.map((id, i) => [id, i + 1]));
  const dayOf = (doc: Doc) =>
    new Map(days(doc).list.flatMap((d) => d.ids.map((id) => [id, d.day] as const)));
  const oldDays = dayOf(p);
  const next = structuredClone(p);
  applyPlan(next, op);
  const newDays = dayOf(next);
  return board(next).main.strips.flatMap((st) =>
    st.sheet && positions.has(st.sheet)
      ? [{ id: st.sheet, from: positions.get(st.sheet)!, oldDay: oldDays.get(st.sheet), day: newDays.get(st.sheet) }]
      : [],
  );
}
export const iso = (d: string) => d.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
export const compact = (d: string) => d.replaceAll('-', '');
export const calendarTypes: Record<string, string> = {
  travel: 'Perjalanan',
  offday: 'Libur',
  workday: 'Kerja',
  holiday: 'Libur',
  hold: 'Siaga',
};
// Keep the old holiday value readable in existing projects, but offer only one Libur choice.
export const calendarTypeOptions = Object.entries(calendarTypes).filter(
  ([key]) => key !== 'holiday',
);
export const eventNames: Record<string, string> = {
  fitting: 'Fitting',
  rehearsal: 'Latihan',
  travel: 'Perjalanan',
  meeting: 'Rapat',
  unavailable: 'Tidak tersedia',
  other: 'Kegiatan lain',
};
export const categoryIds = (p: Doc) =>
  Object.keys(p.contents.category).sort(
    (a, b) => p.contents.category[a].sortOrder - p.contents.category[b].sortOrder,
  );
export function values(p: Doc, category: string) {
  return Object.values(p.contents.element)
    .filter((e) => e.category_id === category)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
export const assigned = (sh: Sheet, id: string) =>
  !!sh.elements[id] ||
  [sh.set, sh.sequence, sh.unit, sh.location, sh.dayNight, sh.intExt, sh.scriptDay].includes(id);
export function saveBoard(p: Doc, title: string, empty = false) {
  const list = (prod(p).boards ??= []);
  if (!title.trim() || list.some((b) => b.title.toLowerCase() === title.trim().toLowerCase()))
    throw Error('Beri nama papan yang berbeda.');
  const { main, reserve, lanes } = structuredClone(board(p));
  for (const g of lanes) {
    delete g.crewState;
    if (empty) {
      reserve.strips.push(...g.strips.filter((s) => s.sheet));
      g.strips = [];
    }
  }
  list.push({
    id: crypto.randomUUID(),
    title: title.trim(),
    main,
    reserve,
    lanes: lanes.filter((g) => g !== main),
  });
}
export function restoreBoard(p: Doc, id: string) {
  const chosen = prod(p).boards?.find((b) => b.id === id);
  if (!chosen) throw Error('Papan tersimpan tidak ditemukan.');
  const { main, reserve, lanes = [] } = structuredClone(chosen);
  const all = new Set(sheets(p).map((s) => s.id));
  for (const st of [...main.strips, ...reserve.strips, ...lanes.flatMap((g) => g.strips)]) {
    if (st.sheet && !all.delete(st.sheet))
      throw Error('Papan memuat adegan yang hilang atau ganda.');
  }
  const savedLanes = [main, ...lanes];
  const savedKeys = savedLanes.map(laneKey);
  if (new Set(savedKeys).size !== savedKeys.length)
    throw Error('Papan tersimpan memuat subpapan ganda.');
  const current = board(p);
  // Alternatif dari proyek lama dapat merujuk subpapan yang sudah dihapus.
  for (const saved of savedLanes)
    if (!current.lanes.some((g) => laneKey(g) === laneKey(saved)))
      current.container.segments.push({ ...saved, strips: [] });
  activateLane(p, laneKey(main));
  const active = board(p);
  // Later additions remain available without altering an older saved arrangement.
  for (const sid of all)
    reserve.strips.push({ id: crypto.randomUUID(), type: 'breakdown', sheet: sid });
  // Restore arrangements without overwriting crew settings and archives.
  for (const g of active.lanes) {
    const saved = [main, ...lanes].find((l) => laneKey(l) === laneKey(g));
    if (saved) {
      g.strips = saved.strips;
      g.calendar = saved.calendar;
    } else g.strips = [];
    days(p, g);
  }
  active.reserve.strips = reserve.strips;
}
export function applyPlan(q: Doc, op: PlanOp) {
  const { main } = board(q),
    cal = main.calendar;
  switch (op.kind) {
    case 'many': {
      const selected = new Set(op.ids);
      const ordered = [...main.strips, ...board(q).reserve.strips].flatMap((st) =>
        st.sheet && selected.has(st.sheet) ? [st.sheet] : [],
      );
      const target = op.reserve ? board(q).reserve : main;
      if (
        !op.ids.length ||
        selected.size !== op.ids.length ||
        ordered.length !== op.ids.length ||
        (op.before &&
          !target.strips.some((st) => st.id === op.before && !selected.has(st.sheet || '')))
      )
        throw Error('Pilih tujuan di luar strip yang dipilih.');
      for (const id of ordered) move(q, id, op.before, op.reserve);
      break;
    }
    case 'sort': {
      if (!op.rules.length || op.rules.length > 3) throw Error('Pilih satu hingga tiga aturan.');
      const ids = new Set(sortSelection(q, op));
      const rows = main.strips.filter((x) => x.sheet && ids.has(x.sheet));
      rows.sort((a, b) => {
        for (const { key, desc } of op.rules) {
          const cmp = compareStripValues(
            key,
            stripSortValue(q, a.sheet!, key),
            stripSortValue(q, b.sheet!, key),
          );
          if (cmp) return desc ? -cmp : cmp;
        }
        return 0;
      });
      if (op.scope === 'regroup') {
        main.strips = [
          ...main.strips.filter((st) => st.type === 'banner' && st.bannerKind !== 'unit'),
          ...rows,
        ];
        break;
      }
      let i = 0;
      main.strips = main.strips.map((s) => (s.sheet && ids.has(s.sheet) ? rows[i++] : s));
      break;
    }
    case 'calendar': {
      checkDate(op.date);
      if (op.week < 0 || op.week >= 127 || !Number.isInteger(op.week))
        throw Error('Sisakan minimal satu hari kerja.');
      if (op.start) {
        checkDate(op.start);
        cal.prodStart = compact(op.start);
      }
      cal.daysOff = op.week;
      if (op.value) cal.specialDays[compact(op.date)] = op.value;
      else delete cal.specialDays[compact(op.date)];
      days(q);
      break;
    }
    case 'restore':
      restoreBoard(q, op.id);
      break;
    case 'join': {
      const i = main.strips.findIndex((s) => s.id === op.boundary && s.type === 'day');
      if (i < 0) throw Error('Batas hari tidak ditemukan.');
      main.strips.splice(i, 1);
      break;
    }
    case 'auto': {
      checkDate(op.start);
      if (!Number.isInteger(op.minutes) || op.minutes < 1) throw Error('Masukkan durasi target.');
      if (op.reset) main.strips = main.strips.filter((s) => s.type !== 'day');
      const free = new Set(days(q).unscheduled);
      if (!free.size) throw Error('Tidak ada adegan yang belum dijadwalkan.');
      if (!days(q).list.length) cal.prodStart = compact(op.start);
      const boundary = (): Strip => ({ type: 'day', id: crypto.randomUUID() });
      let total = 0;
      const output: Strip[] = [],
        pending: Strip[] = [];
      for (const s of main.strips) {
        if (s.type === 'banner') {
          pending.push(s);
          continue;
        }
        if (!s.sheet || !free.has(s.sheet)) {
          output.push(...pending, s);
          pending.length = 0;
          continue;
        }
        const sh = sheet(q, s.sheet);
        const screen = prod(q).sceneInfo?.[s.sheet]?.screen || '';
        const [min, sec] = screen.split(':').map(Number);
        const length =
          op.by === 'pages'
            ? sh.eigths
            : op.by === 'screen'
              ? min * 60 + sec
              : minutes(sh) + pending.reduce((a, b) => a + (b.duration || 0), 0);
        if (!Number.isFinite(length) || length <= 0)
          throw Error(
            'Periksa durasi atau halaman adegan ' + sh.scenes + ' di Informasi tambahan.',
          );
        if (total > 0 && total + length > op.minutes) {
          output.push(boundary());
          total = 0;
        }
        output.push(...pending, s);
        pending.length = 0;
        total += length;
      }
      main.strips = [...output, boundary(), ...pending];
      break;
    }
  }
  assertSchedulable(q);
}
export function addBanner(
  p: Doc,
  sid: string,
  text: string,
  duration = 0,
  bannerKind: 'unit' | 'schedule' = 'schedule',
) {
  if (!Number.isInteger(duration) || duration < 0 || duration > 1440)
    throw Error('Durasi banner tidak valid.');
  const { main } = board(p);
  const at = main.strips.findIndex((s) => s.sheet === sid);
  if (at < 0 || !text.trim()) throw Error('Pilih strip di papan dan isi teks penanda.');
  main.strips.splice(at, 0, {
    id: crypto.randomUUID(),
    type: 'banner',
    text: text.trim(),
    duration: bannerKind === 'unit' ? 0 : duration,
    bannerKind,
  });
}
export type EventTarget = { index: number } | { flag: string };
export function addEvent(
  p: Doc,
  type: string,
  start: string,
  end: string,
  ids: string[],
  note: string,
  color?: string,
  editing?: EventTarget,
) {
  checkDate(start);
  checkDate(end);
  if (end < start) throw Error('Akhir kegiatan mendahului tanggal mulai.');
  if (ids.some((id) => !p.contents.element[id])) throw Error('Elemen tidak ditemukan.');
  const range = { startDate: compact(start), endDate: compact(end) };
  if ((type === 'flag' || type === 'unavailable') && !ids.length)
    throw Error('Pilih elemen yang tidak tersedia.');
  const events = board(p).main.calendar.events,
    flags = p.contents.redflag;
  const oldFlag = editing && 'flag' in editing ? flags[editing.flag] : undefined;
  const oldEvent = editing && 'index' in editing ? events[editing.index] : undefined;
  if (editing && !oldFlag && !oldEvent) throw Error('Kegiatan yang ingin diubah sudah tidak ada.');
  if (editing && 'flag' in editing) delete flags[editing.flag];
  if (editing && 'index' in editing && type === 'flag') events.splice(editing.index, 1);
  if (type === 'flag') {
    for (const [index, elementId] of ids.entries()) {
      const retain = editing && 'flag' in editing && index === 0;
      const id = retain ? editing.flag : crypto.randomUUID();
      flags[id] = {
        flagType: 'unavailable',
        color: '',
        ...(retain ? oldFlag : undefined),
        ...range,
        id,
        elementId,
        note,
      };
    }
  } else {
    const event = {
      ...oldEvent,
      id: oldEvent?.id || crypto.randomUUID(),
      ...range,
      type,
      color,
      elements: ids,
      note,
    };
    if (editing && 'index' in editing) events[editing.index] = event;
    else events.push(event);
  }
}
export function attach(p: Doc, sid: string, id: string) {
  if (!sheet(p, sid).elements[id]) setUse(p, sid, id, defaultUse(p, id));
}
export function duplicateSheet(p: Doc, sid: string, no: string) {
  const src = sheet(p, sid);
  const spec: SceneSpec = {
    no,
    set: name(p, src.set),
    sequence: name(p, src.sequence),
    dayNight: name(p, src.dayNight),
    unit: name(p, src.unit),
    intExt: name(p, src.intExt),
    scriptDay: name(p, src.scriptDay),
    location: name(p, src.location),
    minutes: minutes(src),
    pages: src.eigths,
    synopsis: src.synopsis,
    players: '',
  };
  const id = addScene(p, spec, 0, sid);
  for (const el of members(src)) setUse(p, id, el, structuredClone(prod(p).details[sid].uses[el]));
  return id;
}

export function fromTemplate(p: Doc, title: string, start: string) {
  const fresh = newProject(p, title, start, undefined, prod(p).zone || 'WIB');
  board(fresh).main.calendar.daysOff = board(p).main.calendar.daysOff;
  prod(fresh).template = structuredClone(prod(p).template);
  for (const e of Object.values(p.contents.element)) {
    if (p.contents.category[e.category_id].code === 'unit') element(fresh, e.category_id, e.name);
  }
  return fresh;
}
export function assignUnit(p: Doc, ids: string[], unit: string) {
  const cid = categoryIds(p).find((id) => p.contents.category[id].code === 'unit');
  if (!cid || !unit.trim()) throw Error('Isi nama unit produksi.');
  const uid = element(p, cid, unit);
  for (const sid of ids) sheet(p, sid).unit = uid;
  return uid;
}
