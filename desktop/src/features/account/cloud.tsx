import { LoadingRows } from '../../components/layout/Loading';
import { useEffect, useRef, useState } from 'react';
import { read, remember, type View } from '../../lib/data';
import { post, revisionKey } from './Account';

export const projectOwner = (key: string) => read('owner.' + key);
export function bindProject(key: string, owner: string) {
  remember('owner.' + key, owner);
}
export function visibleTo(key: string, owner?: string | null) {
  const bound = projectOwner(key);
  return !bound || bound === owner;
}

type Snapshot = { view: View; user: string; revision: number; latest?: View; writing: boolean };
type State = { key: string; owner: string; status: string; error?: string };

// A given open copy keeps its own base revision. A write from another tab must
// produce a conflict, even if that tab already updated shared localStorage.
export function useProjectSync(active: View | undefined, user?: string | null) {
  const [state, set] = useState<State>();
  const current = useRef<Snapshot | null>(null);
  const pending = (key: string) => 'pending.' + key;
  function snapshot(view: View, owner: string) {
    const previous = current.current;
    if (previous?.view.key === view.key && previous.user === owner) return previous;
    const revision = Number(read(revisionKey(owner, view.source.id, view.key)) || 0);
    return current.current = { view, user: owner, revision, writing: false };
  }
  function saved(view: View) {
    const owner = projectOwner(view.key);
    if (!owner || view.key === 'volatile' || (user && user !== owner)) return;
    remember(pending(view.key), '1');
    if (user !== owner) return;
    const job = snapshot(view, owner);
    job.latest = view;
    if (job.writing) return;
    job.writing = true;
    const status = (status: string, error?: string) => {
      if (current.current === job) set({key:view.key, owner, status, error});
    };
    status('Menyimpan ke akun…');
    void (async () => {
      try {
        while (job.latest) {
          const next = job.latest;
          job.latest = undefined;
          const reply = await post('project', {
            account: owner, action: 'save', key: next.source.id, revision: job.revision,
            payload: next.source, consent: true,
          });
          job.revision = reply.revision;
          remember(revisionKey(owner, next.source.id, next.key), String(reply.revision));
        }
        remember(pending(view.key), '');
        status('Tersimpan di akun');
      } catch (e) {
        status('Belum tersinkron', e instanceof Error ? e.message : 'Periksa koneksi.');
      } finally { job.writing = false; }
    })();
  }
  function link(view: View, revision: number) {
    if (!user) return;
    bindProject(view.key, user);
    remember(revisionKey(user, view.source.id, view.key), String(revision));
    remember(pending(view.key), '');
    snapshot(view, user).revision = revision;
    set({key:view.key, owner:user, status:'Tersimpan di akun'});
  }
  useEffect(() => {
    if (!active || !user || projectOwner(active.key) !== user) return;
    const job = snapshot(active, user);
    if (!active.draft && read(pending(active.key)) && !job.writing) saved(active);
  }, [active?.key, user]);
  const linked = !!user && !!active && projectOwner(active.key) === user;
  const info = linked && state?.key === active?.key && state?.owner === user ? state : undefined;
  return { saved, link, linked, error:info?.error, status: info?.status ?? (linked ? 'Salinan akun' : 'Tersimpan lokal') };
}

type Row = {key:string; name:string; revision:number; updated:string};
export function CloudProjects({ user, restore }: {
  user: string;
  restore: (doc: View['source'], revision: number) => Promise<void>;
}) {
  const [items, list] = useState<Row[]>();
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => {
    let mounted = true;
    post('project', {account:user,action:'list'}).then(
      data => { if (mounted) list(data.projects); },
      () => { if (mounted) fail('Daftar proyek akun belum tersedia.'); },
    );
    return () => { mounted = false; };
  }, [user]);
  async function download(key: string) {
    wait(true);
    fail('');
    try {
      const data = await post('project', {account:user,action:'read',key});
      if (!data.payload || data.payload.id !== key) throw Error('Salinan tidak sesuai.');
      await restore(data.payload, data.revision);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Proyek belum berhasil dibuka.');
    } finally { wait(false); }
  }
  return (
    <section className="account-panel hs-cloud-library tactile-well mb-3 grid max-h-[min(34vh,320px)] gap-2 overflow-auto rounded-xl p-3.5">
      <strong className="text-xs font-bold tracking-wider text-[var(--sk-muted)] uppercase">
        Proyek di akun
      </strong>
      {error && <p role="alert">{error}</p>}
      {!error && !items && <LoadingRows label="Memuat proyek dari akun…"/>}
      {!items?.length && items && <small className="text-xs text-[var(--sk-muted)]">Proyek baru akan muncul di sini.</small>}
      {items?.map(row => (
        <button key={row.key} className="cloud-project tactile-control flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left" type="button" disabled={busy}
          aria-description="Buka versi akun sebagai salinan terpisah tanpa menimpa draf di perangkat."
          onClick={() => download(row.key)}>
          <span className="min-w-0 flex-1">
            <strong className="block truncate text-sm font-semibold text-[var(--sk-ink)]">{row.name}</strong>
            <small className="block truncate text-xs text-[var(--sk-muted)]">Versi {row.revision} · {new Date(row.updated).toLocaleString('id-ID')}</small>
          </span>
          <span className="shrink-0 text-xs font-semibold text-[var(--sk-accent-bot)]">Buka salinan</span>
        </button>
      ))}
    </section>
  );
}
