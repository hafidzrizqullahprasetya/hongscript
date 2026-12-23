// Raw schedule fields shared with src/model.rs. Edits operate on an isolated copy.
export type Id = string;
export type Sheet = {
  id: Id;
  scenes: string;
  set: Id;
  location: Id;
  sequence: Id;
  scriptDay: Id;
  intExt: Id;
  dayNight: Id;
  unit: Id;
  eigths: number;
  estHours: number;
  estMinutes: number;
  synopsis: string;
  comments: string;
  elements: Record<Id, boolean>;
};
export type Strip = {
  id: Id;
  type: string;
  sheet?: Id;
  text?: string;
  date?: string;
  shootDay?: number;
  bannerKind?: 'unit' | 'schedule';
  duration?: number;
};
export type Calendar = {
  prodStart: string;
  daysOff: number;
  specialDays: Record<string, string>;
  events: {
    id?: string;
    type: string;
    startDate: string;
    endDate: string;
    elements: string[];
    divisions?: string[];
    note: string;
    color?: string;
  }[];
};
export type LaneState = Pick<
  Production,
  'settings' | 'transport' | 'meeting' | 'divisionCalls' | 'availability' | 'archives' | 'decisions'
> & { metaDays: Project['contents']['meta']['days'] };
export type Segment = {
  laneId?: string;
  title?: string;
  crewState?: LaneState;
  type: string;
  calendar: Calendar;
  strips: Strip[];
};
export type Use = {
  daily?: boolean;
  quantity: number;
  user: string;
  minutes: number;
  condition: string;
  department: string;
  people?: string[];
};
export type Take = {
  episode: string;
  scene: string;
  shot: string;
  take: string;
  file_name: string;
  good: string;
};
export type Observation = {
  id: string;
  scene: string;
  subject: string;
  attribute: string;
  shot: string;
  take: string;
  file: string;
  author: string;
  at: string;
  note: string;
  photo: string;
};
export type Cue = {
  id: string;
  scene: string;
  subject: string;
  attribute: string;
  department: string;
  from: string;
  entry: string;
  change: string;
  exit: string;
  shot: string;
};
export type DaySettings = {
  crew: number;
  prep: number;
  move: number;
  pause: number;
  rest: number;
  change: number;
};
export type Travel = {
  locked: number | null;
  pickup: number | null;
  travel: number | null;
  buffer?: number | null;
  selfArrival?: number | null;
  earlyReady?: boolean;
};
export type Zone = 'WIB' | 'WITA' | 'WIT';
export type Details = {
  uses: Record<string, Use>;
  checks: Record<string, string>;
  shared: string;
  private: string;
  parent?: string;
};
export type Template = { paper: 'A4' | 'Letter'; compact: boolean; columns: string[] };
export type Production = {
  scriptFormat?: 'film' | 'series';
  credits?: import('./credits.ts').Credits;
  zone?: Zone;
  activeLane?: string;
  lockedIds?: string[];
  codes?: Record<string, string>;
  doodSort?: string[];
  boards?: { lanes?: Segment[]; id: string; title: string; main: Segment; reserve: Segment }[];
  references?: Record<string, string>;
  links?: Record<string, string[]>;
  dayRules?: Record<string, { hold: boolean; drop: boolean; gap: number }>;
  sceneInfo?: Record<string, { pages?: string; screen: string; sunrise: string; sunset: string }>;
  example?: boolean;
  preparing?: boolean;
  meeting?: Record<string, string>;
  divisionCalls?: Record<string, number>;
  documents?: import('./evidence').Attachment[];
  version: 1;
  revision: number;
  bookings?: import('./units').Booking[];
  camera?: import('./units').CameraLink[];
  decisions?: Record<string, string>;
  archives?: Archive[];
  applied?: string[];
  markers?: string[];
  details: Record<Id, Details>;
  settings: Record<string, DaySettings>;
  transport: Record<string, Travel>;
  cues: Cue[];
  observations: Observation[];
  availability: Record<string, { start: number; end: number }>;
  contacts: string[];
  template: Template;
};
export type Project = {
  id: string;
  name: string;
  contents: {
    breakdown: Record<string, { sheets: Sheet[] }>;
    element: Record<
      string,
      {
        id: string;
        name: string;
        category_id: string;
        boardId: string;
        allowHoldDays?: boolean;
        allowDrop?: boolean;
        minDropDays?: number;
        properties: Record<string, string>;
        sortOrder: number;
      }
    >;
    category: Record<
      string,
      {
        id?: string;
        name: string;
        code?: string;
        allowHoldDays?: boolean;
        allowDrop?: boolean;
        minDropDays?: number;
        sortOrder: number;
      }
    >;
    stripboard: Record<string, { name: string; segments: Segment[] }>;
    takes: Take[];
    meta: {
      crew_call: string;
      days: Record<string, { crew_call: string; note: string }>;
      contacts: { name: string; role: string; phone: string }[];
    };
    redflag: Record<
      string,
      {
        id?: string;
        color?: string;
        elementId: string;
        startDate: string;
        endDate: string;
        flagType: string;
        note: string;
      }
    >;
    production?: Production;
  };
};
export type Doc = Project & { contents: Project['contents'] & { production: Production } };
export const prod = (p: Doc) => p.contents.production;
export const sheets = (p: Project) => Object.values(p.contents.breakdown)[0].sheets;
export function sheet(p: Project, id: Id) {
  const s = sheets(p).find((sh) => sh.id === id);
  if (!s) throw Error('Scene tidak ditemukan.');
  return s;
}
export const name = (p: Project, id: string) => p.contents.element[id]?.name ?? '';
export const episode = (p: Project, s: Sheet) =>
  name(p, s.sequence)
    .replace(/^Episode /, '')
    .trim();
