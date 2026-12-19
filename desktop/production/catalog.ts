import { prod, sheets, type Doc } from './model.ts';
import { values } from './planning.ts';
import { board } from './schedule.ts';

export function renumber(p: Doc, category: string) {
  const list = values(p, category);
  const locked = (id: string) => prod(p).lockedIds?.includes(id);
  const taken = new Set(list.filter((e) => locked(e.id)).map((e) => e.boardId));
  let i = 1;
  for (const el of list) {
    if (locked(el.id)) continue;
    while (taken.has(String(i))) i++;
    el.boardId = String(i++);
  }
}
export function mergeElements(p: Doc, src: string, dest: string) {
  const { element, redflag } = p.contents,
    pr = prod(p);
  const a = element[src],
    b = element[dest];
  if (!a || !b || a === b || a.category_id !== b.category_id)
    throw Error('Pilih dua elemen berbeda dalam kategori yang sama.');
  if (pr.lockedIds?.includes(src)) throw Error('Lepas kunci ID sumber terlebih dahulu.');
  const remap = (id: string) => (id === src ? dest : id);
  const combine = (ids: string[]) => [...new Set(ids.map(remap))];
  function moveKey<T>(data: Record<string, T> | undefined, from: string, to: string) {
    if (!data || !Object.hasOwn(data, from)) return;
    if (Object.hasOwn(data, to) && JSON.stringify(data[to]) !== JSON.stringify(data[from]))
      throw Error('Data kedua elemen berbeda. Samakan data atau gunakan dua elemen.');
    data[to] = data[from];
    delete data[from];
  }
  for (const [key, val] of Object.entries(a.properties)) {
    if (val && b.properties[key] && b.properties[key] !== val)
      throw Error('Nilai properti berbeda · ' + key);
    if (val) b.properties[key] = val;
  }
  for (const s of sheets(p)) {
    const uses = pr.details[s.id].uses;
    if (s.elements[src]) {
      if (s.elements[dest])
        throw Error(
          'Kedua elemen dipakai di ' +
            s.scenes +
            '. Periksa jumlah dan lepas satu terlebih dahulu.',
        );
      moveKey(uses, src, dest);
      s.elements[dest] = true;
      delete s.elements[src];
    }
    for (const u of Object.values(uses)) u.user = remap(u.user);
    for (const k of [
      'set',
      'location',
      'unit',
      'sequence',
      'scriptDay',
      'dayNight',
      'intExt',
    ] as const)
      s[k] = remap(s[k]);
  }
  for (const f of Object.values(redflag)) f.elementId = remap(f.elementId);
  const segments = [
    ...Object.values(p.contents.stripboard).flatMap((b) => b.segments),
    ...(pr.boards ?? []).flatMap((b) => [b.main, b.reserve, ...(b.lanes ?? [])]),
  ];
  for (const g of segments) for (const e of g.calendar.events) e.elements = combine(e.elements);
  for (const d of [pr, ...board(p).lanes.map((g) => g.crewState)])
    if (d) {
      for (const obj of [d.transport, d.availability] as Record<string, unknown>[])
        for (const key of Object.keys(obj))
          if (key.endsWith('/' + src)) moveKey(obj, key, key.slice(0, -src.length) + dest);
    }
  for (const item of [...pr.cues, ...pr.observations]) item.subject = remap(item.subject);
  for (const x of pr.bookings ?? []) x.element = remap(x.element);
  moveKey(pr.dayRules, src, dest);
  moveKey(pr.references, src, dest);
  if (pr.links) {
    pr.links[dest] = [...(pr.links[dest] ?? []), ...(pr.links[src] ?? [])];
    delete pr.links[src];
    for (const k of Object.keys(pr.links))
      pr.links[k] = combine(pr.links[k]).filter((id) => id !== k);
  }
  delete element[src];
}
