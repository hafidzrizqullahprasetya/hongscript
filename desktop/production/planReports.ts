import {
  type Doc,
  type Sheet,
  prod,
  name,
  members,
  fraction,
  minutes,
  durationLabel,
  sheets,
} from './model.ts';
import {
  dailyWork,
  slots,
  board,
  days,
  datedTime,
  calendarDate,
  dayOffset,
  planningIssues,
  laneTitle,
} from './schedule.ts';
import {
  values,
  compact,
  iso,
  assigned,
  calendarTypes,
  categoryIds,
  eventNames,
} from './planning.ts';
import { activateLane } from './lanes.ts';
import { laneKey } from './schedule.ts';
import type { Report } from './outputs.ts';

export const reportNames = [
  ['Jadwal ringkas', 'One-Line Schedule'],
  ['Matriks adegan', 'One-Line Vertical'],
  ['Urutan syuting', 'Shooting Schedule'],
  ['Rincian adegan', 'Breakdown'],
  ['Kalender produksi', 'Calendar'],
  ['Hari kerja', 'DOOD Report'],
  ['Ringkasan kerja', 'DOOD Summary'],
  ['Daftar elemen', 'Element List'],
  ['Pemakaian elemen', 'Element Detail'],
  ['Total per kategori', 'Daily Category Total'],
  ['Bentrok jadwal', 'Conflict Report'],
  ['Ketersediaan', 'Red Flag Report'],
];
export const timeName = (t: string) =>
  (
    ({
      Dawn: 'Subuh',
      Sunrise: 'Pagi',
      Dusk: 'Senja',
      Evening: 'Sore',
      Night: 'Malam',
      Day: 'Siang',
    }) as Record<string, string>
  )[t] || t;
export const shortDate = (d: string) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
export const castGroup = (p: Doc) =>
  categoryIds(p).find((id) => p.contents.category[id].code === 'castMember') || categoryIds(p)[0];
