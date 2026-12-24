import { Choice } from '../../components/ui/select';
import { useState } from 'react';
import { type EditorProps } from '../breakdown/Editor';
import {
  prod,
  parse,
  time,
  members,
  name,
  sheet,
  sheets,
  takeMatch,
  type Doc,
  type Cue,
} from '../../domain/model';
import {
  makeupPlan,
  makeupSuggestion,
  dayIssues,
  calendarDate,
  datedTime,
  calls,
  settings,
  dot,
  days,
  slots,
} from '../../domain/schedule';
import { inventory, evidence, observe, addCue } from '../../domain/continuity';
import { duration, type View, type Scene } from '../../lib/data';
export function DayForm({ p, day, change }: Omit<EditorProps, 'id'> & { day: number }) {
  const cfg = settings(p, day);
  const teams = [
    ...new Set(
      slots(p, day).timed.flatMap(({ s }) =>
        members(s).map((id) => prod(p).details[s.id].uses[id].department),
      ),
    ),
  ];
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
          const pr = prod(q);
          pr.zone = data.get('zone') as 'WIB' | 'WITA' | 'WIT';
          (pr.meeting ??= {})[day] = String(data.get('meeting') || '').trim();
          teams.forEach((team, i) => {
            const key = day + '/' + team;
            const map = (pr.divisionCalls ??= {});
            if (data.get('team' + i))
              map[key] = minutes('team' + i) + Number(data.get('offset' + i)) * 1440;
            else delete map[key];
          });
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
            } else if (data.get('start') || data.get('end'))
              throw Error('Lengkapi kedua batas jam.');
            else delete prod(q).availability[day + '/' + id];
          }
          const note = String(data.get('daynote') || '').trim();
          q.contents.meta.days[day] = { ...q.contents.meta.days[day], crew_call: time(crew), note };
          prod(q).contacts = data.getAll('contact').map(String);
        }, 'Blok waktu dan ketersediaan dihitung ulang.');
      }}
    >
      <p className="desc">
        Hari {day} · Durasi dalam menit. Jam istirahat kosong memakai jeda otomatis sebelum batas
        enam jam.
      </p>
      <div className="grid3">
        <label>
          Kru masuk
          <input type="time" name="crew" required defaultValue={time(cfg.crew)} />
        </label>
        <label>
          Zona produksi
          <Choice data-example="WIB" aria-description="Pilih zona waktu produksi." name="zone" required defaultValue={prod(p).zone || ''}>
            <option value="">Konfirmasi zona</option>
            <option>WIB</option>
            <option>WITA</option>
            <option>WIT</option>
          </Choice>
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
        Titik kumpul kru dan akses masuk
        <input
          name="meeting"
          defaultValue={prod(p).meeting?.[day] || ''}
          placeholder="Belum dikonfirmasi"
        />
      </label>
      <details>
        <summary>Jam hadir tiap divisi</summary>
        <p>Isi hanya jam yang disepakati produksi. Kosong berarti belum dikonfirmasi.</p>
        {teams.map((team, i) => {
          const at = prod(p).divisionCalls?.[day + '/' + team];
          return (
            <div key={team} className="grid2">
              <label>
                {team}
                <input type="time" name={'team' + i} defaultValue={at == null ? '' : time(at)} />
              </label>
              <label>
                Hari kalender
                <Choice data-example="Hari syuting" aria-description="Pilih hari kalender untuk panggilan divisi." name={'offset' + i} defaultValue={Math.floor((at ?? 0) / 1440)}>
                  <option value="-1">Sehari sebelumnya</option>
                  <option value="0">Hari syuting</option>
                  <option value="1">Besoknya</option>
                </Choice>
              </label>
            </div>
          );
        })}
      </details>
      <label>
        Instruksi hari syuting
        <textarea name="daynote" defaultValue={p.contents.meta.days[day]?.note || ''} />
      </label>
      <h3>Ketersediaan pemain dan alat</h3>
      <label>
        Pilih elemen
        <Choice data-example="Nara" aria-description="Pilih pemain atau alat untuk memeriksa ketersediaan." value={id} onValueChange={pick}>
          {ids.map((k) => (
            <option key={k} value={k}>
              {name(p, k)}
            </option>
          ))}
        </Choice>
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
            <label className="hs-check" key={i}>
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
function TimeInput({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  required?: boolean;
}) {
  const offset = Math.floor((value ?? 0) / 1440);
  return (
    <div className="grid2">
      <label>
        {label}
        <input
          aria-label={label}
          type="time"
          required={required}
          value={value === null ? '' : time(value)}
          onChange={(e) => onChange(e.target.value ? parse(e.target.value) + offset * 1440 : null)}
        />
      </label>
      <label>
        Hari kalender
        <Choice
          data-example="Hari syuting"
          aria-description="Pilih tanggal relatif terhadap hari syuting."
          aria-label={'Hari kalender · ' + label}
          value={offset}
          disabled={value == null}
          onValueChange={(nextValue) => onChange(value! + (+nextValue - offset) * 1440)}
        >
          {[...new Set([-1, 0, 1, offset])].map((n) => (
            <option key={n} value={n}>
              {n === 0 ? 'Hari syuting' : n > 0 ? '+' + n + ' hari' : n + ' hari'}
            </option>
          ))}
        </Choice>
      </label>
    </div>
  );
}
export function CastForm({
  p,
  day,
  change,
  person,
  cancel,
}: Omit<EditorProps, 'id'> & { day: number; person: string; cancel: () => void }) {
  const c = calls(p, day).find((x) => x.id === person)!;
  const [draft, set] = useState(c.transport);
  const [self, arrive] = useState(c.independent);
  const { crew } = settings(p, day);
  const plan = makeupPlan(c.block, c.prep, draft);
  const suggestion = makeupSuggestion(p, day, person);
  const early =
    plan.call < crew &&
    c.uses.some((x) => x.sid === c.scenes[0] && x.use.department === 'Makeup FX');
  const date = days(p).list[day - 1].date;
  const show = (n: number) => datedTime(date, n);
  function patch(values: Partial<typeof draft>) {
    set({ ...draft, ...values, earlyReady: false });
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change((q) => {
          prod(q).transport[day + '/' + person] = {
            ...draft,
            earlyReady: early && !!draft.earlyReady,
          };
        }, 'Panggilan diperbarui di draf.');
      }}
    >
      <h3>
        {c.name} · Hari {day} · {prod(p).zone || 'Zona belum dikonfirmasi'}
      </h3>
      <p>
        Jadwal aktif · Rias {show(c.call)}–{show(c.end)} ({c.prep} menit). Blocking {show(c.block)}{' '}
        · Set {show(c.on)}.
      </p>
      <p>Batas mulai rias {show(c.latestStart)} tanpa jeda tambahan.</p>
      <TimeInput
        label="Mulai rias terkunci"
        value={draft.locked}
        onChange={(locked) => patch({ locked })}
      />
      <small>Kosong untuk otomatis, 60 menit sebelum blocking.</small>
      {suggestion && (
        <div className="actions">
          <button
            type="button"
            className="outline"
            onClick={() => patch({ locked: suggestion.minutes })}
          >
            Coba mulai {dot(suggestion.minutes)}
          </button>
          <small>Usulan dari catatan hari{suggestion.basecamp ? ' · basecamp' : ''}</small>
        </div>
      )}
      <div className="summary" aria-live="polite">
        <b>
          Simulasi · Rias {show(plan.call)}–{show(plan.end)}
        </b>
        <p className={plan.late ? 'alert' : ''}>
          {plan.late
            ? 'Kurang ' + duration(plan.late)
            : plan.margin
              ? 'Tersedia ' + duration(plan.margin) + ' sebelum blocking'
              : 'Pas tanpa jeda'}
        </p>
        {plan.invalid && !self && (
          <p className="alert">
            Jemput {show(plan.pickup)} terlalu lambat. Ubah jam jemput atau konfirmasi datang
            sendiri.
          </p>
        )}
        {self && draft.selfArrival != null && plan.invalid && (
          <p className="alert">Waktu tiba dan persiapan melewati jam mulai rias.</p>
        )}
      </div>
      <label className="hs-check">
        <input
          type="checkbox"
          checked={self}
          onChange={(e) => {
            arrive(e.target.checked);
            patch({ selfArrival: null });
          }}
        />
        Datang sendiri
      </label>
      {self ? (
        <TimeInput
          label="Jam tiba"
          value={draft.selfArrival ?? null}
          required
          onChange={(selfArrival) => patch({ selfArrival })}
        />
      ) : (
        <>
          <TimeInput
            label="Jemput"
            value={draft.pickup ?? c.block - 90}
            onChange={(pickup) => patch({ pickup })}
          />
          <small>
            {draft.pickup == null ? 'Otomatis · 90 menit sebelum blocking' : 'Terkunci'} ·{' '}
            <button type="button" onClick={() => patch({ pickup: null })}>
              Gunakan otomatis
            </button>
          </small>
        </>
      )}
      <div className="grid2">
        {!self && (
          <label>
            Perjalanan (menit)
            <input
              type="number"
              min={0}
              max={900}
              placeholder="Belum diketahui"
              value={draft.travel ?? ''}
              onChange={(e) => patch({ travel: e.target.value ? +e.target.value : null })}
            />
          </label>
        )}
        <label>
          Persiapan sebelum rias (menit)
          <input
            type="number"
            min={0}
            max={720}
            placeholder="Belum diketahui"
            value={draft.buffer ?? ''}
            onChange={(e) => patch({ buffer: e.target.value ? +e.target.value : null })}
          />
        </label>
      </div>
      {!self &&
        (plan.latestPickup === null ? (
          <p>
            Belum bisa menghitung jam jemput. Isi{' '}
            {draft.travel == null ? 'lama perjalanan' : 'persiapan sebelum rias'}.
          </p>
        ) : (
          <div className="actions">
            <button
              type="button"
              className="outline"
              onClick={() => patch({ pickup: plan.latestPickup })}
            >
              Gunakan batas jemput {show(plan.latestPickup)}
            </button>
            <b>Tiba {show(plan.latestPickup + draft.travel!)}</b>
          </div>
        ))}
      {draft.selfArrival != null && draft.buffer == null && (
        <p>Konfirmasi lama persiapan sebelum rias.</p>
      )}
      {early && (
        <label className="hs-check">
          <input
            type="checkbox"
            checked={!!draft.earlyReady}
            onChange={(e) => set({ ...draft, earlyReady: e.target.checked })}
          />
          Pemain, Makeup FX dan akses basecamp sudah siap sebelum jam kru {dot(crew)}. Jam hadir
          divisi diatur terpisah di Jam kerja.
        </label>
      )}
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            set(c.transport);
            arrive(c.independent);
          }}
        >
          Kembali ke jadwal awal
        </button>
        <button type="button" onClick={cancel}>
          Batal
        </button>
        <button className="solid">Simpan ke draf</button>
      </div>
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
        <Choice data-example="Mulai atribut baru" aria-description="Pilih acuan kontinuitas sebelumnya." value={from} onValueChange={pick}>
          <option value="">Mulai atribut baru</option>
          {available.map((c) => (
            <option key={c.id} value={c.id}>
              Sc. {sheet(p, c.scene).scenes} · {name(p, c.subject)} · {c.attribute}
            </option>
          ))}
        </Choice>
      </label>
      {!src && (
        <>
          <label>
            Subjek
            <Choice data-example="Kostum" aria-description="Pilih subjek untuk acuan baru." required name="subject">
              {members(sh).map((k) => (
                <option key={k} value={k}>
                  {name(p, k)}
                </option>
              ))}
            </Choice>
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
        <Choice data-example="Shot 2" aria-description="Pilih berkas atau catat pengambilan secara manual." value={file} onValueChange={pick}>
          <option value="">Catat take manual</option>
          {takes.map((t) => (
            <option key={t.file_name} value={t.file_name}>
              Shot {t.shot} · Take {t.take} · {t.file_name}
            </option>
          ))}
        </Choice>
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
export type PanelProps = {
  v: View;
  s: Scene;
  go: (sh: Scene) => void;
  open: (key: string) => void;
};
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
                <button
                  className="text"
                  onClick={() => go(v.scenes.find((x) => x.id === src.scene)!)}
                >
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
                    {o.author} · {new Date(o.at).toLocaleString('id-ID')} · Shot {o.shot} / Take{' '}
                    {o.take}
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
          <Choice data-example="Seluruh proyek" aria-description="Pilih cakupan daftar kebutuhan." value={scope} onValueChange={(nextValue) => set(+nextValue)}>
            <option value={0}>Seluruh proyek</option>
            {days(p).list.map((d) => (
              <option key={d.day} value={d.day}>
                Hari {d.day}
              </option>
            ))}
          </Choice>
        </label>
        <label>
          Unit
          <Choice data-example="Semua unit" aria-description="Batasi kebutuhan menurut unit." value={unit} onValueChange={pick}>
            <option value="">Semua unit</option>
            {[...new Set(sheets(p).map((x) => x.unit))].map((id) => (
              <option key={id} value={id}>
                {name(p, id)}
              </option>
            ))}
          </Choice>
        </label>
        <label>
          Divisi
          <Choice data-example="Semua divisi" aria-description="Batasi kebutuhan menurut divisi." value={dept} onValueChange={choose}>
            <option value="">Semua divisi</option>
            {[...new Set(inventory(p).map((g) => g.department))].sort().map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Choice>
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
export function CallSheet({
  v,
  s,
  open,
  go,
  publishDay,
}: PanelProps & { publishDay: (day: number) => void }) {
  const p = v.source,
    day = s.slot?.day,
    [unit, pick] = useState('');
  if (!day)
    return (
      <div className="summary">
        Adegan ini belum terjadwal.{' '}
        <button className="outline" onClick={() => open('Stripboard')}>
          Buka Papan jadwal
        </button>
      </div>
    );
  const plan = slots(p, day),
    people = calls(p, day).filter(
      (c) => !unit || c.scenes.some((id) => sheet(p, id).unit === unit),
    );
  const issues = dayIssues(p, day);
  const rows = plan.timed.filter((x) => !unit || x.s.unit === unit);
  const locations = new Set(rows.map((x) => x.s.location).filter(Boolean));
  const unknown = people.filter(
    (c) => !c.independent && (c.transport.travel == null || c.transport.buffer == null),
  );
  return (
    <section className="day-review">
      <div className="line">
        <small>
          Ringkasan hari · Draf {prod(p).revision} · {prod(p).zone || 'Zona belum dikonfirmasi'}
        </small>
        <button className="text" onClick={() => open('Jam kerja')}>
          Jam kerja & kontak
        </button>
      </div>
      <h1>
        Hari {day} · {calendarDate(plan.date)}
      </h1>
      <div className="line">
        <p>
          {rows.length} adegan ·{' '}
          {locations.size ? locations.size + ' lokasi syuting' : 'Lokasi belum diisi'}
        </p>
        <Choice data-example="Semua unit" aria-description="Pilih unit untuk melihat jadwal hari ini." value={unit} aria-label="Pilih unit" onValueChange={pick}>
          <option value="">Semua unit</option>
          {[...new Set(plan.timed.map((x) => x.s.unit))].filter(Boolean).map((id) => (
            <option key={id} value={id}>
              {name(p, id)}
            </option>
          ))}
        </Choice>
      </div>
      <div className="shift-times">
        <div>
          <small>Kru umum</small>
          <b>{dot(plan.cfg.crew)}</b>
        </div>
        <div>
          <small>Perkiraan selesai hari produksi</small>
          <b>{datedTime(plan.date, plan.wrap)}</b>
        </div>
      </div>
      {issues.length > 0 && (
        <div className="issues">
          <h3>Perlu dibereskan sebelum menetapkan · Semua unit</h3>
          {issues.map((issue) => {
            const c = v.calls.find((x) => x.day === day)?.cast.find((x) => x.id === issue.person);
            const target = c ? 'Panggilan|' + c.id : issue.target;
            return (
              <div key={issue.key}>
                <p>
                  {c && issue.late
                    ? c.name +
                      ' · Rias selesai ' +
                      dot(c.end) +
                      ', terlambat ' +
                      duration(issue.late) +
                      ' untuk blocking ' +
                      dot(c.block) +
                      '.'
                    : issue.text}
                </p>
                <button className="text" onClick={() => open(target)}>
                  {c ? 'Periksa jam rias dan jemput' : 'Periksa kendala'}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {unknown.length > 0 && (
        <details>
          <summary>Perlu konfirmasi · perjalanan dan persiapan {unknown.length} pemain</summary>
          {unknown.map((c) => (
            <button key={c.id} className="text" onClick={() => open('Panggilan|' + c.id)}>
              {c.name}
            </button>
          ))}
        </details>
      )}
      <div className="actions">
        <button className="outline" onClick={() => open('Stripboard')}>
          Papan jadwal
        </button>
        <button disabled={!!issues.length} className="outline" onClick={() => publishDay(day)}>
          Tetapkan revisi {prod(p).revision} · Semua unit
        </button>
        <button className="solid" onClick={() => open('Lembar set')}>
          Lihat lembar kru
        </button>
      </div>
      <p className="desc">{p.contents.meta.days[day]?.note}</p>
      <h3 className="meta">Panggilan pemain</h3>
      <div className="scroll cast-table">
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
                <td>
                  {c.independent ? 'Datang sendiri' : c.invalid ? 'Cek ulang' : dot(c.pickup)}
                </td>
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
                    {c.late
                      ? 'Atur rias · kurang ' + duration(c.late)
                      : c.invalid
                        ? 'Cek perjalanan'
                        : 'Atur jam'}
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
