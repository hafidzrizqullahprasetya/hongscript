import { Choice } from '../../components/ui/select';
import { useState } from 'react';
import { Clock } from '@phosphor-icons/react';
import { parse, prod, time, type Doc, type Sheet } from '../../domain/model';
import { board, calendarDate, days, dot, settings } from '../../domain/schedule';
import { previewSceneTime } from '../../domain/projects';

export function readNewDay(data: FormData) {
  if (data.get('day') !== '-1') return;
  return {
    date: String(data.get('start') ?? ''),
    crew: parse(String(data.get('crew'))),
    prep: Number(data.get('prep')),
  };
}

export function SceneSchedule({
  p,
  scene,
  first,
  duration,
  set,
}: {
  p: Doc;
  scene?: Sheet;
  first: boolean;
  duration: number;
  set: string;
}) {
  const { main } = board(p);
  const calendar = days(p);
  const start = main.calendar.prodStart;
  const next = calendar.list.length + 1;
  const cfg = settings(p, next);
  const [choice, select] = useState(first && start && next === 1 ? -1 : 0);
  const [date, setDate] = useState('');
  const [crew, setCrew] = useState(time(cfg.crew));
  const [prep, setPrep] = useState(String(cfg.prep));
  const day = scene ? calendar.list.find((d) => d.ids.includes(scene.id))?.day || 0 : choice;
  const newDay = day === -1;
  let plan;
  let hint = '';
  if (!day) {
    hint = scene
      ? 'Jam mengikuti posisi adegan di Papan. Pilih Pindah untuk memasukkannya ke hari syuting.'
      : 'Pilih hari untuk melihat jam mulai dan selesai. Kamu juga bisa menjadwalkannya nanti di Papan.';
  } else if (newDay && !start && !date) hint = 'Isi tanggal pertama untuk melihat jam syuting.';
  else if (!duration) hint = 'Isi durasi 1 menit sampai 24 jam.';
  else if (newDay && (!crew || !prep)) hint = 'Lengkapi jam masuk kru dan menit persiapan.';
  else if (!set.trim() && day > 0)
    hint = 'Isi tempat dalam cerita agar waktu pindah set bisa dihitung.';
  else {
    try {
      plan = previewSceneTime(p, {
        id: scene?.id,
        day,
        minutes: duration,
        set,
        newDay: newDay ? { date, crew: parse(crew), prep: Number(prep) } : undefined,
      });
    } catch (error) {
      hint = (error as Error).message;
    }
  }
  return (
    <section className="hs-scene-schedule" aria-label="Jadwal syuting">
      {!scene && (
        <label>
          Hari syuting
          <Choice
            name="day"
            aria-label="Hari syuting"
            data-example="Hari baru untuk memulai jadwal"
            aria-description="Pilih hari yang sudah ada untuk menambah adegan di akhir hari itu. Hari baru mengikuti kalender kerja."
            value={day}
            onValueChange={(nextValue) => select(Number(nextValue))}
          >
            <option value="0">Belum terjadwal</option>
            {calendar.list.map((d) => (
              <option key={d.day} value={d.day}>
                Hari {d.day} · {calendarDate(d.date)}
              </option>
            ))}
            <option value="-1">Hari baru · Hari {next}</option>
          </Choice>
        </label>
      )}
      {newDay && (
        <>
          {!start && (
            <label>
              Tanggal syuting pertama
              <input
                type="date"
                name="start"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-description="Jadwal dimulai pada hari kerja pertama sejak tanggal ini."
                data-example="12 Januari 2027"
              />
            </label>
          )}
          <div className="hs-field-grid">
            <label>
              Jam masuk kru
              <input
                name="crew"
                type="time"
                required
                value={crew}
                onChange={(e) => setCrew(e.target.value)}
                aria-description="Kru mulai mempersiapkan syuting pada jam ini. Persiapan dihitung satu kali di awal hari."
                data-example="06.00"
              />
            </label>
            <label>
              Persiapan (menit)
              <input
                name="prep"
                type="number"
                required
                min={0}
                max={600}
                value={prep}
                onChange={(e) => setPrep(e.target.value)}
                aria-description="Isi waktu sebelum adegan pertama dimulai. Isi 0 jika kru langsung syuting."
                data-example="30 untuk setengah jam"
              />
            </label>
          </div>
        </>
      )}
      <div className="hs-scene-time" aria-live="polite">
        <Clock aria-hidden="true" />
        <div>
          <b>
            Jam syuting{' '}
            {plan ? '· Hari ' + plan.day + ' · ' + calendarDate(plan.date) : '· Otomatis'}
          </b>
          {plan && (
            <output>
              {dot(plan.start)}–{dot(plan.end)} {prod(p).zone || ''}
            </output>
          )}
          <small>
            {plan ? (
              <>
                {plan.previous
                  ? 'Adegan ' +
                    plan.previous.s.scenes +
                    ' selesai pukul ' +
                    dot(plan.previous.end) +
                    '.'
                  : 'Kru masuk pukul ' + dot(plan.cfg.crew) + '.'}
                {plan.before.map((b) => ' ' + b.label + ' ' + (b.end - b.start) + ' menit.')}
                {plan.gap > 0 && ' Termasuk jeda ' + plan.gap + ' menit saat syuting.'} Jam
                mengikuti urutan strip di Papan.
              </>
            ) : (
              hint
            )}
          </small>
        </div>
      </div>
    </section>
  );
}