const extras: Record<string, string> = {
  travel: 'TR',
  fitting: 'FT',
  rehearsal: 'R',
  unavailable: 'X',
  meeting: 'M',
  other: 'K',
};
export const symbols: Record<string, string> = {
  S: 'Mulai',
  W: 'Kerja',
  F: 'Selesai',
  H: 'Tunggu',
  D: 'Lepas',
  P: 'Kembali',
  FT: 'Fitting',
  R: 'Latihan',
  TR: 'Perjalanan',
  M: 'Rapat',
  K: 'Kegiatan',
  X: 'Tidak tersedia',
};
export const doodSymbols = { S: 'Mulai', W: 'Kerja', F: 'Selesai' } as const;
export function doodCode(raw: string) {
  return [...raw].filter((code) => Object.hasOwn(doodSymbols, code)).join('');
}
export function displayDoodCode(p: Doc, raw: string) {
  return displayCode(p, doodCode(raw));
}
export function displayCode(p: Doc, raw: string) {
  const codes = prod(p).codes;
  if (!codes) return raw;
  return raw
    .split(' · ')
    .map((x) =>
      Object.hasOwn(symbols, x) ? codes[x] || x : [...x].map((k) => codes[k] || k).join(''),
    )
    .join(' · ');
}
function unavailable(p: Doc) {
  const flags = Object.values(p.contents.redflag)
    .filter((f) => f.flagType === 'unavailable')
    .map(({ elementId, startDate, endDate }) => ({ elementId, startDate, endDate }));
  const events = board(p).main.calendar.events
    .filter((e) => e.type === 'unavailable')
    .flatMap((e) =>
      e.elements.map((elementId) => ({ elementId, startDate: e.startDate, endDate: e.endDate })),
    );
  return [...flags, ...events];
}
export function grid(p: Doc, cid: string, unit = '') {
  const el = values(p, cid);
  const work = dailyWork(
    p,
    el.map((e) => e.id),
    unit,
  );
  const cal = board(p).main.calendar;
  const list = days(p).list;
  const dates = new Map(list.map((d) => [d.date, d.day]));
  const elementIds = new Set(el.map((e) => e.id));
  const blocked = unavailable(p);
  const ranges = [
    ...cal.events.filter((e) => e.elements.some((id) => elementIds.has(id))),
    ...blocked.filter((f) => elementIds.has(f.elementId)),
  ];
  for (const range of ranges) {
    const end = iso(range.endDate);
    for (let day = iso(range.startDate); day <= end; day = dayOffset(day, 1440)) {
      if (!dates.has(day)) dates.set(day, 0);
      if (day === end) break;
    }
  }
  const columns = Array.from(dates, ([date, day]) => ({ date, day })).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const rows = work.work.map((r) => {
    const cells = columns.map(({ date, day }) => {
      const d = compact(date);
      const evts = cal.events
        .filter((e) => e.elements.includes(r.id) && e.startDate <= d && e.endDate >= d)
        .map((e) => extras[e.type] || 'K');
      if (blocked.some((f) => f.elementId === r.id && f.startDate <= d && f.endDate >= d))
        evts.push('X');
      return [...new Set([r.days[day - 1], ...evts].filter(Boolean))].join(' · ');
    });
    return { ...r, cells };
  });
  return { columns, rows };
}
export function planReport(
  p: Doc,
  which: number,
  cid: string,
  unit = '',
  from = '',
  to = '',
  options: {
    numericMinutes?: boolean;
    combine?: boolean;
    department?: string;
    groupDay?: boolean;
    clashes?: boolean;
  } = {},
): Report {
  const pr = prod(p);
  const cal = board(p).main.calendar;
  const heading = options.numericMinutes ? 'Menit' : 'Estimasi';
  const estimate = (sh: Sheet) =>
    minutes(sh) < 1
      ? 'Belum diisi'
      : options.numericMinutes
        ? String(minutes(sh))
        : durationLabel(minutes(sh));
  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const list = days(p).list.filter((d) => inRange(d.date));
  const section = (title: string, headers: string[], rows: string[][]) => {
    if (rows.length) doc.sections.push({ name: title, headers, rows });
  };
  const doc: Report = {
    title: reportNames[which][0],
    subtitle: [
      p.name,
      'DRAF • UNTUK DITINJAU',
      'Draf ' + pr.revision,
      pr.zone || 'Zona belum dikonfirmasi',
      laneTitle(board(p).main),
      name(p, unit) || 'Semua unit',
      from || to
        ? (from || 'Awal') + ' — ' + (to || 'akhir')
        : [...new Set(list.map((d) => d.date.slice(0, 4)))].join(', '),
    ]
      .filter(Boolean)
      .join(' · '),
    sections: [],
  };
  const relevant = (s: Sheet) => !unit || s.unit === unit;
  const ref = (s: Sheet) => [name(p, s.sequence), s.scenes].filter(Boolean).join(' / ');
  const all = values(p, cid);
  const cat = p.contents.category[cid].name;
  const rows = list.flatMap((d) =>
    slots(p, d.day)
      .timed.filter((t) => relevant(t.s))
      .map((t) => ({ ...t, ...d })),
  );
  const label = (d: { date: string; day: number }) => 'H' + d.day + ' · ' + shortDate(d.date);
  const labels = (s: Sheet) =>
    members(s)
      .filter(
        (k) => !options.department || p.contents.element[k].category_id === options.department,
      )
      .map((id) => {
        const u = pr.details[s.id].uses[id];
        return u.department + ' · ' + name(p, id) + (u.quantity > 1 ? ' × ' + u.quantity : '');
      })
      .join(', ');
  if (which === 0 && options.combine) {
    doc.subtitle = [
      p.name,
      'DRAF • UNTUK DITINJAU',
      'Draf ' + pr.revision,
      pr.zone,
      'Semua subpapan',
      name(p, unit),
      from,
      to,
    ]
      .filter(Boolean)
      .join(' · ');
    const combined = board(p)
      .lanes.flatMap((l) => {
        const copy = structuredClone(p);
        activateLane(copy, laneKey(l));
        return days(copy)
          .list.filter((d) => inRange(d.date))
          .flatMap((d) =>
            slots(copy, d.day)
              .timed.filter((t) => relevant(t.s))
              .map((t) => ({
                date: d.date,
                start: t.start,
                data: [
                  d.date,
                  laneTitle(l),
                  datedTime(d.date, t.start),
                  ref(t.s),
                  name(p, t.s.set),
                  fraction(t.s.eigths),
                  estimate(t.s),
                ],
              })),
          );
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
    section(
      'Jadwal lintas unit',
      ['Tanggal', 'Subpapan', 'Jam', 'Adegan', 'Set', 'Hal.', heading],
      combined.map((r) => r.data),
    );
  }
  if (which === 0 && !options.combine)
    section(
      'Urutan per hari',
      ['Hari', 'Jam', 'Adegan', 'Set', 'INT/EXT', 'Waktu', 'Hal.', heading],
      rows.map((r) => [
        label(r),
        datedTime(r.date, r.start),
        ref(r.s),
        name(p, r.s.set),
        name(p, r.s.intExt),
        timeName(name(p, r.s.dayNight)),
        fraction(r.s.eigths),
        estimate(r.s),
      ]),
    );
  if (which === 1) {
    const cast = values(p, castGroup(p)).filter((e) => rows.some((r) => r.s.elements[e.id]));
    for (let i = 0; i < Math.max(1, cast.length); i += 6) {
      const group = cast.slice(i, i + 6);
      section(
        'Pemain · ' + (1 + i / 6),
        ['Hari', 'Adegan', 'Set', ...group.map((c) => c.name)],
        rows.map((r) => [
          label(r),
          ref(r.s),
          name(p, r.s.set),
          ...group.map((c) => (r.s.elements[c.id] ? '●' : '–')),
        ]),
      );
    }
  }
  if (which === 2)
    for (const d of list)
      section(
        'Hari ' + d.day + ' · ' + calendarDate(d.date),
        ['Jam', 'Adegan', 'Lokasi', 'Kebutuhan'],
        rows
          .filter((r) => r.day === d.day)
          .map((r) => [
            datedTime(d.date, r.start) + ' – ' + datedTime(d.date, r.end),
            ref(r.s),
            name(p, r.s.location),
            labels(r.s),
          ]),
      );
  if (which === 3 && options.groupDay)
    for (const d of list)
      section(
        'Hari ' + d.day + ' · ' + calendarDate(d.date),
        ['Adegan', 'Set', 'Sinopsis', 'Kebutuhan'],
        rows
          .filter((r) => r.day === d.day)
          .map((r) => [ref(r.s), name(p, r.s.set), r.s.synopsis, labels(r.s)]),
      );
  if (which === 3 && !options.groupDay)
    for (const s of sheets(p).filter(
      (s) =>
        [...board(p).main.strips, ...board(p).reserve.strips].some((st) => st.sheet === s.id) &&
        relevant(s) &&
        (!(from || to) || rows.some((r) => r.s.id === s.id)),
    )) {
      section(
        'Adegan ' + ref(s),
        ['Bagian', 'Isi'],
        [
          ['Set', name(p, s.set)],
          ['Lokasi', name(p, s.location)],
          ['Ruang dan waktu', [name(p, s.intExt), timeName(name(p, s.dayNight))].join(' · ')],
          ['Halaman', fraction(s.eigths)],
          ['Halaman naskah', pr.sceneInfo?.[s.id]?.pages || '–'],
          ['Durasi layar', pr.sceneInfo?.[s.id]?.screen || '–'],
          ['Estimasi syuting', minutes(s) > 0 ? durationLabel(minutes(s)) : 'Belum diisi'],
          ['Sinopsis', s.synopsis],
          ['Kebutuhan', labels(s)],
          ['Instruksi bersama', pr.details[s.id].shared],
        ],
      );
    }
  if (which === 4) {
    section(
      'Jadwal',
      ['Tanggal', 'Hari', 'Adegan', 'Mulai', 'Selesai'],
      list.map((d) => {
        const t = slots(p, d.day);
        return [
          calendarDate(d.date),
          String(d.day),
          rows
            .filter((x) => x.day === d.day)
            .map((x) => ref(x.s))
            .join(', '),
          datedTime(d.date, t.cfg.crew),
          datedTime(d.date, t.wrap),
        ];
      }),
    );
    section(
      'Tanggal khusus',
      ['Tanggal', 'Jenis'],
      Object.entries(cal.specialDays)
        .filter(([k]) => inRange(iso(k)))
        .sort()
        .map(([k, v]) => [iso(k), calendarTypes[v] || v]),
    );
    section(
      'Agenda',
      ['Mulai', 'Selesai', 'Kegiatan'],
      cal.events
        .filter((e) => (!from || iso(e.endDate) >= from) && (!to || iso(e.startDate) <= to))
        .map((e) => [iso(e.startDate), iso(e.endDate), eventNames[e.type] || 'Kegiatan']),
    );
  }
  if (which === 5 || which === 6) {
    const g = grid(p, cid, unit),
      cols = g.columns
        .map((c, i) => ({ ...c, i }))
        .filter((c) => c.day > 0 && inRange(c.date));
    if (!cols.length) return doc;
    if (which === 5 && g.rows.length)
      doc.subtitle +=
        ' · ' +
        Object.entries(doodSymbols)
          .map(([k, v]) => displayCode(p, k) + ' = ' + v)
          .join(', ');
    if (which === 5)
      for (let i = 0; i < cols.length; i += 7) {
        const chunk = cols.slice(i, i + 7);
        section(
          cat + ' · ' + shortDate(chunk[0].date),
          ['Elemen', ...chunk.map((c) => shortDate(c.date))],
          g.rows.map((r) => [r.name, ...chunk.map((c) => displayDoodCode(p, r.cells[c.i]) || '–')]),
        );
      }
    else
      section(
        cat,
        ['Elemen', 'Mulai (S)', 'Kerja (W)', 'Selesai (F)'],
        g.rows.map((r) => [
          r.name,
          ...['S', 'W', 'F'].map((code) =>
            String(cols.filter((c) => doodCode(r.days[c.day - 1] || '').includes(code)).length),
          ),
        ]),
      );
  }
  if (which === 7)
    section(
      cat,
      ['ID', 'Elemen', 'Hari syuting', 'Pemakaian'],
      all.map((e) => {
        const found = rows.filter((r) => assigned(r.s, e.id));
        return [
          e.boardId,
          e.name,
          [...new Set(found.map((f) => 'H' + f.day))].join(', ') || '–',
          String(found.length),
        ];
      }),
    );
  if (which === 8)
    section(
      cat,
      ['Elemen', 'Hari', 'Adegan', 'Jumlah', 'Set'],
      all.flatMap((e) =>
        rows
          .filter((r) => assigned(r.s, e.id))
          .map((r) => [
            e.name,
            label(r),
            ref(r.s),
            String(pr.details[r.s.id].uses[e.id]?.quantity ?? 1),
            name(p, r.s.set),
          ]),
      ),
    );
  if (which === 9)
    section(
      'Kebutuhan per hari',
      [
        'Hari',
        'Kategori',
        'Elemen unik',
        'Pemakaian',
        'Total harian',
        'Jumlah puncak per elemen, dijumlahkan',
      ],
      list.flatMap((d) =>
        categoryIds(p).flatMap((k) => {
          const uses = values(p, k)
            .map((e) =>
              rows
                .filter((r) => r.day === d.day && assigned(r.s, e.id))
                .map((r) => pr.details[r.s.id].uses[e.id]?.quantity ?? 1),
            )
            .filter((n) => n.length);
          return uses.length
            ? [
                [
                  label(d),
                  p.contents.category[k].name,
                  String(uses.length),
                  String(uses.flat().length),
                  String(
                    values(p, k).reduce(
                      (sum, e) =>
                        sum +
                        rows
                          .filter((r) => r.day === d.day && assigned(r.s, e.id))
                          .reduce((n, r) => {
                            const u = pr.details[r.s.id].uses[e.id];
                            return n + (u?.daily === false ? 0 : (u?.quantity ?? 1));
                          }, 0),
                      0,
                    ),
                  ),
                  String(uses.reduce((sum, nums) => sum + Math.max(...nums), 0)),
                ],
              ]
            : [];
        }),
      ),
    );
  if (which === 10)
    section(
      'Kendala jadwal',
      ['Hari', 'Pemeriksaan', 'Tindakan'],
      list.flatMap((d) =>
        planningIssues(p, d.day).map((x) => [
          label(d),
          x.target,
          x.target === 'Bentrok'
            ? name(p, x.key.split('/')[1]) + ' · Periksa ketersediaan di kalender'
            : x.text,
        ]),
      ),
    );
  if (which === 11)
    section(
      'Elemen tidak tersedia',
      ['Elemen', 'Mulai', 'Selesai', 'Adegan terdampak'],
      unavailable(p)
        .filter((f) => (!from || iso(f.endDate) >= from) && (!to || iso(f.startDate) <= to))
        .filter(
          (f) =>
            !options.clashes ||
            rows.some(
              (r) =>
                compact(r.date) >= f.startDate &&
                compact(r.date) <= f.endDate &&
                assigned(r.s, f.elementId),
            ),
        )
        .map((f) => [
          name(p, f.elementId),
          iso(f.startDate),
          iso(f.endDate),
          rows
            .filter(
              (r) =>
                compact(r.date) >= f.startDate &&
                compact(r.date) <= f.endDate &&
                assigned(r.s, f.elementId),
            )
            .map((r) => ref(r.s))
            .join(', ') || '–',
        ]),
    );
  return doc;
}
