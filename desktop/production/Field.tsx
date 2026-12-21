import { useState, useEffect } from 'react';
import { name, sheet, prod, type Doc } from './model';
import { type Report, reports, message } from './outputs';
import { Preview, output } from './Documents';
import { fieldCopy, divisions } from './field';
import { post } from './Account';
import { calendarDate, days } from './schedule';
type Share = {
  id: string;
  label: string;
  state: string;
  mine: boolean;
  recipient: string;
  division: string;
  feedback: string;
  version: number;
};
const states: Record<string, string> = {
  pending: 'Menunggu penerima',
  waiting: 'Menunggu pemilik',
  active: 'Aktif',
  declined: 'Ditolak',
  revoked: 'Dicabut',
};
export function Field({ p, day, signed }: { p: Doc; day: number; signed: boolean }) {
  const archives = prod(p).archives ?? [];
  const calendar = days(p).list;
  const last = archives.filter((a) => a.day === day).at(-1);
  const [key, pick] = useState(
    last && last.revision + 1 === prod(p).revision ? last.id : String(day || 1),
  );
  const [unit, setUnit] = useState('');
  const [player, setPlayer] = useState('');
  const [manual, setManual] = useState('');
  const [division, choose] = useState('Pembaca'),
    [rows, list] = useState<Share[]>([]),
    [error, say] = useState(''),
    [loading, busy] = useState(false);
  const [remote, view] = useState<{
    snapshot: Report[];
    division: string;
    version: number;
    feedback: string;
    id: string;
  }>();
  const selected = archives.find((x) => x.id === key);
  const activeDay = selected?.day ?? Number(key);
  const previous = archives
    .filter((a) => a.day === activeDay && a.revision < (selected?.revision ?? prod(p).revision))
    .at(-1);
  const unitOptions = selected
    ? (selected.units ?? [])
    : [
        ...new Set(
          calendar
            .find((d) => d.day === activeDay)
            ?.ids.map((id) => sheet(p, id).unit)
            .filter(Boolean),
        ),
      ].map((id) => ({ id, name: name(p, id) }));
  const docs = selected
    ? unit
      ? (selected.units?.find((u) => u.id === unit)?.docs ?? [])
      : selected.docs
    : calendar.length
      ? reports(p, activeDay, unit)
      : [];
  const prior = unit ? previous?.units?.find((u) => u.id === unit)?.docs : previous?.docs;
  const subset = remote?.snapshot ?? fieldCopy(docs, division, prior, previous?.revision, player);
  const report: Report | undefined = subset.length
    ? {
        title: subset[0].title,
        subtitle: subset[0].subtitle,
        sections: subset.flatMap((d) => d.sections),
      }
    : undefined;
  function resetOutput() {
    setManual('');
    say('');
  }
  async function share(format: string) {
    if (!report) return;
    resetOutput();
    try {
      say(await output(report, prod(p).template.paper, format));
    } catch (err) {
      if (format === 'copy') {
        setManual(message(report));
        say('Papan klip tidak tersedia. Pilih dan salin teks di bawah.');
      } else say(String(err));
    }
  }
  async function run(action: string, id?: string, data: Record<string, unknown> = {}) {
    if (loading || !signed) return;
    say('');
    busy(true);
    try {
      const load = () => post('team', { action: 'list', key: p.id });
      resetOutput();
      if (action === 'list') view(undefined);
      else {
        const result = await post('team', { action, id, key: p.id, ...data });
        if (action === 'read') view({ ...result, id });
        else if (action === 'feedback') {
          view(undefined);
          say('Catatan disimpan untuk pemilik proyek.');
        } else if (action === 'invite')
          say('Undangan tersedia di akun penerima. Tidak ada email terkirim.');
      }
      list((await load()).rows);
    } catch (e) {
      if (action === 'read' || String(e).includes('Akses')) view(undefined);
      say(String(e));
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    if (signed) void run('list');
  }, [signed]);
  return (
    <>
      {remote ? (
        <>
          <button
            onClick={() => {
              resetOutput();
              view(undefined);
            }}
          >
            ← Kembali ke proyek
          </button>
          <h3>{remote.division} · Salinan dari pemilik</h3>
          {remote.division !== 'Pembaca' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run('feedback', remote.id, {
                  note: new FormData(e.currentTarget).get('note'),
                  version: remote.version,
                });
              }}
            >
              <label>
                Usulan koreksi untuk astrada
                <textarea required name="note" maxLength={1500} defaultValue={remote.feedback} />
              </label>
              <button disabled={loading} className="outline">
                Simpan catatan divisi
              </button>
            </form>
          )}
        </>
      ) : (
        <>
          <div className="recipient-controls">
            <label>
              Versi
              <select
                value={key}
                onChange={(e) => {
                  resetOutput();
                  setUnit('');
                  pick(e.target.value);
                  choose('Pembaca');
                  setPlayer('');
                }}
              >
                {archives.map((a) => (
                  <option key={a.id} value={a.id}>
                    Hari {a.day} · Revisi {a.revision} · {new Date(a.at).toLocaleString('id-ID')}
                  </option>
                ))}
                {calendar.map((d) => (
                  <option key={d.day} value={d.day}>
                    Draf · Hari {d.day} · {calendarDate(d.date)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Untuk
              <select
                aria-label="Untuk"
                value={player ? 'player/' + player : division}
                onChange={(e) => {
                  resetOutput();
                  const who = e.target.selectedOptions[0]?.dataset.player;
                  setPlayer(who || '');
                  choose(who ? 'Pembaca' : e.target.value);
                }}
              >
                {divisions(docs).map((x) => (
                  <option key={x}>{x}</option>
                ))}
                {docs[0]?.crew?.players?.length ? (
                  <optgroup label="Panggilan pribadi · salinan lokal">
                    {docs[0].crew.players.map((c) => (
                      <option key={c.id} data-player={c.id} value={'player/' + c.id}>
                        {c.label}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </label>
            {unitOptions.length > 1 && (
              <label>
                Unit
                <select
                  aria-label="Unit kru"
                  value={unit}
                  onChange={(e) => {
                    resetOutput();
                    setUnit(e.target.value);
                    choose('Pembaca');
                    setPlayer('');
                  }}
                >
                  <option value="">Semua unit</option>
                  {unitOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {signed && !player && (
            <details>
              <summary>Akses tim dan undangan</summary>
              {selected ? (
                <form
                  key={key + division}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run('invite', undefined, {
                      recipient: new FormData(e.currentTarget).get('recipient'),
                      division,
                      archive: selected.id,
                      unit,
                      confirm: true,
                    });
                  }}
                >
                  <label>
                    Email akun kru
                    <input name="recipient" type="email" required />
                  </label>
                  <label className="inline">
                    <input type="checkbox" required />
                    Saya sudah mencadangkan revisi ini dan memeriksa lembar untuk {division}.
                  </label>
                  <button className="solid" disabled={loading}>
                    Buat undangan dalam aplikasi
                  </button>
                </form>
              ) : (
                <p>
                  Tetapkan revisi di Stripboard, lalu cadangkan di Ruang kerja sebelum mengundang
                  kru.
                </p>
              )}
              <button className="outline next" disabled={loading} onClick={() => run('list')}>
                Muat ulang
              </button>
              {rows.map((row) => (
                <section key={row.id} className="meta">
                  <b>{row.label}</b>
                  <p>
                    {row.recipient} · {row.division} · {states[row.state]}
                  </p>
                  {row.feedback && <p>{row.feedback}</p>}
                  <div className="actions">
                    {(row.mine
                      ? row.state === 'waiting'
                        ? ['approve', 'revoke']
                        : ['pending', 'active'].includes(row.state)
                          ? ['revoke']
                          : []
                      : row.state === 'pending'
                        ? ['accept', 'decline']
                        : row.state === 'active'
                          ? ['read']
                          : []
                    ).map((a) => (
                      <button
                        disabled={loading}
                        className="outline"
                        key={a}
                        onClick={() => run(a, row.id)}
                      >
                        {
                          (
                            {
                              approve: 'Setujui',
                              revoke: 'Cabut akses',
                              accept: 'Terima',
                              decline: 'Tolak',
                              read: 'Baca lembar',
                            } as Record<string, string>
                          )[a]
                        }
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </details>
          )}
        </>
      )}
      {report ? (
        <>
          <Preview doc={report} crew />
          <div className="actions">
            <button className="solid" onClick={() => share('copy')}>
              Salin WhatsApp
            </button>
            <button className="outline" onClick={() => share('pdf')}>
              Cetak / PDF
            </button>
            <button className="outline" onClick={() => share('txt')}>
              Teks
            </button>
          </div>
          <p className="desc">Salinan statis. Pastikan versi dengan produksi sebelum berangkat.</p>
        </>
      ) : (
        <p>Belum ada hari kerja. Masukkan adegan ke Papan jadwal.</p>
      )}
      {error && <p role="status">{error}</p>}
      {manual && (
        <textarea
          readOnly
          aria-label="Salin manual"
          rows={8}
          onFocus={(e) => e.target.select()}
          value={manual}
        />
      )}
    </>
  );
}
