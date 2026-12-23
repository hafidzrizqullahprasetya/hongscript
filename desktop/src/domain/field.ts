import { creditRows } from './credits.ts';
import type { Report } from './outputs.ts';
import { members, name, prod, type Doc } from './model.ts';
import {
  calendarDate,
  slots,
  calls,
  datedTime,
  makeupSuggestion,
  blockers,
  dot,
} from './schedule.ts';
import { evidence } from './continuity.ts';

// Freeze operational fields independently of the editor's print template.
// The identifiers below stay inside the workspace and are used only for comparison.
type Line = { key: string; label: string; text: string; team?: string };
type Player = {
  id: string;
  label: string;
  scenes: string[];
  locations: string[];
  times: Line[];
};
export type CrewData = {
  credits?: string[][];
  players?: Player[];
  date: string;
  crew: string;
  meeting: string;
  locations: string[];
  attendance: { team: string; time: string }[];
  work: Line[];
  needs: Line[];
  instructions: Line[];
  alerts: string[];
};
export function crewData(p: Doc, day: number, unit: string): CrewData {
  const pr = prod(p),
    plan = slots(p, day);
  const at = (n: number) => datedTime(plan.date, n);
  const cast = calls(p, day);
  const rows = plan.timed.filter((x) => !unit || x.s.unit === unit);
  const ids = new Set(rows.map(({ s }) => s.id));
  const players = cast
    .filter((c) => ids.has(c.scenes[0]))
    .map((c) => {
      const times: Line[] = [];
      const add = (label: string, text: string) =>
        times.push({ key: 'call/' + label, label, text });
      add(
        'Jemput',
        c.independent ? 'Datang sendiri' : c.invalid ? 'Cek ulang dengan Astrada' : at(c.pickup),
      );
      add(
        'Tiba',
        c.invalid
          ? 'Cek ulang dengan Astrada'
          : c.arrival == null
            ? 'Belum dikonfirmasi'
            : at(c.arrival),
      );
      add('Mulai rias', at(c.call));
      add('Selesai rias', at(c.end));
      add('Blocking', at(c.block));
      add('Siap di set', at(c.on));
      if (c.late) add('Kendala', 'Rias melewati blocking. Konfirmasi Astrada.');
      const locations = rows
        .filter(({ s }) => c.scenes.includes(s.id))
        .map(({ s }) => name(p, s.location) || 'Lokasi belum dikonfirmasi')
        .filter((location, index, list) => index === 0 || location !== list[index - 1]);
      return {
        locations,
        id: c.id,
        label: [c.name, c.actor].filter(Boolean).join(' · '),
        scenes: c.scenes.filter((id) => ids.has(id)),
        times,
      };
    });
  const data: CrewData = {
    players,
    credits: creditRows(p),
    date: plan.date,
    crew: at(plan.cfg.crew),
    meeting: pr.meeting?.[day] || '',
    locations: [],
    attendance: [],
    work: [],
    needs: [],
    instructions: [],
    alerts: [],
  };
  const teams = new Set<string>();
  for (const { s, start, end } of rows) {
    const label = [name(p, s.sequence), 'Adegan ' + s.scenes].filter(Boolean).join(' · ');
    const detail = pr.details[s.id];
    const location = name(p, s.location) || 'Lokasi belum dikonfirmasi';
    if (data.locations.at(-1) !== location) data.locations.push(location);
    data.work.push({
      key: s.id,
      label,
      text: [at(start) + '–' + at(end), location, name(p, s.set)].filter(Boolean).join(' · '),
    });
    if (detail.shared) data.instructions.push({ key: s.id, label, text: detail.shared });
    for (const id of members(s)) {
      const use = detail.uses[id],
        team = use.department;
      teams.add(team);
      const person = cast.find((c) => c.id === use.user && c.scenes[0] === s.id);
      const timing = person && use.minutes > 0 && /rias|makeup/i.test(team) ? person : null;
      const suggestion = timing && makeupSuggestion(p, day, timing.id);
      const text = [
        name(p, id).replace(/ \(\d+ jam\)$/, '') + ' × ' + use.quantity,
        name(p, use.user),
        use.condition,
        use.minutes ? use.minutes + ' menit' : '',
        timing
          ? 'Rias ' +
            at(timing.call) +
            '–' +
            at(timing.end) +
            ' · Blocking ' +
            at(timing.block) +
            ' · Set ' +
            at(timing.on)
          : 'Syuting ' + at(start),
        timing?.late ? 'Rias melewati blocking. Konfirmasi Astrada.' : '',
        timing?.late && suggestion && suggestion.minutes !== timing.call
          ? 'Usulan catatan hari ' +
            dot(suggestion.minutes) +
            (suggestion.basecamp ? ' di basecamp' : '')
          : '',
      ]
        .filter(Boolean)
        .join(' · ');
      data.needs.push({ key: s.id + '/' + id, label, text, team });
    }
    for (const cue of pr.cues.filter((c) => c.scene === s.id)) {
      const { temporary } = evidence(p, cue);
      teams.add(cue.department);
      data.needs.push({
        key: 'cue/' + cue.id,
        label,
        team: cue.department,
        text: [
          name(p, cue.subject),
          cue.attribute,
          cue.entry,
          cue.change,
          cue.exit,
          temporary ? 'Acuan sementara · cek take' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }
  }
  for (const team of teams) {
    const t = pr.divisionCalls?.[day + '/' + team];
    data.attendance.push({ team, time: t == null ? '' : at(t) });
  }
  // No private red-flag notes, names of other cast, or raw day notes in crew output.
  if (blockers(p, day).length)
    data.alerts.push('Jadwal masih terkendala. Konfirmasi Astrada sebelum mengikuti jadwal.');
  return data;
}

export function divisions(docs: Report[]) {
  const teams =
    docs[0]?.crew?.attendance.map((t) => t.team) ??
    docs
      .flatMap((d) => d.sections)
      .filter((s) => s.name === 'Kebutuhan per pemakaian')
      .flatMap((s) => s.rows.map((r) => r[0]));
  return [...new Set(['Pembaca', ...teams.filter(Boolean)])];
}
function compare(data: CrewData, previous: CrewData, division: string, playerId?: string) {
  const lines = (x: CrewData): Line[] => [
    { key: 'date', label: 'Tanggal', text: x.date },
    { key: 'crew', label: 'Kru umum', text: x.crew },
    { key: 'meet', label: 'Titik kumpul', text: x.meeting },
    {
      key: 'call',
      label: 'Jam hadir divisi',
      text: x.attendance.find((t) => t.team === division)?.time || '',
    },
    ...(x.players?.find((c) => c.id === playerId)?.times ?? []),
    ...x.needs.filter((n) => n.team === division),
    ...x.work,
    ...x.instructions.map((n) => ({ ...n, key: 'shared/' + n.key })),
  ];
  const before = new Map(lines(previous).map((line) => [line.key, line]));
  const changes: string[][] = [];
  for (const now of lines(data)) {
    const old = before.get(now.key);
    if (!old) changes.push([now.label, 'Ditambahkan · ' + now.text]);
    else if (old.text !== now.text || old.label !== now.label) {
      const was =
        (old.label !== now.label ? old.label + ' · ' : '') + (old.text || 'Belum dikonfirmasi');
      changes.push([now.label, was + ' → ' + (now.text || 'Belum dikonfirmasi')]);
    }
    before.delete(now.key);
  }
  for (const line of before.values()) changes.push([line.label, 'Dikeluarkan · ' + line.text]);
  return changes;
}

// A personal copy is generated locally from the selected revision only.
function forPlayer(data: CrewData | undefined, id: string) {
  const player = data?.players?.find((c) => c.id === id);
  if (!player || !data) return;
  const relevant = (line: Line) => player.scenes.includes(line.key);
  return {
    ...data,
    players: [player],
    attendance: [],
    needs: [],
    locations: player.locations,
    work: data.work.filter(relevant),
    instructions: data.instructions.filter(relevant),
  };
}

export function fieldCopy(
  docs: Report[],
  division: string,
  previous?: Report[],
  previousRevision?: number,
  playerId?: string,
): Report[] {
  if (!docs.length || !divisions(docs).includes(division)) return [];
  const source = docs[0],
    data = playerId ? forPlayer(source.crew, playerId) : source.crew;
  if (playerId && (!data || division !== 'Pembaca')) return [];
  const player = playerId ? data?.players?.[0] : undefined;
  const doc: Report = {
    title: player
      ? 'Panggilan · ' + player.label
      : division === 'Pembaca'
        ? 'Lembar kru'
        : 'Lembar kru · ' + division,
    subtitle: source.subtitle,
    sections: [],
  };
  function section(name: string, rows: string[][]) {
    if (rows.length) doc.sections.push({ name, headers: ['Bagian', 'Rincian'], rows });
  }
  const forTeam = division !== 'Pembaca';
  if (!data) {
    // Old archives have no crew snapshot. Only use the fields they actually saved.
    const sections = docs.flatMap((d) => d.sections);
    const day = sections.find((s) => s.name === 'Hari kerja')?.rows;
    section('Ringkasan', [
      ...(forTeam ? [['Jam hadir divisi', 'Belum dikonfirmasi']] : []),
      ['Kru umum', day?.find((r) => r[0] === 'Kru')?.[1] || 'Belum dikonfirmasi'],
      ['Lokasi tercatat', day?.find((r) => r[0] === 'Lokasi')?.[1] || 'Belum dikonfirmasi'],
    ]);
    for (const s of sections) {
      if (s.name === 'Kebutuhan per pemakaian' && forTeam)
        section(
          'Siapkan',
          s.rows
            .filter((r) => r[0] === division)
            .map((r) => [
              r[2],
              r[1] + ' × ' + r[3] + ' · ' + r[4] + ' · ' + r[5] + ' · ' + r[6] + ' menit',
            ]),
        );
      if (s.name === 'Urutan syuting') {
        const indices = ['Scene', 'Jam', 'Set', 'Lokasi', 'Instruksi']
          .map((k) => s.headers.indexOf(k))
          .filter((i) => i >= 0);
        if (indices.length)
          section(
            s.name,
            s.rows.map((r) => [
              r[indices[0]],
              indices
                .slice(1)
                .map((i) => r[i])
                .join(' · '),
            ]),
          );
      }
    }
    return [doc];
  }
  doc.subtitle = source.subtitle.replace(
    ' · ' + data.date + ' · ',
    ' · ' + calendarDate(data.date) + ' · ',
  );
  section('Tim produksi', data.credits ?? []);
  const attendance = data.attendance.find((t) => t.team === division)?.time;
  const pairs = (items: Line[]) => items.map((x) => [x.label, x.text]);
  section(player ? 'Jam pemain' : forTeam ? 'Ringkasan divisi' : 'Ringkasan hari', [
    ...(player
      ? pairs(player.times)
      : forTeam
        ? [['Jam hadir divisi', attendance || 'Belum dikonfirmasi']]
        : [['Kru umum', data.crew]]),
    ['Titik kumpul', data.meeting || 'Belum dikonfirmasi'],
    ...data.locations.map((loc, i) => [i === 0 ? 'Lokasi syuting awal' : 'Berikutnya', loc]),
    ...data.alerts.map((text) => ['Perlu ditinjau', text]),
  ]);
  const prior = playerId ? forPlayer(previous?.[0]?.crew, playerId) : previous?.[0]?.crew;
  if (prior) {
    const changes = compare(data, prior, division, playerId);
    section(
      'Perubahan dari revisi ' + previousRevision,
      changes.length ? changes : [['Jadwal', 'Tidak ada perubahan pada rincian di lembar ini.']],
    );
  } else if (!previousRevision && source.subtitle.includes('Ditetapkan'))
    section('Versi', [['Publikasi', 'Terbitan pertama untuk hari ini']]);
  else if (previousRevision)
    section('Versi', [['Perbandingan', 'Rincian sebelumnya tidak tersedia untuk penerima ini.']]);
  if (forTeam) section('Siapkan', pairs(data.needs.filter((n) => n.team === division)));
  section('Instruksi bersama', pairs(data.instructions));
  if (forTeam || player) section('Jadwal umum', [['Kru umum', data.crew]]);
  section('Urutan syuting', pairs(data.work));
  return [doc];
}
