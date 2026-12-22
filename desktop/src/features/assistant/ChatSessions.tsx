import { ClockCounterClockwise, Plus, Trash, Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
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
export function ChatSessions({ user, scope, session, current, locked, memoryKey, switchTo }: Controls) {
  const [mode, open] = useState<'list' | 'delete' | ''>('');
  const [rows, setRows] = useState<Entry[]>([]);
  const [pending, setPending] = useState(false);
  const [error, warn] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const active = useRef(0);
  function close() {
    active.current++;
    open('');
    warn('');
    setPending(false);
  }
  useEffect(() => {
    if (!mode) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node) && !(mode === 'delete' && pending)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (!(mode === 'delete' && pending)) close();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [mode, pending]);
  async function list() {
    if (mode === 'list') {
      close();
      return;
    }
    const seq = ++active.current;
    open('list');
    setRows([]);
    warn('');
    setPending(true);
    try {
      const data: Entry[] = user
        ? (await post('chat', { account: user, scope, action: 'list' })).sessions
        : localEntries(scope);
      if (seq === active.current) setRows(data.filter((r) => r.session !== session));
    } catch {
      if (seq === active.current) warn('Riwayat belum bisa dimuat. Coba lagi.');
    } finally {
      if (seq === active.current) setPending(false);
    }
  }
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
    <div ref={root} className="hai-sessions">
      <button
        type="button"
        aria-description="Mulai percakapan kosong. Sesi sebelumnya tetap tersedia di Riwayat."
        disabled={locked || pending || !current}
        onClick={() => switchTo(crypto.randomUUID())}
      >
        <Plus /> Sesi baru
      </button>
      <button
        type="button"
        aria-description="Buka sesi chat lain di proyek ini."
        aria-expanded={mode === 'list'}
        disabled={locked || (pending && mode === 'delete')}
        onClick={list}
      >
        <ClockCounterClockwise /> Riwayat
      </button>
      <button
        type="button"
        aria-label="Hapus sesi"
        aria-description="Tinjau penghapusan sesi chat aktif saja."
        aria-expanded={mode === 'delete'}
        disabled={locked || pending || !current}
        onClick={() => {
          warn('');
          open(mode === 'delete' ? '' : 'delete');
        }}
      >
        <Trash />
      </button>
      {mode && (
        <section
          className="hai-session-menu"
          aria-label={mode === 'list' ? 'Riwayat sesi' : 'Konfirmasi hapus sesi'}
        >
          {mode === 'list' ? (
            <>
              <strong>Riwayat sesi</strong>
              {current && (
                <button
                  type="button"
                  aria-current="true"
                  aria-description="Kembali ke sesi aktif."
                  onClick={close}
                >
                  <span>{current}</span>
                  <Check />
                </button>
              )}
              {pending ? (
                <p role="status">Memuat sesi…</p>
              ) : !error && !rows.length ? (
                <p>Belum ada sesi lain.</p>
              ) : (
                rows.map((row) => (
                  <button
                    key={row.session}
                    type="button"
                    aria-description="Tampilkan percakapan ini tanpa menjalankan ulang perintah."
                    disabled={locked}
                    onClick={() => switchTo(row.session)}
                  >
                    <span>{row.title}</span>
                  </button>
                ))
              )}
            </>
          ) : (
            <>
              <strong>Hapus sesi ini?</strong>
              <p>Riwayat chat ini akan dihapus permanen. Proyek dan sesi lain tetap tersimpan.</p>
              <div>
                <button
                  type="button"
                  aria-description="Pertahankan percakapan ini."
                  onClick={close}
                  disabled={pending}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="hai-delete"
                  aria-description="Hapus seluruh pesan di sesi ini secara permanen."
                  onClick={remove}
                  disabled={locked || pending}
                >
                  {pending ? 'Menghapus…' : 'Ya, hapus sesi'}
                </button>
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      )}
    </div>
  );
}
