import { useState } from 'react';
import { type Trial, score } from './pilot';
import { read, remember } from '../data';
export function Pilot() {
  const [rows, set] = useState<Trial[]>(() => JSON.parse(read('pilot') || '[]'));
  const [start, time] = useState(0),
    [duration, finish] = useState(0);
  const result = score(rows);
  const pct = (n: number | null) => (n === null ? 'Belum diukur' : (100 * n).toFixed(1) + '%');
  return (
    <>
      <p className="desc">
        Sesi pengamatan lokal. Gunakan kode peserta anonim. Jalankan tugas sepadan di tiap alat. Catatan
        ini terpisah dari proyek.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const val = (k: string) => String(data.get(k) || '').trim();
          const next = [
            ...rows,
            {
              participant: val('person'),
              role: val('role'),
              task: val('task'),
              tool: val('tool'),
              seconds: +val('seconds'),
              errors: +val('errors'),
              files: +val('files'),
              help: +val('help'),
              complete: !!val('complete'),
              critical: !!val('critical'),
              notes: val('notes'),
            },
          ];
          set(next);
          remember('pilot', JSON.stringify(next));
          finish(0);
          time(0);
          e.currentTarget.reset();
        }}
      >
        <div className="grid3">
          <label>
            Kode peserta
            <input name="person" required placeholder="A01" />
          </label>
          <label>
            Peran
            <select name="role">
              <option>Astrada</option>
              <option>Wardrobe</option>
              <option>Makeup</option>
            </select>
          </label>
          <label>
            Alat
            <select name="tool">
              <option>Alat lama</option>
              <option>HongScript</option>
              <option>Tanya</option>
            </select>
          </label>
        </div>
        <label>
          Tugas
          <select name="task">
            {[
              'Orientasi',
              'Breakdown',
              'Jadwal',
              'Cari acuan',
              'Revisi dan pulihkan',
              'Cari sumber',
              'Usulan tanggal',
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div className="actions">
          <button
            type="button"
            className="outline"
            onClick={() => {
              if (start) {
                finish(duration + Math.ceil((Date.now() - start) / 1000));
                time(0);
              } else time(Date.now());
            }}
          >
            {start ? 'Jeda' : 'Mulai hitung'}
          </button>
          <label className="inline">
            Detik aktif
            <input
              name="seconds"
              type="number"
              min={1}
              required
              value={duration}
              onChange={(e) => finish(+e.target.value)}
            />
          </label>
        </div>
        <div className="grid3">
          {[
            ['errors', 'Salah'],
            ['help', 'Bantuan'],
            ['files', 'Berkas dibuka'],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input name={key} type="number" required min={0} defaultValue={0} />
            </label>
          ))}
        </div>
        <label className="inline">
          <input name="complete" type="checkbox" />
          Selesai
        </label>{' '}
        <label className="inline">
          <input name="critical" type="checkbox" />
          Kesalahan kritis
        </label>
        <label>
          Hambatan dan koreksi
          <input name="notes" />
        </label>
        <button className="solid" disabled={!!start}>
          Catat hasil
        </button>
      </form>
      <section className="meta">
        <h3>
          {result.participants} peserta · {rows.length} percobaan
        </h3>
        <p>
          Mandiri {result.independent} · Kritis {result.critical}
        </p>
        <p>
          Median penghematan dibanding alat lama {pct(result.old)} (target 30%). Dengan Tanya{' '}
          {pct(result.assistant)} (target 25%).
        </p>
        <p className="desc">
          {result.critical
            ? 'Tahan peralihan. Periksa kesalahan kritis.'
            : 'Tinjauan dan persetujuan PH masih diperlukan.'}
        </p>
        {rows.map((r, i) => (
          <div className="checkrow" key={i}>
            {r.participant} · {r.task} · {r.tool} · {r.seconds} dtk ·{' '}
            {r.complete ? 'Selesai' : 'Belum selesai'}
          </div>
        ))}
        {rows.length > 0 && (
          <button
            className="outline next"
            onClick={() => navigator.clipboard.writeText(JSON.stringify({ rows, result }, null, 2))}
          >
            Salin rekap anonim
          </button>
        )}
      </section>
    </>
  );
}
