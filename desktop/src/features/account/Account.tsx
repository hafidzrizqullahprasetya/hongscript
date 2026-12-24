import { accountRequest, macRelease } from '../../lib/accountRequest';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Button } from '../../components/ui/button';
import { LoadingRows } from '../../components/layout/Loading';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CaretDown,
  CloudArrowDown,
  CloudArrowUp,
  GoogleLogo,
  SignOut,
  FolderOpen,
  ArrowRight,
} from '@phosphor-icons/react';
import { native, read, remember, type View } from '../../lib/data';

export const platformDev =
  import.meta.env.DEV &&
  !!document.querySelector('meta[name="hongscript-platform"][content="connected"]');
export const accountOwner = (a?: Account) => (a?.googleAccount ? a.account : null);
export const served = macRelease || ((!native || platformDev) && ['http:', 'https:'].includes(location.protocol));
export const requireGoogle =
  served &&
  (platformDev || import.meta.env.PROD);
export type Account = {
  ai?: boolean;
  agent?: boolean;
  chat?: boolean;
  collaboration?: boolean;
  googleAccount?: boolean;
  name: string | null;
  email: string | null;
  image?: string | null;
  account: string | null;
  desktopLogin?: boolean;
  providers: string[];
};
type Copy = { key: string; name: string; revision: number; updated: string };
const message = (e: unknown) => (e instanceof Error ? e.message : 'Coba lagi saat terhubung.');
export class AccountError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function post(path: string, body: unknown) {
  const r = await accountRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(path==='messages'?95000:30000),
  });
  if (r.status === 401) window.dispatchEvent(new Event('hongscript-session'));
  if (r.status === 413) throw new AccountError(413,'Proyek terlalu besar. Simpan salinan JSON di perangkat.');
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw new AccountError(
      r.status,
      typeof data?.error === 'string' ? data.error : 'Layanan belum tersedia. Coba lagi.',
    );
  return data;
}

export async function signOut() {
  await post('auth/sign-out', {});
  remember('offline-account', '');
  if (location.pathname.startsWith('/akses/')) window.location.reload();
  else window.location.replace('/');
}

