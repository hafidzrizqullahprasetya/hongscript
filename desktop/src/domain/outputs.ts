import { crewData, type CrewData } from './field.ts';
import { type Doc, prod, name, sheet, minutes, fraction } from './model.ts';
import { slots, days, calls, dot, conflicts } from './schedule.ts';
import { inventory, evidence } from './continuity.ts';
export type Report = {
  crew?: CrewData;
  title: string;
  subtitle: string;
  sections: { name: string; headers: string[]; rows: string[][] }[];
};
export const fields = [
  'Scene',
  'Set',
  'Jam',
  'Halaman',
  'Sinopsis',
  'Instruksi',
  'Lokasi',
  'Durasi',
];
export function reports(p: Doc, day: number, unit = '', dept = '', publishedAt = '') {
  const pr = prod(p),
    plan = slots(p, day),
    team = calls(p, day, unit);
  const calendar = days(p).list;
  const scope = plan.timed.filter((x) => !unit || x.s.unit === unit);
  const subtitle = [
    p.name,
    publishedAt
      ? 'Revisi ' +
        pr.revision +
        ' · Ditetapkan ' +
        new Date(publishedAt).toLocaleString('id-ID', {
          timeZone: { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' }[
            pr.zone || 'WIB'
          ],
        }) +
        ' ' +
        pr.zone
      : 'DRAF • UNTUK DITINJAU · Draf ' + pr.revision,
    'Hari ' + day + ' dari ' + calendar.length,
    plan.date + ' · ' + (pr.zone || 'Zona belum dikonfirmasi'),
    name(p, unit) ||
      (scope.length && scope.every((t) => t.s.unit === scope[0].s.unit)
        ? name(p, scope[0].s.unit) || 'Unit belum diisi'
        : 'Semua unit'),
  ].join(' · ');
  const doc = (title: string): Report => ({ title, subtitle, sections: [] });
  const call = doc('Call sheet'),
    continuity = doc('Continuity'),
    department = doc('Departemen');
  call.crew = crewData(p, day, unit);
  function table(out: Report, label: string, headers: string[], rows: string[][]) {
    if (rows.length) out.sections.push({ name: label, headers, rows });
  }
  const ref = (id: string) => {
    const sh = sheet(p, id);
    return name(p, sh.sequence) + ' / ' + sh.scenes;
  };
  const next = calendar.find((d) => d.day === day + 1);
  const problems = conflicts(p, day, unit);
  const summary = [
    ['Kru', dot(plan.cfg.crew)],
    ['Wrap', dot(plan.wrap)],
    ['Lokasi', [...new Set(scope.map((x) => name(p, x.s.location)))].join(', ')],
    ['Catatan hari', p.contents.meta.days[day]?.note || '-'],
  ];
  if (next)
    summary.push([
      'Berikutnya',
      next.date +
        ' · ' +
        next.ids
          .filter((id) => !unit || sheet(p, id).unit === unit)
          .map(ref)
          .join(', '),
    ]);
  table(call, 'Tim produksi', ['Jabatan', 'Nama'], call.crew.credits ?? []);
  table(call, 'Hari kerja', ['Bagian', 'Rincian'], summary);
  table(
    call,
    'Perlu ditinjau',
    ['Scene', 'Kendala'],
    problems.map((x) => [ref(x.scene), x.who + ' · ' + x.note]),
  );
  const columns = pr.template.columns.filter(
    (c) => fields.includes(c) && (!pr.template.compact || !['Sinopsis', 'Lokasi'].includes(c)),
  );
  table(
    call,
    'Urutan syuting',
    columns,
    scope.map(({ s, start, end }) => {
      const data: Record<string, string> = {
        Scene: ref(s.id),
        Set: name(p, s.set),
        Jam: dot(start) + ' - ' + dot(end),
        Halaman: fraction(s.eigths),
        Sinopsis: s.synopsis,
        Instruksi: pr.details[s.id].shared || '-',
        Lokasi: name(p, s.location),
        Durasi: minutes(s) + ' mnt',
      };
      return columns.map((k) => data[k]);
    }),
  );
  table(
    call,
    'Panggilan',
    ['Karakter', 'Pemain', 'Jemput', 'Tiba', 'Rias', 'Selesai', 'Blocking', 'Set'],
    team.map((t) => [
      t.name,
      t.actor,
      t.independent ? 'Datang sendiri' : t.invalid ? 'Cek ulang' : dot(t.pickup),
      t.invalid ? 'Cek ulang' : dot(t.arrival),
      dot(t.call),
      dot(t.end),
      dot(t.block),
      dot(t.on),
    ]),
  );
  table(
    call,
    'Pemeriksaan panggilan',
    ['Pemain', 'Tindakan'],
    team
      .map((t) => [
        t.name,
        [
          t.late ? 'Kurang ' + t.late + ' menit' : '',
          t.invalid
            ? t.independent
              ? 'Periksa kedatangan'
              : 'Jemput lama ' + dot(t.pickup) + ' tidak berlaku'
            : '',
          !t.independent && t.transport.travel === null ? 'Konfirmasi perjalanan' : '',
          ...t.uses.map((u) => name(p, u.el) + ' · ' + u.use.minutes + ' mnt'),
        ]
          .filter(Boolean)
          .join(' · '),
      ])
      .filter((r) => r[1]),
  );
  if (!pr.template.compact)
    table(
      call,
      'Blok waktu',
      ['Mulai', 'Selesai', 'Kegiatan'],
      plan.blocks
        .filter((b) => !b.id || !unit || sheet(p, b.id).unit === unit)
        .map((b) => [dot(b.start), dot(b.end), b.label]),
    );
  table(
    call,
    'Kontak diizinkan',
    ['Divisi', 'Nama', 'Telepon'],
    p.contents.meta.contacts
      .filter((c) => pr.contacts.includes(c.role + '|' + c.name))
      .map((c) => [c.role, c.name, c.phone]),
  );
  const items = inventory(p, day, unit, dept);
  table(
    call,
    'Kebutuhan lapangan',
    ['Divisi', 'Elemen', 'Scene'],
    inventory(p, day, unit)
      .filter((g) => ['Figuran', 'Kamera', 'Alat Khusus', 'Kendaraan'].includes(g.department))
      .map((g) => [
        g.department,
        name(p, g.id),
        g.rows.map((r) => ref(r.sid) + ' x' + r.quantity).join(', '),
      ]),
  );
  const notes = scope
    .filter(({ s }) => pr.details[s.id].shared)
    .map(({ s }) => [ref(s.id), pr.details[s.id].shared]);
  for (const doc of [department, continuity])
    table(doc, 'Instruksi bersama', ['Scene', 'Instruksi'], notes);
  table(
    department,
    'Kebutuhan per pemakaian',
    ['Divisi', 'Elemen', 'Scene', 'Jumlah', 'Pemakai', 'Kondisi', 'Menit'],
    items.flatMap((g) =>
      g.rows.map((r) => {
        const u = pr.details[r.sid].uses[g.id];
        return [
          g.department,
          name(p, g.id),
          ref(r.sid),
          String(r.quantity),
          name(p, u.user) || '-',
          u.condition || '-',
          String(u.minutes),
        ];
      }),
    ),
  );
  table(
    continuity,
    'Catatan scene',
    ['Scene', 'Set', 'Catatan'],
    scope.map(({ s }) => [ref(s.id), name(p, s.set), s.comments || '-']),
  );
  table(
    continuity,
    'Kondisi per atribut',
    ['Scene', 'Subjek', 'Atribut', 'Masuk', 'Perubahan', 'Keluar', 'Aktual'],
    pr.cues
      .filter((c) => scope.some((x) => x.s.id === c.scene))
      .map((c) => {
        const { actual, src, temporary } = evidence(p, c);
        return [
          ref(c.scene),
          name(p, c.subject),
          c.department + ' / ' + c.attribute,
          c.entry +
            (src ? ' (dari ' + ref(src.scene) + (temporary ? ', sementara' : '') + ')' : ''),
          c.change || '-',
          c.exit,
          actual
            ? 'Shot ' + actual.shot + ' take ' + actual.take + ' · ' + actual.note
            : 'Belum direkam',
        ];
      }),
  );
  return [call, continuity, department];
}
export function message(doc: Report) {
  return [
    '*' + doc.title + '*',
    doc.subtitle,
    ...doc.sections.flatMap((sec) => [
      '',
      '*' + sec.name + '*',
      ...sec.rows.map((row) =>
        sec.headers.length === 2 && sec.headers[0] === 'Bagian'
          ? row.join(' · ')
          : row.map((v, i) => sec.headers[i] + ' ' + v).join(' · '),
      ),
    ]),
  ].join('\n');
}
export function csv(doc: Report) {
  const quote = (value: string) =>
    '"' + (/^[\s]*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
  const width = Math.max(...doc.sections.map((s) => s.headers.length), 1);
  const row = (data: string[]) =>
    [...data, ...Array(width + 2 - data.length).fill('')].map(quote).join(',');
  return (
    '\ufeff' +
    doc.sections
      .flatMap((s) => [
        row(['Proyek / revisi', 'Bagian', ...s.headers]),
        ...s.rows.map((r) => row([doc.subtitle, s.name, ...r])),
      ])
      .join('\r\n')
  );
}
