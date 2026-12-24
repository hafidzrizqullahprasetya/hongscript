import {
  type Doc,
  type Zone,
  type Project,
  type Sheet,
  type Segment,
  time,
  castIds,
  prod,
  initialize,
  sheets,
  members,
  blank,
  defaultUse,
  setUse,
  episode,
  takeMatch,
  name,
} from './model.ts';
import { board, days, settings, timedRows } from './schedule.ts';

export const dimensions = [
  'sequence',
  'set',
  'location',
  'unit',
  'scriptDay',
  'intExt',
  'dayNight',
] as const;
export type SceneSpec = Record<(typeof dimensions)[number], string> & {
  no: string;
  minutes: number;
  pages: number;
  synopsis: string;
  players: string;
  elements?: SceneElement[];
  newDay?: NewDay;
};
export type NewDay = { date: string; crew: number; prep: number };
export type SceneElement = { category: string; name: string; id?: string; newCategory?: string };

export function addCategory(p: Doc, title: string) {
  const groups = Object.values(p.contents.category);
  const name = title.trim();
  if (!name || name.length > 100) throw Error('Isi nama kategori hingga 100 karakter.');
  if (groups.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()))
    throw Error('Nama kategori sudah digunakan.');
  const id = crypto.randomUUID();
  const sortOrder = Math.max(0, ...groups.map((c) => c.sortOrder)) + 1;
  p.contents.category[id] = { id, name, sortOrder };
  return id;
}

export function sceneCategories(p: Doc) {
  return Object.entries(p.contents.category)
    .filter(([, c]) => !c.code || c.code === 'castMember')
    .sort((a, b) => a[1].sortOrder - b[1].sortOrder);
}
export function defaultSceneElementCategory(p: Doc) {
  const categories = sceneCategories(p);
  const nonCharacter = categories.filter(
    ([, c]) =>
      c.code !== 'castMember' && !/pemain|karakter|figuran|stunt|talent|cast/i.test(c.name),
  );
  return (
    nonCharacter.find(([, c]) => /properti/i.test(c.name))?.[0] ||
    nonCharacter[0]?.[0] ||
    categories.find(([, c]) => c.code === 'castMember')?.[0] ||
    categories[0]?.[0] ||
    ''
  );
}
export function resolve(p: Doc, key: string, label: string) {
  const group = Object.entries(p.contents.category).find(([, c]) => c.code === key);
  if (!group) throw Error('Kategori belum ada: ' + key);
  return element(p, group[0], label);
}
export function element(p: Doc, group: string, label: string, actor = '') {
  const c = p.contents.category[group],
    text = label.trim();
  if (!c || !text) throw Error('Periksa kategori dan nama elemen.');
  const items = Object.values(p.contents.element).filter((e) => e.category_id === group);
  const old = items.find((e) => e.name.trim().toLowerCase() === text.toLowerCase());
  if (old) return old.id;
  const id = crypto.randomUUID(),
    order = Math.max(0, ...items.map((x) => x.sortOrder)) + 1;
  let nextId = order;
  while (items.some((e) => e.boardId === String(nextId))) nextId++;
  p.contents.element[id] = {
    id,
    name: text,
    category_id: group,
    boardId: String(nextId),
    sortOrder: order,
    allowHoldDays: !!c.allowHoldDays,
    allowDrop: !!c.allowDrop,
    minDropDays: c.minDropDays || 1,
    properties: actor ? { actor } : {},
  };
  return id;
}
export function setSceneCast(p: Doc, row: Sheet, names: string) {
  const current = castIds(p, row);
  if (current.map((k) => name(p, k)).join(', ') === names) return;
  if (current.some((k) => name(p, k).includes(',')))
    throw Error(
      'Ada nama karakter yang memuat koma. Gunakan Tambah elemen untuk menautkan atau melepas karakter satu per satu.',
    );
  const wanted = new Set(
    names
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => resolve(p, 'castMember', n)),
  );
  for (const key of current) if (!wanted.has(key)) detach(p, row, key);
  for (const key of wanted) if (!row.elements[key]) setUse(p, row.id, key, defaultUse(p, key));
}
// Reuse one category ID across all new elements saved by the same form.
export function resolveSceneElement(p: Doc, entry: SceneElement, created: Map<string, string>) {
  if (!entry.name.trim()) throw Error('Periksa kategori dan nama elemen.');
  let group = entry.category;
  if (entry.newCategory) {
    group = created.get(entry.newCategory) ?? addCategory(p, entry.newCategory);
    created.set(entry.newCategory, group);
  }
  if (!p.contents.category[group]) throw Error('Periksa kategori dan nama elemen.');
  if (!entry.id) return element(p, group, entry.name);
  if (p.contents.element[entry.id]?.category_id !== group)
    throw Error('Elemen tidak ditemukan dalam kategori ini.');
  return entry.id;
}

