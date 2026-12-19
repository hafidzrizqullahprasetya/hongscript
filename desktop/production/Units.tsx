import { useState } from 'react';
import { book, collisions, link, links } from './units';
import { name, members, sheet, prod, episode, parse } from './model';
import { dot, days } from './schedule';
import type { EditorProps } from './Editor';
export function Units({ p, id, change }: EditorProps) {
  const s = sheet(p, id),
    list = prod(p).bookings ?? [],
    day = days(p).list.find((d) => d.ids.includes(id));
  const [unit, filter] = useState('');
  return (
    <>
      <p className="desc">
        {name(p, s.sequence)} / {s.scenes} · Reservasi di luar urutan strip
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            field = (k: string) => String(f.get(k)).trim();
          const start = parse(field('start')),
            end = parse(field('end'));
          change(
            (q) =>
              book(q, {
                scene: id,
                id: crypto.randomUUID(),
                element: field('element'),
                date: field('date'),
                unit: field('unit'),
                start,
                end: end < start ? end + 1440 : end,
              }),
            'Reservasi ditambahkan. Periksa bentrok di kedua unit.',
          );
        }}
      >
        <div className="grid2">
          <label>
            Pemain atau alat
            <select name="element" required>
              {members(s).map((k) => (
                <option key={k} value={k}>
                  {name(p, k)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Unit
            <input name="unit" required defaultValue={name(p, s.unit)} />
          </label>
        </div>
        <div className="grid3">
          <label>
            Tanggal
            <input name="date" required type="date" defaultValue={day?.date} />
          </label>
          <label>
            Mulai
            <input name="start" required type="time" />
          </label>
          <label>
            Selesai
            <input name="end" type="time" required />
          </label>
        </div>
        <button className="solid">Tambah reservasi</button>
      </form>
      <div className="line meta">
        <h3>Reservasi proyek</h3>
        <select value={unit} onChange={(e) => filter(e.target.value)} aria-label="Filter unit">
          <option value="">Semua unit</option>
          {[...new Set(list.map((b) => b.unit))].map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>
      {collisions(list, unit).map(({ a, b }) => (
        <p role="alert" key={a.id + b.id}>
          {name(p, a.element)} · Bentrok {a.unit} (adegan {sheet(p, a.scene).scenes}) dan {b.unit}{' '}
          (adegan {sheet(p, b.scene).scenes}) · {a.date}
        </p>
      ))}
      {list
        .filter((x) => !unit || x.unit === unit)
        .map((b) => (
          <div className="line checkrow" key={b.id}>
            <span>
              {b.unit} · Sc. {sheet(p, b.scene).scenes} · {name(p, b.element)} · {b.date} ·{' '}
              {dot(b.start)}–{dot(b.end)}
            </span>
            <button
              onClick={() => change((q) => (prod(q).bookings = list.filter((t) => t.id !== b.id)))}
            >
              Lepas
            </button>
          </div>
        ))}
      <details className="meta">
        <summary>Tautkan take HongFilms Log</summary>
        <p className="desc">
          Salinan pemilik · Masukkan ID dari data Log yang diizinkan. CSV kamera tanpa ID belum
          dapat ditautkan otomatis.
        </p>
        {links(p, id, true).map((l) => (
          <p key={l.takeId}>
            {l.takeId} · Take {l.takeNo} · {l.status}
          </p>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              field = (k: string) => String(f.get(k)).trim();
            change(
              (q) =>
                link(
                  q,
                  id,
                  {
                    episode: episode(q, s),
                    projectId: field('project'),
                    sceneId: field('scene'),
                    shotId: field('shot'),
                    takeId: field('take'),
                    takeNo: +field('n'),
                    status: field('status'),
                  },
                  true,
                ),
              'Tautan kamera disimpan.',
            );
          }}
        >
          <div className="grid2">
            {['project', 'scene', 'shot', 'take'].map((k) => (
              <label key={k}>
                ID {k}
                <input required name={k} />
              </label>
            ))}
            <label>
              Nomor take
              <input required name="n" type="number" min={1} />
            </label>
            <label>
              Status
              <select name="status">
                <option>PRINT</option>
                <option>HOLD</option>
                <option>NG</option>
              </select>
            </label>
          </div>
          <button className="outline">Tautkan take</button>
        </form>
      </details>
    </>
  );
}
