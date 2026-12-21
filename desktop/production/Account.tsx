import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CloudArrowDown,
  CloudArrowUp,
  GoogleLogo,
  SignOut,
  FolderOpen,
  ArrowRight,
} from '@phosphor-icons/react';
import { native, read, remember, type View } from '../data';
import './account.css';

export const served =
  !native && ['http:', 'https:'].includes(location.protocol);
export const requireGoogle = served && (import.meta.env.PROD || !!document.querySelector('meta[name="hongfilms-ai"][content="auth-dev"]')) &&
  !document.querySelector('meta[name="hongfilms-ai"][content="local"]');
export type Account = {
  ai?: boolean;
  googleAccount?: boolean;
  name: string | null;
  email: string | null;
  account: string | null;
  providers: string[];
};
type Copy = { key: string; name: string; revision: number; updated: string };
const message = (e: unknown) => (e instanceof Error ? e.message : 'Coba lagi saat terhubung.');
export async function post(path: string, body: unknown) {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (r.status === 401) window.dispatchEvent(new Event('hongscript-session'));
  if (r.status === 413) throw Error('Proyek terlalu besar. Simpan salinan JSON di perangkat.');
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw Error(
      typeof data?.error === 'string' ? data.error : 'Layanan belum tersedia. Coba lagi.',
    );
  return data;
}

export async function signOut() {
  await post('auth/sign-out', {});
  remember('offline-account','');
  window.location.replace('/');
}

export async function signIn(provider: string, chat = false) {
  const back=new URL(location.href);
  back.searchParams.delete('login');
  if(chat) back.searchParams.set('tanya','1');
  const response = await post('auth/sign-in/social', {
    provider,
    callbackURL: back.href,
    errorCallbackURL: location.origin + '/?login=failed',
  });
  if (!response.url) throw Error('Tidak dapat membuka halaman masuk.');
  location.assign(response.url);
}

export function useAccount() {
  const [account, setAccount] = useState<Account>();
  const [offline, setOffline] = useState(false);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    if (!served) return;
    const request = ++sequence.current;
    try {
      const response = await fetch('/api/account', {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      const a = await response.json();
      if (!Array.isArray(a.providers)) throw Error();
      if (request === sequence.current) {
        setAccount(a);
        setOffline(false);
      }
    } catch {
      if (request === sequence.current) {
        setOffline(true);
        setAccount(undefined);
      }
    }
  }, []);
  useEffect(() => {
    void refresh();
    const events = ['focus', 'online', 'hongscript-session'];
    for (const event of events) window.addEventListener(event, refresh);
    return () => {
      sequence.current++;
      for (const event of events) window.removeEventListener(event, refresh);
    };
  }, [refresh]);
  return { account, offline, refresh };
}

