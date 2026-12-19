import {
  castIds,
  category,
  minutes,
  members,
  parse,
  prod,
  sheet,
  sheets,
  type DaySettings,
  type Doc,
  type Sheet,
  type Travel,
} from './model.ts';

export function board(p: Doc) {
  const boards = Object.values(p.contents.stripboard);
  const b =
    boards.find((b) => b.name === 'Papan Utama') ?? boards.sort((a, b) => count(b) - count(a))[0];
  function count(item: (typeof boards)[number]) {
    return item.segments.flatMap((g) => g.strips).filter((st) => st.type === 'day').length;
  }
  const main = b.segments.find((g) => g.type !== 'boneyard')!,
    reserve = b.segments.find((g) => g.type === 'boneyard')!;
  return { main, reserve };
}
export function move(p: Doc, sid: string, before: string, parking: boolean) {
  const { main, reserve } = board(p);
  const source = [main, reserve].find((g) => g.strips.some((st) => st.sheet === sid));
  if (!source) throw Error('Strip sumber tidak ada.');
  const target = parking ? reserve : main;
  const old = source.strips.findIndex((st) => st.sheet === sid);
  if (source.strips[old].id === before) return;
  const [strip] = source.strips.splice(old, 1);
  const dest = before ? target.strips.findIndex((st) => st.id === before) : target.strips.length;
  if (dest < 0) throw Error('Tujuan tidak ditemukan.');
  target.strips.splice(dest, 0, strip);
}
export function days(p: Doc) {
  const { main, reserve } = board(p),
    cal = main.calendar;
  const date = new Date(cal.prodStart.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') + 'T12:00:00Z');
  const advance = () => date.setUTCDate(date.getUTCDate() + 1);
  const iso = () => date.toISOString().slice(0, 10);
  function available() {
    const special = cal.specialDays[iso().replaceAll('-', '')];
    return special ? special === 'workday' : !(cal.daysOff & (1 << (date.getUTCDay() + 6) % 7));
  }
  const result: { day: number; date: string; ids: string[]; boundary: string }[] = [];
  let ids: string[] = [];
  for (const st of main.strips) {
    if (st.sheet) ids.push(st.sheet);
    if (st.type !== 'day') continue;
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
export function timeline(rows: Sheet[], cfg: DaySettings) {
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
  const { blocks, wrap } = timeline(rows, cfg);
  const timed = rows.map((s) => {
    const own = blocks.filter((b) => b.id === s.id);
    return { s, start: own[0]?.start ?? cfg.crew, end: own.at(-1)?.end ?? cfg.crew };
  });
  return { ...d, blocks, wrap, cfg, timed };
}
export function transport(p: Doc, day: number, id: string): Travel {
  return prod(p).transport[day + '/' + id] ?? { locked: null, pickup: null, travel: null };
}
export function calls(p: Doc, day: number, unit = '') {
  const plan = slots(p, day);
  const rows = plan.timed.filter((x) => !unit || x.s.unit === unit);
  const people = [...new Set(rows.flatMap((x) => castIds(p, x.s)))];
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
    const t = transport(p, day, id),
      call = t.locked ?? block - 60,
      end = call + prep;
    const pickup = t.pickup ?? block - 90;
    const arrival = t.travel === null ? null : pickup + t.travel;
    const invalid = pickup > call || (arrival !== null && arrival > call);
    return {
      id,
      name: p.contents.element[id].name,
      actor: p.contents.element[id].properties.actor || '',
      call,
      end,
      late: Math.max(0, end - block),
      block,
      on,
      prep,
      transport: t,
      pickup,
      arrival,
      invalid,
      uses,
      scenes: appearances.map((x) => x.s.id),
    };
  });
}
export function conflicts(p: Doc, day: number, unit = '') {
  const plan = slots(p, day),
    d = plan.date.replaceAll('-', '');
  const problems: { scene: string; who: string; note: string }[] = [];
  const cast = calls(p, day, unit);
  for (const { s, start, end } of plan.timed) {
    if (unit && s.unit !== unit) continue;
    for (const id of members(s)) {
      const who = p.contents.element[id].name;
      for (const flag of Object.values(p.contents.redflag))
        if (
          flag.elementId === id &&
          flag.flagType === 'unavailable' &&
          flag.startDate <= d &&
          flag.endDate >= d
        )
          problems.push({ scene: s.id, who, note: flag.note || 'Tidak tersedia' });
      for (const event of board(p).main.calendar.events)
        if (
          event.type === 'unavailable' &&
          event.elements.includes(id) &&
          event.startDate <= d &&
          event.endDate >= d
        )
          problems.push({ scene: s.id, who, note: event.note || 'Tidak tersedia' });
      const range = prod(p).availability[day + '/' + id];
      const begin = cast.find((c) => c.id === id && c.scenes[0] === s.id)?.call ?? start;
      if (range && (range.start > begin || range.end < end))
        problems.push({
          scene: s.id,
          who,
          note: 'Di luar jam tersedia ' + dot(range.start) + ' – ' + dot(range.end),
        });
    }
  }
  return problems;
}
// Offline HTML uses shooting days only. The desktop also reads calendar events via Rust.
export function dailyWork(p: Doc) {
  const list = days(p).list;
  const actors = [...new Set(sheets(p).flatMap((s) => castIds(p, s)))];
  const work = actors.map((id) => {
    const el = p.contents.element[id],
      cat = category(p, id);
    const jobs = list.map((d) => d.ids.some((sid) => sheet(p, sid).elements[id]));
    const first = jobs.indexOf(true),
      last = jobs.lastIndexOf(true);
    const codes = jobs.map((w, i) =>
      w
        ? (i === first ? 'S' : '') + 'W' + (i === last ? 'F' : '')
        : i > first && i < last && (cat.allowHoldDays || el.allowHoldDays)
          ? 'H'
          : '',
    );
    if (cat.allowDrop || el.allowDrop) {
      let prev = first,
        gap = 0,
        a = -1,
        b = -1;
      jobs.forEach((works, i) => {
        if (works) {
          if (i - prev > gap) {
            gap = i - prev;
            a = prev;
            b = i;
          }
          prev = i;
        }
      });
      if (a >= 0 && gap > (el.minDropDays || cat.minDropDays || 1) && codes[a + 1] === 'H') {
        codes[a] += 'D';
        codes[b] = 'P' + codes[b];
        codes.fill('', a + 1, b);
      }
    }
    return {
      name: el.name,
      work: jobs.filter(Boolean).length,
      hold: codes.filter((x) => x === 'H').length,
      days: codes,
    };
  });
  return { work, labels: list.map((d) => String(d.day)) };
}
