import type { Report } from './outputs.ts';
export function divisions(docs: Report[]) {
  const teams = docs
    .flatMap((d) => d.sections)
    .filter((s) => s.name === 'Kebutuhan per pemakaian')
    .flatMap((s) => s.rows.map((row) => row[0]));
  return ['Pembaca', ...new Set(teams.filter(Boolean))];
}
// Build a recipient copy from the permitted tables only, never from the raw project.
export function fieldCopy(docs: Report[], division: string): Report[] {
  const allowed = [
    'Hari kerja',
    'Panggilan',
    'Urutan syuting',
    'Blok waktu',
    'Instruksi bersama',
    'Kebutuhan per pemakaian',
    'Kondisi per atribut',
  ];
  return docs.flatMap((d) => {
    const sections = d.sections
      .filter((s) => allowed.includes(s.name))
      .flatMap((s) => {
        const cols = s.headers
          .map((_, i) => i)
          .filter(
            (i) =>
              s.name !== 'Urutan syuting' ||
              ['Scene', 'Set', 'Jam', 'Instruksi', 'Lokasi'].includes(s.headers[i]),
          );
        const rows = s.rows.filter((row) => {
          if (s.name === 'Kebutuhan per pemakaian') return division !== 'Pembaca' && row[0] === division;
          if (s.name === 'Kondisi per atribut')
            return division !== 'Pembaca' && row[2]?.startsWith(division + ' / ');
          return true;
        });
        return rows.length && cols.length
          ? [
              {
                name: s.name,
                headers: cols.map((i) => s.headers[i]),
                rows: rows.map((row) => cols.map((i) => row[i])),
              },
            ]
          : [];
      });
    return sections.length ? [{ title: d.title, subtitle: d.subtitle, sections }] : [];
  });
}