export const minutes = (s: Sheet) => s.estHours * 60 + s.estMinutes;
export function durationLabel(total: number) {
  const m = Math.abs(total);
  const hours = Math.floor(m / 60);
  const rest = m % 60;
  return (
    (total < 0 ? '−' : '') +
    [hours ? hours + ' jam' : '', rest || !hours ? rest + ' menit' : ''].filter(Boolean).join(' ')
  );
}
export const fraction = (n: number) =>
  [n >= 8 ? Math.floor(n / 8) : '', n % 8 ? (n % 8) + '/8' : ''].filter(Boolean).join(' ') || '0';
export const time = (n: number) =>
  [((Math.floor(n / 60) % 24) + 24) % 24, ((n % 60) + 60) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
export const parse = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
export const takeMatch = (p: Project, s: Sheet, t: Take) =>
  episode(p, s).toLowerCase() ===
    t.episode
      .replace(/^Episode /, '')
      .trim()
      .toLowerCase() && s.scenes.toLowerCase() === t.scene.trim().toLowerCase();
export function update(p: Doc, mutate: (next: Doc) => void) {
  const next = structuredClone(p);
  mutate(next);
  prod(next).revision++;
  const rows = sheets(next),
    keys = rows.map(
      (sh) => episode(next, sh).toLowerCase() + '\0' + sh.scenes.trim().toLowerCase(),
    );
  if (rows.some((sh) => !sh.scenes.trim()) || new Set(keys).size !== keys.length)
    throw Error('Nomor kosong atau ganda dalam episode.');
  return next;
}
export function edit(p: Doc, id: string, no: string, synopsis: string, comments: string) {
  const s = sheet(p, id);
  for (const t of p.contents.takes) if (takeMatch(p, s, t)) t.scene = no;
  Object.assign(s, { scenes: no, synopsis, comments });
}
export type Part = { no: string; eighths: number; minutes: number; set: string; cast: string[] };
export function split(p: Doc, id: string, parts: Part[]) {
  if (
    parts.length !== 3 ||
    parts.some(
      (row) =>
        !Number.isSafeInteger(row.eighths) ||
        row.eighths < 0 ||
        !Number.isSafeInteger(row.minutes) ||
        row.minutes < 1,
    )
  )
    throw Error('Periksa halaman dan durasi ketiga bagian.');
  const old = sheet(p, id),
    cast = castIds(p, old);
  const children = parts.map((row, i) => {
    if (!p.contents.element[row.set] || row.cast.some((c) => !cast.includes(c)))
      throw Error('Periksa kembali set dan pemain.');
    const sh = {
      ...old,
      id: i ? crypto.randomUUID() : id,
      scenes: row.no.trim(),
      set: row.set,
      eigths: row.eighths,
      estHours: Math.floor(row.minutes / 60),
      estMinutes: row.minutes % 60,
      elements: { ...old.elements },
    };
    for (const c of cast) if (!row.cast.includes(c)) delete sh.elements[c];
    const d = structuredClone(prod(p).details[id]);
    if (i) {
      d.parent = id;
      d.checks = {};
      d.private = '';
    }
    for (const [key, use] of Object.entries(d.uses)) {
      if (!sh.elements[key]) delete d.uses[key];
      else if (use.user && !sh.elements[use.user]) use.user = '';
    }
    return { sh, d };
  });
  edit(p, id, children[0].sh.scenes, old.synopsis, old.comments);
  const list = sheets(p);
  list.splice(list.indexOf(old), 1, ...children.map((c) => c.sh));
  for (const { sh, d } of children) prod(p).details[sh.id] = d;
  for (const b of Object.values(p.contents.stripboard))
    for (const g of b.segments) {
      g.strips = g.strips.flatMap((st) =>
        st.sheet === id
          ? [
              st,
              ...children
                .slice(1)
                .map(({ sh }) => ({ id: crypto.randomUUID(), type: 'breakdown', sheet: sh.id })),
            ]
          : [st],
      );
    }
}
export function category(p: Project, id: string) {
  return p.contents.category[p.contents.element[id]?.category_id];
}
export const members = (s: Sheet) => Object.keys(s.elements).filter((id) => s.elements[id]);
export const castIds = (p: Project, s: Sheet) =>
  members(s).filter((id) => category(p, id)?.code === 'castMember');
export const blank = (): Details => ({ uses: {}, checks: {}, shared: '', private: '' });
export const defaultUse = (p: Project, id: string): Use => ({
  user: '',
  department: category(p, id).name,
  minutes: 0,
  quantity: 1,
  condition: '',
});
export function setUse(p: Doc, sid: Id, id: Id, use: Use) {
  const sh = sheet(p, sid);
  if (
    !p.contents.element[id] ||
    !use.department.trim() ||
    !Number.isSafeInteger(use.quantity) ||
    use.quantity < 1 ||
    !Number.isSafeInteger(use.minutes) ||
    use.minutes < 0 ||
    (use.user && !castIds(p, sh).includes(use.user))
  )
    throw Error('Periksa elemen, pemakai, jumlah dan durasi.');
  sh.elements[id] = true;
  prod(p).details[sid].uses[id] = use;
  for (const related of prod(p).links?.[id] ?? []) {
    if (!sh.elements[related]) setUse(p, sid, related, defaultUse(p, related));
  }
}
export function checklist(p: Doc, sh: Sheet) {
  const d = prod(p).details[sh.id];
  const names = Object.values(p.contents.category)
    .filter((c) => !c.code || c.code === 'castMember')
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => c.name);
  const used = members(sh).map((id) => d.uses[id].department);
  return [...new Set([...names, ...used, 'Makeup FX'])].map((label) => ({
    label,
    status: used.includes(label) ? 'Sudah diisi' : d.checks[label] || 'Belum diperiksa',
  }));
}
export function initialize(raw: Project): Doc {
  const p = structuredClone(raw) as Doc;
  if (prod(p)) {
    if (prod(p).version !== 1) throw Error('Versi rincian produksi belum didukung.');
  } else {
    p.contents.production = {
      version: 1,
      revision: 1,
      details: {},
      settings: {},
      transport: {},
      cues: [],
      observations: [],
      availability: {},
      contacts: [],
      template: {
        paper: 'A4',
        compact: false,
        columns: ['Scene', 'Set', 'Jam', 'Halaman', 'Sinopsis', 'Instruksi'],
      },
    };
  }
  const zona = p.id === '1df7e103-7b7b-41a2-b1d5-f1d062fa9f0c' || prod(p).example;
  if (zona && !raw.contents.production) prod(p).zone = 'WIB';
  for (const sh of sheets(p)) {
    const existing = prod(p).details[sh.id];
    const d = existing ?? blank();
    prod(p).details[sh.id] = d;
    for (const id of members(sh)) {
      if (d.uses[id]) continue;
      const use = defaultUse(p, id);
      if (zona && name(p, id) === 'Ning Narok: prostetik mayit (3 jam)') {
        use.department = 'Makeup FX';
        use.minutes = 180;
        use.user = castIds(p, sh).find((x) => name(p, x) === 'NING NAROK') ?? '';
      }
      if (zona && category(p, id).name === 'Figuran')
        use.quantity = Number(name(p, id).match(/(\d+) orang/)?.[1] ?? 1);
      d.uses[id] = use;
    }
  }
  return p;
}
export type Archive = {
  id: string;
  at: string;
  day: number;
  revision: number;
  docs: import('./outputs').Report[];
  units?: { id: string; name: string; docs: import('./outputs').Report[] }[];
};
