import { useState } from 'react';
import { type EditorProps } from './Editor';
import { prod, parse, time, members, name, sheet, sheets, takeMatch, type Doc, type Cue } from './model';
import { calls, settings, conflicts, dot, days, board, transport, slots } from './schedule';
import { inventory, evidence, observe, addCue } from './continuity';
import { type View, type Scene } from '../data';
export function DayForm({ p, day, change }: Omit<EditorProps, 'id'> & { day: number }) {
  const cfg = settings(p, day);
  const input = (label: string, k: 'prep' | 'rest' | 'move' | 'change') => (
    <label>
      {label}
      <input type="number" name={k} min={0} max={600} required defaultValue={cfg[k]} />
    </label>
  );
  const ids = [...new Set(slots(p, day).timed.flatMap((t) => members(t.s)))];
  const [id, pick] = useState(ids[0] || '');
  const range = prod(p).availability[day + '/' + id];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const minutes = (k: string) => parse(String(data.get(k)));
        change((q) => {
          const crew = minutes('crew');
          let pause = data.get('pause') ? minutes('pause') : -1;
          if (pause >= 0 && pause < crew) pause += 1440;
          prod(q).settings[day] = {
            crew,
            pause,
            prep: +String(data.get('prep')),
            move: +String(data.get('move')),
            rest: +String(data.get('rest')),
            change: +String(data.get('change')),
          };
          if (id) {
            if (data.get('start') && data.get('end')) {
              const start = minutes('start'),
                end = minutes('end');
              prod(q).availability[day + '/' + id] = { start, end: end < start ? end + 1440 : end };
            } else if (data.get('start') || data.get('end')) throw Error('Lengkapi kedua batas jam.');
            else delete prod(q).availability[day + '/' + id];
          }
          const note = String(data.get('daynote') || '').trim();
          q.contents.meta.days[day] = { ...q.contents.meta.days[day], crew_call: time(crew), note };
          prod(q).contacts = data.getAll('contact').map(String);
        }, 'Blok waktu dan ketersediaan dihitung ulang.');
      }}
    >
      <p className="desc">
        Hari {day} · Durasi dalam menit. Jam istirahat kosong memakai jeda otomatis sebelum batas enam
        jam.
      </p>
      <div className="grid3">
        <label>
          Kru masuk
          <input type="time" name="crew" required defaultValue={time(cfg.crew)} />
        </label>
        {input('Persiapan', 'prep')}
        {input('Pindah set', 'move')}
        {input('Pergantian', 'change')}
        <label>
          Mulai jeda
          <input type="time" name="pause" defaultValue={cfg.pause < 0 ? '' : time(cfg.pause)} />
        </label>
        {input('Lama jeda', 'rest')}
      </div>
      <label>
        Instruksi hari syuting
        <textarea name="daynote" defaultValue={p.contents.meta.days[day]?.note || ''} />
      </label>
      <h3>Ketersediaan pemain dan alat</h3>
      <label>
        Pilih elemen
        <select value={id} onChange={(e) => pick(e.target.value)}>
          {ids.map((k) => (
            <option key={k} value={k}>
              {name(p, k)}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2" key={id}>
        <label>
          Tersedia dari
          <input type="time" name="start" defaultValue={range ? time(range.start) : ''} />
        </label>
        <label>
          Sampai
          <input type="time" name="end" defaultValue={range ? time(range.end) : ''} />
        </label>
      </div>
      <details>
        <summary>Kontak yang boleh dicantumkan</summary>
        {p.contents.meta.contacts.map((c, i) => {
          const value = c.role + '|' + c.name;
          return (
            <label className="inline" key={i}>
              <input
                type="checkbox"
                name="contact"
                value={value}
                defaultChecked={prod(p).contacts.includes(value)}
              />
              {c.role} · {c.name}
            </label>
          );
        })}
      </details>
      <button className="solid next">Terapkan jam kerja</button>
    </form>
  );
}
export function CastForm({
  p,
  day,
  change,
  person,
}: Omit<EditorProps, 'id'> & { day: number; person: string }) {
  const c = calls(p, day).find((x) => x.id === person)!;
  const [lock, set] = useState(c.transport.locked === null ? '' : time(c.call));
  const [pickup, setPickup] = useState(time(c.pickup)),
    [journey, travel] = useState(c.transport.travel?.toString() ?? '');
  const start = lock ? parse(lock) : c.block - 60;
  const stale = pickup && parse(pickup) + Number(journey) > start;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change((q) => {
          prod(q).transport[day + '/' + person] = {
            locked: lock ? start : null,
            pickup: parse(pickup),
            travel: journey ? +journey : null,
          };
        }, 'Panggilan diperbarui. Periksa status transport.');
      }}
    >
      <h3>
        {c.name} · Hari {day}
      </h3>
      <p className="desc">
        Kebutuhan {c.prep} menit · Blocking {dot(c.block)} · Set {dot(c.on)}
      </p>
      <label>
        Mulai rias terkunci · kosong untuk otomatis
        <input
          aria-label="Mulai rias terkunci"
          type="time"
          value={lock}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {p.contents.meta.days[day]?.note?.includes('13.00') &&
        c.uses.some((x) => x.use.department === 'Makeup FX') && (
          <button type="button" className="outline" onClick={() => set('13:00')}>
            Gunakan 13.00 dari catatan hari
          </button>
        )}
      <div className="grid2">
        <label>
          Jemput
          <input required type="time" value={pickup} onChange={(e) => setPickup(e.target.value)} />
        </label>
        <label>
          Perjalanan (menit)
          <input
            type="number"
            min={0}
            max={900}
            placeholder="Belum diketahui"
            value={journey}
            onChange={(e) => travel(e.target.value)}
          />
        </label>
      </div>
      <div className="summary">
        <b>
          Rias {dot(start)} – {dot(start + c.prep)}
        </b>
        <p>
          {c.block >= start + c.prep
            ? 'Sisa ' + (c.block - start - c.prep) + ' menit'
            : 'Kurang ' + (start + c.prep - c.block) + ' menit'}
        </p>
        {stale && (
          <p className="alert">Jemput {pickup.replace(':', '.')} tidak berlaku. Atur lebih awal.</p>
        )}
        {!journey && <p>Durasi perjalanan belum dikonfirmasi.</p>}
      </div>
      <button className="solid next">Terapkan panggilan</button>
    </form>
  );
}
export function CueForm({ p, id, change }: EditorProps) {
  const [from, pick] = useState('');
  const sh = sheet(p, id);
  const available = prod(p).cues.filter((c) => c.scene !== id && sh.elements[c.subject]);
  const src = available.find((c) => c.id === from);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const val = (key: string) => String(data.get(key) || '').trim();
        change(
          (q) =>
            addCue(q, {
              id: crypto.randomUUID(),
              scene: id,
              from,
              subject: src?.subject || val('subject'),
              department: src?.department || val('department'),
              attribute: src?.attribute || val('attribute'),
              entry: val('entry'),
              exit: val('exit'),
              change: val('change'),
              shot: val('shot'),
            }),
          'Acuan ditambahkan.',
        );
      }}
    >
      <label>
        Acuan sebelumnya
        <select value={from} onChange={(e) => pick(e.target.value)}>
          <option value="">Mulai atribut baru</option>
          {available.map((c) => (
            <option key={c.id} value={c.id}>
              Sc. {sheet(p, c.scene).scenes} · {name(p, c.subject)} · {c.attribute}
            </option>
          ))}
        </select>
      </label>
      {!src && (
        <>
          <label>
            Subjek
            <select required name="subject">
              {members(sh).map((k) => (
                <option key={k} value={k}>
                  {name(p, k)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid2">
            <label>
              Divisi
              <input name="department" required />
            </label>
            <label>
              Atribut
              <input name="attribute" required />
            </label>
          </div>
        </>
      )}
      <label>
        Kondisi masuk
        <input key={from} name="entry" defaultValue={src?.exit} readOnly={!!src} />
      </label>
      <div className="grid2">
        <label>
          Perubahan
          <input name="change" />
        </label>
        <label>
          Mulai shot
          <input name="shot" />
        </label>
      </div>
      <label>
        Kondisi keluar
        <input name="exit" required />
      </label>
      <button className="solid">Simpan acuan</button>
    </form>
  );
}
export function ActualForm({ p, id, change, cue }: EditorProps & { cue: Cue }) {
  const takes = p.contents.takes.filter((t) => takeMatch(p, sheet(p, id), t));
  const [photo, attach] = useState(''),
    [err, fail] = useState(''),
    [file, pick] = useState('');
  const t = takes.find((t) => t.file_name === file);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const val = (k: string) => String(data.get(k) || '').trim();
        change(
          (q) =>
            observe(q, cue, {
              id: crypto.randomUUID(),
              scene: id,
              subject: cue.subject,
              attribute: cue.attribute,
              shot: val('shot'),
              take: val('take'),
              file,
              author: val('author'),
              note: val('note'),
              at: new Date().toISOString(),
              photo,
            }),
          'Pengamatan tersimpan di draf. Acuan tetap.',
        );
      }}
    >
      <h3>
        {name(p, cue.subject)} · {cue.attribute}
      </h3>
      <label>
        Berkas kamera
        <select value={file} onChange={(e) => pick(e.target.value)}>
          <option value="">Catat take manual</option>
          {takes.map((t) => (
            <option key={t.file_name} value={t.file_name}>
              Shot {t.shot} · Take {t.take} · {t.file_name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2" key={file}>
        <label>
          Shot
          <input required name="shot" defaultValue={t?.shot} readOnly={!!t} />
        </label>
        <label>
          Take
          <input required name="take" defaultValue={t?.take} readOnly={!!t} />
        </label>
      </div>
      <label>
        Pencatat
        <input required name="author" />
      </label>
      <label>
        Kondisi aktual
        <textarea required name="note" />
      </label>
      <label>
        Foto lokal (maksimal 2 MB)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            attach('');
            fail('');
            if (!f) return;
            if (f.size > 2000000) {
              fail('Ukuran foto melebihi 2 MB.');
              return;
            }
            const reader = new FileReader();
            fail('Membaca foto…');
            reader.onload = () => {
              attach(String(reader.result));
              fail('');
            };
            reader.onerror = () => fail('Foto tidak terbaca.');
            reader.readAsDataURL(f);
          }}
        />
      </label>
      {err && <p>{err}</p>}
      {photo && <img width="110" alt="Lampiran lokal" src={photo} />}
      <button className="solid" disabled={!!err}>
        Catat hasil take
      </button>
    </form>
  );
}
export type PanelProps = { v: View; s: Scene; go: (sh: Scene) => void; open: (key: string) => void };
export function Continuity({ v, s, go, open }: PanelProps) {
  const p = v.source,
    sh = sheet(p, s.id);
  const takes = p.contents.takes.filter((t) => takeMatch(p, sh, t));
  return (
    <section className="below">
      <div className="line">
        <h2>Acuan continuity</h2>
        <button
          className="outline"
          onClick={() => open(members(sh).length ? 'Buat acuan' : 'Element Manager')}
        >
          {members(sh).length ? '+ Atribut' : 'Tambahkan elemen dahulu'}
        </button>
      </div>
      <p className="copy">{s.comments || 'Belum ada catatan.'}</p>
      {prod(p)
        .cues.filter((c) => c.scene === s.id)
        .map((c) => {
          const { src, actual, temporary, all } = evidence(p, c);
          return (
            <section className="meta" key={c.id}>
              <div className="line">
                <h3>
                  {name(p, c.subject)} · {c.attribute}
                </h3>
                <small>{c.department}</small>
              </div>
              {src && (
                <button className="text" onClick={() => go(v.scenes.find((x) => x.id === src.scene)!)}>
                  Dari {name(p, sheet(p, src.scene).sequence)} / {sheet(p, src.scene).scenes}
                  {temporary ? ' · Acuan sementara' : ''}
                </button>
              )}
              <div className="grid3 summary">
                {[
                  ['Masuk', c.entry],
                  ['Berubah', c.change],
                  ['Keluar', c.exit],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <p>{v || '—'}</p>
                  </div>
                ))}
              </div>
              <div className="line">
                <b>
                  {actual
                    ? 'Aktual · ' + actual.note
                    : 'Belum direkam' + (c.shot ? ' · Shot ' + c.shot : '')}
                </b>
                <button className="outline" onClick={() => open('Aktual|' + c.id)}>
                  Catat take
                </button>
              </div>
              {all.map((o) => (
                <div className="note" key={o.id}>
                  <small>
                    {o.author} · {new Date(o.at).toLocaleString('id-ID')} · Shot {o.shot} / Take {o.take}
                  </small>
                  <p>{o.note}</p>
                  {o.photo && <img src={o.photo} alt={o.attribute} width="180" />}
                </div>
              ))}
            </section>
          );
        })}
      <h3 className="meta">Log kamera · {takes.length} take</h3>
      {takes.map((t) => (
        <div key={t.file_name} className="row">
          <span>
            Shot {t.shot} / Take {t.take}
          </span>
          <b>{t.file_name}</b>
          {t.good}
        </div>
      ))}
      <h3 className="meta">Tautan elemen</h3>
      {v.scenes
        .filter((t) => t.id !== s.id)
        .map((other) => {
          const shared = members(sheet(p, other.id)).filter(
            (k) => sh.elements[k] && !castIdsForLink(p, k),
          );
          return shared.length ? (
            <button className="linkrow" key={other.id} onClick={() => go(other)}>
              {other.ep} / {other.no}
              <span>{shared.map((k) => name(p, k)).join(', ')}</span>
            </button>
          ) : null;
        })}
    </section>
  );
}
function castIdsForLink(p: Doc, id: string) {
  return p.contents.category[p.contents.element[id].category_id]?.code === 'castMember';
}
export function Department({ v, s, go }: PanelProps) {
  const p = v.source,
    [scope, set] = useState(s.slot?.day || 0),
    [unit, pick] = useState(''),
    [dept, choose] = useState('');
  const groups = inventory(p, scope, unit, dept);
  const common = sheets(p).filter(
    (sh) =>
      prod(p).details[sh.id].shared &&
      (!unit || unit === sh.unit) &&
      (!scope || days(p).list[scope - 1].ids.includes(sh.id)),
  );
  return (
    <section className="below">
      <div className="line">
        <h2>Daftar kebutuhan</h2>
        <small>{groups.length} elemen</small>
      </div>
      <div className="grid3">
        <label>
          Cakupan
          <select value={scope} onChange={(e) => set(+e.target.value)}>
            <option value={0}>Seluruh proyek</option>
            {days(p).list.map((d) => (
              <option key={d.day} value={d.day}>
                Hari {d.day}
              </option>
            ))}
          </select>
        </label>
        <label>
          Unit
          <select value={unit} onChange={(e) => pick(e.target.value)}>
            <option value="">Semua unit</option>
            {[...new Set(sheets(p).map((x) => x.unit))].map((id) => (
              <option key={id} value={id}>
                {name(p, id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Divisi
          <select value={dept} onChange={(e) => choose(e.target.value)}>
            <option value="">Semua divisi</option>
            {[...new Set(inventory(p).map((g) => g.department))].sort().map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      {common.map((sh) => (
        <div className="summary" key={sh.id}>
          Sc. {sh.scenes} · {prod(p).details[sh.id].shared}
        </div>
      ))}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Divisi</th>
              <th>Elemen</th>
              <th>Dipakai</th>
              <th>Bersamaan</th>
              <th>Scene</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id + g.department}>
                <td>{g.department}</td>
                <td>
                  {name(p, g.id)}
                  {g.department === 'Figuran' && (
                    <p>
                      <small>
                        {g.unique ?? 'Belum diketahui'} unik · {g.personDays ?? 'Belum diketahui'}{' '}
                        hari-orang
                      </small>
                    </p>
                  )}
                </td>
                <td>{g.rows.length}×</td>
                <td>{g.peak || 'Belum terjadwal'}</td>
                <td>
                  {g.rows.map((r) => (
                    <button
                      key={r.sid}
                      className="text"
                      onClick={() => go(v.scenes.find((x) => x.id === r.sid)!)}
                    >
                      {sheet(p, r.sid).scenes}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!groups.length && <p>Tidak ada pemakaian untuk filter ini.</p>}
    </section>
  );
}
export function CallSheet({ v, s, open, go }: PanelProps) {
  const p = v.source,
    day = s.slot?.day,
    [unit, pick] = useState('');
  if (!day) return <p className="copy">Scene ini belum mendapat hari syuting.</p>;
  const plan = slots(p, day),
    people = calls(p, day, unit);
  return (
    <section className="below">
      <div className="line">
        <h2>
          Hari {day} · {plan.date}
        </h2>
        <button className="outline" onClick={() => open('Jam kerja')}>
          Jam kerja & kontak
        </button>
      </div>
      <div className="line">
        <p className="desc">
          Kru {dot(plan.cfg.crew)} · Wrap {dot(plan.wrap)} · Draf {prod(p).revision}
        </p>
        <select value={unit} aria-label="Pilih unit" onChange={(e) => pick(e.target.value)}>
          <option value="">Semua unit</option>
          {[...new Set(plan.timed.map((x) => x.s.unit))].map((id) => (
            <option key={id} value={id}>
              {name(p, id)}
            </option>
          ))}
        </select>
      </div>
      {conflicts(p, day, unit).map((x, i) => (
        <button className="text" key={i} onClick={() => go(v.scenes.find((sh) => sh.id === x.scene)!)}>
          Sc. {sheet(p, x.scene).scenes} · {x.who} · {x.note}
        </button>
      ))}
      <p className="desc">{p.contents.meta.days[day]?.note}</p>
      <button className="text" onClick={() => open('Lembar set')}>
        Lihat lembar kru
      </button>
      <h3 className="meta">Panggilan pemain</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {['Karakter', 'Jemput', 'Tiba', 'Rias', 'Selesai', 'Blocking', 'Set', ''].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((c) => (
              <tr key={c.id}>
                <td>
                  <b>{c.name}</b>
                  <p>
                    <small>{c.actor}</small>
                  </p>
                </td>
                <td>{c.invalid ? 'Cek ulang' : dot(c.pickup)}</td>
                <td>{c.invalid ? 'Cek ulang' : dot(c.arrival)}</td>
                <td>
                  {dot(c.call)}
                  {c.transport.locked !== null && (
                    <p>
                      <small>Terkunci</small>
                    </p>
                  )}
                </td>
                <td>{dot(c.end)}</td>
                <td>{dot(c.block)}</td>
                <td>{dot(c.on)}</td>
                <td>
                  <button className="text" onClick={() => open('Panggilan|' + c.id)}>
                    {c.late ? 'Kurang ' + c.late + ' menit' : c.invalid ? 'Cek jemput' : 'Atur jam'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="meta">Urutan kerja</h3>
      {plan.blocks
        .filter((b) => !unit || !b.id || sheet(p, b.id).unit === unit)
        .map((b, i) => (
          <div className="row" key={i}>
            <span>
              {dot(b.start)} – {dot(b.end)}
            </span>
            {b.id ? (
              <button className="text" onClick={() => go(v.scenes.find((x) => x.id === b.id)!)}>
                {b.label} · {name(p, sheet(p, b.id).set)}
              </button>
            ) : (
              <b>{b.label}</b>
            )}
          </div>
        ))}
      <p className="desc">Ketersediaan yang belum dicatat tetap perlu konfirmasi.</p>
    </section>
  );
}
