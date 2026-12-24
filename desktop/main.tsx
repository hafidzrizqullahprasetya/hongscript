import { macRelease } from './src/lib/accountRequest';
import { DeviceApproval } from './src/features/account/DeviceApproval';
import {Startup} from './src/features/account/Updates';
import { IconButton } from './src/components/ui/icon-button';
import { Notification,Notifications,SaveProgress } from './src/components/layout/Notification';
import { WorkspaceSkeleton, yieldToScreen } from './src/components/layout/Loading';
import { DesktopLogin } from './src/features/account/DesktopLogin';
import { currentAddress, useAddress, useBack, useBackGuard, useRouteState } from './src/lib/useAddress';
import { workspaceModal, type Address } from './src/domain/routes';
import { FilmSlate, Plus, FileArrowUp, ArrowUpRight, Trash, ArrowUUpLeft, ClockCounterClockwise, FileArrowDown } from '@phosphor-icons/react';
import { findInstructions, workflow } from './src/domain/workflow';
import { toolHelp, toolInfo } from './src/features/workspace/Tools';
import { NewScene, NewProject, Bank } from './src/features/workspace/Workspace';
import { dot } from './src/domain/schedule';
import { addScene, type SceneSpec } from './src/domain/projects';
import { CloudProjects, bindProject, projectOwner, useProjectSync, visibleTo } from './src/features/account/cloud';
import { SharedEntry, type SharedDraft } from './src/features/production/SharedEntry';
import { SharingContext } from './src/features/production/ShareProject';
import { post, revisionKey, AccountMenu, accountOwner, requireGoogle, served, signIn, useAccount, platformDev } from './src/features/account/Account';
import { Details, SceneEdit } from './src/features/breakdown/Editor';
import type { Action } from './src/features/workspace/Documents';
import { update, prod } from './src/domain/model';
import { reflect, hydrate } from './src/domain/view';
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Modal } from './src/features/workspace/Modal';
import { invoke } from '@tauri-apps/api/core';
import {
  native,
  load,
  create as createLocal,
  matches,
  label,
  save,
  list as listLocal,
  projectLibrary,
  moveToTrash,
  read,
  remember,
  inspectJSON,
  type Scene,
  type View,
  type Preview,
  type Copy,
} from './src/lib/data';
import './src/styles/globals.css';

import { configureDesktop } from './src/desktop';
import { configureWeb } from './src/web';
import { configurePad } from './src/ipad';
import { examplePreview } from './src/lib/data';
import { Planner } from './src/features/planner/Planner';
import { ScriptImport } from './src/features/breakdown/ScriptImport';
import { Home } from './src/features/home/Home';
import { GoogleGate } from './src/features/home/GoogleGate';
import { projectMatches, type ProjectRequest } from './src/domain/agent/projectCommand';
import {
  AgentAccess,
  type DynamicAgentRun,
  type LiveAgentRun,
  type VoiceMode,
} from './src/features/assistant/AgentContext';
import { KilaCursorOverlay } from './src/features/assistant/KilaCursor';
import { kilaCursor } from './src/features/assistant/kilaCursorStore';
import { runKilaAgent, type ProjectListItem } from './src/features/assistant/kilaAgent';
import { days } from './src/domain/schedule';
import { sheets } from './src/domain/model';
import type { Result } from './src/domain/agent/agentPlan';
import type { Fill } from './src/domain/agent/hongAgent';

