import {
  type Doc,
  type Cue,
  type Observation,
  prod,
  sheet,
  sheets,
  members,
  takeMatch,
  name,
} from './model.ts';
import { days, slots } from './schedule.ts';

export function addCue(p: Doc, c: Cue) {
  const approved = prod(p).cues;
  if (!c.attribute.trim() || !c.exit.trim() || !sheet(p, c.scene).elements[c.subject])
    throw Error('Periksa subjek, atribut dan kondisi keluar.');
  if (c.from) {
    const src = approved.find((x) => x.id === c.from);
    if (
      !src ||
      src.subject !== c.subject ||
      src.attribute !== c.attribute ||
      src.scene === c.scene ||
      src.department !== c.department
    )
      throw Error('Acuan harus menunjuk atribut yang sama di scene lain.');
    c = { ...c, entry: src.exit };
  }
  if (
    approved.some(
      (x) =>
        x.scene === c.scene &&
        x.attribute === c.attribute &&
        x.subject === c.subject &&
        x.department === c.department,
    )
  )
    throw Error('Acuan atribut ini sudah ada.');
  approved.push(c);
}
export function seedCues(p: Doc) {
  if ((!prod(p).example && p.id !== '1df7e103-7b7b-41a2-b1d5-f1d062fa9f0c') || prod(p).cues.length)
    return;
  function link(
    no: string,
    subject: string,
    department: string,
    attribute: string,
    entry: string,
    change: string,
    exit: string,
    from = '',
    shot = '',
  ) {
    const sh = sheets(p).find((s) => s.scenes === no);
    const id = sh && members(sh).find((x) => name(p, x) === subject);
    if (!sh || !id) return '';
    const key = sh.id + '-' + attribute;
    addCue(p, {
      id: key,
      scene: sh.id,
      subject: id,
      department,
      attribute,
      entry,
      change,
      exit,
      from,
      shot,
    });
    return key;
  }
  const vehicle = 'Pick-up L300 (picture car)';
  const glass = link('31', vehicle, 'Kendaraan', 'Kaca depan', 'Utuh', 'Terperosok', 'Retak');
  if (glass) link('3', vehicle, 'Kendaraan', 'Kaca depan', '', '', 'Retak', glass);
  const bruise = link('29A', 'ELLA', 'Makeup', 'Memar pergelangan', 'Memar', 'Terikat', 'Memar');
  if (bruise) link('29C', 'ELLA', 'Makeup', 'Memar pergelangan', '', '', 'Memar', bruise);
  link('29C', 'ELLA', 'Makeup', 'Keringat', 'Tipis', 'Setelah melawan', 'Basah');
  link('30', 'ADI', 'Makeup', 'Pipi kiri', 'Bersih', 'Shot 3', 'Luka gores', '', '3');
}
export function observe(p: Doc, cue: Cue, data: Observation) {
  if (
    !prod(p).cues.some((c) => c.id === cue.id) ||
    cue.scene !== data.scene ||
    cue.subject !== data.subject ||
    cue.attribute !== data.attribute ||
    !data.author.trim() ||
    !data.note.trim() ||
    !data.shot ||
    !data.take
  )
    throw Error('Lengkapi kondisi aktual, shot, take dan pencatat.');
  if (
    data.file &&
    !p.contents.takes.some(
      (t) =>
        takeMatch(p, sheet(p, cue.scene), t) &&
        t.shot === data.shot &&
        t.take === data.take &&
        t.file_name === data.file,
    )
  )
    throw Error('Berkas kamera tidak sesuai.');
  if (
    data.photo &&
    (!/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(data.photo) ||
      data.photo.length > 2800000)
  )
    throw Error('Pilih foto JPG, PNG atau WebP hingga 2 MB.');
  prod(p).observations.push(data);
}
export function evidence(p: Doc, c: Cue) {
  const all = prod(p).observations.filter(
    (o) => o.scene === c.scene && o.subject === c.subject && o.attribute === c.attribute,
  );
  const actual = all.filter((o) => !c.shot || o.shot === c.shot).at(-1);
  const src = prod(p).cues.find((x) => x.id === c.from);
  const temporary =
    !!src &&
    !prod(p).observations.some(
      (o) =>
        o.scene === src.scene &&
        o.subject === src.subject &&
        o.attribute === src.attribute &&
        (!src.shot || o.shot === src.shot),
    );
  return { actual, all, temporary, src };
}

export function inventory(p: Doc, day = 0, unit = '', department = '') {
  const usage = new Map<
    string,
    {
      id: string;
      department: string;
      rows: {
        sid: string;
        quantity: number;
        day: number;
        start: number;
        end: number;
        people: string[];
      }[];
    }
  >();
  const calendar = days(p).list.flatMap((d) =>
    slots(p, d.day).timed.map((x) => ({ ...x, day: d.day })),
  );
  for (const s of sheets(p)) {
    const slot = calendar.find((x) => x.s.id === s.id);
    if ((day && slot?.day !== day) || (unit && s.unit !== unit)) continue;
    for (const id of members(s)) {
      const u = prod(p).details[s.id].uses[id];
      if (department && u.department !== department) continue;
      const key = u.department + '|' + id;
      const group = usage.get(key) ?? { id, department: u.department, rows: [] };
      group.rows.push({
        sid: s.id,
        quantity: u.quantity,
        day: slot?.day ?? 0,
        start: slot?.start ?? 0,
        end: slot?.end ?? 0,
        people: u.people ?? [],
      });
      usage.set(key, group);
    }
  }
  return Array.from(usage.values(), (g) => {
    const known = g.rows.every(
      (r) => r.people.length === r.quantity && new Set(r.people).size === r.quantity,
    );
    const unique = known ? new Set(g.rows.flatMap((r) => r.people)).size : null;
    const personDays =
      known && g.rows.every((r) => r.day)
        ? new Set(g.rows.flatMap((r) => r.people.map((id) => r.day + '|' + id))).size
        : null;
    const peak = Math.max(
      0,
      ...g.rows.map((a) =>
        g.rows
          .filter((b) => a.day === b.day && b.start <= a.start && b.end > a.start)
          .reduce((n, r) => n + r.quantity, 0),
      ),
    );
    return { ...g, peak, unique, personDays };
  });
}
