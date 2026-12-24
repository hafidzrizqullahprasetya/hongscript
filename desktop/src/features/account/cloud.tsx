import { LoadingRows } from '../../components/layout/Loading';
import { useEffect, useRef, useState } from 'react';
import { read, remember, type View } from '../../lib/data';
import { AccountError, post, revisionKey } from './Account';

export const projectOwner = (key: string) => read('owner.' + key);
export function bindProject(key: string, owner: string) {
  remember('owner.' + key, owner);
}
export function visibleTo(key: string, owner?: string | null) {
  const bound = projectOwner(key);
  return !bound || bound === owner;
}

type Snapshot = {
  revision: number;
  latest?: View;
  writing: boolean;
  status: string;
  error?: string;
  transient?: boolean;
  retry?: boolean;
};
const pending = (key: string) => 'pending.' + key;
const synced = 'Tersimpan di database';
const checking = 'Memeriksa database…';

// Keep the revision pinned per open copy even if another tab updates localStorage.
export function useProjectSync(active: View | undefined, user?: string | null) {
  const jobs = useRef(new Map<string, Snapshot>());
  const [, redraw] = useState(0);
  const refresh = () => redraw((n) => n + 1);
  function snapshot(view: View, owner: string): Snapshot {
    const key = revisionKey(owner, view.source.id, view.key);
    let job = jobs.current.get(key);
    if (!job) {
      job = { revision: Number(read(key) || 0), writing: false, status: checking };
      jobs.current.set(key, job);
    }
    return job;
  }

  function saved(view: View) {
    const owner = projectOwner(view.key);
    if (!owner || view.key === 'volatile' || (user && user !== owner)) return;
    remember(pending(view.key), '1');
    if (user !== owner) return;
    const job = snapshot(view, owner);
    job.latest = view;
    if (!job.writing) void sync(job, view, owner);
  }

  async function sync(job: Snapshot, view: View, owner: string) {
    if (job.writing) return;
    job.writing = true;
    job.error = undefined;
    job.transient = false;
    job.status = job.latest ? 'Menyimpan ke akun…' : checking;
    refresh();
    const key = view.source.id;
    const base = { account: owner, key };
    try {
      if (!job.latest) {
        const remote = await post('project', { ...base, action: 'status' });
        if (remote.revision !== job.revision)
          throw new AccountError(
            409,
            'Versi akun berubah. Buka salinan terbaru sebelum menyimpan.',
          );
      }
      while (job.latest) {
        const next = job.latest;
        job.status = 'Menyimpan ke akun…';
        refresh();
        const reply = await post('project', {
          ...base,
          action: 'save',
          revision: job.revision,
          payload: next.source,
          consent: true,
          retry: !!job.retry,
        });
        job.retry = false;
        job.revision = reply.revision;
        remember(revisionKey(owner, key, view.key), String(reply.revision));
        if (job.latest === next) job.latest = undefined;
        if (!job.latest) remember(pending(view.key), '');
      }
      job.status = synced;
    } catch (e) {
      job.transient = !(e instanceof AccountError) || e.status >= 500 || e.status === 429;
      if (job.transient && job.latest) job.retry = true;
      job.error = job.transient
        ? 'Cadangan lokal aman. Sinkronisasi akan dicoba lagi.'
        : (e as Error).message;
      job.status = 'Belum tersinkron';
    } finally {
      job.writing = false;
      refresh();
    }
  }

  function link(view: View, revision: number) {
    if (!user) return;
    bindProject(view.key, user);
    remember(revisionKey(user, view.source.id, view.key), String(revision));
    remember(pending(view.key), '');
    Object.assign(snapshot(view, user), {
      revision,
      status: synced,
      error: undefined,
      latest: undefined,
      transient: false,
    });
    refresh();
  }
  // A project may be closed while the API is unreachable. Keep retrying its
  // already persisted local save even when the user is back on the home page.
  useEffect(() => {
    if (!user) return;
    const resume = () => {
      for (const job of jobs.current.values()) {
        const view = job.latest;
        if (
          !view ||
          view.key === active?.key ||
          !job.transient ||
          job.writing ||
          projectOwner(view.key) !== user
        )
          continue;
        if (read(pending(view.key)) && !view.draft && read('trash-' + view.key) !== '1')
          void sync(job, view, user);
      }
    };
    const timer = window.setInterval(resume, 15000);
    window.addEventListener('online', resume);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', resume);
    };
  }, [user, active?.key]);
  const linked = !!user && !!active && projectOwner(active.key) === user;
  const job = linked ? snapshot(active, user) : undefined;
  useEffect(() => {
    if (!job || !active || !user || active.draft) return;
    function resume() {
      if (!job || !active || !user || job.writing) return;
      if (read(pending(active.key)) && !job.latest) {
        job.latest = active;
        job.retry = true;
      }
      void sync(job, active, user);
    }
    resume();
    const retry = () => {
      if (job.transient) resume();
    };
    const timer = window.setInterval(retry, 15000);
    window.addEventListener('online', retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', retry);
    };
  }, [job, active?.key, active?.draft, user]);
  return {
    saved,
    link,
    linked,
    error: job?.error,
    status:
      active?.draft && job?.status === checking
        ? 'Ada draf pemulihan'
        : (job?.status ?? 'Tersimpan lokal'),
  };
}

type Row = { key: string; name: string; revision: number; updated: string };
export function CloudProjects({
  user,
  restore,
}: {
  user: string;
  restore: (doc: View['source'], revision: number) => Promise<void>;
}) {
  const [items, list] = useState<Row[]>();
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => {
    let mounted = true;
    post('project', { account: user, action: 'list' }).then(
      (data) => {
        if (mounted) list(data.projects);
      },
      () => {
        if (mounted) fail('Daftar proyek akun belum tersedia.');
      },
    );
    return () => {
      mounted = false;
    };
  }, [user]);
  async function download(key: string) {
    wait(true);
    fail('');
    try {
      const data = await post('project', { account: user, action: 'read', key });
      if (!data.payload || data.payload.id !== key) throw Error('Salinan tidak sesuai.');
      await restore(data.payload, data.revision);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Proyek belum berhasil dibuka.');
    } finally {
      wait(false);
    }
  }
  return (
    <section className="account-panel hs-cloud-library tactile-well mb-3 grid max-h-[min(34vh,320px)] gap-2 overflow-auto rounded-xl p-3.5">
      <strong className="text-xs font-bold tracking-wider text-[var(--sk-muted)] uppercase">
        Proyek di akun
      </strong>
      {error && <p role="alert">{error}</p>}
      {!error && !items && <LoadingRows label="Memuat proyek dari akun…" />}
      {!items?.length && items && (
        <small className="text-xs text-[var(--sk-muted)]">Proyek baru akan muncul di sini.</small>
      )}
      {items?.map((row) => (
        <button
          key={row.key}
          className="cloud-project tactile-control flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left"
          type="button"
          disabled={busy}
          aria-description="Buka versi akun sebagai salinan terpisah tanpa menimpa draf di perangkat."
          onClick={() => download(row.key)}
        >
          <span className="min-w-0 flex-1">
            <strong className="block truncate text-sm font-semibold text-[var(--sk-ink)]">
              {row.name}
            </strong>
            <small className="block truncate text-xs text-[var(--sk-muted)]">
              Versi {row.revision} · {new Date(row.updated).toLocaleString('id-ID')}
            </small>
          </span>
          <span className="shrink-0 text-xs font-semibold text-[var(--sk-accent-bot)]">
            Buka salinan
          </span>
        </button>
      ))}
    </section>
  );
}
