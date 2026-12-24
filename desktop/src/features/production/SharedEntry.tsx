import { LoadingRows } from '../../components/layout/Loading';
import { useEffect, useState, type ReactNode } from 'react';
import { get, set, del } from 'idb-keyval';
import type { Doc } from '../../domain/model';
import type { Report } from '../../domain/outputs';
import { Button } from '../../components/ui/button';
import { AccountError, post, signIn, signOut, type Account } from '../account/Account';
import { Messages } from './Messages';
import { CrewMenu } from './CallSheet';
import { roles } from './ShareProject';

type Item = {
  index: number;
  name: string;
  label: string;
  condition: string;
  quantity: number;
  minutes: number;
};
type Response = {
  role: keyof typeof roles;
  state: string;
  label: string;
  division: string;
  revision: number;
  snapshot?: Report;
  items?: Item[];
  ready?: number[];
  payload?: Doc;
};
export type SharedDraft = {
  id: string;
  payload: Doc;
  save: (doc: Doc) => Promise<void>;
  pending: boolean;
};
export function SharedEntry({
  id,
  account,
  editor,
}: {
  id: string;
  account?: Account;
  editor: (draft: SharedDraft) => ReactNode;
}) {
  const [messages, discuss] = useState(false);
  const [view, show] = useState<Response>();
  const [draft, open] = useState<SharedDraft>();
  const [error, warn] = useState('');
  const [notice, say] = useState('');
  const [busy, wait] = useState(false);
  const [stale, setStale] = useState(false);
  const user = account?.account;
  const cache = ['hongscript-draft', user ?? '', id].join('/');
  async function run(job: () => Promise<void>) {
    wait(true);
    warn('');
    say('');
    try {
      await job();
    } catch (e) {
      if (e instanceof AccountError && e.status === 409) setStale(true);
      warn(e instanceof Error ? e.message : 'Periksa koneksi.');
    } finally {
      wait(false);
    }
  }
  async function load() {
    const result: Response = await post('team', { action: 'read', id });
    if (result.role === 'editor' && result.payload) {
      const backup = await get<{ revision: number; payload: Doc }>(cache);
      let revision = backup?.revision ?? result.revision;
      open({
        id,
        payload: backup?.payload ?? result.payload,
        pending: !!backup,
        save: async (payload) => {
          await set(cache, { revision, payload });
          const saved = await post('team', { id, action: 'save', revision, payload });
          revision = saved.revision;
          await del(cache);
        },
      });
    }
    setStale(false);
    show(result);
  }
  useEffect(() => {
    if (user) void run(load);
  }, [user, id]);
  useEffect(() => {
    if (view?.state !== 'active') return;
    let running = true;
    const check = async () => {
      try {
        await post('team', { id, action: 'status' });
      } catch (e) {
        if (running && e instanceof AccountError && e.status === 403) {
          open(undefined);
          show(undefined);
          warn('Akses sudah dicabut.');
          void del(cache);
        }
      }
    };
    const timer = setInterval(check, 30000);
    window.addEventListener('focus', check);
    return () => {
      running = false;
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [view, id, cache]);
  if (user && draft) return editor(draft);
  return (
    <>
      <main
        className="shared-entry"
        data-messages={(messages && view?.state === 'active') || undefined}
      >
        <header>
          <strong>HongScript</strong>
          <a href="/">Beranda</a>
          {view?.state === 'active' && (
            <Button
              aria-description="Buka grup produksi."
              aria-expanded={messages}
              onClick={() => discuss(!messages)}
            >
              Messages
            </Button>
          )}
          {user && (
            <Button aria-description="Akhiri sesi di perangkat ini." onClick={() => run(signOut)}>
              Keluar
            </Button>
          )}
        </header>
        <section className="shared-paper">
          <h1>{view?.label ?? 'Undangan proyek'}</h1>
          {user && <p>{account.email}</p>}
          {view && (
            <p>
              {roles[view.role]} · {view.division}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {stale && (
            <Button
              disabled={busy}
              aria-description="Buang isian yang belum tersimpan dan ambil perubahan terbaru tim."
              onClick={() => run(load)}
            >
              Buang perubahan saya dan muat versi tim
            </Button>
          )}
          {notice && <p role="status">{notice}</p>}
          {!account ? (
            <LoadingRows label="Memeriksa koneksi akun…" />
          ) : !user ? (
            <>
              <p>Masuk dengan email yang diundang.</p>
              <Button
                disabled={busy}
                aria-description="Masuk dengan akun Google penerima."
                onClick={() => run(() => signIn('google'))}
              >
                Masuk dengan Google
              </Button>
            </>
          ) : !view && busy ? (
            <LoadingRows label="Memuat undangan…" />
          ) : view?.state === 'pending' ? (
            <>
              <p>Setelah kamu menerima undangan, pemilik perlu menyetujui aksesmu.</p>
              <div className="flex gap-3">
                <Button
                  variant="primary"
                  disabled={busy}
                  aria-description="Terima undangan lalu tunggu persetujuan pemilik."
                  onClick={() =>
                    run(async () => {
                      await post('team', { id, action: 'accept' });
                      await load();
                    })
                  }
                >
                  Terima undangan
                </Button>
                <Button
                  disabled={busy}
                  aria-description="Tolak undangan ini."
                  onClick={() =>
                    run(async () => {
                      await post('team', { id, action: 'decline' });
                      location.assign('/');
                    })
                  }
                >
                  Tolak
                </Button>
              </div>
            </>
          ) : view?.state === 'active' ? (
            <>
              {view.snapshot && (
                <CrewMenu sheet={view.snapshot}>
                  {view.items?.length ? (
                    <form
                      key={view.revision}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        const items = view.items!.map(({ index }) => ({
                          index,
                          condition: String(data.get('condition' + index)),
                          minutes: Number(data.get('minutes' + index)),
                          quantity: Number(data.get('quantity' + index)),
                        }));
                        void run(async () => {
                          await post('team', {
                            id,
                            action: 'save',
                            revision: view.revision,
                            items,
                          });
                          await load();
                          say('Draf departemen tersimpan. Call Sheet terbit tetap sama.');
                        });
                      }}
                    >
                      <h2>Kebutuhan di draf aktif</h2>
                      {view.items.map((item) => (
                        <fieldset key={item.index}>
                          <legend>
                            {item.label} · {item.name}
                          </legend>
                          <Button
                            type="button"
                            disabled={busy}
                            aria-pressed={view.ready?.includes(item.index) ?? false}
                            aria-description="Perbarui status persiapan untuk pemilik proyek tanpa mengubah lembar terbit."
                            onClick={() =>
                              run(async () => {
                                const result = await post('team', {
                                  id,
                                  action: 'prepare',
                                  index: item.index,
                                  ready: !view.ready?.includes(item.index),
                                });
                                show({ ...view, ready: result.ready });
                              })
                            }
                          >
                            {view.ready?.includes(item.index) ? 'Siap ✓' : 'Tandai siap'}
                          </Button>
                          <label>
                            Jumlah
                            <input
                              name={'quantity' + item.index}
                              required
                              type="number"
                              min="1"
                              max="100000"
                              defaultValue={item.quantity}
                              aria-description="Jumlah yang dibutuhkan untuk adegan ini."
                              data-example="2"
                            />
                          </label>
                          <label>
                            Persiapan (menit)
                            <input
                              name={'minutes' + item.index}
                              required
                              type="number"
                              min="0"
                              max="1440"
                              defaultValue={item.minutes}
                              aria-description="Waktu persiapan untuk kebutuhan ini."
                              data-example="30"
                            />
                          </label>
                          <label>
                            Kondisi
                            <input
                              name={'condition' + item.index}
                              maxLength={500}
                              defaultValue={item.condition}
                              aria-description="Kondisi yang perlu disiapkan."
                              data-example="Baju basah"
                            />
                          </label>
                        </fieldset>
                      ))}
                      <Button
                        variant="primary"
                        type="submit"
                        disabled={busy || stale || !view.items.length}
                        aria-description="Simpan perubahan kebutuhan departemen ke draf proyek."
                      >
                        Simpan kebutuhan
                      </Button>
                    </form>
                  ) : null}
                </CrewMenu>
              )}
            </>
          ) : (
            <>
              {view && <p>Menunggu persetujuan pemilik.</p>}
              <Button
                disabled={busy}
                aria-description="Periksa status undangan pada server."
                onClick={() => run(load)}
              >
                Periksa akses
              </Button>
            </>
          )}
        </section>
      </main>
      {view?.state === 'active' && <Messages open={messages} close={() => discuss(false)} />}
    </>
  );
}