function mountWorkspace() {
  if (native) configureDesktop();
  else configureWeb();
  if (
    /iPad/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
    configurePad();
  return createRoot(document.getElementById('root')!);
}

const commands = [
  ['Proyek lokal', 'Buka atau impor jadwal'],
  ['Proyek baru', 'Buat jadwal kosong'],
  ['Tambah scene', 'Tambahkan adegan pada papan'],
  ['Edit scene', 'Ubah rincian adegan'],
  ['Element Manager', 'Pilih pemain, properti atau kebutuhan untuk adegan aktif'],
  ['Cadangkan proyek', 'Unduh salinan JSON'],
  ...(served ? [['Ruang kerja', 'Akun dan salinan daring']] : []),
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
export function App() {
  const auth = useAccount();
  const [visit, revisit] = useState(0);
  const { account, offline, refresh } = auth;
  const [last, keep] = useState(() => navigator.onLine ? null : read('offline-account'));
  useEffect(() => {
    if (!account) return;
    const owner = accountOwner(account) ?? '';
    keep(owner);
    remember('offline-account', owner ?? '');
  }, [account]);
  const owner = offline ? last : accountOwner(account);
  if (requireGoogle && !owner && !(native && offline) && (!macRelease || !account || account.desktopLogin))
    return (
      <GoogleGate
        checking={!offline && !account}
        failed={new URL(location.href).searchParams.get('login') === 'failed'}
        login={account?.providers.includes('google') ? () => signIn('google') : undefined}
        retry={refresh}
      />
    );
  if (!native && location.pathname === '/device' && accountOwner(account))
    return <DeviceApproval key={account?.account} email={account?.email ?? ''} />;
  const grant = /^\/akses\/([a-f0-9-]{36})\/?$/i.exec(location.pathname)?.[1];
  if(grant) return <SharedEntry key={JSON.stringify([owner,grant])} id={grant} account={account}
    editor={shared=><Workspace auth={auth} owner={owner} shared={shared} revisit={()=>location.reload()}/>}/>;
  return <Workspace key={JSON.stringify([owner,visit])} auth={auth} owner={owner} revisit={()=>revisit(n=>n+1)} />;
}

function Workspace({ auth, owner, revisit, shared }: { shared?:SharedDraft; revisit:()=>void; auth: ReturnType<typeof useAccount>; owner: string | null }) {
  const [reveal, revealResult] = useState<{ scene: string; added?: boolean } | { chapter: number; step: number }>();
  const [firstScenes, introduce] = useState(false);
  const [ready, setReady] = useState(false);
  const [v, setView] = useState<View>(),
    [id, select] = useState(''),
    [dialog, setDialog] = useState('');
  const [message, setMessage] = useState<{text:string; target?: View}>();
  const info = message?.text ?? '';
  function notify(text:string, target?:View) {
    setMessage(text ? {text,target} : undefined);
  }
  const [history, undoStack] = useState<View[]>([]),
    [redo, redoStack] = useState<View[]>([]);
  function open(name:string){
    if(shared&&['Proyek lokal','Ruang kerja','Proyek baru'].includes(name)){
      notify('Kembali ke beranda untuk membuka proyek atau akun lain.');
      return;
    }
    setDialog(name);
  }
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [trash, setTrash] = useState<Copy[]>([]);
  const [removing, confirmRemove] = useState('');
  const [copies, setCopies] = useState<Copy[]>([]),
    [incoming, review] = useState<Preview & { text: string }>();
  const [search, query] = useState(''),
    [index, highlight] = useState(0),
    [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const { account, offline, refresh } = auth;
  const user = accountOwner(account);
  const cloud = useProjectSync(v, user);
  const [handoff,transfer] = useState<{project:string; command:string; original:string; session:string}>();
  const [assistantOpen, showAssistant] = useRouteState(r => !!r.chat);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('off');
  const voiceLive = voiceMode !== 'off';
  const [assistantDocked, setAssistantDocked] = useState(false);
  const [liveAgentRun, setLiveAgentRun] = useState<LiveAgentRun | null>(null);
  useAddress({ chat: assistantOpen }, ready);
  const list = async () => (await listLocal()).filter(c => visibleTo(c.key, owner));
  async function create(text?: string) {
    if(shared)throw Error('Buat proyek baru dari beranda.');
    const key = await createLocal(text);
    if (owner) {
      bindProject(key, owner);
      cloud.saved(await load(key));
    }
    return key;
  }
  async function restore(doc: View['source'], revision: number) {
    const check = await inspectJSON(JSON.stringify(doc));
    if (check.issues.length) throw Error(check.issues[0]);
    const key = await createLocal(JSON.stringify(doc));
    const copy = await load(key);
    copy.source.id = doc.id;
    await save(copy);
    cloud.link(copy, revision);
    activate(copy);
    notify('Proyek akun dibuka sebagai salinan terpisah.');
  }
  useEffect(() => {
    if (!served) return;
    const url = new URL(location.href);
    if (url.searchParams.get('login') === 'failed') {
      notify('Login dibatalkan atau gagal. Proyek lokal tetap tersedia.');
      window.history.replaceState(null, '', url.pathname);
    }
  }, []);
  const saved = useRef(Promise.resolve());
  const writeId = useRef(0);
  const s = v?.scenes.find((sh) => sh.id === id) ?? v?.scenes[0];
  const dynamicController = useRef<AbortController | null>(null);
  const liveApp = useRef({ v, s, user, busy, dirty: false, cloudError: '', storageStatus: '' });
  liveApp.current = {
    v,
    s,
    user,
    busy,
    dirty: saving || !!saveError,
    cloudError: cloud.error ?? '',
    storageStatus:
      v?.key === 'volatile'
        ? 'Sementara'
        : saveError
          ? 'Gagal tersimpan'
          : saving
            ? 'Menyimpan…'
            : shared
              ? 'Editor proyek · Tersimpan'
              : cloud.status,
  };
  useEffect(() => {
    kilaCursor.bindCallbacks({
      openChat: () => showAssistant(true),
      stop: () => {
        dynamicController.current?.abort();
        dynamicController.current = null;
        setLiveAgentRun(null);
      },
    });
  }, []);
  useAddress({ key:v?.key==='volatile'?undefined:v?.key, scene:s?.id, modal:dialog||undefined },ready);
  const dirty = saving || !!saveError;
  const storageStatus = v?.key === 'volatile' ? 'Sementara'
    : saveError ? 'Gagal tersimpan' : saving ? 'Menyimpan…' : shared?'Editor proyek · Tersimpan':cloud.status;
  const [seed, setSeed] = useState<Fill>();
  function prepare(fill: Fill) {
    setSeed(fill);
    open(fill.kind === 'project' ? 'Proyek baru' : 'Tambah scene');
  }
  function close() {
    setSeed(undefined);
    open('');
    setProjectSearch('');
    warn('');
    review(undefined);
    query('');
    highlight(0);
  }
  function go(sh: Scene) {
    select(sh.id);
    close();
  }
  function activate(view: View, first = false, scene?:string) {
    introduce(first);
    if(!shared)remember('recent-project', view.key);
    notify('');
    setView(view);
    writeId.current++;
    setSaving(false);
    setSaveError('');
    undoStack([]);
    redoStack([]);
    if (view.scenes.length) go(view.scenes.find(row=>row.id===scene)??preferred(view));
    else {
      select('');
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
      await yieldToScreen();
      await fn();
    } catch (e) {
      warn(errors(e));
    } finally {
      wait(false);
    }
  }
  async function library() {
    if(shared){leave();return}
    open('Proyek lokal');
    confirmRemove('');
    const files = await projectLibrary();
    setCopies(files.visible.filter(c => visibleTo(c.key, owner)));
    setTrash(files.trash.filter(c => visibleTo(c.key, owner)));
  }
  function moveCopy(key: string, toTrash: boolean) {
    if (key === v?.key) return;
    void run(async () => {
      moveToTrash(key, toTrash);
      await library();
      setProjectSearch('');
    });
  }
  async function example() {
    try {
      const demo = await load(await createLocal());
      activate(demo);
    } catch (err) {
      if (native) throw err;
      const view = await load('zona');
      if (view.key !== 'volatile') throw err;
      activate(view);
    }
  }
  function restoreModal(route:Address) {
    const key=workspaceModal(route);
    close();
    if (key==='Proyek lokal') void library().catch(e=>warn(errors(e)));
    else open(key);
  }
  useBackGuard(()=>{
    if(!ready || (!dirty && storageStatus!=='Menyimpan ke akun…') || currentAddress().key===v?.key)return false;
    notify('Tunggu hingga proyek tersimpan sebelum beralih.');
    return true;
  });
  useBack(route=>{
    if(!ready) return;
    if(route.key===v?.key){
      if(route.scene && v?.scenes.some(row=>row.id===route.scene)) select(route.scene);
      restoreModal(route);
      return;
    }
    // Cross-project history goes through the same ownership check as fresh links.
    revisit();
  });
  useEffect(() => {
    void run(async () => {
      try {
        if(shared) {
          const view=hydrate({...examplePreview(),key:'shared-'+shared.id,scenes:[]},shared.payload);
          activate(view);
          if(shared.pending)setSaveError('Draf editor sebelumnya belum terkirim. Coba simpan atau unduh salinan.');
          return;
        }
        const available = await list();
        setCopies(available);
        const route=currentAddress();
        if(route.key) {
          if (!available.some(x=>x.key===route.key)) {
            warn('Proyek ini tidak tersedia di browser atau akun ini.');
            return;
          }
          const view=await load(route.key);
          activate(view,false,route.scene);
          if (!view.draft && (view.scenes.length || !route.page)) restoreModal(route);
          return;
        }
        if(route.modal) {restoreModal(route);return;}
        if (served && route.chat) return;
        const last = read(native ? 'last' : 'last-web');
        if (last && available.some((x) => x.key === last) && read('always') === 'yes')
          activate(await load(last));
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
  }, [v?.key, s?.id]);
  const change: Action = (fn, note) => {
    if (!v) return;
    try {
      const next=reflect(v,update(v.source,fn));
      commit(next);
      notify(note || (dialog === 'Edit scene' ? 'Adegan diperbarui.' : 'Perubahan diterapkan ke draf.'), next);
    } catch (e) {
      warn(errors(e));
      return errors(e);
    }
  };
  function commit(next: View) {
    if (!v) return;
    notify('');
    undoStack([...history.slice(-79), v]);
    redoStack([]);
    const target = next.scenes.find((r) => r.id === id) ?? next.scenes[0];
    select(target?.id || '');

    setView(next);
    autosave(next);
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

    setView(next);
    autosave(next);
    notify(forward ? 'Perubahan diterapkan kembali.' : 'Perubahan terakhir diurungkan.');
  }
  // Queue immutable snapshots in edit order, including undo and redo. Only the newest
  // completion may report the state of the active project.
  function persist(view: View) {
    const result = saved.current.then(async () => {
      if(shared)await shared.save(view.source);
      else{
        await save(view);
        cloud.saved(view);
      }
    });
    saved.current = result.catch(() => {});
    return result;
  }
  function autosave(view: View) {
    const seq = ++writeId.current;
    if (view.key === 'volatile') {
      setSaveError('Penyimpanan browser terkunci. Unduh salinan sebelum keluar.');
      return;
    }
    setSaving(true);
    setSaveError('');
    void persist(view).then(
      () => {
        if (seq === writeId.current) setSaving(false);
      },
      (e) => {
        if (seq !== writeId.current) return;
        setSaving(false);
        const reason = errors(e);
        setSaveError(
          /Tidak terpetakan|Nilai berubah|Jumlah baris berubah/.test(reason)
            ? 'Ada data yang belum bisa disimpan utuh. Unduh salinan sebelum keluar.'
            : 'Perubahan masih terbuka. ' + reason.slice(0, 155),
        );
      },
    );
  }
  useEffect(() => {
    if (!dirty) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty]);
  function leave() {
    if (!v || busy || saving) return;
    if (saveError) {
      open('Cadangkan proyek');
      return;
    }
    if(shared){location.assign('/');return;}
    void run(async () => {
      remember(native ? 'last' : 'last-web', '');
      setView(undefined);
      close();
      setCopies(await list());
    });
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!e.metaKey && !e.ctrlKey) return;
      const key = e.key.toLowerCase();
      if (dialog || !v || !s || document.querySelector('.popup, .hai-panel')) return;
      if (key === 'k') {
        e.preventDefault();
        open('Cari perintah atau scene');
      }
      if (key === 's') {
        e.preventDefault();
        if (saveError) autosave(v);
      }
      if (
        key === 'z' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        revert(e.shiftKey);
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  function choose(command: string) {
    close();
    if (command === 'Proyek lokal') {
      void run(library);
      return;
    }
    if (command === 'Proyek baru' && dirty) {
      notify('Tunggu hingga proyek tersimpan sebelum beralih.');
      return;
    }
    open(command);
  }
  const choices = [
    ...commands
      .map(([cmd, description]) => {
        const name = cmd
          .replace('Tambah scene', 'Tambah adegan')
          .replace('Edit scene', 'Edit adegan')
          .replace('Element Manager', 'Tambah elemen');
        return { name, description, Icon: toolInfo(name)[0], action: () => choose(cmd), cmd };
      })
      .filter((row) =>
        [row.name, row.description, row.cmd].join(' ').toLowerCase().includes(search.toLowerCase()),
      ),
    ...(v?.scenes ?? [])
      .filter((sh) => matches(sh, search))
      .sort(
        (a, b) =>
          Number(b.no.toLowerCase() === search.toLowerCase()) -
          Number(a.no.toLowerCase() === search.toLowerCase()),
      )
      .map((sh) => ({
        name: 'Adegan ' + sh.no + ' · ' + label(sh),
        description: [sh.ep, sh.place || sh.synopsis].filter(Boolean).join(' · '),
        Icon: FilmSlate,
        action: () => {
          go(sh);
          revealResult({ scene: sh.id });
        },
      })),
    ...findInstructions(search).map(({ i, j, path }) => ({
      name: 'Baca · ' + path,
      description: 'Bab ' + (i + 1) + ' · ' + workflow[i].title,
      Icon: toolInfo('Panduan penjadwalan')[0],
      topic: true,
      action: () => {
        close();
        revealResult({ chapter: i, step: j });
      },
    })),
  ];
  const filteredCopies = copies.filter((c) =>
    c.name.toLowerCase().includes(projectSearch.trim().toLowerCase()),
  );
  const anyChanges = v && dirty && (
    <p className="alert">Tunggu hingga proyek tersimpan sebelum beralih.</p>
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
  const popup = dialog && (
    <Modal
      key={dialog}
      project={v?.name}
      name={
        (
          {
            'Tambah scene': 'Tambah adegan',
            'Edit scene': 'Edit adegan',
            'Element Manager': 'Tambah elemen',
          } as Record<string, string>
        )[dialog] || dialog
      }
      close={close}
    >
      {dialog === 'Impor naskah' && v && (
        <ScriptImport
          p={v.source}
          apply={(fn) =>
            run(async () => {
              const draft = update(v.source, () => {});
              await fn(draft);
              await yieldToScreen();
              const next = reflect(v, draft);
              await persist(next);
              activate(next, true);
              notify('Adegan hasil impor tersimpan.');
            })
          }
        />
      )}
      {dialog === 'Proyek baru' && (
        <NewProject
          title={seed?.kind === 'project' ? seed.title : undefined}
          busy={busy}
          create={(p) => run(async () => {
            activate(await load(await create(JSON.stringify(p))));
            notify('Proyek baru dibuat.');
          })}
        />
      )}
      {dialog === 'Proyek lokal' && (
        <>
          {anyChanges}
          <fieldset className="hs-open-project" disabled={busy || (dirty && !!v)}>
            <div className="actions">
              <button
                aria-description="Mulai proyek kosong dengan judul dan zona waktu sendiri."
                className="solid"
                onClick={() => open('Proyek baru')}
              >
                <Plus />
                Proyek baru
              </button>
              <button
                aria-description="Buka salinan Zona Merah untuk mencoba fitur tanpa mengubah proyek lain."
                className="outline"
                onClick={() => run(example)}
              >
                <FilmSlate /> Contoh serial
              </button>
              <label className="file">
                <FileArrowUp /> Buka cadangan
                <input
                  data-example="Senja-di-Glodok.json"
                  aria-description="Pilih berkas .json atau .mmsj. Periksa isinya sebelum membuat salinan lokal."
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
                {incoming.issues.map((t, i) => (
                  <p className="alert" key={i}>
                    {t}
                  </p>
                ))}
                <div className="actions">
                  <button
                    aria-description="Batalkan pembacaan berkas. Proyek di perangkat tetap utuh."
                    onClick={() => review(undefined)}
                  >
                    Batal
                  </button>
                  <button
                    aria-description="Simpan hasil pemeriksaan berkas sebagai proyek terpisah dan buka salinannya."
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
              <>
                {user && <CloudProjects key={user} user={user} restore={restore} />}
                {copies.length > 0 && (
                  <div className="hs-library-find">
                    <label htmlFor="hs-find-file">
                      Proyek di perangkat ini <small>{filteredCopies.length}</small>
                    </label>
                    <input
                      data-example="Senja"
                      aria-description="Ketik sebagian judul untuk menyaring proyek di perangkat ini."
                      type="search"
                      id="hs-find-file"
                      aria-label="Cari proyek lokal"
                      placeholder="Cari judul proyek"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                    />
                  </div>
                )}
                {!filteredCopies.length && (
                  <p className="hs-zero-files">
                    {copies.length
                      ? 'Judul tidak ditemukan. Coba kata lain.'
                      : trash.length
                        ? 'Daftar proyek kosong. Pulihkan dari Sampah atau buat proyek baru.'
                        : 'Belum ada proyek. Pilih Proyek baru atau buka cadangan.'}
                  </p>
                )}
                {filteredCopies.map((c) => (
                  <div className="line project" key={c.key}>
                    <button
                      aria-description="Buka salinan yang dipilih. Cocokkan judul dan kode jika ada nama yang sama."
                      data-help-group="Proyek lokal"
                      className="hs-file"
                      title={c.name}
                      onClick={() => run(async () => activate(await load(c.key)))}
                    >
                      <span className="hs-file-icon">
                        <FilmSlate weight="duotone" />
                      </span>
                      <span>
                        <b>{c.name}</b>
                        <small>
                          {user && projectOwner(c.key) === user
                            ? read('pending.' + c.key) ? 'Menunggu sinkronisasi' : 'Terhubung ke akun'
                            : 'Salinan lokal'} · {c.key.slice(0, 6)}
                        </small>
                      </span>
                      <ArrowUpRight />
                    </button>
                    {c.key !== v?.key &&
                      (removing === c.key ? (
                        <div className="hs-file-removal">
                          <p>
                            Pindahkan “{c.name}” ke Sampah? Proyek, draf dan cadangannya bisa
                            dipulihkan di perangkat ini.
                          </p>
                          <button
                            type="button"
                            aria-description="Biarkan proyek di daftar ini."
                            onClick={() => confirmRemove('')}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            aria-description="Sembunyikan salinan ini beserta draf dan cadangannya hingga dipulihkan."
                            onClick={() => moveCopy(c.key, true)}
                          >
                            Pindahkan ke Sampah
                          </button>
                        </div>
                      ) : (
                        <IconButton
                          icon={Trash} destructive
                          aria-label={'Pindahkan ke Sampah · ' + c.name}
                          aria-description="Keluarkan proyek dari daftar lokal. Kamu bisa memulihkannya melalui Sampah."
                          onClick={() => confirmRemove(c.key)}
                        />
                      ))}
                    {c.draft && (
                      <IconButton
                        icon={FileArrowDown}
                        aria-label={'Pulihkan draf · ' + c.name}
                        aria-description="Buka draf pemulihan sebagai salinan terpisah agar proyek saat ini tetap utuh."
                        onClick={() => run(async () => activate(await load(c.key, 'draft')))}
                      />
                    )}
                    {c.backup && (
                      <IconButton
                        icon={ClockCounterClockwise}
                        aria-label={'Pulihkan versi sebelumnya · ' + c.name}
                        aria-description="Buka versi cadangan yang tersimpan di perangkat ini."
                        onClick={() => run(async () => activate(await load(c.key, 'bak')))}
                      />
                    )}
                  </div>
                ))}
                {trash.length > 0 && (
                  <details className="hs-trash">
                    <summary aria-description="Tampilkan proyek yang dikeluarkan dari daftar lokal. Pulihkan untuk membukanya kembali.">
                      Sampah ({trash.length})
                    </summary>
                    {trash.map((c) => (
                      <div className="hs-row" key={c.key}>
                        <span>
                          <b>{c.name}</b>
                          <br />
                          Salinan lokal · {c.key.slice(0, 6)}
                        </span>
                        <IconButton
                          icon={ArrowUUpLeft}
                          aria-label={'Pulihkan proyek · ' + c.name}
                          aria-description="Kembalikan proyek, draf dan cadangan ke daftar lokal."
                          onClick={() => moveCopy(c.key, false)}
                        />
                      </div>
                    ))}
                  </details>
                )}
              </>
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
            Ada draf pemulihan dari versi sebelumnya. Pulihkan sebagai salinan terpisah, atau pilih Nanti untuk tetap memakai proyek ini. Draf tetap ada di Buka proyek.
          </p>
          <div className="actions">
            <button
              aria-description="Tetap gunakan versi tersimpan untuk saat ini."
              onClick={close}
            >
              Nanti
            </button>
            <button
              aria-description="Tampilkan perubahan yang belum tersimpan agar bisa diperiksa kembali."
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
            data-example="12A atau Red Flag"
            aria-description="Cari tindakan, nomor adegan, pemain atau lokasi. Gunakan panah lalu Enter untuk membuka."
            type="search"
            aria-label="Cari perintah atau adegan"
            placeholder="Adegan, pemain, tombol atau istilah…"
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
                    aria-description={
                      'cmd' in row
                        ? toolHelp(row.name, row.description)
                        : 'topic' in row
                          ? 'Buka petunjuk untuk fitur ini tanpa mengubah proyek.'
                          : 'Buka rincian adegan ini di Breakdown dan kosongkan filter sebelumnya.'
                    }
                    id={'opt' + i}
                    key={i}
                    data-help-group={
                      'cmd' in row
                        ? undefined
                        : 'topic' in row
                          ? 'Baca petunjuk'
                          : 'Hasil pencarian adegan'
                    }
                    onClick={row.action}
                    data-highlighted={i === index || undefined}
                  >
                    <row.Icon weight="duotone" />
                    <span>
                      {row.name}
                      {row.description && <small>{row.description}</small>}
                    </span>
                    <ArrowUpRight />
                  </button>
                ))
              : 'Tidak ada hasil.'}
          </div>
          <small>
            <kbd>↑</kbd> <kbd>↓</kbd> Pilih　<kbd>Enter</kbd> Buka　<kbd>Esc</kbd> Tutup
          </small>
        </>
      )}
      {v && dialog === 'Tambah scene' && (
        <NewScene
          seed={seed?.kind === 'scene' ? seed.fields : undefined}
          busy={busy}
          v={v}
          s={s}
          add={(spec, day, after) => {
            try {
              let sid = '';
              const doc = update(v.source, (p) => {
                sid = addScene(p, spec, day, after);
              });
              const next = reflect(v, doc);
              const added = next.scenes.find((sh) => sh.id === sid)!;
              const result = 'Adegan ' + added.no + ' ditambahkan · ' + (added.slot
                ? 'Hari ' + added.slot.day + ' · ' + dot(added.slot.start) + '–' + dot(added.slot.end)
                : 'Belum terjadwal');
              if (!s) {
                void run(async () => {
                  await persist(next);
                  activate(next, true);
                  notify(result);
                });
                return;
              }
              commit(next);
              go(added);
              revealResult({ scene: sid, added: true });
              notify(result,next);
            } catch (e) {
              warn(errors(e));
            }
          }}
        />
      )}
      {v && dialog === 'Cadangkan proyek' && (
        <>
          <p className="desc">
            Cadangan menyertakan foto dan catatan pribadi. Simpan berkas ini di tempat yang
            aman.
          </p>
          <button
            aria-description="Simpan seluruh proyek sebagai berkas pribadi yang bisa dibuka kembali melalui Buka proyek."
            className="solid next"
            onClick={() =>
              run(async () => {
                if (native) {
                  const dest = saveError
                    ? await invoke<string>('recovery_json', { source: v.source })
                    : await invoke<string>('export', {
                      key: v.key,
                      source: v.source,
                      scene: s?.id || '',
                      format: 'json',
                    });
                  notify('Diekspor ke ' + dest);
                } else {
                  const a = document.createElement('a');
                  a.download = 'HongScript-draf-' + prod(v.source).revision + '.json';
                  notify('Unduhan dimulai · ' + a.download);
                  a.href = URL.createObjectURL(
                    new Blob([JSON.stringify(v.source)], { type: 'application/json' }),
                  );
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 2500);
                }
                close();
              })
            }
          >
            Unduh cadangan JSON
          </button>
        </>
      )}
      {v && s && (
        <>
          {dialog === 'Edit scene' && <SceneEdit p={v.source} id={id} change={change} />}
          {dialog === 'Pemakaian elemen' && <Details p={v.source} id={id} change={change} />}
          {dialog === 'Element Manager' && <Bank v={v} s={s} change={change} open={open} go={go} />}
          {dialog === 'Ruang kerja' && (
            <AccountMenu
              key={account?.account || 'guest'}
              view={v}
              account={account}
              dirty={dirty || storageStatus === 'Menyimpan ke akun…'}
              offline={offline}
              refresh={refresh}
              open={open}
              restore={restore}
              linked={cloud.linked}
              link={(revision) => cloud.link(v, revision)}
            />
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
  if (!ready) return <WorkspaceSkeleton/>;
  const agent = {
    voiceMode,
    setVoiceMode,
    visible: assistantOpen || voiceLive,
    docked: assistantDocked || voiceLive,
    liveRun: liveAgentRun,
    locked: busy || dirty || !!cloud.error || storageStatus==='Menyimpan ke akun…',
    setVisible: (value: boolean) => {
      if (!value && voiceLive) {
        kilaCursor.stop();
        setVoiceMode('off');
      }
      showAssistant(value);
    },
    setDocked: setAssistantDocked,
    localOwner: owner,
    user: account?.googleAccount && account.chat && !shared ? user : null,
    connected: !v || cloud.linked,
    handoff,
    consumed: () => transfer(undefined),
    runDynamicAgent:
      shared || !account?.googleAccount || !account?.ai || !(account?.agent ?? account?.chat)
        ? undefined
        : async (runSpec: DynamicAgentRun) => {
            dynamicController.current?.abort();
            const handle = new AbortController();
            dynamicController.current = handle;
            const liveUser = liveApp.current.user;
            if (!liveUser) throw Error('Masuk ke akun HongScript lalu coba lagi.');
            const listProjectsForKila = async (): Promise<ProjectListItem[]> => {
              const localRows = await list();
              const byKey = new Map<string, ProjectListItem>();
              const activeKey = liveApp.current.v?.key;
              const activeId = liveApp.current.v?.source.id;
              for (const row of localRows) {
                if (row.backup && !row.draft && row.key !== activeKey) continue;
                byKey.set(row.key, {
                  key: row.key,
                  name: row.name,
                  source: 'lokal',
                  active: row.key === activeKey,
                });
              }
              try {
                const { projects: remoteRows } = (await post('project', {
                  action: 'list',
                  account: liveUser,
                })) as { projects?: { key: string; name: string }[] };
                for (const row of remoteRows ?? []) {
                  const existing = [...byKey.values()].find(
                    (item) =>
                      item.key === row.key ||
                      item.name.trim().toLowerCase() === row.name.trim().toLowerCase(),
                  );
                  if (existing) {
                    existing.source = 'lokal+akun';
                    if (row.key === activeId) existing.active = true;
                  } else {
                    byKey.set(row.key, {
                      key: row.key,
                      name: row.name,
                      source: 'akun',
                      active: row.key === activeId,
                    });
                  }
                }
              } catch {
                /* Keep local list when offline. */
              }
              return [...byKey.values()];
            };
            const openProjectForKila = async (query: string, signal: AbortSignal) => {
              const cur = liveApp.current;
              if (cur.busy || cur.dirty || cur.cloudError || cur.storageStatus === 'Menyimpan ke akun…') {
                return { ok: false, error: 'Tunggu sampai proyek tersimpan sebelum beralih.' };
              }
              const localRows = await list();
              const needle = query.trim().toLowerCase();
              let matched = projectMatches(localRows, query);
              if (!matched.length) {
                matched = localRows.filter(
                  (row) => row.key === query || row.name.toLowerCase().includes(needle),
                );
              }
              // When duplicate local copies share the exact same title, prefer active or most-recent copy.
              if (matched.length > 1) {
                const distinctNames = new Set(matched.map((m) => m.name.trim().toLowerCase()));
                if (distinctNames.size === 1) {
                  const recentKey = read('recent-project');
                  const preferredCopy =
                    matched.find((m) => m.key === cur.v?.key) ??
                    matched.find((m) => m.key === recentKey) ??
                    matched.find((m) => !m.backup) ??
                    matched[0];
                  matched = [preferredCopy];
                } else {
                  return {
                    ok: false,
                    error:
                      'Ada beberapa proyek cocok: ' +
                      matched
                        .slice(0, 5)
                        .map((m) => m.name)
                        .join(', '),
                  };
                }
              }
              let next: View | undefined;
              if (matched[0]) {
                if (matched[0].key === cur.v?.key && cur.v) {
                  return {
                    ok: true,
                    project: {
                      id: cur.v.source.id,
                      name: cur.v.name,
                      scenes: sheets(cur.v.source).length,
                      days: days(cur.v.source).list.length,
                    },
                  };
                }
                next = await load(matched[0].key);
              } else {
                const { projects: remoteRows } = (await post('project', {
                  action: 'list',
                  account: liveUser,
                })) as { projects?: { key: string; name: string }[] };
                const remotes = remoteRows ?? [];
                let remoteMatch = projectMatches(remotes, query);
                if (!remoteMatch.length) {
                  remoteMatch = remotes.filter(
                    (row) => row.key === query || row.name.toLowerCase().includes(needle),
                  );
                }
                if (remoteMatch.length !== 1) {
                  return {
                    ok: false,
                    error: remoteMatch.length
                      ? 'Ada beberapa judul akun yang cocok. Sebutkan judul lengkap.'
                      : 'Proyek "' + query + '" tidak ditemukan di perangkat maupun akun.',
                  };
                }
                const doc = await post('project', {
                  action: 'read',
                  account: liveUser,
                  key: remoteMatch[0].key,
                });
                signal.throwIfAborted();
                if (doc.payload?.id !== remoteMatch[0].key)
                  return { ok: false, error: 'Versi akun tidak sesuai.' };
                next = await load(await createLocal(JSON.stringify(doc.payload)));
                next.source.id = doc.payload.id;
                await save(next);
                cloud.link(next, doc.revision);
              }
              signal.throwIfAborted();
              if (next.draft) return { ok: false, error: 'Proyek ini memiliki draf pemulihan. Tinjau di menu Proyek.' };
              activate(next);
              return {
                ok: true,
                project: {
                  id: next.source.id,
                  name: next.name,
                  scenes: sheets(next.source).length,
                  days: days(next.source).list.length,
                },
              };
            };
            try {
              setLiveAgentRun({
                question: runSpec.question,
                status: 'thinking',
                steps: ['Memeriksa permintaan'],
              });
              const outcome = await runKilaAgent(runSpec.question, {
                account: liveUser,
                scope: runSpec.scope,
                signal: handle.signal,
                retry: refresh,
                history: runSpec.history,
                getContext: () => ({
                  doc: liveApp.current.v?.source,
                  sid: liveApp.current.s?.id,
                  screen: undefined,
                }),
                listProjects: listProjectsForKila,
                openProject: openProjectForKila,
                enterTakeover: () => {
                  if (voiceLive || window.innerWidth >= 1024) {
                    window.dispatchEvent(new Event('hongscript-kila-dock'));
                    setAssistantDocked(true);
                    showAssistant(true);
                  } else {
                    setAssistantDocked(false);
                    showAssistant(false);
                  }
                },
                revealChat: () => showAssistant(true),
                onTrail: (step) => {
                  runSpec.onTrail(step);
                  setLiveAgentRun((cur) =>
                    cur
                      ? { ...cur, steps: cur.steps.at(-1) === step ? cur.steps : [...cur.steps, step] }
                      : cur,
                  );
                },
                onStatus: (st) => {
                  runSpec.onStatus(st);
                  setLiveAgentRun((cur) => (cur ? { ...cur, status: st } : cur));
                },
              });
              const activeDoc = liveApp.current.v?.source;
              void post('chat', {
                account: liveUser,
                scope: runSpec.scope,
                session: runSpec.session,
                action: 'append',
                project: activeDoc?.id,
                projectName: activeDoc?.name.slice(0, 160),
                question: runSpec.question,
                answer: outcome.answer,
                recall: outcome.usedCursor ? 'Kila menyelesaikan aksi di layar.' : undefined,
              })
                .then(() => window.dispatchEvent(new Event('hongscript-chat-refresh')))
                .catch(() => {});
              return outcome;
            } finally {
              if (dynamicController.current === handle) {
                dynamicController.current = null;
                setLiveAgentRun(null);
              }
            }
          },
    stopDynamicAgent: () => {
      dynamicController.current?.abort();
      dynamicController.current = null;
      setLiveAgentRun(null);
      kilaCursor.finish(true);
    },
    switchProject: shared ? undefined : async (request: ProjectRequest, original:string,session:string, signal:AbortSignal) => {
      if (busy || dirty || cloud.error || storageStatus === 'Menyimpan ke akun…')
        throw Error('Tunggu sampai proyek tersimpan sebelum beralih.');
      const local = await list();
      const match = projectMatches(local,request.title);
      if (match.length>1) throw Error('Pilih satu judul lengkap di menu Proyek. Ada beberapa kecocokan, termasuk '+match.slice(0,3).map(c=>c.name).join(' dan ')+'.');
      let next:View;
      if (match[0]) {
        if (match[0].key === v?.key) return 'active';
        next = await load(match[0].key);
      } else {
        if (!request.explicit) return 'missing';
        if (!user) throw Error('Proyek belum tersedia di perangkat ini.');
        const {projects} = await post('project',{action:'list',account:user});
        const remote = projectMatches(projects as {key:string;name:string}[],request.title);
        if (remote.length!==1) throw Error(remote.length ? 'Ada beberapa judul yang cocok. Sebutkan judul lengkap.' : 'Judul tidak ditemukan di akun ini.');
        const doc = await post('project',{action:'read',account:user,key:remote[0].key});
        signal.throwIfAborted();
        if (doc.payload?.id!==remote[0].key) throw Error('Versi akun tidak sesuai.');
        next = await load(await createLocal(JSON.stringify(doc.payload)));
        next.source.id=doc.payload.id;
        await save(next);
        cloud.link(next,doc.revision);
      }
      signal.throwIfAborted();
      if (next.draft) throw Error('Tinjau draf pemulihan di menu Proyek dahulu.');
      transfer({project:next.source.id,command:request.command,original,session});
      activate(next);
      showAssistant(true);
      return 'opened';
    },
    profile: account?.name,
    hosted: !!account?.ai,
    loggedIn: !!account?.googleAccount,
    checking: served && !offline && !account,
    retry: refresh,
    login: account?.providers.includes('google')
      ? async () => {
          if (dirty || v?.key === 'volatile')
            throw Error('Simpan proyek di perangkat sebelum masuk dengan Google.');
          await signIn('google', true);
        }
      : undefined,
    appendScene: (spec: SceneSpec) => {
      if (busy || !v) throw Error('Buka proyek dahulu.');
      let sid = '';
      const next = reflect(v, update(v.source, p => { sid = addScene(p, spec, 0); }));
      commit(next);
      select(sid);
      notify('Adegan ditambahkan ke bagian belum terjadwal.',next);
    },
    apply: (draft: Result) => {
      if (draft.original !== v?.source || busy || !draft.changed) return;
      if (!v) {
        void run(async () => {
          activate(await load(await create(JSON.stringify(draft.next))));
          notify('Proyek dari Kila sudah dibuat.');
        });
        return;
      }
      const next = reflect(v, draft.next);
      commit(next);
      if (draft.sceneIds.length) select(draft.sceneIds.at(-1)!);
      notify('Usulan Kila AI sudah diterapkan.',next);
    },
  };
  const failedSave = saveError || cloud.error;
  const fileNotice = info.startsWith('Diekspor ke ') || info.startsWith('Unduhan dimulai');
  const previous = history.at(-1);
  const canUndoNotice = v && message?.target===v && previous?.scenes.length &&
    (prod(previous.source).archives?.length??0)===(prod(v.source).archives?.length??0);
  const feedback = busy ? (
    <Notification kind="loading" title={dialog || 'HongScript'} detail="Sedang memproses…"/>
  ) : !dialog && <>
    <SaveProgress saving={saving} cloud={cloud.status==='Menyimpan ke akun…'} failed={!!failedSave}/>
    {error ? <Notification kind="error" title="Tindakan gagal" detail={error} close={()=>warn('')}/> :
     failedSave && v ? <Notification kind="error" title={saveError?'Draf belum tersimpan':'Akun belum tersinkron'} detail={failedSave}
       action={{label:'Coba lagi',run:()=>saveError?autosave(v):cloud.saved(v)}}
       secondary={saveError?{label:'Unduh salinan',run:()=>open('Cadangkan proyek')}:{label:'Buka salinan akun',run:()=>void run(library)}}/> :
     info ? <Notification kind={fileNotice?'file':message?.target?'success':'info'} title={fileNotice?'Cadangan proyek':v?.name || 'HongScript'} detail={info}
       action={canUndoNotice?{label:'Urungkan',run:()=>revert(false)}:undefined}
       close={()=>notify('')}/> : null}
  </>;
  if (!v || !s)
    return (
      <AgentAccess.Provider value={agent}>
        <Home
          account={user ? account : undefined}
          provider={account?.providers.find(p => p === 'google')}
          prepare={prepare}
          busy={busy}
          copies={copies}
          project={v}
          change={change}
          undo={history.at(-1)?.scenes.length ? () => revert(false) : undefined}
          open={open}
          library={() => void run(library)}
          restore={restore}
          start={(key, scene) => void run(async () => activate(await load(key), false, scene))}
          leave={leave}
          storageStatus={storageStatus}
        />
        {popup}
        {feedback}
      </AgentAccess.Provider>
    );
  return (
    <AgentAccess.Provider value={agent}>
      <SharingContext.Provider value={shared?null:{
        key:v.source.id,
        linked:!!user&&cloud.linked,ready:!dirty&&!cloud.error&&storageStatus!=='Menyimpan ke akun…',
        available:!!account?.collaboration,
        revision:user?Number(read(revisionKey(user,v.source.id,v.key))||0):0,
        connect:()=>open('Ruang kerja'),
        refresh:async()=>{
          const result=await post('project',{action:'read',key:v.source.id,account:user});
          await restore(result.payload,result.revision);
        }
      }}>
      <Planner
        shared={!!shared}
        prepare={prepare}
        key={v.key}
        account={user ? account : undefined}
        v={v}
        s={s}
        dirty={dirty}
        busy={busy}
        storageStatus={storageStatus}
        leave={leave}
        canUndo={!!history.length}
        canRedo={!!redo.length}
        undo={() => revert(false)}
        redo={() => revert(true)}
        firstScenes={firstScenes}
        reveal={reveal}
        open={(key) => {
          if (key === 'Proyek lokal') void run(library);
          else open(key);
        }}
        copyProject={(doc) =>
          void run(async () => activate(await load(await create(JSON.stringify(doc)))))
        }
        apply={(doc, note) => {
          const next=reflect(v,doc);
          commit(next);
          notify(note || 'Perubahan diterapkan ke draf.',next);
        }}
        pick={(sid) => {
          // An import may select a new scene in the same render as its draft.
          select(sid);
          close();
        }}
      />
      </SharingContext.Provider>
      {popup}
      {feedback}
    </AgentAccess.Provider>
  );
}
// Vite may evaluate this module again while the native WebView is still mounted.
const root: ReturnType<typeof createRoot> = import.meta.hot?.data.root ?? mountWorkspace();
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(<Startup><Notifications/><KilaCursorOverlay/><App />{native && (platformDev || macRelease) && <DesktopLogin/>}</Startup>);
