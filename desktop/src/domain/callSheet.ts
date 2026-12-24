import { creditRows, type ProductionRole } from './credits.ts';
import { type Doc, prod, sheet, name, members, castIds, time, parse, fraction } from './model.ts';
import { calls, dailyWork, days, dot, slots } from './schedule.ts';
import { resolve } from './projects.ts';

export const sheetLabels = {
  title: 'Judul cetak',
  company: 'Rumah produksi dan alamat',
  office: 'Studio dan kantor produksi',
  notice: 'Pengumuman',
  map: 'Tautan peta',
  hospital: 'Rumah sakit terdekat',
  rules: 'Peraturan di set',
  weather: 'Prakiraan cuaca',
  temperature: 'Suhu tertinggi dan terendah',
  sunrise: 'Matahari terbit',
  sunset: 'Matahari terbenam',
  meals: 'Waktu makan',
  notes: 'Catatan produksi',
};
export type SheetKey = keyof typeof sheetLabels;
export type DayInfo = Partial<Record<SheetKey, string>>;
export const commonFields: SheetKey[] = ['title', 'company', 'office', 'rules'];

export type SheetEdit =
  | { kind: 'info'; key: SheetKey }
  | { kind: 'credit'; role: ProductionRole }
  | { kind: 'attendance'; team: string }
  | { kind: 'actor'; id: string }
  | { kind: 'need'; id: string; item: string; scenes?: string[] }
  | { kind: 'scene'; id: string }
  | { kind: 'crew' | 'meeting' | 'prep' };

export function sheetInfo(p: Doc, day: number) {
  const boundary = days(p).list[day - 1].boundary;
  const pr = prod(p);
  return { ...pr.sheetDefaults, ...pr.sheetDays?.[boundary] };
}

export function editSheet(p: Doc, day: number, edit: SheetEdit, fields: Record<string, string>) {
  const pr = prod(p),
    plan = slots(p, day);
  const value = fields.value?.trim() || '';
  const clock = (s: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw Error('Periksa jam dan menit.');
    return parse(s);
  };
  const number = (s: string, min: number, max: number) => {
    if (!s?.trim() || !Number.isInteger(+s) || +s < min || +s > max)
      throw Error('Masukkan angka dari ' + min + ' sampai ' + max + '.');
    return +s;
  };
  if ('id' in edit && edit.kind !== 'actor' && !plan.ids.includes(edit.id))
    throw Error('Adegan sudah tidak ada pada hari ini.');
  switch (edit.kind) {
    case 'info': {
      const defaults = commonFields.includes(edit.key);
      const info = defaults
        ? (pr.sheetDefaults ??= {})
        : ((pr.sheetDays ??= {})[plan.boundary] ??= {});
      info[edit.key] = value;
      break;
    }
    case 'credit':
      (pr.credits ??= {})[edit.role] = value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      break;
    case 'meeting':
      (pr.meeting ??= {})[day] = value;
      break;
    case 'crew': {
      const crew = clock(value);
      const pause = plan.cfg.pause < 0 ? -1 : plan.cfg.pause % 1440;
      pr.settings[day] = {
        ...plan.cfg,
        crew,
        pause: pause >= 0 && pause < crew ? pause + 1440 : pause,
      };
      const meta = p.contents.meta.days;
      meta[day] = { crew_call: time(crew), note: meta[day]?.note ?? '' };
      break;
    }
    case 'prep':
      pr.settings[day] = { ...plan.cfg, prep: number(value, 0, 1440) };
      break;
    case 'attendance': {
      const key = day + '/' + edit.team;
      if (value)
        (pr.divisionCalls ??= {})[key] = clock(value) + 1440 * number(fields.offset, -1, 1);
      else delete pr.divisionCalls?.[key];
      break;
    }
    case 'actor':
      if (!plan.timed.some(({ s }) => castIds(p, s).includes(edit.id)))
        throw Error('Pemain tidak ditemukan.');
      p.contents.element[edit.id].properties.actor = value;
      break;
    case 'scene': {
      const s = sheet(p, edit.id);
      const duration = number(fields.minutes, 1, 1440);
      s.estHours = Math.floor(duration / 60);
      s.estMinutes = duration % 60;
      s.synopsis = fields.synopsis.trim();
      s.location = fields.location.trim() ? resolve(p, 'location', fields.location) : '';
      pr.details[s.id].shared = fields.instruction.trim();
      break;
    }
    case 'need': {
      const use = pr.details[edit.id].uses[edit.item];
      const quantity = number(fields.quantity, 1, 100000);
      if (use.people?.length && quantity !== use.people.length)
        throw Error('Ubah ID figuran di Pemakaian elemen terlebih dahulu.');
      use.quantity = quantity;
      use.condition = fields.condition.trim();
      use.minutes = number(fields.minutes, 0, 1440);
      break;
    }
  }
}

