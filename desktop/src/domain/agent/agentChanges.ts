import {
  castIds,
  durationLabel,
  fraction,
  minutes,
  name,
  sheets,
  type Doc,
  type Sheet,
} from '../model.ts';
import { calendarDate, days } from '../schedule.ts';
import type { Result } from './agentPlan.ts';

export type FieldChange = {
  title: string;
  field: string;
  label: string;
  before: string;
  after: string;
  row?: Sheet;
};

function fields(p: Doc, s: Sheet) {
  return {
    no: ['Nomor adegan', s.scenes],
    set: ['Tempat dalam cerita', name(p, s.set)],
    synopsis: ['Sinopsis', s.synopsis],
    hours: ['Estimasi syuting', durationLabel(minutes(s))],
    pages: ['Halaman naskah', fraction(s.eigths) || '0'],
    players: [
      'Karakter',
      castIds(p, s)
        .map((id) => name(p, id))
        .join(', '),
    ],
    location: ['Lokasi syuting', name(p, s.location)],
    unit: ['Unit', name(p, s.unit)],
    sequence: ['Episode', name(p, s.sequence)],
    scriptDay: ['Hari cerita', name(p, s.scriptDay)],
    intExt: ['INT / EXT', name(p, s.intExt)],
    dayNight: ['Waktu cerita', name(p, s.dayNight)],
  };
}

// Compare the preview to the actual draft, never to claims made by the model.
export function fieldChanges({ original, next, activities }: Result) {
  const changes: FieldChange[] = (activities ?? []).map((item) => {
    const [title, ...details] = item.split(' · ');
    return {
      title,
      field: 'operation',
      label: 'Perubahan',
      before: '',
      after: details.join(' · ') || title,
    };
  });
  if (original?.name !== next.name)
    changes.push({
      title: 'Proyek',
      field: 'title',
      label: 'Judul proyek',
      before: original?.name ?? '',
      after: next.name,
    });
  const old = new Map(original ? sheets(original).map((s) => [s.id, s]) : []);
  const schedule = (doc: Doc) =>
    new Map(
      days(doc).list.flatMap((d) =>
        d.ids.map((id) => [id, 'Hari ' + d.day + ' · ' + calendarDate(d.date)] as const),
      ),
    );
  const from = original && schedule(original);
  const to = schedule(next);
  for (const row of sheets(next)) {
    const title = 'Adegan ' + row.scenes;
    const prior = old.get(row.id);
    const values = fields(next, row);
    const previous = original && prior ? fields(original, prior) : undefined;
    for (const key of Object.keys(values) as (keyof typeof values)[]) {
      const [label, after] = values[key];
      const before = previous?.[key][1] ?? '';
      if (after !== before) changes.push({ title, field: key, label, before, after, row });
    }
    if (from?.get(row.id) !== to.get(row.id))
      changes.push({
        title,
        field: 'day',
        label: 'Jadwal syuting',
        before: from?.get(row.id) ?? 'Belum terjadwal',
        after: to.get(row.id) ?? 'Belum terjadwal',
      });
  }
  return changes;
}
