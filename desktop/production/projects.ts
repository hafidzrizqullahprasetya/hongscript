import {
  type Doc,
  type Project,
  type Sheet,
  prod,
  initialize,
  sheets,
  category,
  members,
  blank,
  defaultUse,
  setUse,
  episode,
  takeMatch,
  name,
} from './model.ts';
import { board, days } from './schedule.ts';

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
};
function resolve(p: Doc, key: string, label: string) {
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
  p.contents.element[id] = {
    id,
    name: text,
    category_id: group,
    boardId: String(order),
    sortOrder: order,
    allowHoldDays: !!c.allowHoldDays,
    allowDrop: !!c.allowDrop,
    minDropDays: c.minDropDays || 1,
    properties: actor ? { actor } : {},
  };
  return id;
}
export function addScene(p: Doc, r: SceneSpec, day: number, after = '') {
  if (
    !r.no.trim() ||
    r.minutes <= 0 ||
    !Number.isInteger(r.minutes) ||
    r.pages < 0 ||
    !Number.isInteger(r.pages)
  )
    throw Error('Periksa nomor, estimasi dan halaman.');
  const id = crypto.randomUUID();
  const row: Sheet = {
    id,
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
  for (const k of dimensions) row[k] = resolve(p, k, r[k]);
  const list = sheets(p);
  if (
    list.some((x) => x.sequence === row.sequence && x.scenes.toLowerCase() === row.scenes.toLowerCase())
  )
    throw Error('Nomor sudah digunakan di episode ini.');
  list.splice(after ? list.findIndex((x) => x.id === after) + 1 : list.length, 0, row);
  prod(p).details[id] = blank();
  for (const person of r.players
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)) {
    const key = resolve(p, 'castMember', person);
    setUse(p, id, key, defaultUse(p, key));
  }
  const main = board(p).main;
  const boundary = days(p).list.find((d) => d.day === day)?.boundary;
  if (day > 0 && !boundary) throw Error('Hari tidak ditemukan.');
  const strip = { id: crypto.randomUUID(), type: 'breakdown', sheet: id };
  if (boundary)
    main.strips.splice(
      main.strips.findIndex((st) => st.id === boundary),
      0,
      strip,
    );
  else if (day === -1) {
    const tail = main.strips.map((st) => st.type).lastIndexOf('day');
    main.strips.splice(tail + 1, 0, strip, { id: crypto.randomUUID(), type: 'day' });
  } else main.strips.push(strip);
  return id;
}
export function newProject(template: Project, projectName: string, start: string, r: SceneSpec) {
  if (!projectName.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(Date.parse(start)))
    throw Error('Isi judul dan tanggal proyek.');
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
  addScene(p, r, -1);
  return p;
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
    !sheets(p).length
  )
    throw Error('Pilih JSON proyek HongScript dengan satu breakdown berisi scene.');
  const issues: string[] = [],
    ids = new Set<string>(),
    numbers = new Set<string>();
  const { element, category: groups, takes } = p.contents;
  for (const [k, e] of Object.entries(element))
    if (e.id !== k || !Object.hasOwn(groups, e.category_id)) issues.push('Elemen tanpa kategori · ' + k);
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
    days(doc);
    for (const c of prod(doc).cues)
      if (!ids.has(c.scene) || !element[c.subject]) issues.push('Acuan putus · ' + c.attribute);
  }
  return {
    name: p.name,
    issues,
    summary: [ids.size + ' scene', Object.keys(element).length + ' elemen', takes.length + ' take'],
  };
}
export function detach(p: Doc, s: Sheet, key: string) {
  const d = prod(p).details[s.id];
  if (
    prod(p).cues.some((c) => c.scene === s.id && c.subject === key) ||
    prod(p).bookings?.some((b) => b.element === key && b.scene === s.id) ||
    Object.values(d.uses).some((u) => u.user === key)
  )
    throw Error(name(p, key) + ' masih dipakai dalam acuan, reservasi atau persiapan pemain.');
  delete s.elements[key];
  delete d.uses[key];
}
