import { LoadingRows } from '../../components/layout/Loading';
import { ClockCounterClockwise, Plus, Trash, Check } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { post } from '../account/Account';

type Entry = { session: string; title: string };
type Controls = {
  user?: string | null;
  scope: string;
  session: string;
  current: string;
  locked: boolean;
  memoryKey: string;
  switchTo: (id: string) => void;
};
export const sessionKey = (scope: string, id: string) =>
  'hongscript:chat:' + scope + (id ? ':' + id : '');

function localEntries(scope: string) {
  const prefix = sessionKey(scope, '');
  const rows: Entry[] = [];
  for (let i = 0; i < sessionStorage.length; i++) {
    const k = sessionStorage.key(i);
    if (!k || (k !== prefix && !k.startsWith(prefix + ':'))) continue;
    const history = JSON.parse(sessionStorage.getItem(k) ?? '[]');
    if (history[0]?.question)
      rows.push({ session: k.slice(prefix.length + 1), title: history[0].question });
  }
  return rows;
}
export function ChatSessions({
  user,
  scope,
  session,
  current,
  locked,
  memoryKey,
  switchTo,
}: Controls) {
  const [search, setSearch] = useState('');
  const [expanded, expand] = useState(false);
  const [confirm, ask] = useState(false);
  const [rows, setRows] = useState<Entry[]>([]);
  const [pending, setPending] = useState(false);
  const [error, warn] = useState('');

  useEffect(() => {
    let active = true;
    setPending(true);
    async function load() {
      try {
        const data: Entry[] = user
          ? (await post('chat', { account: user, scope, action: 'list' })).sessions
          : localEntries(scope);
        if (active) setRows(data.filter((row) => row.session !== session));
      } catch {
        if (active) warn('Riwayat belum bisa dimuat. Buka ulang halaman ini.');
      } finally {
        if (active) setPending(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [scope, session, user]);
  const matches = (value: string) =>
    value.toLocaleLowerCase('id').includes(search.trim().toLocaleLowerCase('id'));
  const results = rows.filter((row) => matches(row.title));
  async function remove() {
    if (locked || pending) return;
    setPending(true);
    warn('');
    try {
      if (user) {
        const result = await post('chat', {
          account: user,
          scope,
          session,
          action: 'delete',
          confirm: true,
        });
        if (!result.deleted) throw Error();
      } else sessionStorage.removeItem(sessionKey(scope, session));
      try {
        sessionStorage.removeItem(memoryKey);
      } catch {
        /* Storage may be disabled. */
      }
      switchTo(crypto.randomUUID());
    } catch {
      warn('Sesi belum terhapus. Coba lagi.');
      setPending(false);
    }
  }
  return (
    <aside
      className="hai-sessions"
      data-expanded={expanded || undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && (confirm || expanded)) {
          e.stopPropagation();
          ask(false);
          expand(false);
        }
      }}
    >
      <div className="hai-history-head">
        <h3>Riwayat percakapan</h3>
        <button
          className="hai-toggle"
          type="button"
          aria-description="Buka atau tutup daftar percakapan proyek."
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <ClockCounterClockwise /> {expanded ? 'Kembali' : 'Riwayat'}
        </button>
        <button
          type="button"
          aria-label="Percakapan baru"
          aria-description="Mulai percakapan kosong. Sesi sebelumnya tetap tersedia di Riwayat."
          disabled={locked || pending || !current}
          onClick={() => switchTo(crypto.randomUUID())}
        >
          <Plus /> Baru
        </button>
      </div>
      <div className="hai-history-body">
        <input
          aria-label="Cari percakapan"
          type="search"
          placeholder="Cari percakapan"
          data-example="Jadwal pemain"
          aria-description="Saring judul percakapan di proyek ini."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {current && matches(current) && (
          <div className="hai-session-active">
            <button
              type="button"
              aria-current="true"
              aria-description="Kembali ke percakapan aktif."
              onClick={() => expand(false)}
            >
              <Check />
              <span>{current}</span>
            </button>
            <button
              type="button"
              aria-label="Hapus sesi"
              aria-description="Tinjau penghapusan percakapan aktif."
              disabled={locked || pending}
              onClick={() => ask(true)}
            >
              <Trash />
            </button>
          </div>
        )}
        {confirm && (
          <div className="hai-confirm" role="alert">
            <strong>Hapus percakapan ini?</strong>
            <p>Proyek dan percakapan lain tetap tersimpan.</p>
            <button
              type="button"
              aria-description="Pertahankan percakapan ini."
              disabled={pending}
              onClick={() => ask(false)}
            >
              Batal
            </button>
            <button
              type="button"
              aria-description="Hapus percakapan ini secara permanen."
              className="hai-delete"
              disabled={locked || pending}
              onClick={remove}
            >
              {pending ? 'Menghapus…' : 'Hapus'}
            </button>
          </div>
        )}
        {pending ? (
          <LoadingRows label="Memuat percakapan…" />
        ) : (
          results.map((row) => (
            <button
              key={row.session}
              type="button"
              aria-description="Baca percakapan ini tanpa menjalankan ulang perintah."
              disabled={locked}
              onClick={() => switchTo(row.session)}
            >
              <span>{row.title}</span>
            </button>
          ))
        )}
        {!error && !pending && !results.length && !(current && matches(current)) && (
          <p>{search ? 'Percakapan tidak ditemukan.' : 'Belum ada percakapan.'}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </aside>
  );
}
