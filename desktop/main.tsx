import { practice } from './production/practice';
import templateRaw from './production/zona.json';
import type { Project } from './production/model';
import { Field } from './production/Field.tsx';
import {
  Directory,
  NewScene,
  NewProject,
  Bank,
  SchedulePage,
  Archives,
  Contacts,
} from './production/Workspace';
import { addScene } from './production/projects';
import { inspectJSON } from './data';
import { sheets, name, takeMatch } from './production/model';
import { SourceManager } from './production/Sources';
import { SquaresFour, Plus } from '@phosphor-icons/react';
import './workspace.css';
import { Units } from './production/Units.tsx';
import { Ask } from './production/Ask';
import { AccountMenu, served, useAccount } from './production/Account';
import {
  UserCircle,
  FilmSlate,
  ClipboardText,
  ArrowsClockwise,
  Stack,
  ListBullets,
} from '@phosphor-icons/react';
import { Pilot } from './production/Pilot.tsx';
import { Board } from './production/Board';
import type { Proposal } from './production/revisions';
import { Split, Details, SceneEdit } from './production/Editor';
import { DayForm, CastForm, CueForm, ActualForm } from './production/Day';
import { Documents, type Action } from './production/Documents';
import { update, prod } from './production/model';
import { reflect } from './production/view';
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { Modal } from './production/Modal';
import { Tabs } from '@base-ui/react/tabs';
import {
  FolderOpen,
  MagnifyingGlass,
  ArrowCounterClockwise,
  ArrowClockwise,
  FloppyDisk,
  Export,
  CalendarBlank,
  CaretDown,
  ArrowUpRight,
} from '@phosphor-icons/react';
import { invoke } from '@tauri-apps/api/core';
import icon from '../assets/app-icon.png';
import { Scenes } from './Scenes';
import {
  mod,
  native,
  dayKey,
  load,
  create,
  matches,
  label,
  save,
  list,
  clock,
  date,
  read,
  remember,
  type Scene,
  type View,
  type Preview,
  type Copy,
  title as titleCase,
} from './data';
import './studio.css';
import './app.css';
import './production.css';
import { publish } from './production/revisions';
import { configureDesktop } from './src/desktop';
import { configureWeb } from './src/web';
import { configurePad } from './src/ipad';
import './src/ipad/pad.css';
import './modern.css';
import './crew.css';
import { Planner } from './production/Planner';
import { ScriptImport } from './production/ScriptImport';
import { Rows, PlayCircle } from '@phosphor-icons/react';
if (native) configureDesktop();
else configureWeb();
if (
  /iPad/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
)
  configurePad();

const tabs = ['Breakdown', 'Call sheet', 'Continuity', 'Departemen'];
const commands = [
  ['Lembar set', 'Baca revisi per divisi'],
  ['Menu produksi', 'Semua halaman'],
  ['Proyek lokal', 'Salinan dan pemulihan JSON'],
  ['Proyek baru', 'Mulai dari scene pertama'],
  ['Urutan naskah', 'Episode dan set'],
  ['Tambah scene', 'Sisip scene'],
  ['Sumber Tanya', 'Naskah, transkrip dan catatan'],
  ['Kalender', 'Hari syuting dan perjalanan'],
  ['Bentrok', 'Pemain dan alat'],
  ['Tim & kontak', 'Direktori kru'],
  ['Log kamera', 'Semua take'],
  ['Arsip revisi', 'Versi yang ditetapkan'],
  ['Tanya HongScript', 'Asisten produksi'],
  ['Lintas unit', 'Pesan alat, pemain dan tautkan HongFilms Log'],
  ['Pilot', 'Pengukuran tugas astrada, wardrobe dan makeup'],
  ['DOOD', 'Rekap Hari Kerja · Day Out of Days'],
  ['Boneyard', 'Cadangan'],
  ['Day Break', 'Tutup Hari · Batas hari'],
  ['Stripboard', 'Papan Jadwal'],
  ['Breakdown Sheet', 'Breakdown Naskah'],
  ['Element Manager', 'Bank Elemen'],
  ['Reports', 'Laporan · Ekspor'],
  ['Legenda strip', 'Warna · INT/EXT · 1/8 halaman'],
  ['Call sheet', 'Panggilan pemain'],
  ['Continuity', 'Catatan scene'],
  ['Departemen', 'Kebutuhan harian'],
];
const preferred = (view: View) =>
  view.scenes.find((s) => s.id === read('scene-' + view.key)) ??
  (prod(view.source).example ? view.scenes.find((s) => s.no === '29B') : undefined) ??
  view.scenes[0];
const errors = (e: unknown) =>
  e instanceof DOMException && ['QuotaExceededError', 'SecurityError'].includes(e.name)
    ? 'Penyimpanan tidak tersedia atau penuh. Cadangkan proyek sebagai JSON.'
    : e instanceof Error
      ? e.message
      : String(e);
const fileTitles: Record<string, string> = {
  pdf: 'PDF breakdown scene',

  json: 'Proyek JSON',
  csv: 'Rekap breakdown CSV',
};

const viewIcons = [FilmSlate, ClipboardText, ArrowsClockwise, Stack];