export const clockLabel = (n: number | null) => (n === null ? '–' : dot(n).replace('.', ':'));
export type MasterSheet = ReturnType<typeof masterSheet>;

// Project only publishable production data. Do not serialize raw scene, contact or day notes.
export function masterSheet(p: Doc, day: number, published = false) {
  const pr = prod(p),
    plan = slots(p, day),
    info = sheetInfo(p, day);
  const cast = calls(p, day);
  const work = dailyWork(
    p,
    cast.map((c) => c.id),
  ).work;
  const teams = new Set<string>();
  const needs: { team: string; scene: string; text: string; edit?: SheetEdit }[] = [];
  const scenes = plan.timed.map(({ s, start, end }) => {
    const episode = name(p, s.sequence).replace(/^Episode\s+/i, '');
    const no = [episode, s.scenes].filter(Boolean).join('.');
    const d = pr.details[s.id];
    const actors = castIds(p, s);
    const extras: string[] = [];
    for (const id of members(s)) {
      const u = d.uses[id];
      teams.add(u.department);
      if (actors.includes(id)) continue;
      const text = [
        name(p, id) + (u.quantity > 1 ? ' × ' + u.quantity : ''),
        u.user && !name(p, id).toLowerCase().includes(name(p, u.user).toLowerCase())
          ? name(p, u.user)
          : '',
        u.condition,
        u.minutes ? u.minutes + ' mnt' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      if (/figuran|extras?/i.test(u.department)) extras.push(name(p, id));
      needs.push({
        team: u.department,
        scene: no,
        text,
        edit: { kind: 'need', id: s.id, item: id },
      });
    }
    for (const cue of pr.cues.filter((c) => c.scene === s.id)) {
      teams.add(cue.department);
      needs.push({
        team: cue.department,
        scene: no,
        text: [name(p, cue.subject), cue.attribute, cue.entry, cue.change, cue.exit]
          .filter(Boolean)
          .join(' · '),
      });
    }
    return {
      id: s.id,
      no,
      start,
      end,
      location: name(p, s.location),
      heading: [name(p, s.intExt), name(p, s.set)].filter(Boolean).join('. '),
      synopsis: s.synopsis,
      instruction: d.shared,
      time: name(p, s.dayNight),
      story: name(p, s.scriptDay),
      pages: s.eigths,
      cast: actors.map((id) => name(p, id)).join(', '),
      extras: extras.join(', '),
    };
  });
  const players = cast.map((c, i) => {
    const wardrobe = c.uses
      .filter((u) => u.sid === c.scenes[0] && /kostum|wardrobe|busana/i.test(u.use.department))
      .reduce((sum, u) => sum + u.use.minutes, 0);
    return {
      id: c.id,
      no: p.contents.element[c.id].boardId,
      name: c.name,
      actor: c.actor,
      status: work[i].days[day - 1],
      arrival: c.invalid ? 'Cek ulang' : clockLabel(c.arrival),
      makeup: clockLabel(c.call),
      wardrobe: wardrobe ? clockLabel(c.end - wardrobe) : '–',
      on: clockLabel(c.on),
      remark: c.late ? 'Rias terlambat ' + c.late + ' mnt' : 'Blocking ' + clockLabel(c.block),
    };
  });
  return {
    title: info.title || p.name,
    day,
    count: days(p).list.length,
    date: plan.date,
    zone: pr.zone || '',
    revision: pr.revision,
    published,
    info,
    credits: creditRows(p),
    meeting: pr.meeting?.[day] ?? '',
    crew: plan.cfg.crew,
    first: scenes[0]?.start,
    wrap: plan.wrap,
    pages: fraction(scenes.reduce((sum, s) => sum + s.pages, 0)),
    breaks: plan.blocks.filter((b) => !b.id),
    scenes,
    players,
    needs,
    attendance: [...teams].map((team) => ({
      team,
      at: pr.divisionCalls?.[day + '/' + team] ?? null,
    })),
  };
}