export async function signIn(provider: string, chat = false) {
  if (native && (platformDev || macRelease)) {
    window.dispatchEvent(new Event('hongscript-login'));
    return;
  }
  const back = new URL(location.href);
  back.searchParams.delete('login');
  if (chat) back.searchParams.set('tanya', '1');
  const failed = new URL(back);
  failed.searchParams.set('login', 'failed');
  const response = await post('auth/sign-in/social', {
    provider,
    callbackURL: back.href,
    errorCallbackURL: failed.href,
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
      const response = await accountRequest('account', {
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
  useEffect(() => {
    if (!offline || !served) return;
    const retry = setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    return () => clearInterval(retry);
  }, [offline, refresh]);
  return { account, offline, refresh };
}

function AccountAvatar({ account, large = false }: { account: Account; large?: boolean }) {
  const [broken, setBroken] = useState<string>();
  const image = account.image;
  const name = account.name?.trim() || account.email || 'Google';
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('');
  return (
    <span
      aria-hidden="true"
      className={'inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--hf-set-raised)] font-bold text-white ' +
        (large ? 'size-11 text-sm' : 'size-8 text-xs')}
    >
      {image && image !== broken && /^https:\/\/lh\d+\.googleusercontent\.com\//i.test(image) ? (
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setBroken(image)}
        />
      ) : initials.toUpperCase()}
    </span>
  );
}

export function ProfileMenu({ account, locked, library, workspace }: {
  account: Account;
  locked: boolean;
  library: () => void;
  workspace?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const name = account.name?.trim() || 'Akun Google';
  async function leave() {
    setError('');
    setLeaving(true);
    try {
      await signOut();
    } catch {
      setError('Tidak bisa keluar. Periksa koneksi dan coba lagi.');
      setLeaving(false);
    }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={'Profil ' + name}
        aria-description="Lihat profil Google, buka proyek akun atau keluar."
        className="hs-profile"
      >
        <AccountAvatar account={account} />
        <span className="hidden max-w-28 truncate sm:block">{name.split(/\s+/)[0]}</span>
        <CaretDown className="hidden sm:block" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Profil Google" className="w-[min(320px,calc(100vw-24px))] p-2">
        <div className="flex items-center gap-3 px-2 py-3">
          <AccountAvatar account={account} large />
          <div className="min-w-0 break-words">
            <strong className="block text-[var(--sk-ink)]">{name}</strong>
            <span className="text-[13px] text-[var(--sk-muted)]">{account.email}</span>
          </div>
        </div>
        <div className="grid gap-1 border-t border-[var(--sk-divider)] pt-2">
          <Button
            variant="ghost"
            className="justify-start px-3"
            disabled={leaving}
            aria-description="Buka daftar proyek akun dan salinan lokal."
            onClick={() => { setOpen(false); library(); }}
          >
            <FolderOpen size={18} /> Proyek saya
          </Button>
          {workspace && (
            <Button
              variant="ghost"
              className="justify-start px-3"
              disabled={leaving}
              aria-description="Periksa sinkronisasi dan cadangan proyek aktif."
              onClick={() => { setOpen(false); workspace(); }}
            >
              <CloudArrowUp size={18} /> Ruang kerja
            </Button>
          )}
          <Button
            variant="ghost"
            className="justify-start px-3 text-[var(--sk-danger)]"
            disabled={leaving || locked}
            aria-description="Keluar dari akun di perangkat ini setelah perubahan tersimpan."
            onClick={leave}
          >
            <SignOut size={18} /> {leaving ? 'Keluar…' : 'Keluar'}
          </Button>
          {locked && <p className="px-3 pb-2 text-xs">Selesaikan penyimpanan sebelum keluar.</p>}
          {error && <p className="px-3 pb-2 text-xs text-[var(--sk-danger)]" role="alert">{error}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export const revisionKey = (user: string, id: string, key: string) =>
  ['cloud', user, id, key].join('.');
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
      <div className="account-panel hs-local-mode mt-2 grid gap-4">
        <div className="tactile-well rounded-xl p-4">
          <h3 className="text-sm font-bold text-[var(--sk-ink)]">Penyimpanan lokal</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--sk-muted)]">
            Mode lokal aktif. Gunakan Cadangkan proyek untuk menyimpan salinan JSON.
          </p>
        </div>
        <div className="actions flex flex-wrap gap-2">
          <button
            type="button"
            aria-description="Unduh salinan proyek sebelum berpindah perangkat atau menghapus data browser."
            className="solid"
            onClick={() => open('Cadangkan proyek')}
          >
            Cadangkan proyek <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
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
    <div className="account-panel mt-2 grid gap-4">
      {!user ? (
        <>
          <p className="account-lead text-sm leading-relaxed text-[var(--sk-muted)]">
            Masuk untuk menyinkronkan proyek ke akun HongScript.
          </p>
          {dirty && <p role="alert">Tunggu hingga proyek tersimpan sebelum masuk.</p>}
          {!account && !offline ? (
            <LoadingRows label="Memeriksa koneksi…" rows={1} />
          ) : account?.providers.length ? (
            account.providers.map((provider) => (
              <button
                type="button"
                aria-description="Buka halaman masuk penyedia akun agar bisa menggunakan cadangan daring."
                key={provider}
                className="outline provider tactile-control flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl px-4 text-sm font-semibold text-[var(--sk-ink)]"
                disabled={!!pending || dirty}
                onClick={() => run(provider, () => signIn(provider))}
              >
                {provider === 'google' && <GoogleLogo size={20} weight="bold" aria-hidden="true" />}
                {pending === provider
                  ? 'Membuka…'
                  : 'Masuk dengan ' + (provider === 'google' ? 'Google' : 'Apple')}
              </button>
            ))
          ) : (
            <div
              role="status"
              className="tactile-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm text-[var(--sk-muted)]"
            >
              <span>
                {offline
                  ? 'Tidak terhubung. Proyek lokal tetap bisa dibuka.'
                  : account
                    ? 'Login belum tersedia.'
                    : 'Memeriksa koneksi…'}
              </span>
              <button
                type="button"
                aria-description="Periksa kembali koneksi dan status akun."
                className="text tactile-control inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
                onClick={refresh}
              >
                Coba lagi
              </button>
            </div>
          )}
          <button
            type="button"
            aria-description="Gunakan salinan lokal meskipun layanan daring belum tersedia."
            className="local-choice inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-[var(--sk-muted)]"
            onClick={() => open('')}
          >
            Lanjutkan di perangkat ini <ArrowRight size={16} aria-hidden="true" />
          </button>
        </>
      ) : (
        <>
          <div className="identity tactile-surface flex items-center gap-3 rounded-xl p-3.5">
            <AccountAvatar account={account} large />
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-bold text-[var(--sk-ink)]">
                {account?.name}
              </strong>
              <small className="block truncate text-xs text-[var(--sk-muted)]">
                {account?.email}
              </small>
            </div>
            <button
              type="button"
              aria-description="Akhiri sesi akun di perangkat ini. Tunggu hingga perubahan tersimpan di perangkat."
              aria-label="Keluar"
              title="Keluar"
              disabled={!!pending || dirty}
              onClick={() => run('logout', signOut)}
              className="tactile-control inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
            >
              <SignOut size={17} aria-hidden="true" /> Keluar
            </button>
          </div>
          <div className="backup-panel tactile-well grid gap-3 rounded-xl p-4">
            <div>
              <small className="block text-[11px] font-bold tracking-wider text-[var(--sk-muted)] uppercase">
                Proyek aktif
              </small>
              <h3 className="mt-0.5 text-base font-bold text-[var(--sk-ink)]">{p.name}</h3>
            </div>
            {linked && (
              <p role="status" className="text-xs font-medium text-[var(--sk-success)]">
                Simpan otomatis ke akun aktif untuk proyek ini.
              </p>
            )}
            {conflict ? (
              <p role="alert">Versi akun berbeda. Buka salinannya di bawah untuk membandingkan.</p>
            ) : (
              !linked && (
                <>
                  <label className="hs-check flex cursor-pointer items-start gap-2.5 text-sm leading-snug text-[var(--sk-ink)]">
                    <input
                      data-example="Centang hanya jika salinan lengkap boleh dikirim."
                      aria-description="Izinkan pengiriman salinan proyek ke penyimpanan akun setelah memeriksa isinya."
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => consent(e.target.checked)}
                    />
                    <span>Sinkronkan proyek ini ke akun (termasuk catatan pribadi dan foto).</span>
                  </label>
                  <button
                    type="button"
                    aria-description="Kirim versi proyek ini ke akun. Periksa isi proyek dan persetujuan sebelum melanjutkan."
                    className="solid"
                    disabled={!confirmed || !!pending || !projects || dirty}
                    onClick={() => run('save', save)}
                  >
                    <CloudArrowUp size={18} aria-hidden="true" />
                    {pending === 'save'
                      ? 'Menyimpan…'
                      : current
                        ? 'Perbarui cadangan'
                        : 'Cadangkan ke akun'}
                  </button>
                </>
              )
            )}
          </div>
          <div className="line flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--sk-ink)]">Proyek di akun</h3>
            <button
              type="button"
              aria-description="Periksa daftar cadangan terbaru di akun."
              className="text tactile-control inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-[var(--sk-ink)]"
              disabled={!!pending}
              onClick={() => run('refresh', load)}
            >
              Muat ulang
            </button>
          </div>
          {dirty && (
            <p className="text-xs text-[var(--sk-muted)]">
              Tunggu hingga perubahan tersimpan sebelum membuka proyek lain atau keluar.
            </p>
          )}
          {!projects && !error && <LoadingRows label="Memuat proyek…" />}
          {projects?.length === 0 && (
            <p className="text-sm text-[var(--sk-muted)]">Belum ada cadangan di akun ini.</p>
          )}
          <div className="grid gap-2">
            {projects?.map((row) => (
              <button
                type="button"
                aria-description="Unduh cadangan yang dipilih ke perangkat. Cocokkan judul, tanggal dan revisi."
                data-help-group="Cadangan daring"
                className="cloud-project tactile-control flex min-h-14 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left"
                key={row.key}
                disabled={dirty || !!pending}
                onClick={() => run(row.key, () => download(row))}
              >
                <FolderOpen
                  size={20}
                  className="hidden shrink-0 text-[var(--sk-accent-bot)] sm:block"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm font-semibold text-[var(--sk-ink)]">
                    {row.name}
                  </strong>
                  <small className="block truncate text-xs text-[var(--sk-muted)]">
                    Versi {row.revision} ·{' '}
                    {new Date(row.updated).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </small>
                </span>
                <span className="shrink-0 text-xs font-semibold text-[var(--sk-accent-bot)]">
                  {pending === row.key ? 'Membuka…' : 'Buka salinan'}
                </span>
                <CloudArrowDown
                  size={18}
                  className="shrink-0 text-[var(--sk-muted)]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </>
      )}
      {notice && (
        <p role="status" className="text-sm font-medium text-[var(--sk-success)]">
          {notice}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
