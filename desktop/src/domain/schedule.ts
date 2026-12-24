import {
  castIds,
  category,
  minutes,
  name,
  members,
  parse,
  prod,
  sheet,
  sheets,
  type DaySettings,
  type Doc,
  type Sheet,
  type Segment,
  type Travel,
} from './model.ts';

import { collisions } from './units.ts';

export function dayOffset(date: string, minutes: number) {
  const base = new Date(date + 'T12:00:00Z');
  base.setUTCDate(base.getUTCDate() + Math.floor(minutes / 1440));
  return base.toISOString().slice(0, 10);
}
export const calendarDate = (iso: string) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const datedTime = (date: string, minutes: number) =>
  (minutes < 0 || minutes >= 1440 ? calendarDate(dayOffset(date, minutes)) + ' · ' : '') +
  dot(((minutes % 1440) + 1440) % 1440);
export function board(p: Doc) {
  const boards = Object.values(p.contents.stripboard);
  const b =
    boards.find((b) => b.name === 'Papan Utama') ?? boards.sort((a, b) => count(b) - count(a))[0];
  function count(item: (typeof boards)[number]) {
    return item.segments.flatMap((g) => g.strips).filter((st) => st.type === 'day').length;
  }
  const lanes = b.segments.filter((g) => g.type !== 'boneyard');
  const main = lanes.find((g) => laneKey(g) === prod(p).activeLane) ?? lanes[0];
  const reserve = b.segments.find((g) => g.type === 'boneyard')!;
  return { main, reserve, lanes, container: b };
}
export const laneKey = (g: Segment) => g.laneId || 'main';
export const laneTitle = (g: Segment) => g.title || 'Unit utama';
// Day boundaries are stored after their scenes. Show each day before its scenes in the board.
export function boardRows(strips: Segment['strips']) {
  const rows: { strip: Segment['strips'][number]; index: number }[] = [];
  let start = 0;
  const add = (index: number) => rows.push({ strip: strips[index], index });
  for (let i = 0; i < strips.length; i++) {
    if (strips[i].type !== 'day') continue;
    let first = start;
    while (first < i && strips[first].type === 'banner') add(first++);
    add(i);
    for (let j = first; j < i; j++) add(j);
    start = i + 1;
  }
  for (let i = start; i < strips.length; i++) add(i);
  return rows;
}
export function laneClashes(p: Doc, date: string) {
  const { lanes, main } = board(p);
  if (lanes.length < 2) return [];
  const dayFor = (g: Segment) => days(p, g).list.find((d) => d.date === date)?.ids ?? [];
  const shared = (id: string) => {
    const sh = sheet(p, id);
    return new Set([...members(sh), sh.set, sh.location].filter(Boolean));
  };
  const own = dayFor(main).map((id) => ({ id, keys: shared(id) }));
  return lanes
    .filter((g) => g !== main)
    .flatMap((g) =>
      dayFor(g).flatMap((other) => {
        const keys = shared(other);
        return own.flatMap((row) =>
          Array.from(row.keys)
            .filter((k) => keys.has(k))
            .map((element) => ({ id: row.id, other, element, lane: g })),
        );
      }),
    );
}
export function move(p: Doc, sid: string, before: string, parking: boolean) {
  const { main, reserve } = board(p);
  const source = [main, reserve].find((g) => g.strips.some((st) => st.sheet === sid));
  if (!source) throw Error('Strip sumber tidak ada.');
  const target = parking ? reserve : main;
  const old = source.strips.findIndex((st) => st.sheet === sid);
  if (source.strips[old].id === before) return;
  const strip = source.strips[old];
  const next = target.strips.filter((_, i) => source !== target || i !== old);
  const dest = before ? next.findIndex((st) => st.id === before) : next.length;
  if (dest < 0) throw Error('Tujuan tidak ditemukan.');
  next.splice(dest, 0, strip);
  if (!parking && minutes(sheet(p, sid)) < 1 && next.slice(dest).some((st) => st.type === 'day'))
    throw Error('Isi durasi lewat Breakdown → Edit sebelum menjadwalkan adegan.');
  if (source !== target) source.strips.splice(old, 1);
  target.strips = next;
}
export function days(p: Doc, segment?: Segment) {
  const { main: active, reserve } = board(p),
    main = segment ?? active,
    cal = main.calendar;
  const date = new Date(cal.prodStart.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') + 'T12:00:00Z');
  const advance = () => date.setUTCDate(date.getUTCDate() + 1);
  const iso = () => date.toISOString().slice(0, 10);
  function available() {
    const special = cal.specialDays[iso().replaceAll('-', '')];
    return special ? special === 'workday' : !(cal.daysOff & (1 << ((date.getUTCDay() + 6) % 7)));
  }
  const result: { day: number; date: string; ids: string[]; boundary: string }[] = [];
  let ids: string[] = [];
  for (const st of main.strips) {
    if (st.sheet) ids.push(st.sheet);
    if (st.type !== 'day') continue;
    if (!Number.isFinite(+date)) throw Error('Isi tanggal syuting pertama di Papan jadwal.');
    let guard = 0;
    while (!available()) {
      if (++guard > 3660) throw Error('Tidak ada hari kerja di kalender.');
      advance();
    }
    result.push({ day: result.length + 1, date: iso(), ids, boundary: st.id });
    ids = [];
    advance();
  }
  return {
    list: result,
    unscheduled: ids,
    reserve: reserve.strips.flatMap((st) => (st.sheet ? [st.sheet] : [])),
  };
}
export function assertSchedulable(p: Doc, segment?: Segment) {
  const id = days(p, segment).list.flatMap((d) => d.ids).find((sid) => minutes(sheet(p, sid)) < 1);
  if (id) throw Error('Isi durasi adegan ' + sheet(p, id).scenes + ' lewat Breakdown → Edit sebelum menjadwalkan.');
}
export const dot = (n: number | null) => {
  if (n === null) return 'Belum pasti';
  const day = Math.floor(n / 1440),
    m = n - day * 1440;
  return (
    [Math.floor(m / 60), m % 60].map((v) => String(v).padStart(2, '0')).join('.') +
    (day ? ' (' + (day > 0 ? '+' : '') + day + ')' : '')
  );
};
export function settings(p: Doc, day: number): DaySettings {
  const meta = p.contents.meta;
  const crew = parse(meta.days[day]?.crew_call || meta.crew_call || '06:00');
  return prod(p).settings[day] ?? { crew, prep: 60, move: 30, change: 0, pause: -1, rest: 60 };
}
export type Block = { start: number; end: number; label: string; id?: string };
export function timeline(
  rows: Sheet[],
  cfg: DaySettings,
  banners = new Map<string, { label: string; duration: number }[]>(),
) {
  const blocks: Block[] = [];
  let now = cfg.crew,
    rested = false;
  function add(label: string, length: number, id?: string) {
    if (length > 0) {
      blocks.push({ start: now, end: now + length, label, id });
      now += length;
    }
  }
  function run(label: string, duration: number, id?: string) {
    if (!rested && cfg.pause >= now && cfg.pause < now + duration) {
      const used = cfg.pause - now;
      add(label, used, id);
      duration -= used;
      add('Istirahat', cfg.rest);
      rested = true;
    }
    add(label, duration, id);
  }
  if (rows.length) run('Persiapan', cfg.prep);
  rows.forEach((s, i) => {
    for (const banner of banners.get(s.id) ?? []) run(banner.label, banner.duration);
    if (i > 0) run('Pergantian', cfg.change);
    if (i > 0 && s.set !== rows[i - 1].set) run('Pindah set', cfg.move);
    if (cfg.pause < 0 && !rested && now - cfg.crew >= 180 && now + minutes(s) - cfg.crew > 360) {
      add('Istirahat', cfg.rest);
      rested = true;
    }
    run('Sc. ' + s.scenes, minutes(s), s.id);
  });
  return { blocks, wrap: now };
}
export function slots(p: Doc, day: number) {
  const d = days(p).list.find((x) => x.day === day);
  if (!d) throw Error('Hari tidak ditemukan.');
  const rows = d.ids.map((id) => sheet(p, id)),
    cfg = settings(p, day);
  return { ...d, ...timedRows(rows, cfg, board(p).main.strips) };
}
export function timedRows(rows: Sheet[], cfg: DaySettings, strips: Segment['strips']) {
  const banners = new Map<string, { label: string; duration: number }[]>();
  let pending: { label: string; duration: number }[] = [];
  for (const st of strips) {
    if (st.type === 'day') pending = [];
    if (st.type === 'banner' && st.duration && st.bannerKind !== 'unit')
      pending.push({ label: st.text || 'Jeda', duration: st.duration });
    if (st.sheet) {
      banners.set(st.sheet, pending);
      pending = [];
    }
  }
  const { blocks, wrap } = timeline(rows, cfg, banners);
  const timed = rows.map((s) => {
    const own = blocks.filter((b) => b.id === s.id);
    return { s, start: own[0]?.start ?? cfg.crew, end: own.at(-1)?.end ?? cfg.crew };
  });
  return { blocks, wrap, cfg, timed };
}
export function transport(p: Doc, day: number, id: string): Travel {
  return prod(p).transport[day + '/' + id] ?? { locked: null, pickup: null, travel: null };
}
// Times are minutes relative to midnight of the production date, including adjacent dates.
export function makeupPlan(block: number, prep: number, t: Travel) {
  const call = t.locked ?? block - 60,
    end = call + prep;
  const pickup = t.pickup ?? block - 90;
  const independent = t.selfArrival != null;
  const arrival = t.selfArrival ?? (t.travel == null ? null : pickup + t.travel);
  const latestPickup =
    independent || t.travel == null || t.buffer == null ? null : call - t.travel - t.buffer;
  const invalid = (arrival ?? pickup) + (t.buffer ?? 0) > call;
  return {
    call,
    end,
    pickup,
    independent,
    arrival,
    latestPickup,
    invalid,
    latestStart: block - prep,
    margin: block - end,
    late: Math.max(0, end - block),
  };
}
export function makeupSuggestion(p: Doc, day: number, person: string) {
  const note = p.contents.meta.days[day]?.note || '';
  const candidate = note
    .split(/\.\s+|\n/)
    .find(
      (line) =>
        line.toLowerCase().includes(name(p, person).toLowerCase()) && /prostetik|rias/i.test(line),
    );
  const at = candidate?.match(/\bmulai\s+([01]?\d|2[0-3])[.:]([0-5]\d)\b/i);
  return at ? { minutes: +at[1] * 60 + +at[2], basecamp: /\bbasecamp\b/i.test(candidate!) } : null;
}
export function calls(p: Doc, day: number, unit = '') {
  const plan = slots(p, day);
  const rows = plan.timed;
  const people = [
    ...new Set(rows.filter((x) => !unit || x.s.unit === unit).flatMap((x) => castIds(p, x.s))),
  ];
  return people.map((id) => {
    const appearances = rows.filter((x) => x.s.elements[id]);
    const on = appearances[0].start,
      block = on - 15;
    const uses = appearances
      .flatMap(({ s, start }) =>
        members(s).map((el) => ({ el, start, sid: s.id, use: prod(p).details[s.id].uses[el] })),
      )
      .filter((x) => x.use.user === id);
    const source = uses.filter((x) => x.start === on);
    const prep = source.reduce((total, x) => total + x.use.minutes, 0) || 60;
    const t = transport(p, day, id);
    const timing = makeupPlan(block, prep, t);
    const needsEarly =
      timing.call < plan.cfg.crew && source.some((x) => x.use.department === 'Makeup FX');
    return {
      id,
      name: p.contents.element[id].name,
      actor: p.contents.element[id].properties.actor || '',
      ...timing,
      needsEarly,
      block,
      on,
      prep,
      transport: t,
      uses,
      scenes: appearances.map((x) => x.s.id),
    };
  });
}
export function conflicts(p: Doc, day: number, unit = '') {
  const plan = slots(p, day),
    d = plan.date.replaceAll('-', '');
  const problems: { scene: string; element: string; who: string; note: string }[] = [];
  const cast = calls(p, day, unit);
  for (const { s, start, end } of plan.timed) {
    if (unit && s.unit !== unit) continue;
    for (const id of new Set(
      [
        ...members(s),
        s.set,
        s.location,
        s.unit,
        s.sequence,
        s.dayNight,
        s.intExt,
        s.scriptDay,
      ].filter(Boolean),
    )) {
      const who = p.contents.element[id].name;
      for (const flag of Object.values(p.contents.redflag))
        if (
          flag.elementId === id &&
          flag.flagType === 'unavailable' &&
          flag.startDate <= d &&
          flag.endDate >= d
        )
          problems.push({ scene: s.id, element: id, who, note: flag.note || 'Tidak tersedia' });
      for (const event of board(p).main.calendar.events)
        if (
          event.type === 'unavailable' &&
          event.elements.includes(id) &&
          event.startDate <= d &&
          event.endDate >= d
        )
          problems.push({ scene: s.id, element: id, who, note: event.note || 'Tidak tersedia' });
      const range = prod(p).availability[day + '/' + id];
      const begin = cast.find((c) => c.id === id && c.scenes[0] === s.id)?.call ?? start;
      if (range && (range.start > begin || range.end < end))
        problems.push({
          scene: s.id,
          element: id,
          who,
          note: 'Di luar jam tersedia ' + dot(range.start) + ' – ' + dot(range.end),
        });
    }
  }
  return problems;
}
// Offline HTML uses shooting days only. The desktop also reads calendar events via Rust.
export function dailyWork(p: Doc, selected?: string[], unit = '') {
  const list = days(p).list;
  const byId = new Map(sheets(p).map((s) => [s.id, s]));
  const actors = selected ?? [...new Set(sheets(p).flatMap((s) => castIds(p, s)))];
  const work = actors.map((id) => {
    const el = p.contents.element[id],
      cat = category(p, id);
    const rule = prod(p).dayRules?.[id];
    const jobs = list.map((d) =>
      d.ids.some((sid) => {
        const sh = byId.get(sid)!;
        return (
          (!unit || unit === sh.unit) &&
          (!!sh.elements[id] ||
            [
              sh.set,
              sh.location,
              sh.unit,
              sh.sequence,
              sh.intExt,
              sh.dayNight,
              sh.scriptDay,
            ].includes(id))
        );
      }),
    );
    const first = jobs.indexOf(true),
      last = jobs.lastIndexOf(true);
    const codes = jobs.map((w, i) =>
      w
        ? (i === first ? 'S' : '') + 'W' + (i === last ? 'F' : '')
        : i > first && i < last && (rule?.hold ?? (cat.allowHoldDays || el.allowHoldDays))
          ? 'H'
          : '',
    );
    if (rule?.drop ?? (cat.allowDrop || el.allowDrop)) {
      let prev = -1;
      const minimum = rule?.gap || el.minDropDays || cat.minDropDays || 1;
      jobs.forEach((works, i) => {
        if (works) {
          if (prev >= 0 && i - prev - 1 >= minimum) {
            codes[prev] += 'D';
            codes[i] = 'P' + codes[i];
            codes.fill('', prev + 1, i);
          }
          prev = i;
        }
      });
    }
    return {
      id,
      name: el.name,
      work: jobs.filter(Boolean).length,
      hold: codes.filter((x) => x === 'H').length,
      days: codes,
    };
  });
  return { work, labels: list.map((d) => String(d.day)) };
}

export type DayIssue = {
  key: string;
  sceneIds?: string[];
  text: string;
  target: 'Jam kerja' | 'Bentrok' | 'Lintas unit' | 'Panggilan';
  person?: string;
  late?: number;
};
export function planningIssues(p: Doc, day: number) {
  const plan = slots(p, day);
  const result = new Map<string, DayIssue>();
  const add = (issue: DayIssue) => result.set(issue.key, issue);
  for (const { id, other, element, lane } of laneClashes(p, plan.date))
    add({
      key: ['sub', id, other, element].join('/'),
      target: 'Lintas unit',
      text:
        name(p, element) +
        ' · ' +
        laneTitle(board(p).main) +
        ' (' +
        sheet(p, id).scenes +
        ') dan ' +
        laneTitle(lane) +
        ' (' +
        sheet(p, other).scenes +
        ')',
    });
  for (const x of conflicts(p, day)) {
    const key = 'conflict/' + x.element + '/' + x.note;
    const scenes = result.get(key)?.sceneIds;
    if (scenes) {
      if (!scenes.includes(x.scene)) scenes.push(x.scene);
      continue;
    }
    add({
      key,
      sceneIds: [x.scene],
      text: x.note.startsWith(x.who + ' ') ? x.note : x.who + ' · ' + x.note,
      target: 'Bentrok',
    });
  }
  return [...result.values()];
}
export function dayIssues(p: Doc, day: number) {
  const plan = slots(p, day);
  const result = new Map(planningIssues(p, day).map((row) => [row.key, row]));
  const add = (issue: DayIssue) => result.set(issue.key, issue);
  if (!prod(p).zone)
    add({ key: 'zone', text: 'Konfirmasi zona waktu produksi di Jam kerja.', target: 'Jam kerja' });
  for (const { a, b } of collisions(prod(p).bookings ?? []))
    if (a.date === plan.date || b.date === plan.date)
      add({
        key: 'units/' + a.id + '/' + b.id,
        text:
          name(p, a.element) +
          ' · Bentrok ' +
          a.unit +
          ' (adegan ' +
          sheet(p, a.scene).scenes +
          ') / ' +
          b.unit +
          ' (adegan ' +
          sheet(p, b.scene).scenes +
          ')',
        target: 'Lintas unit',
      });
  for (const c of calls(p, day)) {
    const issue = (reason: string, description: string, late?: number) =>
      add({
        key: reason + '/' + c.id,
        text: c.name + ' · ' + description,
        target: 'Panggilan',
        person: c.id,
        late,
      });
    if (c.late) issue('makeup', 'Kurang ' + c.late + ' menit untuk blocking', c.late);
    if (c.invalid) issue('pickup', c.independent ? 'Tiba terlalu lambat' : 'Jemput tidak valid');
    if (c.needsEarly && !c.transport.earlyReady)
      issue('early', 'Konfirmasi kesiapan sebelum jam kru');
    const teamCall = prod(p).divisionCalls?.[day + '/Makeup FX'];
    if (
      teamCall != null &&
      c.uses.some((u) => u.sid === c.scenes[0] && u.use.department === 'Makeup FX') &&
      teamCall > c.call
    )
      add({
        key: 'attendance/' + c.id,
        text: 'Jam hadir Makeup FX melewati awal rias ' + c.name + '. Periksa Jam kerja.',
        target: 'Jam kerja',
      });
    if (c.needsEarly && (c.independent ? c.transport.buffer == null : c.latestPickup === null))
      issue(
        'travel',
        c.independent
          ? 'Lengkapi persiapan sebelum rias'
          : 'Lengkapi perjalanan dan persiapan sebelum rias',
      );
  }
  return [...result.values()];
}
export const blockers = (p: Doc, day: number) => dayIssues(p, day).map((issue) => issue.text);