// Keep existing usage details when the selection is edited.
export function setSceneElements(p: Doc, row: Sheet, entries: SceneElement[]) {
  const created = new Map<string, string>();
  const wanted = new Set(entries.map((entry) => resolveSceneElement(p, entry, created)));
  // Remove an assigned item before its wearer when both were deselected.
  const cast = new Set(castIds(p, row));
  const removed = members(row).filter((id) => !wanted.has(id));
  for (const id of removed.sort((a, b) => Number(cast.has(a)) - Number(cast.has(b))))
    detach(p, row, id);
  for (const id of wanted) if (!row.elements[id]) setUse(p, row.id, id, defaultUse(p, id));
}
export function setSceneEpisode(p: Doc, row: Sheet, title: string) {
  const next = title.trim();
  if (next === name(p, row.sequence)) return;
  if (
    p.contents.takes.some((t) => takeMatch(p, row, t)) ||
    prod(p).camera?.some((x) => x.scene === row.id)
  )
    throw Error(
      'Episode ini terhubung dengan take kamera. Pertahankan episode agar riwayat pengambilan tetap utuh.',
    );
  row.sequence = next ? resolve(p, 'sequence', next) : '';
}
function placeStrip(p: Doc, main: Segment, id: string, day: number, newDay?: NewDay) {
  if (day === -1 && !main.calendar.prodStart && newDay) {
    checkDate(newDay.date);
    main.calendar.prodStart = newDay.date.replaceAll('-', '');
  }
  const boundary = days(p, main).list.find((d) => d.day === day)?.boundary;
  if (day > 0 && !boundary) throw Error('Hari tidak ditemukan.');
  const strip = { id: crypto.randomUUID(), type: 'breakdown', sheet: id };
  if (boundary)
    main.strips.splice(
      main.strips.findIndex((st) => st.id === boundary),
      0,
      strip,
    );
  else if (day === -1) {
    if (!main.calendar.prodStart) throw Error('Tentukan tanggal pertama di Papan jadwal.');
    const tail = main.strips.map((st) => st.type).lastIndexOf('day');
    main.strips.splice(tail + 1, 0, strip, { id: crypto.randomUUID(), type: 'day' });
  } else main.strips.push(strip);
}

function dayConfig(p: Doc, day: number, input?: NewDay) {
  const cfg = settings(p, day);
  if (!input) return cfg;
  const { crew, prep } = input;
  if (
    !Number.isInteger(crew) ||
    crew < 0 ||
    crew >= 1440 ||
    !Number.isInteger(prep) ||
    prep < 0 ||
    prep > 600
  )
    throw Error('Periksa jam masuk kru dan lama persiapan.');
  const pause = cfg.pause < 0 ? -1 : cfg.pause % 1440;
  return { ...cfg, crew, prep, pause: pause >= 0 && pause < crew ? pause + 1440 : pause };
}

function sceneRow(r: Pick<SceneSpec, 'minutes' | 'no' | 'synopsis' | 'pages'>): Sheet {
  return {
    id: crypto.randomUUID(),
    scenes: r.no.trim(),
    set: '',
    sequence: '',
    unit: '',
    scriptDay: '',
    intExt: '',
    dayNight: '',
    location: '',
    synopsis: r.synopsis.trim(),
    comments: '',
    estHours: Math.floor(r.minutes / 60),
    estMinutes: r.minutes % 60,
    eigths: r.pages,
    elements: {},
  };
}

