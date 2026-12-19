import { useState, useEffect } from 'react';
import { prod, type Doc } from './model';
import { type Report, reports } from './outputs';
import { Preview } from './Documents';
import { fieldCopy, divisions } from './field';
import { post } from './Account';
import { days } from './schedule';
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
  const [key, pick] = useState(archives.at(-1)?.id || String(day || 1));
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
  const docs = selected?.docs ?? (calendar.length ? reports(p, Number(key)) : []);
  const subset = remote?.snapshot ?? fieldCopy(docs, division);
  async function run(action: string, id?: string, data: Record<string, unknown> = {}) {
    if (loading || !signed) return;
    say('');
    busy(true);
    try {
      const load = () => post('team', { action: 'list', key: p.id });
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
          <button onClick={() => view(undefined)}>← Kembali ke proyek</button>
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
          <p className="desc">
            Periksa isi yang diterima kru. Lembar ini tidak memuat kontak, foto, sinopsis, atau catatan
            pribadi.
          </p>
          <div className="grid2">
            <label>
              Versi
              <select
                value={key}
                onChange={(e) => {
                  pick(e.target.value);
                  choose('Pembaca');
                }}
              >
                {archives.map((a) => (
                  <option key={a.id} value={a.id}>
                    Hari {a.day} · Revisi {a.revision} · {new Date(a.at).toLocaleString('id-ID')}
                  </option>
                ))}
                {calendar.map((d) => (
                  <option key={d.day} value={d.day}>
                    Draf · Hari {d.day} · {d.date}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Untuk
              <select value={division} onChange={(e) => choose(e.target.value)}>
                {divisions(docs).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          {signed && (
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
                <p>Tetapkan revisi di Stripboard, lalu cadangkan di Ruang kerja sebelum mengundang kru.</p>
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
      {error && <p role="status">{error}</p>}
      {!subset.length && <p>Belum ada hari kerja.</p>}
      {subset.map((d) => (
        <Preview key={d.title} doc={d} />
      ))}
    </>
  );
}