export const revisionKey = (user: string, id: string, key: string) => ['cloud', user, id, key].join('.');
export function AccountMenu({
  view,
  account,
  offline,
  refresh,
  dirty,
  open,
  restore,
  link,
  linked,
}: {
  view: View;
  account?: Account;
  offline: boolean;
  refresh: () => Promise<void>;
  dirty: boolean;
  open: (dialog: string) => void;
  restore: (doc: View['source'], revision: number) => Promise<void>;
  link: (revision: number) => void;
  linked: boolean;
}) {
  const [notice, say] = useState('');
  const [error, warn] = useState('');
  const [confirmed, consent] = useState(false);
  const [pending, wait] = useState('');
  const [projects, list] = useState<Copy[]>();
  const user = account?.account;
  const p = view.source;
  const key = revisionKey(user || '', p.id, view.key);
  const current = projects?.find((row) => row.key === p.id);
  const revision = Number(read(key) || 0);
  const conflict = current && current.revision !== revision;
  const controller = useRef(new AbortController());
  const load = useCallback(async () => {
    if (!user) return;
    const result = await post('project', { action: 'list', account: user });
    list(result.projects);
  }, [user]);
  useEffect(() => {
    const token = (controller.current = new AbortController());
    void load().catch((e) => warn(message(e)));
    return () => token.abort();
  }, [load]);
  async function run(label: string, fn: () => Promise<void>) {
    if (pending) return;
    wait(label);
    warn('');
    say('');
    try {
      await fn();
    } catch (e) {
      warn(message(e));
    } finally {
      wait('');
    }
  }
  async function save() {
    const reply = await post('project', {
      action: 'save',
      account: user,
      key: p.id,
      revision,
      payload: p,
      consent: confirmed,
    });
    link(reply.revision);
    consent(false);
    say('Cadangan versi ' + reply.revision + ' tersimpan di akun.');
    await load();
  }
  async function download(row: Copy) {
    const signal = controller.current.signal;
    const reply = await post('project', { action: 'read', account: user, key: row.key });
    if (signal.aborted) return;
    if (!reply.payload || reply.payload.id !== row.key) throw Error('Salinan tidak sesuai.');
    await restore(reply.payload, reply.revision);
  }
  if (!served)
    return (
      <div className="account-panel hs-local-mode">
        <h3>Penyimpanan lokal</h3>
        <p>
          Versi lokal bekerja tanpa koneksi akun. Simpan salinan JSON untuk memindahkan proyek ke
          perangkat lain.
        </p>
        <div className="actions">
          <button
            aria-description="Unduh salinan proyek sebelum berpindah perangkat atau menghapus data browser."
            className="solid"
            onClick={() => open('Cadangkan proyek')}
          >
            Cadangkan proyek <ArrowRight />
          </button>
          <button
            aria-description="Kembali bekerja dengan proyek yang sedang dibuka."
            className="outline"
            onClick={() => open('')}
          >
            Kembali ke proyek
          </button>
        </div>
      </div>
    );
  return (
    <div className="account-panel">
      {!user ? (
        <>
          <p className="account-lead">
            Cadangkan jadwal di akun HongScript untuk membukanya di perangkat lain.
          </p>
          {dirty && <p role="alert">Tunggu hingga proyek tersimpan sebelum masuk.</p>}
          {account?.providers.length ? (
            account.providers.map((provider) => (
              <button
                aria-description="Buka halaman masuk penyedia akun agar bisa menggunakan cadangan daring."
                key={provider}
                className="outline provider"
                disabled={!!pending || dirty}
                onClick={() => run(provider, () => signIn(provider))}
              >
                {provider === 'google' && <GoogleLogo size={20} weight="bold" />}
                {pending === provider
                  ? 'Membuka…'
                  : 'Masuk dengan ' + (provider === 'google' ? 'Google' : 'Apple')}
              </button>
            ))
          ) : (
            <div role="status">
              {offline
                ? 'Tidak terhubung. Proyek lokal tetap bisa dibuka.'
                : account
                  ? 'Login belum tersedia.'
                  : 'Memeriksa koneksi…'}
              <button
                aria-description="Periksa kembali koneksi dan status akun."
                className="text"
                onClick={refresh}
              >
                Coba lagi
              </button>
            </div>
          )}
          <button
            aria-description="Gunakan salinan lokal meskipun layanan daring belum tersedia."
            className="local-choice"
            onClick={() => open('')}
          >
            Lanjutkan di perangkat ini <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <div className="identity">
            <b>{(account?.name || account?.email || 'H').slice(0, 1).toUpperCase()}</b>
            <div>
              <strong>{account?.name}</strong>
              <small>{account?.email}</small>
            </div>
            <button
              aria-description="Akhiri sesi akun di perangkat ini. Tunggu hingga perubahan tersimpan di perangkat."
              aria-label="Keluar"
              title="Keluar"
              disabled={!!pending || dirty}
              onClick={() =>
                run('logout', signOut)
              }
            >
              <SignOut size={19} /> Keluar
            </button>
          </div>
          <div className="backup-panel">
            <small>Proyek aktif</small>
            <h3>{p.name}</h3>
            {linked && <p role="status">Simpan otomatis ke akun aktif untuk proyek ini.</p>}
            {conflict ? (
              <p role="alert">Versi akun berbeda. Buka salinannya di bawah untuk membandingkan.</p>
            ) : !linked && (
              <>
                <label>
                  <input
                    data-example="Centang hanya jika salinan lengkap boleh dikirim."
                    aria-description="Izinkan pengiriman salinan proyek ke penyimpanan akun setelah memeriksa isinya."
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => consent(e.target.checked)}
                  />
                  <span>
                    Simpan proyek ini secara otomatis ke akun saya, termasuk catatan pribadi dan foto.
                  </span>
                </label>
                <button
                  aria-description="Kirim versi proyek ini ke akun. Periksa isi proyek dan persetujuan sebelum melanjutkan."
                  className="solid"
                  disabled={!confirmed || !!pending || !projects || dirty}
                  onClick={() => run('save', save)}
                >
                  <CloudArrowUp size={18} />
                  {pending === 'save'
                    ? 'Menyimpan…'
                    : current
                      ? 'Perbarui cadangan'
                      : 'Cadangkan ke akun'}
                </button>
              </>
            )}
          </div>
          <div className="line">
            <h3>Proyek di akun</h3>
            <button
              aria-description="Periksa daftar cadangan terbaru di akun."
              className="text"
              disabled={!!pending}
              onClick={() => run('refresh', load)}
            >
              Muat ulang
            </button>
          </div>
          {dirty && <p>Tunggu hingga perubahan tersimpan sebelum membuka proyek lain atau keluar.</p>}
          {!projects && !error && <small>Memuat proyek…</small>}
          {projects?.length === 0 && <p>Belum ada cadangan di akun ini.</p>}
          {projects?.map((row) => (
            <button
              aria-description="Unduh cadangan yang dipilih ke perangkat. Cocokkan judul, tanggal dan revisi."
              data-help-group="Cadangan daring"
              className="cloud-project"
              key={row.key}
              disabled={dirty || !!pending}
              onClick={() => run(row.key, () => download(row))}
            >
              <FolderOpen size={21} />
              <span>
                {row.name}
                <small>
                  Versi {row.revision} ·{' '}
                  {new Date(row.updated).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </small>
              </span>
              <span>{pending === row.key ? 'Membuka…' : 'Buka salinan'}</span>
              <CloudArrowDown size={18} />
            </button>
          ))}
          <p className="account-hint">
            Salinan dibuka sebagai proyek lokal terpisah. Proyek di perangkat ini tetap ada setelah
            keluar.
          </p>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