// Preview only the active board. Keep drafts, attachments and crew data untouched.
export function previewSceneTime(
  p: Doc,
  input: {
    id?: string;
    day: number;
    minutes: number;
    set: string;
    newDay?: NewDay;
  },
) {
  const { day, minutes, set, id } = input;
  if (!day || minutes < 1 || minutes > 1440 || !Number.isInteger(minutes)) return;
  const active = board(p).main;
  const main = { ...active, strips: [...active.strips], calendar: { ...active.calendar } };
  const row = sceneRow({ minutes, no: '', synopsis: '', pages: 0 });
  if (id) row.id = id;
  else placeStrip(p, main, row.id, day, input.newDay);
  const d = days(p, main).list.find((d) => d.ids.includes(row.id));
  if (!d) return;
  const group = Object.entries(p.contents.category).find(([, c]) => c.code === 'set')?.[0];
  row.set =
    Object.values(p.contents.element).find(
      (e) => e.category_id === group && e.name.trim().toLowerCase() === set.trim().toLowerCase(),
    )?.id ?? row.id;
  const byId = new Map(sheets(p).map((s) => [s.id, s]));
  byId.set(row.id, row);
  const cfg = dayConfig(p, d.day, day === -1 ? input.newDay : undefined);
  const plan = timedRows(
    d.ids.map((sid) => byId.get(sid)!),
    cfg,
    main.strips,
  );
  const index = d.ids.indexOf(row.id);
  const { start, end } = plan.timed[index];
  const previous = plan.timed[index - 1];
  const before = plan.blocks.filter(
    (b) => !b.id && b.start >= (previous?.end ?? cfg.crew) && b.end <= start,
  );
  return {
    day: d.day,
    date: d.date,
    start,
    end,
    cfg,
    previous,
    before,
    gap: end - start - minutes,
  };
}

export function addScene(p: Doc, r: SceneSpec, day: number, after = '') {
  if (
    !r.no.trim() ||
    r.minutes < 0 ||
    r.minutes > 1440 ||
    !Number.isInteger(r.minutes) ||
    r.pages < 0 ||
    !Number.isInteger(r.pages)
  )
    throw Error('Periksa nomor, durasi dan halaman.');
  if (r.minutes === 0 && day !== 0)
    throw Error('Isi durasi lewat Breakdown → Edit sebelum menjadwalkan adegan.');
  const row = sceneRow(r);
  const { id } = row;
  for (const k of dimensions) if (r[k].trim()) row[k] = resolve(p, k, r[k]);
  if (!row.set) throw Error('Isi tempat dalam cerita.');
  delete prod(p).preparing;
  const list = sheets(p);
  if (
    list.some(
      (x) => x.sequence === row.sequence && x.scenes.toLowerCase() === row.scenes.toLowerCase(),
    )
  )
    throw Error('Nomor sudah digunakan di episode ini.');
  list.splice(after ? list.findIndex((x) => x.id === after) + 1 : list.length, 0, row);
  prod(p).details[id] = blank();
  if (r.elements) setSceneElements(p, row, r.elements);
  else if (r.players) setSceneCast(p, row, r.players);
  const main = board(p).main;
  for (const alt of prod(p).boards ?? [])
    alt.reserve.strips.push({ id: crypto.randomUUID(), type: 'breakdown', sheet: id });
  for (const b of Object.values(p.contents.stripboard)) {
    if (!b.segments.includes(main))
      b.segments
        .find((g) => g.type === 'boneyard')
        ?.strips.push({ id: crypto.randomUUID(), type: 'breakdown', sheet: id });
  }
  placeStrip(p, main, id, day, r.newDay);
  if (day === -1 && r.newDay) {
    const number = days(p).list.length;
    const cfg = dayConfig(p, number, r.newDay);
    prod(p).settings[number] = cfg;
    const meta = p.contents.meta.days;
    meta[number] = { ...meta[number], crew_call: time(cfg.crew), note: meta[number]?.note ?? '' };
  }
  return id;
}
export function newProject(
  template: Project,
  projectName: string,
  start: string,
  r?: SceneSpec,
  zone: Zone = 'WIB',
) {
  if (!projectName.trim()) throw Error('Isi judul proyek.');
  if (start) checkDate(start);
  const group = crypto.randomUUID(),
    bid = crypto.randomUUID();
  const segment = (type: string) => ({
    id: crypto.randomUUID(),
    name: type === 'normal' ? 'Jadwal' : 'Cadangan',
    type,
    strips: [],
    calendar: { prodStart: start.replaceAll('-', ''), daysOff: 0, specialDays: {}, events: [] },
  });
  const raw = {
    schemaVersion: 1,
    type: 'schedule',
    id: crypto.randomUUID(),
    name: projectName.trim(),
    contents: {
      breakdown: { [group]: { id: group, name: 'Naskah', sheets: [] } },
      category: template.contents.category,
      element: {},
      stripboard: {
        [bid]: { id: bid, name: 'Papan Utama', segments: [segment('normal'), segment('boneyard')] },
      },
      rules: {},
      redflag: {},
      takes: [],
      meta: { crew_call: '06:00', contacts: [], days: {} },
    },
  };
  const p = initialize(raw);
  prod(p).zone = zone;
  prod(p).preparing = true;
  if (r) addScene(p, r, start ? -1 : 0);
  return p;
}

