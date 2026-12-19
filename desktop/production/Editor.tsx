import { detach, element } from './projects';
import { useState } from 'react';
import {
  type Doc,
  type Part,
  name,
  prod,
  sheet,
  castIds,
  minutes,
  split,
  checklist,
  setUse,
  members,
  defaultUse,
  category,
  edit,
} from './model';
import { type Action } from './Documents';
export type EditorProps = { p: Doc; id: string; change: Action };
export function Split({ p, id, change }: EditorProps) {
  const s = sheet(p, id),
    cast = castIds(p, s);
  const distribute = (value: number, i: number) => Math.floor(value / 3) + (i < value % 3 ? 1 : 0);
  const [rows, set] = useState<Part[]>(
    ['', 'A', 'B'].map((suffix, i) => ({
      no: s.scenes + suffix,
      eighths: distribute(s.eigths, i),
      minutes: distribute(minutes(s), i),
      cast,
      set: s.set,
    })),
  );
  const patch = (i: number, x: Partial<Part>) =>
    set(rows.map((r, j) => (i === j ? { ...r, ...x } : r)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change(
          (q) => split(q, id, rows),
          'Tiga bagian dibuat. Tinjau kebutuhan dan acuan setiap bagian.',
        );
      }}
    >
      <p className="desc">
        Nomor pertama mempertahankan ID, acuan dan take. Kedua bagian baru perlu ditinjau. Kebutuhan
        produksi disalin untuk diperiksa.
      </p>
      {rows.map((r, i) => (
        <section className="meta" key={i}>
          <div className="grid3">
            <label>
              Nomor
              <input required value={r.no} onChange={(e) => patch(i, { no: e.target.value })} />
            </label>
            <label>
              Halaman dalam 1/8
              <input
                type="number"
                min={0}
                required
                value={r.eighths}
                onChange={(e) => patch(i, { eighths: +e.target.value })}
              />
            </label>
            <label>
              Menit
              <input
                type="number"
                min={1}
                max={1440}
                required
                value={r.minutes}
                onChange={(e) => patch(i, { minutes: +e.target.value })}
              />
            </label>
          </div>
          <label>
            Set
            <select value={r.set} onChange={(e) => patch(i, { set: e.target.value })}>
              {Object.values(p.contents.element)
                .filter((el) => category(p, el.id)?.code === 'set')
                .map((el) => (
                  <option key={el.id} value={el.id}>
                    {el.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="actions">
            {cast.map((k) => (
              <label className="inline" key={k}>
                <input
                  type="checkbox"
                  checked={r.cast.includes(k)}
                  onChange={(e) =>
                    patch(i, {
                      cast: e.target.checked ? [...r.cast, k] : r.cast.filter((x) => x !== k),
                    })
                  }
                />
                {name(p, k)}
              </label>
            ))}
          </div>
        </section>
      ))}
      <p className="desc">
        Selisih total {rows.reduce((n, r) => n + r.eighths, 0) - s.eigths}/8 halaman ·{' '}
        {rows.reduce((n, r) => n + r.minutes, 0) - minutes(s)} menit
      </p>
      <button className="solid next">Terapkan pemecahan</button>
    </form>
  );
}
export function Details({ p, id, change }: EditorProps) {
  const sh = sheet(p, id),
    d = prod(p).details[id];
  const options = Object.values(p.contents.element).filter(
    (el) => !category(p, el.id)?.code || category(p, el.id)?.code === 'castMember',
  );
  const [key, choose] = useState(
    members(sh).find((k) => d.uses[k].minutes) || members(sh)[0] || options[0]?.id,
  );
  const u = key ? d.uses[key] || defaultUse(p, key) : undefined;
  const cast = castIds(p, sh);
  return (
    <>
      <p className="desc">
        Scene {sh.scenes} · {name(p, sh.set)}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const field = (k: string) => String(data.get(k) || '').trim();
          change((q) => {
            const detail = prod(q).details[id];
            detail.private = field('private');
            detail.shared = field('shared');
            for (const [k, v] of data)
              if (k.startsWith('check.')) detail.checks[k.slice(6)] = String(v);
            if (key && !field('include') && sh.elements[key]) detach(q, sheet(q, id), key);
            if (key && field('include')) {
              const people = field('people')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
              if (people.length && new Set(people).size !== +field('qty'))
                throw Error('Jumlah ID figuran unik harus sama dengan jumlah orang.');
              setUse(q, id, key, {
                user: field('user'),
                department: field('department'),
                minutes: +field('minutes'),
                condition: field('condition'),
                daily: field('daily') === 'on',
                quantity: +field('qty'),
                people,
              });
            }
          }, 'Rincian scene diperbarui.');
        }}
      >
        <label>
          Elemen bersama
          <select value={key} onChange={(e) => choose(e.target.value)}>
            {options
              .sort((a, b) => Number(!!sh.elements[b.id]) - Number(!!sh.elements[a.id]))
              .map((el) => (
                <option key={el.id} value={el.id}>
                  {sh.elements[el.id] ? '• ' : '+ '}
                  {el.name}
                </option>
              ))}
          </select>
        </label>
        {key && u && (
          <section key={key}>
            <label className="inline">
              <input type="checkbox" name="include" defaultChecked={!!sh.elements[key]} />
              Gunakan rincian ini di {sh.scenes}
            </label>
            <label className="inline">
              <input type="checkbox" name="daily" defaultChecked={u.daily !== false} />
              Hitung dalam total harian
            </label>
            <p className="desc">
              Matikan jika orang atau barang yang sama sudah dihitung di adegan lain hari ini.
              Periksa lagi setelah pindah hari.
            </p>
            <div className="grid3">
              <label>
                Jumlah
                <input type="number" name="qty" min={1} required defaultValue={u.quantity} />
              </label>
              <label>
                Durasi (menit)
                <input
                  type="number"
                  min={0}
                  max={1440}
                  name="minutes"
                  required
                  defaultValue={u.minutes}
                />
              </label>
              <label>
                Pemakai
                <select name="user" defaultValue={u.user}>
                  <option value="">Bersama</option>
                  {cast.map((k) => (
                    <option key={k} value={k}>
                      {name(p, k)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid2">
              <label>
                Divisi
                <input name="department" required defaultValue={u.department} list="departments" />
              </label>
              <datalist id="departments">
                {checklist(p, sh)
                  .sort(
                    (a, b) =>
                      Number(b.status === 'Sudah diisi') - Number(a.status === 'Sudah diisi'),
                  )
                  .map((c) => (
                    <option key={c.label}>{c.label}</option>
                  ))}
              </datalist>
              <label>
                Kondisi
                <input name="condition" defaultValue={u.condition} />
              </label>
            </div>
            {u.department === 'Figuran' && (
              <label>
                ID figuran, pisahkan dengan koma
                <input name="people" defaultValue={u.people?.join(', ')} />
              </label>
            )}
          </section>
        )}
        <label>
          Instruksi lintas divisi
          <textarea
            defaultValue={d.shared}
            name="shared"
            placeholder="Misalnya, hindari warna hijau saat memakai green screen."
          />
        </label>
        <label>
          Pribadi · hanya di berkas kerja
          <textarea name="private" defaultValue={d.private} />
        </label>
        <details>
          <summary>Pemeriksaan per divisi</summary>
          {checklist(p, sh)
            .sort((a, b) => Number(b.status === 'Sudah diisi') - Number(a.status === 'Sudah diisi'))
            .map((c) => (
              <div key={c.label} className="line checkrow">
                <span>{c.label}</span>
                {c.status === 'Sudah diisi' ? (
                  <b>Ada kebutuhan</b>
                ) : (
                  <select aria-label={c.label} name={'check.' + c.label} defaultValue={c.status}>
                    <option>Belum diperiksa</option>
                    <option>Tidak diperlukan</option>
                  </select>
                )}
              </div>
            ))}
        </details>
        <button className="solid next">Terapkan pada scene ini</button>
      </form>
    </>
  );
}
export function SceneEdit({ p, id, change }: EditorProps) {
  const sh = sheet(p, id);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        change((q) => {
          edit(
            q,
            id,
            String(data.get('no')).trim(),
            String(data.get('synopsis')),
            String(data.get('comments')),
          );
          const row = sheet(q, id),
            min = Number(data.get('minutes'));
          row.eigths = Number(data.get('pages')) * 8 + Number(data.get('part'));
          row.estHours = Math.floor(min / 60);
          row.estMinutes = min % 60;
          for (const k of ['set', 'location', 'scriptDay', 'intExt', 'dayNight', 'unit'] as const) {
            const group = Object.entries(q.contents.category).find(([, c]) => c.code === k)?.[0];
            const label = String(data.get(k) || '').trim();
            if (group && label) row[k] = element(q, group, label);
          }
        }, 'Perubahan diterapkan pada draf.');
      }}
    >
      <p className="desc">
        {name(p, sh.sequence)} · {name(p, sh.set)}
      </p>
      <div className="grid3">
        <label>
          Nomor scene
          <input required name="no" defaultValue={sh.scenes} />
        </label>
        <label>
          Halaman utuh
          <input
            required
            type="number"
            name="pages"
            min={0}
            defaultValue={Math.floor(sh.eigths / 8)}
          />
        </label>
        <label>
          Pecahan halaman
          <select name="part" defaultValue={sh.eigths % 8}>
            {Array.from({ length: 8 }, (_, i) => (
              <option key={i} value={i}>
                {i}/8
              </option>
            ))}
          </select>
        </label>
        <label>
          Estimasi (menit)
          <input
            type="number"
            required
            name="minutes"
            min={1}
            max={1440}
            defaultValue={minutes(sh)}
          />
        </label>
      </div>
      <div className="grid2">
        {(
          [
            ['set', 'Tempat dalam cerita'],
            ['unit', 'Unit'],
            ['location', 'Lokasi syuting'],
            ['scriptDay', 'Hari cerita'],
            ['intExt', 'INT / EXT'],
            ['dayNight', 'Waktu cerita'],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input name={k} list={'options-' + k} defaultValue={name(p, sh[k])} />
            <datalist id={'options-' + k}>
              {Object.values(p.contents.element)
                .filter((x) => category(p, x.id).code === k)
                .map((x) => (
                  <option key={x.id} value={x.name} />
                ))}
            </datalist>
          </label>
        ))}
      </div>

      <label>
        Sinopsis
        <textarea name="synopsis" rows={3} defaultValue={sh.synopsis} />
      </label>
      <label>
        Catatan continuity
        <textarea name="comments" rows={3} defaultValue={sh.comments} />
      </label>
      <button className="solid">Terapkan</button>
    </form>
  );
}
