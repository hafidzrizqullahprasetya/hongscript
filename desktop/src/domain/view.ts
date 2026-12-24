import {
  type Doc,
  type Project,
  prod,
  sheets,
  minutes,
  name,
  initialize,
  members,
  fraction,
} from './model.ts';
import { board, days, slots, calls, dailyWork } from './schedule.ts';
import { seedCues } from './continuity.ts';
import type { View, Scene, Call } from '../lib/data.ts';
export function hydrate(v: View, source: Project) {
  const doc = initialize(source);
  if (!source.contents.production) seedCues(doc);
  if (v.key === 'zona' || v.key === 'volatile') prod(doc).example = true;
  return reflect(v, doc);
}
export function reflect(v: View, doc: Doc): View {
  const calendar = days(doc),
    map = new Map(v.scenes.map((s) => [s.id, s]));
  const timed = new Map<string, Scene['slot']>();
  const all: Call[] = calendar.list.map(({ day, date }) => {
    const plan = slots(doc, day);
    for (const x of plan.timed) timed.set(x.s.id, { day, date, start: x.start, end: x.end });
    return {
      day,
      crew: plan.cfg.crew,
      wrap: plan.wrap,
      note: doc.contents.meta.days[day]?.note || '',
      cast: calls(doc, day),
    };
  });
  const order = [
    ...calendar.list.flatMap((d) => d.ids),
    ...calendar.unscheduled,
    ...calendar.reserve,
  ];
  const { main, lanes } = board(doc);
  const elsewhere = new Set(
    lanes.filter((l) => l !== main).flatMap((l) => l.strips.map((st) => st.sheet)),
  );
  const scenes = sheets(doc)
    .map((sh) => {
      const d = prod(doc).details[sh.id];
      const old = map.get(sh.id) ?? map.get(d.parent || '');
      const uses = new Map<string, string[]>();
      for (const id of members(sh).sort(
        (a, b) => doc.contents.element[a].sortOrder - doc.contents.element[b].sortOrder,
      )) {
        const u = d.uses[id],
          g = uses.get(u.department) ?? [];
        const n = name(doc, id).replace(/ \(\d+ jam\)$/, '');
        g.push(
          n +
            (u.quantity > 1 && !n.includes('orang') ? ' × ' + u.quantity : '') +
            (u.minutes ? ' · ' + u.minutes + ' mnt' : ''),
        );
        uses.set(u.department, g);
      }
      const groups = Array.from(uses, ([label, items]) => ({ label, items })).sort(
        (a, b) => Number(b.label === 'Pemain') - Number(a.label === 'Pemain'),
      );
      return {
        id: sh.id,
        no: sh.scenes,
        ep: name(doc, sh.sequence),
        unit: sh.unit,
        minutes: minutes(sh),
        pages: fraction(sh.eigths),
        set: name(doc, sh.set),
        time:
          ({ Night: 'Malam', Day: 'Siang' } as Record<string, string>)[name(doc, sh.dayNight)] ||
          name(doc, sh.dayNight),
        story: name(doc, sh.scriptDay),
        ie: name(doc, sh.intExt),
        place: name(doc, sh.location),
        comments: sh.comments,
        synopsis: sh.synopsis,
        ink: old?.ink ?? '#111111',
        bg: old?.bg ?? '#FFFFFF',
        groups,
        reserve: calendar.reserve.includes(sh.id),
        slot: timed.get(sh.id) ?? null,
      };
    })
    .sort(
      (a, b) =>
        (elsewhere.has(a.id) ? Infinity : order.indexOf(a.id)) -
        (elsewhere.has(b.id) ? Infinity : order.indexOf(b.id)),
    );
  return { ...v, name: doc.name, source: doc, scenes, calls: all, ...dailyWork(doc) };
}