export function checkDate(date: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error('Periksa tanggal syuting.');
}
export function reviewImport(raw: unknown) {
  const p = raw as Project & { schemaVersion?: number; type: string };
  if (
    !p ||
    p.type !== 'schedule' ||
    (p.schemaVersion !== undefined && p.schemaVersion !== 1) ||
    !p.id ||
    !p.name?.trim() ||
    Object.keys(p.contents?.breakdown ?? {}).length !== 1 ||
    (!sheets(p).length && !p.contents.production?.preparing)
  )
    throw Error('Pilih JSON proyek HongScript dengan satu breakdown.');
  if (
    !p.contents.meta?.days ||
    !p.contents.redflag ||
    !Array.isArray(p.contents.takes) ||
    !Object.keys(p.contents.stripboard ?? {}).length ||
    !Object.keys(p.contents.category ?? {}).length
  )
    throw Error('Data produksi tidak lengkap.');
  const issues: string[] = [],
    ids = new Set<string>(),
    numbers = new Set<string>();
  const { element, category: groups, takes } = p.contents;
  for (const [k, e] of Object.entries(element))
    if (e.id !== k || !Object.hasOwn(groups, e.category_id))
      issues.push('Elemen tanpa kategori · ' + k);
  for (const sh of sheets(p)) {
    const num = episode(p, sh).toLowerCase() + '|' + sh.scenes.toLowerCase().trim();
    if (!sh.id || !sh.scenes.trim() || numbers.has(num) || ids.has(sh.id))
      issues.push('ID atau nomor ganda · ' + sh.scenes);
    ids.add(sh.id);
    numbers.add(num);
    for (const k of [...members(sh), ...dimensions.map((k) => sh[k]).filter(Boolean)])
      if (!Object.hasOwn(element, k)) issues.push('Elemen putus · ' + sh.scenes);
  }
  for (const b of Object.values(p.contents.stripboard)) {
    const seen = new Set<string>();
    for (const g of b.segments)
      for (const st of g.strips) {
        if (!st.id || seen.has(st.id) || (st.type === 'breakdown' && !ids.has(st.sheet || '')))
          issues.push('Periksa strip · ' + st.id);
        seen.add(st.id);
      }
  }
  for (const t of takes)
    if (t.scene && !sheets(p).some((sh) => takeMatch(p, sh, t)))
      issues.push('Take tanpa scene · ' + t.file_name);
  if (!issues.length) {
    const doc = initialize(p);
    const { main, reserve } = board(doc);
    if (!main || !reserve || typeof main.calendar?.prodStart !== 'string')
      throw Error('Papan tidak lengkap.');
    const calendar = days(doc);
    const seenScenes = new Set<string>(),
      laneIds = new Set<string>();
    for (const g of [...board(doc).lanes, reserve]) {
      if (g !== reserve) {
        const key = g.laneId || 'main';
        if (laneIds.has(key)) throw Error('ID subpapan ganda.');
        laneIds.add(key);
        days(doc, g);
      }
      for (const st of g.strips) {
        if (st.sheet && seenScenes.has(st.sheet)) throw Error('Adegan ganda lintas subpapan.');
        if (st.sheet) seenScenes.add(st.sheet);
        if (
          st.duration != null &&
          (!Number.isInteger(st.duration) || st.duration < 0 || st.duration > 1440)
        )
          throw Error('Durasi banner tidak valid.');
      }
    }
    const data = prod(doc);
    if (data.zone && !['WIB', 'WITA', 'WIT'].includes(data.zone))
      issues.push('Zona waktu tidak dikenal.');
    if (
      !Array.isArray(data.cues) ||
      !Array.isArray(data.observations) ||
      !data.template?.columns?.length ||
      !data.transport ||
      !data.settings ||
      !data.availability ||
      !Array.isArray(p.contents.meta.contacts) ||
      !Array.isArray(data.archives ?? [])
    )
      throw Error('Rincian produksi tidak lengkap.');
    if (!Array.isArray(data.boards ?? [])) throw Error('Daftar papan tidak valid.');
    for (const alt of data.boards ?? []) {
      if (
        !alt.id ||
        !alt.title?.trim() ||
        !Array.isArray(alt.main?.strips) ||
        !Array.isArray(alt.reserve?.strips) ||
        !alt.main.calendar?.specialDays
      )
        throw Error('Alternatif papan tidak lengkap.');
      const used = new Set<string>();
      for (const strip of [
        ...alt.main.strips,
        ...alt.reserve.strips,
        ...(alt.lanes ?? []).flatMap((l) => l.strips),
      ]) {
        if (strip.sheet) {
          if (!ids.has(strip.sheet) || used.has(strip.sheet))
            throw Error('Ada strip hilang atau ganda di papan alternatif.');
          used.add(strip.sheet);
        }
      }
    }
    for (const [id, related] of Object.entries(data.links ?? {})) {
      if (
        !Object.hasOwn(element, id) ||
        !Array.isArray(related) ||
        related.some((k) => !Object.hasOwn(element, k))
      )
        throw Error('Tautan elemen tidak valid.');
    }
    for (const t of Object.values(data.transport)) {
      const valid = (v: unknown) => v === null || Number.isSafeInteger(v);
      if (
        ![t.locked, t.pickup, t.travel, t.buffer ?? null, t.selfArrival ?? null].every(valid) ||
        (t.buffer ?? 0) < 0 ||
        (t.travel ?? 0) < 0
      )
        issues.push('Waktu perjalanan tidak valid.');
    }
    if (calendar.list.length && !sheets(p).length) issues.push('Jadwal tanpa adegan.');
    for (const c of prod(doc).cues)
      if (!ids.has(c.scene) || !element[c.subject]) issues.push('Acuan putus · ' + c.attribute);
  }
  return {
    name: p.name,
    issues,
    summary: [
      'Format HongScript ' + (p.schemaVersion ?? 1),
      ids.size + ' scene',
      Object.keys(element).length + ' elemen',
      takes.length + ' take',
    ],
  };
}
export function detach(p: Doc, s: Sheet, key: string) {
  const d = prod(p).details[s.id];
  if (
    prod(p).observations.some((c) => c.scene === s.id && c.subject === key) ||
    prod(p).cues.some((c) => c.scene === s.id && c.subject === key) ||
    prod(p).bookings?.some((b) => b.element === key && b.scene === s.id) ||
    Object.values(d.uses).some((u) => u.user === key)
  )
    throw Error(name(p, key) + ' masih dipakai dalam acuan, reservasi atau persiapan pemain.');
  delete s.elements[key];
  delete d.uses[key];
}
