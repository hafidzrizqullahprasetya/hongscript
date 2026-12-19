import { collisions } from './units.ts';
import { prod, name, sheet, type Doc, update } from './model.ts';
import { board, days, move, slots, conflicts, calls, dot } from './schedule.ts';
import { reports } from './outputs.ts';
import { evidence } from './continuity.ts';
export type Operation =
  | { kind: 'date'; day: number; date: string }
  | { kind: 'move'; sid: string; before: string; reserve: boolean }
  | { kind: 'break'; sid: string };
export type Proposal = { id: string; version: number; project: string; op: Operation };
export const propose = (p: Doc, op: Operation): Proposal => ({
  id: crypto.randomUUID(),
  version: prod(p).revision,
  project: p.id,
  op,
});
function shift(p: Doc, day: number, target: string) {
  const list = days(p).list,
    src = list.find((d) => d.day === day),
    cal = board(p).main.calendar;
  const date = new Date(target + 'T12:00:00Z');
  if (!src || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== target)
    throw Error('Tanggal tidak valid.');
  const special = cal.specialDays[target.replaceAll('-', '')];
  if (special === 'travel') throw Error('Hari perjalanan · ' + target + '. Pilih hari kerja lain.');
  if (special ? special !== 'workday' : cal.daysOff & (1 << (date.getUTCDay() + 6) % 7))
    throw Error('Hari libur. Pilih hari kerja lain.');
  if (target <= src.date) throw Error('Pilih hari kerja setelah tanggal awal.');
  if (+date - Date.parse(src.date) > 366 * 86400000)
    throw Error('Pilih tanggal dalam setahun ke depan.');
  // Preserve travel, holidays and weekday rules. Defer this day and its successors.
  for (let t = Date.parse(src.date); t < Date.parse(target); t += 86400000) {
    const k = new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
    if (!cal.specialDays[k] || cal.specialDays[k] === 'workday') cal.specialDays[k] = 'offday';
  }
  if (days(p).list[day - 1].date !== target) throw Error('Tanggal tujuan bertentangan dengan kalender.');
}
export function blockers(p: Doc, day: number) {
  const result = conflicts(p, day).map((x) => x.who + ' · ' + x.note);
  for (const { a, b } of collisions(prod(p).bookings ?? []))
    if (a.date === days(p).list[day - 1].date || b.date === days(p).list[day - 1].date)
      result.push(name(p, a.element) + ' · Bentrok ' + a.unit + ' / ' + b.unit);
  for (const c of calls(p, day)) {
    if (c.late) result.push(c.name + ' · Kurang ' + c.late + ' menit');
    if (c.invalid) result.push(c.name + ' · Jemput tidak valid');
  }
  return result;
}
export function preview(p: Doc, proposal: Proposal, permitted = true) {
  const { op, id, project, version } = proposal;
  if (!permitted) throw Error('Izin ubah jadwal diperlukan.');
  if (prod(p).applied?.includes(id)) throw Error('Operasi sudah diterapkan.');
  if (project !== p.id || version !== prod(p).revision)
    throw Error('Versi berubah. Buka ulang pratinjau.');
  const next = update(p, (q) => {
    if (op.kind === 'date') shift(q, op.day, op.date);
    if (op.kind === 'move') move(q, op.sid, op.before, op.reserve);
    if (op.kind === 'break') {
      const { main } = board(q),
        i = main.strips.findIndex((s) => s.sheet === op.sid);
      if (i < 0 || main.strips[i + 1]?.type === 'day')
        throw Error('Batas hari sudah ada atau strip di cadangan.');
      main.strips.splice(i + 1, 0, { type: 'day', id });
    }
  });
  const diffs: { day: number; before: string; after: string; players: string; notes: string[] }[] = [];
  const left = days(p).list,
    right = days(next).list;
  const format = (q: Doc, day: number) => {
    const plan = slots(q, day);
    return (
      plan.date +
      ' · ' +
      plan.timed
        .map((x) => x.s.scenes + ' (' + dot(x.start) + ', ' + name(q, x.s.location) + ')')
        .join(' · ')
    );
  };
  for (const d of right) {
    const old = left.find((x) => x.day === d.day);
    if (old && JSON.stringify(old) === JSON.stringify(d)) continue;
    const notes = blockers(next, d.day);
    for (const c of prod(next).cues.filter((x) => d.ids.includes(x.scene)))
      if (evidence(next, c).temporary) notes.push('Acuan sementara · ' + c.attribute);
    diffs.push({
      day: d.day,
      before: old ? format(p, d.day) : 'Hari baru',
      after: format(next, d.day),
      players: calls(next, d.day)
        .map(
          (c) =>
            c.name +
            ' ' +
            dot(c.call) +
            ' / Sc. ' +
            c.scenes.map((k) => sheet(next, k).scenes).join(', '),
        )
        .join(' · '),
      notes,
    });
  }
  if (!diffs.length && op.kind === 'move' && JSON.stringify(board(p)) !== JSON.stringify(board(next)))
    diffs.push({
      day: 0,
      before: 'Sc. ' + sheet(p, op.sid).scenes,
      after: op.reserve ? 'Cadangan' : 'Belum terjadwal',
      players: '',
      notes: [],
    });
  if (!diffs.length) throw Error('Tidak ada perubahan pada jadwal.');
  const prev = diffs[0].day - 1;
  prod(next).applied = [...(prod(p).applied ?? []), id];
  prod(next).markers = diffs.map((d) =>
    d.day ? 'Hari ' + d.day + ' · ' + d.after : 'Strip · ' + d.after,
  );
  if (prev > 0) prod(next).markers!.push('Hari ' + prev + ' · Ringkasan jadwal esok');
  return { next, diffs };
}
export function publish(p: Doc, day: number) {
  const problems = blockers(p, day);
  if (problems.length) throw Error('Periksa sebelum menetapkan. ' + problems.join(' / '));
  if (!slots(p, day).timed.length) throw Error('Hari ini kosong.');
  const revision = prod(p).revision;
  const docs = reports(p, day).map((doc) => ({
    ...doc,
    subtitle: doc.subtitle.replace('Draf ' + revision, 'Revisi ' + revision),
  }));
  return update(p, (q) => {
    prod(q).archives = [
      ...(prod(p).archives ?? []),
      { id: crypto.randomUUID(), day, revision, docs, at: new Date().toISOString() },
    ];
  });
}
