import { useMemo } from 'react';
import { fraction, name, sheet, type Doc } from '../../domain/model';
import { sortFields, stripSortPreview, stripSortValue, type SortOp } from '../../domain/planning';
import { timeName } from '../../domain/planReports';

export function sortDirections(key: keyof typeof sortFields) {
  switch (key) {
    case 'dayNight': return ['Subuh dulu', 'Malam dulu'];
    case 'minutes': return ['Tersingkat', 'Terlama'];
    case 'eigths': return ['Tersedikit', 'Terbanyak'];
    case 'scenes':
    case 'sequence': return ['Kecil ke besar', 'Besar ke kecil'];
    default: return ['A–Z', 'Z–A'];
  }
}

export function StripSortPreview({ p, op }: { p: Doc; op: SortOp }) {
  const rows = useMemo(() => stripSortPreview(p, op), [p, op.rules, op.scope, op.day]);
  const changed = rows.some((row, i) => row.from !== i + 1 || row.oldDay !== row.day);
  return (
    <section className="hs-sort-preview" aria-label="Pratinjau urutan strip">
      <h3>3. Lihat urutan strip</h3>
      <p className="desc" aria-live="polite">
        {rows.length} strip · {changed ? 'Urutan akan berubah' : 'Urutan tetap sama'}.
        {op.scope === 'regroup' && ' Semua batas hari akan dihapus.'}
      </p>
      {rows.length ? (
        <ol>
          {rows.map((row, i) => {
            const sh = sheet(p, row.id);
            return (
              <li key={row.id}>
                <span className="hs-sort-number" aria-hidden="true">{i + 1}</span>
                <div>
                  <b>Adegan {sh.scenes} · {name(p, sh.set) || 'Set belum diisi'}</b>
                  <small>
                    {op.rules.map(({ key }) => {
                      const value = stripSortValue(p, row.id, key);
                      const display = key === 'minutes'
                        ? value + ' mnt'
                        : key === 'eigths'
                          ? fraction(Number(value))
                          : key === 'dayNight'
                            ? timeName(String(value))
                            : value;
                      return sortFields[key] + ' ' + (display || '–');
                    }).join(' · ')}
                  </small>
                  <small>
                    {row.day ? 'Hari ' + row.day : 'Belum terjadwal'}
                    {row.oldDay && row.oldDay !== row.day ? ' · sebelumnya Hari ' + row.oldDay : ''}
                    {row.from !== i + 1 ? ' · dari posisi ' + row.from : ''}
                  </small>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="desc">Tidak ada strip dalam cakupan ini.</p>
      )}
    </section>
  );
}