function App() {
  const [planning, plan] = useState(true);
  const [guide, teach] = useState(false);
  const [resuming, resume] = useState(false);
  const [ready, setReady] = useState(false);
  const [v, setView] = useState<View>(),
    [id, select] = useState(''),
    [tab, show] = useState('Breakdown');
  const [mode, preset] = useState(read('appearance') === 'Classic' ? 'Classic' : 'Modern');
  const [filter, filterBy] = useState(''),
    [group, groupBy] = useState(''),
    [dialog, open] = useState(''),
    [info, notify] = useState('');
  const [history, undoStack] = useState<View[]>([]),
    [redo, redoStack] = useState<View[]>([]);
  const [base, baseline] = useState<View>();
  const [copies, setCopies] = useState<Copy[]>([]),
    [incoming, review] = useState<Preview & { text: string }>();
  const [search, query] = useState(''),
    [index, highlight] = useState(0),
    [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [proposal, proposeChange] = useState<Proposal>();
  const [railOpen, setRailOpen] = useState(false);
  const askTrigger = useRef<HTMLButtonElement>(null);
  const mobileMenu = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  const modern = mode === 'Modern';
  const drawer = modern && asking;
  useEffect(() => {
    if (!drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      const trigger = mobileMenu.current?.getClientRects().length ? mobileMenu : askTrigger;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [drawer]);
  function toggleAsk() {
    plan(false);
    setAsking((x) => !x);
  }
  const { account, offline, refresh } = useAccount();
  useEffect(() => {
    if (!served) return;
    const url = new URL(location.href);
    if (url.searchParams.get('login') === 'failed') {
      notify('Login dibatalkan atau gagal. Proyek lokal tetap tersedia.');
      window.history.replaceState(null, '', url.pathname);
    }
  }, []);
  const saved = useRef(Promise.resolve());
  const pendingDraft = useRef<string | null>(null);
  const s = v?.scenes.find((sh) => sh.id === id) ?? v?.scenes[0];
  const dirty = v !== base;
  function close() {
    proposeChange(undefined);
    open('');
    warn('');
    review(undefined);
    query('');
    highlight(0);
  }
  function go(sh: Scene) {
    setRailOpen(false);
    if (group !== dayKey(sh)) groupBy(dayKey(sh));
    if (!matches(sh, filter)) filterBy('');
    select(sh.id);
    close();
    show('Breakdown');
    document.querySelector('main')?.scrollTo(0, 0);
  }
  function activate(view: View, returning = false) {
    plan(read('surface-' + view.key) !== 'set');
    teach(false);
    resume(returning && !!view.scenes.length && !view.draft && read('always') !== 'yes');
    setAsking(false);
    setView(view);
    baseline(view);
    undoStack([]);
    redoStack([]);
    filterBy('');
    if (view.scenes.length) {
      go(preferred(view));
      const last = read('tab-' + view.key);
      if (last && tabs.includes(last)) show(last);
      filterBy(read('filter-' + view.key) || '');
    } else {
      select('');
      groupBy('');
      close();
    }
    if (view.key === 'volatile')
      notify('Penyimpanan browser terkunci. Unduh salinan JSON untuk menyimpan perubahan.');
    if (view.draft) open('Pemulihan');
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      await fn();
    } catch (e) {
      warn(errors(e));
    } finally {
      wait(false);
    }
  }
  async function library() {
    open('Proyek lokal');
    setCopies(await list());
  }
  async function shortPractice() {
    const doc = practice(templateRaw as unknown as Project);
    const key = await create(JSON.stringify(doc));
    activate(await load(key));
  }
  async function example() {
    try {
      const demo = await load(await create());
      activate(demo);
    } catch (err) {
      if (native) throw err;
      const view = await load('zona');
      if (view.key !== 'volatile') throw err;
      activate(view);
    }
  }
  useEffect(() => {
    void run(async () => {
      try {
        const available = await list();
        setCopies(available);
        const last = read(native ? 'last' : 'last-web');
        if (last && available.some((x) => x.key === last)) activate(await load(last), true);
      } catch (err) {
        warn('Gagal membuka penyimpanan lokal. ' + errors(err));
      } finally {
        setReady(true);
      }
    });
  }, []);
  useEffect(() => {
    if (!v || !s) return;
    remember('scene-' + v.key, s.id);
    remember('tab-' + v.key, tab);
    remember('filter-' + v.key, filter);
  }, [v?.key, s?.id, tab, filter]);
  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => notify(''), 5500);
    return () => clearTimeout(t);
  }, [info]);
  const change: Action = (fn, note) => {
    if (!v) return;
    try {
      commit(reflect(v, update(v.source, fn)));
      if (note) notify(note);
    } catch (e) {
      warn(errors(e));
    }
  };
  function commit(next: View) {
    if (!v) return;
    undoStack([...history.slice(-79), v]);
    redoStack([]);
    const target = next.scenes.find((r) => r.id === id) ?? next.scenes[0];
    select(target?.id || '');
    groupBy(target ? dayKey(target) : '');
    if (target && !matches(target, filter)) filterBy('');
    setView(next);
    close();
  }
  function revert(forward: boolean) {
    if (!v) return;
    const stack = forward ? redo : history;
    const next = stack.at(-1);
    if (!next) return;
    if ((prod(next.source).archives?.length ?? 0) < (prod(v.source).archives?.length ?? 0)) {
      notify('Arsip tetap tersimpan. Buat koreksi pada draf baru.');
      return;
    }
    if (forward) {
      undoStack([...history, v]);
      redoStack(stack.slice(0, -1));
    } else {
      redoStack([...redo, v]);
      undoStack(stack.slice(0, -1));
    }
    const target = next.scenes.find((r) => r.id === id) ?? next.scenes[0];
    select(target?.id || '');
    groupBy(target ? dayKey(target) : '');
    setView(next);
  }
  // Serialize draft and explicit writes. An older draft must never win over Save.
  function persist(view: View, draft: boolean) {
    const result = saved.current.then(() => save(view, draft));
    saved.current = result.catch(() => {});
    return result;
  }
  useEffect(() => {
    if (!v || v.key === 'volatile' || (!dirty && pendingDraft.current !== v.key)) return;
    pendingDraft.current = dirty ? v.key : null;
    persist(v, true).catch((e) => warn('Draf gagal disimpan. ' + errors(e)));
  }, [v, dirty]);
  function leave() {
    if (!v || busy) return;
    if (v.key === 'volatile' && dirty) {
      open('Reports');
      return;
    }
    void run(async () => {
      if (dirty) await persist(v, false);
      pendingDraft.current = null;
      remember(native ? 'last' : 'last-web', '');
      setView(undefined);
      baseline(undefined);
      resume(false);
      teach(false);
      close();
      setCopies(await list());
    });
  }
  function store() {
    if (!v || !dirty) return;
    if (v.key === 'volatile') {
      open('Reports');
      return;
    }
    void run(async () => {
      try {
        await persist(v, false);
      } catch (e) {
        throw Error('Gagal menyimpan. Perubahan masih terbuka. ' + errors(e));
      }
      pendingDraft.current = null;
      baseline(v);
      notify(native ? 'Salinan tersimpan di perangkat.' : 'Perubahan tersimpan di browser ini.');
    });
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key === 'Escape' && !dialog && asking) {
        setAsking(false);
        return;
      }
      if (e.key === 'Escape' && !dialog && !asking) setRailOpen(false);
      if (!e.metaKey && !e.ctrlKey) return;
      const key = e.key.toLowerCase();
      if (dialog || !v || !s || resuming || document.querySelector('.popup')) return;
      if (key === 'k') {
        e.preventDefault();
        open('Cari perintah atau scene');
      }
      if (key === 's') {
        e.preventDefault();
        store();
      }
      if (
        key === 'z' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        revert(e.shiftKey);
      }
      if (key === 'j') {
        e.preventDefault();
        toggleAsk();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  function choose(command: string) {
    close();
    if (command === 'Tanya HongScript') {
      plan(false);
      setAsking(true);
      return;
    }
    if (command === 'Proyek lokal') {
      void run(library);
      return;
    }
    if (command === 'Proyek baru' && dirty) {
      notify('Simpan perubahan dahulu.');
      return;
    }
    if (command === 'Boneyard') {
      groupBy('Cadangan');
      filterBy('');
      const sh = v?.scenes.find((sh) => sh.reserve);
      if (sh) go(sh);
      else notify('Cadangan kosong.');
      return;
    }
    if (command === 'Breakdown Sheet') {
      show('Breakdown');
      return;
    }
    if (tabs.includes(command)) {
      plan(false);
      show(command);
      return;
    }
    open(command);
  }
  const choices = [
    ...commands
      .filter((row) => row.join(' ').toLowerCase().includes(search.toLowerCase()))
      .map(([cmd, t]) => ({ name: cmd + '   ·   ' + t, action: () => choose(cmd) })),
    ...(v?.scenes ?? [])
      .filter((sh) => matches(sh, search))
      .sort(
        (a, b) =>
          Number(b.no.toLowerCase() === search.toLowerCase()) -
          Number(a.no.toLowerCase() === search.toLowerCase()),
      )
      .map((sh) => ({
        name: sh.ep + '   /   Scene ' + sh.no + '   ·   ' + label(sh),
        action: () => go(sh),
      })),
  ];
  const groupNames = [...new Set(v?.scenes.map(dayKey))];
  const rows =
    v?.scenes.filter((sh) => (filter ? matches(sh, filter) : dayKey(sh) === group)) ?? [];

  const anyChanges = v && dirty && (
    <p className="alert">Simpan perubahan sebelum berganti proyek.</p>
  );
  async function inspect(file: File) {
    const text = await file.text();
    try {
      const r = await inspectJSON(text);
      review({ ...r, text });
    } catch {
      throw Error('Berkas JSON tidak valid. Proyek aktif tetap aman. Pilih cadangan lain.');
    }
  }
  function sceneLink(sh: Scene) {
    return (
      <button key={sh.id} className="linkrow" onClick={() => go(sh)}>
        <b>
          {sh.ep} / {sh.no}
        </b>
        <span>{label(sh)}</span>
        <small>{dayKey(sh)}</small>
        <ArrowUpRight />
      </button>
    );
  }
  const [work, refreshWork] = useState<Pick<View, 'labels' | 'work'>>();
  useEffect(() => {
    if (!v || dialog !== 'DOOD' || !native) return;
    let cancelled = false;
    refreshWork(undefined);
    void invoke<Pick<View, 'labels' | 'work'>>('work', { source: v.source })
      .then((w) => {
        if (!cancelled) refreshWork(w);
      })
      .catch((e) => warn(errors(e)));
    return () => {
      cancelled = true;
    };
  }, [dialog, v]);
  const popup = dialog && (
    <Modal
      key={dialog}
      name={
        dialog === 'Reports'
          ? 'Ekspor'
          : dialog === 'Stripboard'
            ? 'Papan jadwal · Stripboard'
            : dialog === 'Lembar set'
              ? 'Lembar kru'
              : dialog === 'Tambah scene'
                ? 'Tambah adegan'
                : dialog === 'Day Break'
                  ? 'Tutup Hari · Day Break'
                  : dialog.split('|')[0]
      }
      close={close}
    >
      {dialog === 'Impor naskah' && v && (
        <ScriptImport
          p={v.source}
          apply={(fn) =>
            run(async () => {
              const next = reflect(v, update(v.source, fn));
              await persist(next, false);
              activate(next);
              notify('Adegan hasil impor tersimpan.');
            })
          }
        />
      )}
      {dialog === 'Pilot' && <Pilot />}
      {dialog === 'Menu produksi' && (
        <>
          {!planning && (
            <button
              className="solid"
              onClick={() => {
                close();
                plan(true);
                remember('surface-' + v!.key, 'planner');
              }}
            >
              <Rows /> Kembali ke penjadwalan
            </button>
          )}
          <Directory open={open} library={() => run(library)} />
          <div className="actions">
            <button className="outline" onClick={() => open('Cari perintah atau scene')}>
              Cari perintah atau adegan
            </button>
            <label className="inline">
              <input
                type="checkbox"
                defaultChecked={read('always') === 'yes'}
                onChange={(e) => remember('always', e.target.checked ? 'yes' : 'no')}
              />
              Selalu buka layar terakhir
            </label>
            <button
              className="outline"
              onClick={() => {
                const next = mode === 'Modern' ? 'Classic' : 'Modern';
                preset(next);
                remember('appearance', next);
              }}
            >
              Tampilan {mode === 'Modern' ? 'Classic' : 'Modern'}
            </button>
            <button className="outline" onClick={() => choose('Tanya HongScript')}>
              Tanya
            </button>
            {served && (
              <button className="outline" onClick={() => open('Ruang kerja')}>
                Ruang kerja
              </button>
            )}
          </div>
        </>
      )}
      {dialog === 'Proyek baru' && (
        <NewProject
          busy={busy}
          create={(p) => run(async () => activate(await load(await create(JSON.stringify(p)))))}
        />
      )}
      {dialog === 'Proyek lokal' && (
        <>
          {anyChanges}
          <p className="desc">
            Proyek disimpan di perangkat ini. Cadangkan JSON sebelum berganti perangkat atau
            membersihkan data browser. Berkas kerja berisi data pribadi.
          </p>
          <fieldset disabled={busy || (dirty && !!v)}>
            <div className="actions">
              <button className="solid" onClick={() => open('Proyek baru')}>
                Proyek baru
              </button>
              <button className="outline" onClick={() => run(example)}>
                Coba proyek contoh
              </button>
              <label className="file">
                Buka cadangan (.json / .mmsj)
                <input
                  type="file"
                  accept=".json,.mmsj"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    review(undefined);
                    if (f) void run(() => inspect(f));
                  }}
                />
              </label>
            </div>
            {incoming ? (
              <>
                <h3>{incoming.name}</h3>
                {incoming.summary.map((t) => (
                  <p key={t}>{t}</p>
                ))}
                <p className="desc">
                  Nomor memakai teks. Episode mengikuti sequence. Strip dan elemen tetap tertaut
                  lewat ID.
                </p>
                {incoming.issues.map((t, i) => (
                  <p className="alert" key={i}>
                    {t}
                  </p>
                ))}
                <div className="actions">
                  <button onClick={() => review(undefined)}>Batal</button>
                  <button
                    disabled={!!incoming.issues.length}
                    className="solid"
                    onClick={() =>
                      run(async () => activate(await load(await create(incoming.text))))
                    }
                  >
                    Buat salinan baru
                  </button>
                </div>
              </>
            ) : (
              copies.map((c) => (
                <div className="line project" key={c.key}>
                  <button onClick={() => run(async () => activate(await load(c.key)))}>
                    {c.name} · {c.key.slice(0, 6)}
                  </button>
                  {c.draft && (
                    <button onClick={() => run(async () => activate(await load(c.key, 'draft')))}>
                      Pulihkan draf
                    </button>
                  )}
                  {c.backup && (
                    <button onClick={() => run(async () => activate(await load(c.key, 'bak')))}>
                      Buka cadangan
                    </button>
                  )}
                </div>
              ))
            )}
          </fieldset>
          {v?.report && (
            <div className="meta">
              <h3>Saat diimpor</h3>
              {v.report.summary.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          )}
        </>
      )}
      {dialog === 'Pemulihan' && v && (
        <>
          <p className="desc">
            Ada draf lokal yang belum disimpan. Pemulihan membuat salinan terpisah.
          </p>
          <div className="actions">
            <button onClick={close}>Nanti</button>
            <button
              className="solid"
              onClick={() => run(async () => activate(await load(v.key, 'draft')))}
            >
              Pulihkan draf
            </button>
          </div>
        </>
      )}
      {dialog === 'Cari perintah atau scene' && (
        <>
          <input
            type="search"
            aria-label="Cari perintah atau scene"
            placeholder="DOOD, Boneyard, Day Break, 29B…"
            value={search}
            onChange={(e) => {
              query(e.target.value);
              highlight(0);
              document.querySelector('.choices')?.scrollTo(0, 0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                choices[index]?.action();
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const i = Math.max(
                  0,
                  Math.min(choices.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)),
                );
                highlight(i);
                document.getElementById('opt' + i)?.scrollIntoView({ block: 'nearest' });
              }
            }}
          />
          <div className="choices">
            {choices.length
              ? choices.map((row, i) => (
                  <button
                    id={'opt' + i}
                    key={i}
                    onClick={row.action}
                    className={i === index ? 'solid' : ''}
                  >
                    {row.name}
                  </button>
                ))
              : 'Tidak ada hasil.'}
          </div>
          <small>
            ↑ ↓ Pilih · Enter Buka · Esc Tutup · {mod}+S Simpan · {mod}+Z Urungkan
          </small>
        </>
      )}
      {v && dialog === 'Tambah scene' && (
        <NewScene
          v={v}
          s={s}
          add={(spec, day, after) => {
            try {
              let sid = '';
              const doc = update(v.source, (p) => {
                sid = addScene(p, spec, day, after);
              });
              const next = reflect(v, doc);
              if (!s) {
                void run(async () => {
                  await persist(next, false);
                  activate(next);
                  notify('Adegan tersimpan di Belum terjadwal.');
                });
                return;
              }
              commit(next);
              go(next.scenes.find((sh) => sh.id === sid)!);
              notify('Scene ditambahkan pada draf.');
            } catch (e) {
              warn(errors(e));
            }
          }}
        />
      )}
      {v && s && (
        <>
          {dialog === 'Lembar set' && (
            <Field p={v.source} day={s.slot?.day || 1} signed={!!account?.account} />
          )}
          {dialog === 'Lintas unit' && <Units p={v.source} id={id} change={change} />}
          {dialog === 'Edit scene' && <SceneEdit p={v.source} id={id} change={change} />}
          {dialog === 'Pecah scene' && <Split p={v.source} id={id} change={change} />}
          {dialog === 'Rincian divisi' && <Details p={v.source} id={id} change={change} />}
          {dialog === 'Buat acuan' && <CueForm p={v.source} id={id} change={change} />}
          {dialog.startsWith('Aktual|') && (
            <ActualForm
              p={v.source}
              id={id}
              change={change}
              cue={prod(v.source).cues.find((c) => c.id === dialog.slice(7))!}
            />
          )}
          {dialog === 'Jam kerja' && s.slot && (
            <DayForm p={v.source} day={s.slot.day} change={change} />
          )}
          {dialog.startsWith('Panggilan|') && s.slot && (
            <CastForm
              cancel={close}
              p={v.source}
              day={s.slot.day}
              person={dialog.slice(10)}
              change={change}
            />
          )}
          {dialog === 'Reports' && (
            <Documents
              p={v.source}
              initial={s.slot?.day || 1}
              change={change}
              extras={Object.entries(fileTitles).map(([format, t]) => (
                <button
                  key={format}
                  disabled={busy}
                  className="linkrow"
                  onClick={() =>
                    run(async () => {
                      const dest = await invoke<string>('export', {
                        key: v.key,
                        source: v.source,
                        scene: s.id,
                        format,
                      });
                      close();
                      notify('Diekspor ke ' + dest);
                    })
                  }
                >
                  {t}
                  <Export />
                </button>
              ))}
            />
          )}
          {dialog === 'Legenda strip' && (
            <>
              <p className="desc">
                Warna pada Classic mengikuti aturan papan. Panjang halaman memakai kelipatan 1/8.
                Estimasi menunjukkan waktu syuting.
              </p>
              {Array.from(new Map(v.scenes.map((sh) => [sh.ie + sh.time, sh])).values()).map(
                (sh) => (
                  <div key={sh.id} className="row">
                    <span style={{ background: sh.bg, color: sh.ink, padding: 8 }}>
                      {sh.ie.toUpperCase()} · {sh.time}
                    </span>
                    <b>{label(sh)}</b>
                  </div>
                ),
              )}
            </>
          )}
          {dialog === 'DOOD' && (
            <>
              <p className="desc">Rekap Hari Kerja · Waktu kerja dan hold pemain</p>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Pemain</th>
                      <th>Kerja</th>
                      <th>Hold</th>
                      {(work ?? v).labels.map((d, i) =>
                        /^\d+$/.test(d) ? <th key={i}>H{d}</th> : null,
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(work ?? v).work.map((p, i) => (
                      <tr key={i}>
                        <td>{titleCase(p.name)}</td>
                        <td>{p.work}</td>
                        <td>{p.hold}</td>
                        {p.days.map((d, j) =>
                          /^\d+$/.test((work ?? v).labels[j]) ? <td key={j}>{d || '–'}</td> : null,
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {['Day Break', 'Stripboard'].includes(dialog) && (
            <Board
              v={v}
              active={s}
              go={go}
              initial={proposal}
              apply={(q) => {
                commit(reflect(v, q));
                notify('Draf diperbarui. Simpan untuk mempertahankannya.');
              }}
            />
          )}
          {dialog === 'Element Manager' && <Bank v={v} s={s} change={change} open={open} go={go} />}
          {dialog === 'Urutan naskah' && (
            <>
              <button className="outline" onClick={() => open('Tambah scene')}>
                Tambah scene
              </button>
              {sheets(v.source).map((row) => (
                <div className="meta" key={row.id}>
                  {sceneLink(v.scenes.find((x) => x.id === row.id)!)}
                  <p>{row.synopsis || 'Belum ada sinopsis.'}</p>
                </div>
              ))}
            </>
          )}
          {dialog === 'Log kamera' && (
            <>
              {!v.source.contents.takes.length && (
                <p>Belum ada take. Buka Continuity untuk mencatat hasil aktual.</p>
              )}
              {sheets(v.source).map((row) => {
                const takes = v.source.contents.takes.filter((t) => takeMatch(v.source, row, t));
                return takes.length ? (
                  <section className="meta" key={row.id}>
                    <h3>
                      {name(v.source, row.sequence)} / {row.scenes}
                    </h3>
                    {takes.map((t, i) => (
                      <button
                        key={i}
                        className="linkrow"
                        onClick={() => {
                          go(v.scenes.find((x) => x.id === row.id)!);
                          show('Continuity');
                        }}
                      >
                        Shot {t.shot} · Take {t.take} · {t.good} <small>{t.file_name}</small>
                      </button>
                    ))}
                  </section>
                ) : null;
              })}
            </>
          )}
          {dialog === 'Tim & kontak' && <Contacts p={v.source} change={change} />}
          {dialog === 'Arsip revisi' && <Archives p={v.source} open={open} />}
          {dialog === 'Sumber Tanya' && <SourceManager p={v.source} id={id} change={change} />}
          {['Kalender', 'Bentrok'].includes(dialog) && (
            <SchedulePage
              v={v}
              s={s}
              open={open}
              go={go}
              conflict={dialog === 'Bentrok'}
              review={(r) => {
                proposeChange(r);
                open('Stripboard');
              }}
            />
          )}
          {dialog === 'Ruang kerja' && (
            <AccountMenu
              key={account?.account || 'guest'}
              view={v}
              account={account}
              dirty={dirty}
              offline={offline}
              refresh={refresh}
              open={open}
              restore={async (doc, rememberRevision) => {
                const check = await inspectJSON(JSON.stringify(doc));
                if (check.issues.length) throw Error(check.issues[0]);
                const key = crypto.randomUUID();
                const copy = reflect({ ...v, key, name: doc.name }, doc);
                await persist(copy, false);
                rememberRevision(key);
                activate(await load(key));
                notify('Salinan akun dibuka di perangkat ini.');
              }}
            />
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
  if (!ready) return <main>Membuka proyek…</main>;
  const projectButton = (
    <button className="project-access" onClick={() => run(library)}>
      <FolderOpen size={18} /> Proyek
    </button>
  );
  if (!v || !s || resuming)
    return (
      <main className="start-screen hp-start">
        <div className="hp-welcome">
          <div className="hp-welcome-art" aria-hidden="true">
            <div className="hp-wordmark">
              <img src={icon} width="38" height="38" alt="" />
              HongScript
            </div>
            <div className="hp-slats">
              <div>
                <FilmSlate size={22} /> HARI 01 <small>3 ADEGAN</small>
              </div>
              <div>
                <b>03</b>
                <span>Kedai Ratih</span> INT <span>SIANG</span>
              </div>
              <div>
                <b>12</b>
                <span>Kedai Ratih</span> INT <span>SIANG</span>
              </div>
              <div>
                <b>14A</b>
                <span>Halaman</span> EXT <span>MALAM</span>
              </div>
            </div>
            <div className="hp-foot">
              BREAKDOWN &nbsp; / &nbsp; PENJADWALAN &nbsp; / &nbsp; PRODUKSI
            </div>
          </div>
          <section>
            <div className="line hp-home-brand">
              <div className="brand">
                <img src={icon} width="35" alt="" />
                HongScript
              </div>
              {v && projectButton}
            </div>
            {!v ? (
              <>
                <h1>Mulai dari mana?</h1>
                <p>Bedah naskah, susun jadwal syuting, lalu siapkan lembar kru.</p>
                <div className="actions">
                  <button className="solid" onClick={() => open('Proyek baru')}>
                    <Plus size={18} />
                    Buat proyek
                  </button>
                  <button className="outline" onClick={() => run(library)}>
                    <FolderOpen size={18} />
                    Buka proyek
                  </button>
                </div>
                <button className="text" onClick={() => run(example)} disabled={busy}>
                  Coba proyek contoh <ArrowUpRight />
                </button>
                <button
                  className="hp-learn"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await example();
                      teach(true);
                    })
                  }
                >
                  <PlayCircle size={23} weight="fill" />{' '}
                  <span>
                    Belajar dengan contoh<small>14 bab mengikuti alur video MMS</small>
                  </span>
                  <CaretDown size={15} />
                </button>
                <button
                  className="hp-learn hp-practice"
                  disabled={busy}
                  onClick={() => run(shortPractice)}
                >
                  <FilmSlate size={23} />
                  <span>
                    Latihan Kunci Terakhir<small>4 adegan · Atasi bentrok jadwal Bima</small>
                  </span>
                  <CaretDown size={15} />
                </button>
                <a
                  className="hs-tutorial"
                  href="./tutorial/index.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  <PlayCircle size={20} weight="fill" />
                  Tonton tutorial HongScript <ArrowUpRight />
                </a>
                <p className="desc">
                  Menerima jadwal kru? Buka PDF atau pesan WhatsApp dari produksi. Berkas JSON hanya
                  untuk pengelola proyek.
                </p>
              </>
            ) : (
              <>
                <h1>
                  {prod(v.source).example ? 'Contoh · ' : ''}
                  {v.name}
                </h1>
                {!s ? (
                  <>
                    <h2>Isi adegan pertama</h2>
                    <p>
                      Proyek tersimpan di perangkat ini. Tentukan tanggal saat jadwal sudah siap.
                    </p>
                    <div className="actions">
                      <button className="solid" onClick={() => open('Tambah scene')}>
                        Ketik adegan
                      </button>
                      <button className="outline" onClick={() => open('Impor naskah')}>
                        Impor naskah
                      </button>
                      <button
                        onClick={() => {
                          remember(native ? 'last' : 'last-web', '');
                          setView(undefined);
                          baseline(undefined);
                        }}
                      >
                        Nanti saja
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      {dayKey(s)} · {date(s.slot?.date || null)} · Draf {prod(v.source).revision}
                    </p>
                    <button className="solid" onClick={() => resume(false)}>
                      Lanjutkan{' '}
                      {tab === 'Call sheet' && s.slot
                        ? 'jadwal Hari ' + s.slot.day
                        : 'adegan ' + s.no}
                    </button>
                    <label className="inline">
                      <input
                        type="checkbox"
                        defaultChecked={read('always') === 'yes'}
                        onChange={(e) => remember('always', e.target.checked ? 'yes' : 'no')}
                      />
                      Selalu buka layar terakhir
                    </label>
                  </>
                )}
              </>
            )}
            {popup}
            {!dialog && error && <p role="alert">{error}</p>}
          </section>
        </div>
      </main>
    );
  if (planning)
    return (
      <>
        <Planner
          key={v.key}
          v={v}
          s={s}
          dirty={dirty}
          busy={busy}
          store={store}
          leave={leave}
          canUndo={!!history.length}
          canRedo={!!redo.length}
          undo={() => revert(false)}
          redo={() => revert(true)}
          guide={guide}
          setGuide={teach}
          open={(key) => {
            if (key === 'Proyek lokal') void run(library);
            else open(key);
          }}
          copyProject={(doc) =>
            void run(async () => activate(await load(await create(JSON.stringify(doc)))))
          }
          apply={(doc, note) => {
            commit(reflect(v, doc));
            notify(note || 'Perubahan diterapkan ke draf.');
          }}
          pick={(sid) => {
            const scene = v.scenes.find((r) => r.id === sid);
            if (scene) go(scene);
          }}
          work={(target) => {
            remember('surface-' + v.key, 'set');
            plan(false);
            show(target);
          }}
        />
        {popup}
        {!dialog && (error || info) && (
          <button
            className="toast"
            role="status"
            onClick={() => {
              notify('');
              warn('');
            }}
          >
            {error || info}
          </button>
        )}
      </>
    );
  return (
    <div data-preset={mode}>
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          setRailOpen(false);
          show(String(value));
        }}
      >
        <header inert={drawer}>
          <div className="brand">
            <img src={icon} alt="" width="35" height="35" />
            HongScript
          </div>
          <div className="mobile-workbar">
            <button
              aria-label="Kembali ke penjadwalan"
              onClick={() => {
                plan(true);
                remember('surface-' + v.key, 'planner');
              }}
            >
              <Rows size={20} />
            </button>
            {projectButton}
            <button
              className="mobile-project"
              aria-controls="project-rail"
              aria-expanded={railOpen}
              onClick={() => setRailOpen(!railOpen)}
            >
              <ListBullets size={16} />
              <strong>
                {railOpen ? 'Daftar adegan' : (prod(v.source).example ? 'Contoh · ' : '') + v.name}
              </strong>
              <CaretDown size={14} />
            </button>
            <button className="solid" disabled={!dirty || busy} onClick={store}>
              Simpan
            </button>
            <button
              ref={mobileMenu}
              aria-label="Menu produksi"
              onClick={() => open('Menu produksi')}
            >
              <SquaresFour size={20} />
            </button>
          </div>
          <Tabs.List className="segments views" aria-label="Lembar produksi">
            {tabs.map((t, i) => {
              const Icon = viewIcons[i];
              return (
                <Tabs.Tab key={t} value={t}>
                  {modern && Icon && <Icon size={17} aria-hidden="true" />}
                  <span className="full-tab">{t}</span>
                  <span className="short-tab">
                    {
                      {
                        Breakdown: 'Adegan',
                        'Call sheet': 'Hari',
                        Continuity: 'Continuity',
                        Departemen: 'Divisi',
                      }[t]
                    }
                  </span>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
          <div className="tools">
            <button
              className="hp-back"
              onClick={() => {
                plan(true);
                remember('surface-' + v.key, 'planner');
              }}
            >
              <Rows /> Papan
            </button>
            <ToggleGroup
              className="segments preset"
              aria-label="Tampilan"
              value={[mode]}
              onValueChange={(values) => {
                if (values[0]) {
                  preset(values[0]);
                  remember('appearance', values[0]);
                }
              }}
            >
              {['Classic', 'Modern'].map((m) => (
                <Toggle key={m} value={m}>
                  {m}
                </Toggle>
              ))}
            </ToggleGroup>
            <button
              ref={askTrigger}
              className="ask"
              title={'Tanya HongScript · ' + mod + '+J'}
              aria-expanded={asking}
              onClick={toggleAsk}
            >
              <img width="20" height="20" src={icon} alt="" />
              Tanya
            </button>
            <button aria-label="Ekspor" className="solid" onClick={() => open('Reports')}>
              <Export size={17} /> <span>Ekspor</span>
            </button>
            {mode === 'Modern' && served && (
              <button
                className={account?.account ? 'account-trigger signed' : 'account-trigger'}
                title={account?.name || 'Ruang kerja'}
                aria-label="Ruang kerja"
                onClick={() => open('Ruang kerja')}
              >
                {account?.account ? (
                  <span>
                    {(account.name || account.email || 'H')
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((x) => x[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                ) : (
                  <>
                    <UserCircle size={21} />
                    <span>{offline ? 'Offline' : 'Masuk'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </header>
        <div className={'workspace' + (asking && !modern ? ' with-assistant' : '')}>
          <aside id="project-rail" data-rail-open={railOpen} inert={drawer}>
            <div className="sideTitle">
              <div className="line">
                <h2>{v.name.replace(' Season 2', '')}</h2>
                {projectButton}
              </div>
              <span>
                {v.name.endsWith(' Season 2') ? 'Musim 2 · ' : ''}
                {v.scenes.length} scene
              </span>
              {prod(v.source).example && (
                <div className="sample">
                  Contoh ·{' '}
                  <button onClick={() => choose('Proyek baru')}>Mulai proyek sendiri</button>
                </div>
              )}
            </div>
            <div className="filter">
              <MagnifyingGlass size={18} />
              <input
                type="search"
                aria-label="Cari scene atau pemain"
                value={filter}
                placeholder="Cari scene atau pemain"
                onChange={(e) => filterBy(e.target.value)}
              />
            </div>
            <div className="day">
              <div className="select">
                {filter ? 'Semua hari' : group}
                <CaretDown size={13} />
                <select
                  aria-label="Hari syuting"
                  value={group}
                  onChange={(e) => {
                    filterBy('');
                    const next = v.scenes.find((sh) => dayKey(sh) === e.target.value);
                    if (next) go(next);
                  }}
                >
                  {groupNames.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
              <button className="day-link" onClick={() => open('Kalender')} title="Kalender">
                <small>{filter ? rows.length + ' hasil' : date(s.slot?.date || null)}</small>
              </button>
            </div>
            <div id="scenes">
              {rows.map((sh) => (
                <button
                  key={sh.id}
                  className="entry"
                  data-scene={sh.no}
                  aria-current={sh.id === id}
                  style={{ '--strip': sh.bg, '--inkStrip': sh.ink } as React.CSSProperties}
                  onClick={() => go(sh)}
                >
                  <strong>Sc. {sh.no}</strong>
                  <time>{sh.slot ? clock(sh.slot.start) : '—'}</time>
                  <span>{label(sh)}</span>
                  <small>
                    {sh.ep} · {sh.ie.toUpperCase()} · {sh.time}
                  </small>
                </button>
              ))}
              {!rows.length && <p className="desc">Tidak ada scene yang cocok.</p>}
            </div>
            {mode === 'Classic' && (
              <button className="shortcut" onClick={() => open('Legenda strip')}>
                Legenda strip
              </button>
            )}
            <div className="rail-bar">
              <button
                aria-label="Menu produksi"
                title="Menu produksi"
                onClick={() => open('Menu produksi')}
              >
                <SquaresFour size={19} />
              </button>
              <button className="outline bottom" onClick={() => open('Stripboard')}>
                <CalendarBlank size={17} />
                Papan jadwal
              </button>
              <button
                title="Tambah scene"
                aria-label="Tambah scene"
                onClick={() => open('Tambah scene')}
              >
                <Plus size={19} />
              </button>
            </div>
            <button className="shortcut" onClick={() => open('Cari perintah atau scene')}>
              Cari perintah <kbd>{mod}+K</kbd>
            </button>
            <footer>
              <small>
                {dirty
                  ? 'Perubahan belum disimpan'
                  : native
                    ? 'Salinan lokal · ' + v.key.slice(0, 6)
                    : 'Salinan di browser'}
              </small>
              <button className="backup-link" onClick={() => open('Reports')}>
                Cadangkan proyek
              </button>
              <div className="line">
                <button
                  aria-label="Urungkan"
                  disabled={!history.length}
                  onClick={() => revert(false)}
                >
                  <ArrowCounterClockwise />
                </button>
                <button aria-label="Ulangi" disabled={!redo.length} onClick={() => revert(true)}>
                  <ArrowClockwise />
                </button>
                <button className="solid" disabled={!dirty || busy} onClick={store}>
                  <FloppyDisk size={16} /> Simpan
                </button>
              </div>
            </footer>
          </aside>
          <main inert={drawer}>
            <div className="mobile-picker">
              <select
                aria-label="Pilih adegan"
                value={s.id}
                onChange={(e) => go(v.scenes.find((x) => x.id === e.target.value)!)}
              >
                {v.scenes.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {dayKey(sc)} · {sc.ep} {sc.no} · {label(sc)}
                  </option>
                ))}
              </select>
              <button aria-label="Papan jadwal" onClick={() => open('Stripboard')}>
                <CalendarBlank size={19} />
              </button>
              <button
                aria-label="Urungkan"
                disabled={!history.length}
                onClick={() => revert(false)}
              >
                <ArrowCounterClockwise />
              </button>
              <button aria-label="Ulangi" disabled={!redo.length} onClick={() => revert(true)}>
                <ArrowClockwise />
              </button>
            </div>
            {prod(v.source).markers?.length ? (
              <div className="changes">
                <b>Diubah · Draf {prod(v.source).revision}</b>
                {prod(v.source).markers?.map((m, i) => (
                  <p key={i}>{m}</p>
                ))}
                <div className="actions">
                  <button className="outline" onClick={() => open('Stripboard')}>
                    Lihat di papan
                  </button>
                  <button disabled={!history.length} onClick={() => revert(false)}>
                    Urungkan
                  </button>
                  <button onClick={() => change((q) => (prod(q).markers = []))}>
                    Selesai ditinjau
                  </button>
                </div>
              </div>
            ) : null}
            <Tabs.Panel value={tab} key={tab + '-' + v.key + '-' + s.slot?.day}>
              <Scenes
                modern={modern}
                open={open}
                publishDay={(day) => {
                  try {
                    const next = reflect(v, publish(v.source, day));
                    commit(next);
                    open('Lembar set');
                  } catch (e) {
                    warn(errors(e));
                  }
                }}
                v={v}
                s={s}
                tab={tab}
                go={go}
                edit={() => open('Edit scene')}
                show={show}
              />
            </Tabs.Panel>
          </main>
          {drawer && (
            <div className="assistant-shade" aria-hidden="true" onClick={() => setAsking(false)} />
          )}
          {asking && (
            <Ask
              key={v.key + '-' + prod(v.source).revision}
              v={v}
              s={s}
              account={account}
              mode={mode}
              open={open}
              change={change}
              close={() => setAsking(false)}
              go={(sh) => {
                go(sh);
                if (modern || matchMedia('(max-width:1100px)').matches) setAsking(false);
              }}
              review={(r) => {
                proposeChange(r);
                open('Stripboard');
              }}
            />
          )}
        </div>
      </Tabs.Root>
      {popup}
      {!dialog && (error || info) && (
        <div
          className="toast"
          role="status"
          onClick={() => {
            notify('');
            warn('');
          }}
        >
          {error || info}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
