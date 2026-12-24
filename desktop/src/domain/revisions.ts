import { masterSheet } from './callSheet.ts';
import { applyPlan, type PlanOp } from './planning.ts';
import { checkDate } from './projects.ts';
export { blockers } from './schedule.ts';
import { prod, name, sheet, castIds, type Doc, update } from './model.ts';
import {
  board,
  days,
  move,
  slots,
  blockers,
  dayIssues,
  planningIssues,
  calls,
  dot,
  calendarDate,
  dayOffset,
  datedTime,
  assertSchedulable,
} from './schedule.ts';
import { reports } from './outputs.ts';
import { evidence } from './continuity.ts';
export type Operation =
  | PlanOp
  | { kind: 'date'; day: number; date: string }
  | { kind: 'move'; sid: string; before: string; reserve: boolean }
  | { kind: 'break'; sid: string; start?: string };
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
  if (special ? special !== 'workday' : cal.daysOff & (1 << ((date.getUTCDay() + 6) % 7)))
    throw Error('Hari libur. Pilih hari kerja lain.');
  if (target <= src.date) throw Error('Pilih hari kerja setelah tanggal awal.');
  if (+date - Date.parse(src.date) > 366 * 86400000)
    throw Error('Pilih tanggal dalam setahun ke depan.');
  // Preserve travel, holidays and weekday rules. Defer this day and its successors.
  for (let t = Date.parse(src.date); t < Date.parse(target); t += 86400000) {
    const k = new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
    if (!cal.specialDays[k] || cal.specialDays[k] === 'workday') cal.specialDays[k] = 'offday';
  }
  if (days(p).list[day - 1].date !== target)
    throw Error('Tanggal tujuan bertentangan dengan kalender.');
}
export function preview(
  p: Doc,
  proposal: Proposal,
  permitted = true,
  scope: 'full' | 'schedule' = 'full',
) {
  const issues = scope === 'schedule' ? planningIssues : dayIssues;
  const { op, id, project, version } = proposal;
  if (!permitted) throw Error('Izin ubah jadwal diperlukan.');
  if (prod(p).applied?.includes(id)) throw Error('Operasi sudah diterapkan.');
  if (project !== p.id || version !== prod(p).revision)
    throw Error('Versi jadwal sudah berubah. Hitung ulang sebelum menerapkan.');
  const next = update(p, (q) => {
    if (op.kind !== 'move' && op.kind !== 'date' && op.kind !== 'break') applyPlan(q, op);
    if (op.kind === 'date') shift(q, op.day, op.date);
    if (op.kind === 'move') move(q, op.sid, op.before, op.reserve);
    if (op.kind === 'break') {
      const { main } = board(q),
        i = main.strips.findIndex((s) => s.sheet === op.sid);
      if (!main.calendar.prodStart || (!days(q).list.length && op.start)) {
        checkDate(op.start || '');
        main.calendar.prodStart = op.start!.replaceAll('-', '');
      }
      if (i < 0 || main.strips[i + 1]?.type === 'day')
        throw Error('Batas hari sudah ada atau strip di cadangan.');
      main.strips.splice(i + 1, 0, { type: 'day', id });
    }
    if (op.kind !== 'move' || !op.reserve) assertSchedulable(q);
  });
  const diffs: {
    day: number;
    before: string;
    after: string;
    players: string;
    notes: string[];
    changes: string[];
  }[] = [];
  const left = days(p).list,
    right = days(next).list;
  const format = (q: Doc, day: number) => {
    const plan = slots(q, day);
    return (
      calendarDate(plan.date) +
      ' · ' +
      plan.timed
        .map(
          (x) =>
            x.s.scenes +
            ' (' +
            datedTime(plan.date, x.start) +
            ', ' +
            (name(q, x.s.location) || 'lokasi belum diisi') +
            ')',
        )
        .join(' · ')
    );
  };
  for (const d of right) {
    const old = left.find((x) => x.day === d.day);
    if (old && JSON.stringify(old) === JSON.stringify(d)) continue;
    const before = old ? slots(p, d.day) : null;
    const after = slots(next, d.day);
    const existing = old ? issues(p, d.day) : [];
    const current = issues(next, d.day);
    const notes = [
      ...current.map((n) => {
        const prior = existing.find((item) => item.key === n.key);
        const message = (prior ? 'Sudah ada · ' : 'Baru · ') + n.text;
        if (!n.sceneIds || scope !== 'schedule') return message;
        // The same person can still be unavailable but for a different scene after a move.
        const now = n.sceneIds.map((id) => sheet(next, id).scenes).join(', ');
        const was = prior?.sceneIds?.map((id) => sheet(p, id).scenes).join(', ');
        return message + ' · Adegan ' + (was && now !== was ? was + ' → ' : '') + now;
      }),
      ...existing
        .filter((n) => !current.some((item) => item.key === n.key))
        .map((n) => 'Selesai · ' + n.text),
    ];
    const changes: string[] = [];
    const at = (n: number) => datedTime(d.date, n);
    for (const [index, row] of after.timed.entries()) {
      const was = before?.timed.find((t) => t.s.id === row.s.id);
      const previous = after.timed[index - 1];
      if (!was) {
        changes.push(row.s.scenes + ' · Mulai baru ' + at(row.start));
        if (previous && previous.s.location !== row.s.location)
          changes.push(
            'Periksa perpindahan dari ' +
              (name(next, previous.s.location) || 'lokasi belum diisi') +
              ' ke ' +
              (name(next, row.s.location) || 'lokasi belum diisi'),
          );
      } else if (row.start !== was.start) {
        const delta = Math.abs(row.start - was.start);
        const by = [
          delta >= 60 ? Math.floor(delta / 60) + ' jam' : '',
          delta % 60 ? (delta % 60) + ' menit' : '',
        ]
          .filter(Boolean)
          .join(' ');
        changes.push(
          row.s.scenes +
            ' · ' +
            (row.start < was.start ? 'Maju ' : 'Mundur ') +
            by +
            ' · ' +
            datedTime(before!.date, was.start) +
            ' → ' +
            at(row.start),
        );
      }
      if (!was || row.start !== was.start || before?.date !== d.date) {
        const date = dayOffset(d.date, row.start);
        if (board(next).main.calendar.specialDays[date.replaceAll('-', '')] === 'travel')
          notes.push(
            'Periksa perjalanan ' + calendarDate(date) + '. Jam perjalanan belum diketahui.',
          );
      }
    }
    if (op.kind === 'move' && (old?.ids.includes(op.sid) || d.ids.includes(op.sid))) {
      const moved = sheet(p, op.sid);
      const others = d.ids.filter((id) => id !== op.sid);
      if (!d.ids.includes(op.sid)) changes.unshift(moved.scenes + ' keluar dari Hari ' + d.day);
      for (const id of castIds(p, moved)) {
        const rest = others.map((k) => sheet(next, k)).filter((sh) => sh.elements[id]);
        const actor = p.contents.element[id].properties.actor;
        const who = name(p, id) + (actor ? ' (' + actor + ')' : '');
        changes.push(
          who +
            (rest.length
              ? ' tetap dibutuhkan di ' + rest.map((sh) => sh.scenes).join(', ')
              : d.ids.includes(op.sid)
                ? ' perlu hadir untuk ' + moved.scenes
                : ' tidak lagi punya adegan hari ini'),
        );
      }
      const teams = [
        ...new Set(Object.values(prod(p).details[op.sid].uses).map((u) => u.department)),
      ];
      if (teams.length) changes.push('Tinjau kebutuhan ' + moved.scenes + ' · ' + teams.join(', '));
    }
    if (before && (before.wrap !== after.wrap || before.date !== after.date))
      changes.push(
        'Perkiraan selesai ' + datedTime(before.date, before.wrap) + ' → ' + at(after.wrap),
      );
    for (const label of ['Persiapan', 'Pindah set', 'Pergantian', 'Istirahat']) {
      const sum = (plan: typeof before) =>
        plan?.blocks.filter((b) => b.label === label).reduce((n, b) => n + b.end - b.start, 0) ?? 0;
      if (sum(before) !== sum(after))
        changes.push(label + ' · ' + sum(before) + ' → ' + sum(after) + ' menit');
    }
    if (scope === 'full')
      for (const c of prod(next).cues.filter((x) => d.ids.includes(x.scene)))
        if (evidence(next, c).temporary) notes.push('Acuan sementara · ' + c.attribute);
    diffs.push({
      day: d.day,
      changes,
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
  for (const old of left.slice(right.length))
    diffs.push({
      day: 0,
      changes: ['Batas Hari ' + old.day + ' dihapus. Tinjau jam kerja dan kebutuhan per hari.'],
      before: format(p, old.day),
      after: 'Tanpa batas hari ini',
      players: '',
      notes: [],
    });
  if (!diffs.length && JSON.stringify(board(p)) !== JSON.stringify(board(next))) {
    const description = (doc: Doc) => {
      const d = days(doc),
        c = board(doc).main.calendar;
      const numbers = (ids: string[]) => ids.map((sid) => sheet(doc, sid).scenes).join(', ') || '–';
      if (op.kind === 'calendar')
        return (
          'Mulai ' +
          (c.prodStart || 'belum diatur') +
          ' · ' +
          op.date +
          ' · ' +
          (c.specialDays[op.date.replaceAll('-', '')] || 'mengikuti pola mingguan') +
          ' · Libur ' +
          (['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
            .filter((_, i) => c.daysOff & (1 << i))
            .join(', ') || '–')
        );
      return 'Belum terjadwal · ' + numbers(d.unscheduled) + ' / Cadangan · ' + numbers(d.reserve);
    };
    diffs.push({
      day: 0,
      changes: [description(p) + ' → ' + description(next)],
      before: description(p),
      after: description(next),
      players: '',
      notes: [],
    });
  }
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
  const at = new Date().toISOString();
  const docs = reports(p, day, '', '', at);
  const unitIds = [
    ...new Set(
      slots(p, day)
        .timed.map((row) => row.s.unit)
        .filter(Boolean),
    ),
  ];
  const units = unitIds.map((id) => ({ id, name: name(p, id), docs: reports(p, day, id, '', at) }));
  return update(p, (q) => {
    prod(q).archives = [
      ...(prod(p).archives ?? []),
      { id: crypto.randomUUID(), day, revision, docs, units, at, master: masterSheet(p, day, true) },
    ];
  });
}
