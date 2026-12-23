import { useState, type ReactNode } from 'react';
import { ArrowRight, Flag, MagnifyingGlass, Plus, X } from '@phosphor-icons/react';
import { type Scene, type View, label, mod } from '../../lib/data';
import {
  type Doc,
  defaultUse,
  members,
  name,
  prod,
  setUse,
  sheet,
  sheets,
} from '../../domain/model';
import { transfer } from '../../domain/lanes';
import { manageAlternative } from '../../domain/manage';
import { element } from '../../domain/projects';
import {
  addBanner,
  assignUnit,
  duplicateSheet,
  fromTemplate,
  iso,
  saveBoard,
  sortFields,
  type SortRule,
} from '../../domain/planning';
import { board, calendarDate, laneKey, laneTitle } from '../../domain/schedule';
import type { Operation, Proposal } from '../../domain/revisions';
import type { Destination } from '../../domain/sceneFlow';
import { elementGroups } from '../breakdown/ElementPicker';
import { readDuration, ShootDuration } from '../breakdown/ShootDuration';
import { ScriptImport } from '../breakdown/ScriptImport';
import { SceneFlow } from '../breakdown/SceneFlowReader';
import { WorkflowReader } from '../guide/WorkflowReader';
import { ReviewPanel } from '../stripboard/Board';
import { LanePanel } from '../stripboard/LanePanel';
import { QuickElement } from '../stripboard/QuickElement';
import { sortDirections, StripSortPreview } from '../stripboard/StripSortPreview';
import { Modal } from '../workspace/Modal';
import { RecordActions } from '../workspace/RecordActions';
import { ToolMenu } from '../workspace/Tools';
import type { BoardLane, CalendarData, Page, ScheduleIssue, ShootDay } from './types';

export type PlannerModalsProps = {
  modal: string;
  boardPreferences: ReactNode;
  v: View;
  s: Scene;
  p: Doc;
  main: BoardLane;
  lanes: BoardLane[];
  calendar: CalendarData;
  group: string[];
  marked: boolean;
  dirty: boolean;
  busy: boolean;
  storageStatus: string;
  error: string;
  say: (msg: string) => void;
  query: string;
  unit: string;
  scope: string;
  unitChoice: ReactNode;
  contextMenu: boolean;
  incoming: { ids: string[]; target: string; before: string } | null;
  op?: Proposal;
  issueList: { d: ShootDay; issue: ScheduleIssue }[];
  tip: number;
  lesson: number;
  topic?: { chapter: number; step: number };
  flowStep: number;
  basis: 'minutes' | 'screen' | 'pages';
  setBasis: (b: 'minutes' | 'screen' | 'pages') => void;
  sortRange: string;
  setSortRange: (r: string) => void;
  banner: string;
  bannerName: string;
  setBannerName: (val: string) => void;
  extraMinutes: string;
  setExtraMinutes: (val: string) => void;
  bannerType: 'unit' | 'schedule';
  setBannerType: (val: 'unit' | 'schedule') => void;
  close: () => void;
  clear: () => void;
  pick: (id: string) => void;
  filter: (u: string) => void;
  dialog: (key: string) => void;
  request: (key: string) => void;
  review: (operation: Operation) => void;
  move: (before: string, parking?: boolean, ids?: string[]) => void;
  saveChange: (fn: (q: Doc) => void, note?: string) => string | undefined;
  apply: (doc: Doc, note?: string) => void;
  copyProject: (doc: Doc) => void;
  leave: () => void;
  navigate: (tab: Page) => void;
  switchLayout: (key: string) => void;
  compare: (plan: string) => void;
  startFlow: () => void;
  hideFlow: () => void;
  selectFlow: (index: number) => void;
  launchFlow: (target: Destination | 'Tutup hari') => void;
  nextTip: (n: number, index?: number) => void;
  setTip: (n: number) => void;
  part: (n: number) => void;
};

export function PlannerModals({
  modal,
  boardPreferences,
  v,
  s,
  p,
  main,
  lanes,
  calendar,
  group,
  marked,
  dirty,
  busy,
  storageStatus,
  error,
  say,
  query,
  unit,
  scope,
  unitChoice,
  contextMenu,
  incoming,
  op,
  issueList,
  tip,
  lesson,
  topic,
  flowStep,
  basis,
  setBasis,
  sortRange,
  setSortRange,
  banner,
  bannerName,
  setBannerName,
  extraMinutes,
  setExtraMinutes,
  bannerType,
  setBannerType,
  close,
  clear,
  pick,
  filter,
  dialog,
  request,
  review,
  move,
  saveChange,
  apply,
  copyProject,
  leave,
  navigate,
  switchLayout,
  compare,
  startFlow,
  hideFlow,
  selectFlow,
  launchFlow,
  nextTip,
  setTip,
  part,
}: PlannerModalsProps) {
  const [field, setField] = useState<'synopsis' | 'set' | 'location'>('synopsis');
  const [sorts, rules] = useState<SortRule[]>([{ key: 'location', desc: false }]);
  const [match, find] = useState('');
  const [replace, sub] = useState('');

  if (!modal) return null;

  const pr = prod(p);
  const proposals = pr.boards || [];
  const original = (id: string) =>
    field === 'synopsis' ? sheet(p, id).synopsis : name(p, sheet(p, id)[field]);

  const sortOperation = {
    kind: 'sort' as const,
    rules: sorts,
    scope: sortRange.startsWith('day:')
      ? ('day' as const)
      : (sortRange as 'all' | 'free' | 'regroup'),
    day: sortRange.startsWith('day:') ? Number(sortRange.slice(4)) : 1,
  };

  const destination = (text: string, before: string, reserve = false) => (
    <button
      aria-description={
        reserve
          ? 'Sisihkan adegan ke Cadangan. Periksa dampaknya pada jadwal sebelum menerapkan.'
          : before
            ? 'Tempatkan adegan di akhir hari yang dipilih. Periksa pratinjau sebelum menerapkan.'
            : 'Kembalikan adegan ke papan aktif tanpa tanggal syuting.'
      }
      key={text}
      onClick={() => move(before, reserve)}
    >
      {text}
      <ArrowRight />
    </button>
  );

  return (
    <Modal key={modal} name={modal} close={close}>
      {modal === 'Pindah antarbagian' && incoming && (
        <>
          <p>
            Pindahkan {incoming.ids.map((id) => sheet(p, id).scenes).join(', ')} ke{' '}
            {incoming.target === 'reserve'
              ? 'Cadangan'
              : laneTitle(lanes.find((g) => laneKey(g) === incoming.target)!)}
            . Periksa kembali batas hari dan jam mulai di kedua unit.
          </p>
          <button
            aria-description="Pindahkan baris terpilih ke subpapan tujuan dalam draf aktif."
            className="solid"
            onClick={() =>
              saveChange(
                (q) => transfer(q, incoming.ids, incoming.target, incoming.before),
                'Strip dipindahkan.',
              )
            }
          >
            Pindahkan strip
          </button>
        </>
      )}
      {modal === 'Jumlah harian' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            saveChange((q) => {
              for (const id of members(sheet(q, s.id))) {
                const u = prod(q).details[s.id].uses[id];
                const quantity = Number(f.get('count-' + id));
                if (u.people?.length && quantity !== u.quantity)
                  throw Error('Perbarui ID figuran melalui Pemakaian elemen terlebih dahulu.');
                setUse(q, s.id, id, { ...u, quantity, daily: f.has('daily-' + id) });
              }
              const title = String(f.get('name') || '').trim();
              if (title) {
                const id = element(q, String(f.get('category')), title);
                if (sheet(q, s.id).elements[id])
                  throw Error('Elemen sudah ada. Ubah jumlah pada barisnya.');
                setUse(q, s.id, id, { ...defaultUse(q, id), quantity: Number(f.get('qty')) });
              }
            }, 'Kebutuhan adegan disimpan.');
          }}
        >
          <p className="desc">
            Adegan {s.no} · Ubah jumlah dan centang hitung harian di sini. Untuk mengubah beberapa
            elemen sekaligus, gunakan daftar ini; untuk rincian satu elemen, buka Detail pemakaian
            elemen. Total harian tersedia di Menu proyek → Ekspor PDF, Excel & CSV → Total per kategori.
          </p>
          <div className="hs-quantity">
            {elementGroups(p, members(sheet(p, s.id))).map((g, index) => (
              <details key={g.id} className="hp-quantity-group" open={index === 0 || undefined}>
                <summary aria-description="Buka atau lipat rincian jumlah harian untuk kategori ini.">
                  {g.title} · {g.elements.length}
                </summary>
                {g.elements.map(({ id }) => (
                  <label key={id}>
                    <input
                      data-example="Hitung mobil yang dipakai bersama sekali per hari."
                      aria-description="Centang jika orang atau barang ini perlu dihitung dalam total hari tersebut."
                      data-help-group="Hitung harian"
                      type="checkbox"
                      name={'daily-' + id}
                      aria-label={'Hitung ' + name(p, id)}
                      defaultChecked={pr.details[s.id].uses[id].daily !== false}
                    />
                    <span className="hs-grow">{name(p, id)}</span>
                    <input
                      data-example="2 untuk dua unit barang"
                      aria-description="Masukkan banyaknya kebutuhan yang dipakai di adegan ini."
                      data-help-group="Jumlah per adegan"
                      type="number"
                      min={1}
                      required
                      name={'count-' + id}
                      aria-label={'Jumlah ' + name(p, id)}
                      defaultValue={pr.details[s.id].uses[id].quantity}
                    />
                  </label>
                ))}
              </details>
            ))}
          </div>
          <h3 className="hs-subhead">
            <Plus /> Tambah cepat
          </h3>
          <QuickElement p={p} />
          <div className="grid2">
            <label>
              Jumlah
              <input
                data-example="2 untuk dua sepeda"
                aria-description="Isi banyaknya orang atau barang yang akan ditambahkan."
                type="number"
                min={1}
                required
                defaultValue={1}
                name="qty"
              />
            </label>
          </div>
          <button
            aria-description="Terapkan jumlah dan pilihan hitung harian pada adegan aktif."
            className="solid"
          >
            Simpan kebutuhan
          </button>
        </form>
      )}
      {modal === 'Subpapan' && (
        <LanePanel
          p={p}
          ids={group}
          pick={pick}
          change={(fn, note) => {
            const issue = saveChange(fn, note);
            if (!issue) clear();
            return issue;
          }}
        />
      )}
      {modal === 'Tinjau jadwal' && op && (
        <ReviewPanel
          p={p}
          proposal={op}
          apply={(doc) => {
            apply(doc);
            if (tip >= 0 && ['auto', 'break'].includes(op.op.kind)) {
              setTip(10);
              part(7);
            }
            close();
            clear();
          }}
          cancel={close}
        />
      )}
      {modal === 'Impor naskah' && (
        <ScriptImport
          p={p}
          apply={(fn) => {
            let first = '';
            const err = saveChange((q) => {
              const existing = new Set(sheets(q).map((row) => row.id));
              fn(q);
              first = sheets(q).find((row) => !existing.has(row.id))?.id || '';
            });
            if (!err) {
              clear();
              if (first) {
                pick(first);
                startFlow();
              }
            }
          }}
        />
      )}
      {modal === 'Menu proyek' && (
        <>
          <p className="desc">
            {v.name} · Draf {pr.revision} · {storageStatus}
            {storageStatus === 'Tersimpan lokal' && (
              <>
                <br />
                Simpan otomatis aktif di perangkat ini.
              </>
            )}
          </p>
          <button
            aria-description="Temukan adegan atau perintah dengan mengetik nama, lokasi atau nomor."
            className="hs-command-search"
            onClick={() => request('Cari perintah atau scene')}
          >
            <MagnifyingGlass />
            Cari perintah atau adegan<kbd>{mod}+K</kbd>
          </button>
          <RecordActions
            kind="judul proyek"
            name={v.name}
            change={saveChange}
            example="Senja di Glodok"
            rename={(q, title) => {
              q.name = title;
            }}
          />
          <button
            className="hs-command-search"
            aria-description="Pilih laporan untuk mencetak atau mengunduh PDF, Excel dan CSV."
            onClick={() => {
              close();
              navigate('Laporan');
            }}
          >
            Ekspor PDF, Excel & CSV <ArrowRight />
          </button>
          <ToolMenu request={request} />
        </>
      )}
      {modal === 'Tutup proyek' && (
        <>
          <p className="desc">
            Draf {pr.revision} · {storageStatus}. Perubahan yang diterapkan tersimpan otomatis di
            perangkat ini.
          </p>
          <button
            aria-description="Kembali ke beranda setelah penyimpanan selesai."
            className="solid"
            disabled={busy || storageStatus === 'Menyimpan…'}
            onClick={() => {
              close();
              leave();
            }}
          >
            {storageStatus === 'Menyimpan…'
              ? storageStatus
              : dirty
                ? 'Unduh salinan'
                : 'Kembali ke beranda'}
          </button>
        </>
      )}
      {modal === 'Alur adegan' && (
        <SceneFlow
          v={v}
          s={s}
          storageStatus={storageStatus}
          issues={issueList.length}
          step={flowStep}
          select={selectFlow}
          launch={launchFlow}
          finish={() => {
            close();
            hideFlow();
            selectFlow(0);
          }}
        />
      )}
      {modal === 'Panduan penjadwalan' && (
        <WorkflowReader
          start={topic?.chapter ?? Math.max(0, tip)}
          step={topic?.step ?? (tip >= 0 ? lesson : 0)}
          inProject
          action={{ label: 'Ikuti di proyek', open: nextTip }}
        />
      )}
      {modal === 'Tampilan strip' && boardPreferences}
      {modal === 'Aksi strip' && (
        <>
          <div className="hs-action-filter">
            <b>
              {marked ? group.length + ' strip dipilih' : 'Adegan ' + s.no + ' · ' + label(s)}
            </b>
            {unitChoice}
          </div>
          <ToolMenu board contextMenu={contextMenu} request={request} />
        </>
      )}
      {modal === 'Gunakan sebagai templat' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              copyProject(fromTemplate(p, String(f.get('title')), String(f.get('date'))));
              close();
            } catch (err) {
              say((err as Error).message);
            }
          }}
        >
          <p className="desc">
            Mulai proyek baru dengan kategori, unit, zona waktu, libur mingguan dan tata letak
            laporan proyek ini. Naskah, pemeran, gambar, kontak dan arsip tetap di proyek asal.
          </p>
          <label>
            Judul proyek baru
            <input
              data-example="Senja di Glodok 2"
              aria-description="Beri judul berbeda agar templat asal dan produksi baru mudah dibedakan."
              name="title"
              required
              maxLength={120}
            />
          </label>
          <label>
            Mulai syuting (opsional)
            <input
              data-example="12 Januari 2027"
              aria-description="Pilih tanggal mulai untuk produksi baru."
              name="date"
              type="date"
            />
          </label>
          {dirty && <p role="alert">Tunggu hingga proyek aktif tersimpan.</p>}
          <button
            aria-description="Salin pengaturan ke proyek baru tanpa membawa naskah lama."
            className="solid"
            disabled={dirty || busy}
          >
            Buat dari templat
          </button>
        </form>
      )}
      {modal === 'Atur unit' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const title = String(new FormData(e.currentTarget).get('unit')).trim();
            saveChange((q) => {
              assignUnit(q, group, title);
            });
            filter('');
          }}
        >
          <p>
            Atur unit untuk {group.map((id) => sheet(p, id).scenes).join(', ')}. Kalender dan batas
            hari tetap dipakai bersama. Periksa kembali tanggal dan kebutuhan setiap unit.
          </p>
          <label>
            Unit produksi
            <input
              data-example="Unit kedua"
              aria-description="Pilih atau ketik nama tim yang akan mengerjakan adegan terpilih."
              name="unit"
              required
              maxLength={100}
              list="hp-units"
              placeholder="Unit kedua"
              defaultValue={name(p, s.unit)}
            />
          </label>
          <datalist id="hp-units">
            {[...new Set(v.scenes.map((sh) => sh.unit).filter(Boolean))].map((id) => (
              <option key={id} value={name(p, id)} />
            ))}
          </datalist>
          <button
            aria-description="Tetapkan tim untuk adegan yang dipilih lalu periksa filter unit di papan."
            className="solid"
          >
            Terapkan ke draf
          </button>
        </form>
      )}
      {modal === 'Pindahkan strip' && (
        <>
          <p className="desc">
            Pilih adegan tujuan atau pindahkan {group.map((id) => sheet(p, id).scenes).join(', ')}{' '}
            ke akhir hari.
          </p>
          <div className="hp-commands">
            <label>
              Sebelum adegan
              <select
                data-example="Pilih adegan 12 agar pilihan berada sebelum 12."
                aria-description="Tempatkan pilihan tepat di atas baris tujuan lalu tinjau jadwalnya."
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) move(e.target.value);
                }}
              >
                <option value="">Pilih strip tujuan</option>
                {main.strips
                  .filter((st) => st.sheet && !group.includes(st.sheet))
                  .map((st) => (
                    <option key={st.id} value={st.id}>
                      {sheet(p, st.sheet!).scenes} · {name(p, sheet(p, st.sheet!).set)}
                    </option>
                  ))}
              </select>
            </label>
            {calendar.list.map((d) =>
              destination('Hari ' + d.day + ' · ' + calendarDate(d.date), d.boundary),
            )}
            {destination('Belum terjadwal', '')}
            {destination('Cadangan · Boneyard', '', true)}
            <button
              aria-description="Buka pembagian tim untuk memindahkan pilihan ke subpapan lain."
              onClick={() => dialog('Subpapan')}
            >
              Ke subpapan lain <ArrowRight />
            </button>
          </div>
          {!calendar.list.length && (
            <button
              aria-description="Tentukan tanggal awal dan kapasitas untuk membentuk hari syuting pertama."
              className="solid"
              onClick={() => request('Bagi hari otomatis')}
            >
              Buat hari pertama
            </button>
          )}
        </>
      )}
      {modal === 'Kendala jadwal' && (
        <div className="hp-commands">
          {!issueList.length && <p>Tidak ada kendala pemblokir saat ini.</p>}
          {issueList.map(({ d, issue: x }) => (
            <button
              aria-description="Telusuri penyebab peringatan dan periksa jadwal terkait."
              data-help-group="Daftar kendala"
              key={d.day + x.key}
              onClick={() => {
                if (x.key.startsWith('sub/')) {
                  pick(x.key.split('/')[1]);
                  close();
                  navigate('Breakdown');
                  return;
                }
                const sid = x.sceneIds?.[0] ?? d.ids[0];
                if (sid) pick(sid);
                close();
                navigate('Kalender');
              }}
            >
              H{d.day} · {x.text}
              <ArrowRight />
            </button>
          ))}
        </div>
      )}

      {[
        'Tambah banner',
        'Edit banner',
        'Duplikat adegan',
        'Informasi tambahan',
        'Tutup hari',
        'Bagi hari otomatis',
        'Kelola papan',
        'Urutkan strip',
        'Cari dan ganti',
      ].includes(modal) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const get = (k: string) => String(f.get(k) || '').trim();
            if (modal === 'Tambah banner')
              saveChange((q) =>
                addBanner(q, s.id, get('name'), Number(get('duration')), bannerType),
              );
            if (modal === 'Edit banner')
              saveChange((q) => {
                Object.assign(board(q).main.strips.find((x) => x.id === banner)!, {
                  text: get('name'),
                  bannerKind: bannerType,
                  duration: bannerType === 'unit' ? 0 : Number(get('duration')),
                });
              });
            if (modal === 'Duplikat adegan')
              saveChange((q) => {
                duplicateSheet(q, s.id, get('name'));
              }, 'Salinan masuk ke Belum terjadwal.');
            if (modal === 'Informasi tambahan')
              saveChange((q) => {
                (prod(q).sceneInfo ??= {})[s.id] = {
                  pages: get('pages'),
                  screen: get('screen'),
                  sunrise: get('sunrise'),
                  sunset: get('sunset'),
                };
              });
            if (modal === 'Tutup hari') review({ kind: 'break', sid: s.id, start: get('start') });
            if (modal === 'Bagi hari otomatis')
              review({
                kind: 'auto',
                by: basis,
                reset: f.has('reset'),
                minutes: basis === 'minutes' ? readDuration(f) : Number(get('target')),
                start: get('start'),
              });
            if (modal === 'Kelola papan')
              saveChange(
                (q) => saveBoard(q, get('name'), f.has('empty')),
                'Alternatif papan disimpan di draf.',
              );
            if (modal === 'Urutkan strip') review(sortOperation);
            if (modal === 'Cari dan ganti')
              saveChange((q) => {
                for (const sh of sheets(q))
                  if (group.includes(sh.id) && original(sh.id).includes(match)) {
                    const text = original(sh.id).replaceAll(match, () => replace);
                    if (field === 'synopsis') sh.synopsis = text;
                    else sh[field] = element(q, q.contents.element[sh[field]].category_id, text);
                  }
              });
          }}
        >
          {modal === 'Kelola papan' && (
            <>
              <p className="desc">
                Simpan urutan, banner dan kalender sebagai alternatif. Breakdown tetap dipakai
                bersama. Tinjau perubahan sebelum memakai susunan lain.
              </p>
              {proposals.map((b) => (
                <div className="hs-row" key={b.id}>
                  <b>{b.title}</b>
                  <button
                    aria-description="Lihat dua susunan berdampingan tanpa mengganti papan aktif."
                    data-help-group="Bandingkan"
                    type="button"
                    onClick={() => {
                      close();
                      switchLayout('Dua papan');
                      compare(b.id);
                    }}
                  >
                    Bandingkan
                  </button>
                  <button
                    aria-description="Periksa dampak mengganti susunan aktif dengan alternatif sebelum menerapkan."
                    data-help-group="Pakai"
                    type="button"
                    onClick={() => review({ kind: 'restore', id: b.id })}
                  >
                    Pakai
                  </button>
                  <RecordActions
                    compact
                    kind="alternatif"
                    name={b.title}
                    change={saveChange}
                    example="Rencana hujan"
                    rename={(q, title) => manageAlternative(q, b.id, title)}
                    remove={(q) => manageAlternative(q, b.id)}
                    impact="Hanya susunan alternatif ini yang akan dihapus. Papan aktif dan daftar adegan tetap tersimpan."
                  />
                </div>
              ))}
              <label>
                Nama alternatif
                <input
                  data-example="Rencana hujan"
                  aria-description="Namai susunan ini sesuai skenario, misalnya Rencana hujan."
                  required
                  name="name"
                  maxLength={70}
                  placeholder="Rencana hujan"
                />
              </label>
              <label className="hs-check">
                <input
                  data-example="Centang untuk merancang jadwal dari nol."
                  aria-description="Buat alternatif dengan semua adegan di Cadangan agar bisa menyusun dari awal."
                  type="checkbox"
                  name="empty"
                />
                Mulai kosong dengan semua adegan di cadangan
              </label>
            </>
          )}
          {modal === 'Urutkan strip' && (
            <>
              <h3>1. Pilih bagian Papan</h3>
              <label>
                Cakupan
                <select
                  data-example="Belum terjadwal untuk menjaga hari yang sudah ada"
                  aria-description="Pilih bagian yang akan diurutkan. Susun dari awal juga menghapus batas hari dan penanda unit."
                  name="range"
                  value={sortRange}
                  onChange={(e) => setSortRange(e.target.value)}
                >
                  {calendar.list.map((d) => (
                    <option key={d.day} value={'day:' + d.day}>
                      Hari {d.day} · {calendarDate(d.date)}
                    </option>
                  ))}
                  <option value="all">Semua hari syuting</option>
                  <option value="free">Belum terjadwal</option>
                  <option value="regroup">Susun dari awal · hapus batas & banner unit</option>
                </select>
              </label>
              <h3>2. Pilih aturan urutan</h3>
              <p className="desc">
                Pilih contoh atau atur sendiri. Jika nilainya sama, aturan berikutnya menentukan
                urutan.
              </p>
              <div className="hs-line wrap" aria-label="Contoh urutan">
                <button
                  type="button"
                  aria-description="Urutkan berdasarkan nomor adegan dari kecil ke besar."
                  onClick={() => rules([{ key: 'scenes', desc: false }])}
                >
                  Nomor adegan
                </button>
                <button
                  type="button"
                  aria-description="Kelompokkan lokasi lalu waktu cerita."
                  onClick={() =>
                    rules([
                      { key: 'location', desc: false },
                      { key: 'dayNight', desc: false },
                    ])
                  }
                >
                  Lokasi lalu waktu
                </button>
                <button
                  type="button"
                  aria-description="Urutkan menurut episode lalu nomor adegan."
                  onClick={() =>
                    rules([
                      { key: 'sequence', desc: false },
                      { key: 'scenes', desc: false },
                    ])
                  }
                >
                  Episode lalu nomor
                </button>
              </div>
              {sorts.map((r, i) => (
                <div className="hs-line hs-sort-rule" key={i}>
                  <b>{i + 1}</b>
                  <select
                    data-example="Lokasi, lalu waktu cerita"
                    aria-description="Tentukan kolom pembanding. Aturan berikutnya dipakai jika nilainya sama."
                    data-help-group="Aturan urutan"
                    aria-label={'Aturan ' + (i + 1)}
                    value={r.key}
                    onChange={(e) =>
                      rules(
                        sorts.map((x, j) =>
                          i === j ? { ...x, key: e.target.value as SortRule['key'] } : x,
                        ),
                      )
                    }
                  >
                    {Object.entries(sortFields).map(([k, val]) => (
                      <option
                        key={k}
                        value={k}
                        disabled={sorts.some((x, j) => j !== i && x.key === k)}
                      >
                        {val}
                      </option>
                    ))}
                  </select>
                  <select
                    data-example="A–Z untuk lokasi, Tersingkat untuk durasi"
                    aria-description="Pilih nilai yang ingin ditampilkan lebih dulu."
                    data-help-group="Arah urutan"
                    aria-label={'Urutan ' + (i + 1)}
                    value={Number(r.desc)}
                    onChange={(e) =>
                      rules(
                        sorts.map((x, j) =>
                          i === j ? { ...x, desc: e.target.value === '1' } : x,
                        ),
                      )
                    }
                  >
                    {sortDirections(r.key).map((direction, index) => (
                      <option key={index} value={index}>
                        {direction}
                      </option>
                    ))}
                  </select>
                  {i > 0 && (
                    <button
                      aria-description="Buang satu kriteria pengurutan."
                      type="button"
                      aria-label="Hapus aturan"
                      onClick={() => rules(sorts.filter((_, j) => i !== j))}
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
              {sorts.length < 3 && (
                <button
                  aria-description="Tambahkan pembanding kedua atau ketiga bila ada nilai yang sama."
                  type="button"
                  onClick={() =>
                    rules([
                      ...sorts,
                      {
                        key: (Object.keys(sortFields) as SortRule['key'][]).find(
                          (key) => !sorts.some((r) => r.key === key),
                        )!,
                        desc: false,
                      },
                    ])
                  }
                >
                  <Plus /> Tambah aturan
                </button>
              )}
              <p className="desc">
                {sortRange === 'regroup'
                  ? 'Batas hari dan banner unit akan dihapus. Banner jadwal pindah ke atas. Simpan alternatif untuk menjaga susunan lama.'
                  : sortRange === 'all'
                    ? 'Adegan bisa berpindah hari. Batas hari tetap di tempatnya.'
                    : sortRange === 'free'
                      ? 'Adegan yang sudah punya hari tetap di tempatnya.'
                      : 'Hanya urutan adegan dalam hari ini yang berubah.'}
                {(query || unit || scope !== 'Semua') &&
                  ' Strip yang tersembunyi oleh filter tetap ikut diurutkan.'}
              </p>
              <StripSortPreview p={p} op={sortOperation} />
            </>
          )}
          {['Tambah banner', 'Edit banner', 'Duplikat adegan'].includes(modal) && (
            <label>
              {modal === 'Duplikat adegan'
                ? 'Nomor baru untuk salinan ' + s.no
                : banner
                  ? 'Isi banner'
                  : 'Teks penanda sebelum adegan ' + s.no}
              <input
                data-example={
                  modal === 'Duplikat adegan'
                    ? '12A'
                    : bannerType === 'unit'
                      ? 'Unit kedua'
                      : 'Pindah lokasi ke pasar'
                }
                pattern=".*\S.*"
                aria-description={
                  modal === 'Duplikat adegan'
                    ? 'Gunakan nomor baru yang belum dipakai pada episode yang sama.'
                    : 'Tulis kegiatan atau nama unit yang akan terlihat pada baris penanda di Papan.'
                }
                required
                name="name"
                maxLength={120}
                placeholder={
                  modal === 'Duplikat adegan'
                    ? '12A'
                    : bannerType === 'unit'
                      ? 'Unit kedua'
                      : 'Pindah lokasi ke pasar'
                }
                {...(modal === 'Duplikat adegan'
                  ? {}
                  : { value: bannerName, onChange: (e) => setBannerName(e.target.value) })}
              />
            </label>
          )}
          {['Tambah banner', 'Edit banner'].includes(modal) && (
            <>
              <label>
                Jenis penanda
                <select
                  data-example={
                    bannerType === 'unit'
                      ? 'Unit kedua untuk merangkum kelompok adegan'
                      : 'Jadwal untuk jeda makan siang'
                  }
                  aria-description={
                    bannerType === 'unit'
                      ? 'Unit merangkum adegan hingga penanda unit berikutnya atau akhir hari. Jam tetap sama.'
                      : 'Pilih Jadwal untuk menambah waktu atau Unit untuk mengelompokkan adegan.'
                  }
                  value={bannerType}
                  onChange={(e) => setBannerType(e.target.value as typeof bannerType)}
                >
                  <option value="schedule">Jadwal · tambah waktu</option>
                  <option value="unit">Unit · rekap strip di bawah</option>
                </select>
              </label>
              {bannerType === 'schedule' ? (
                <label>
                  Durasi tambahan (menit)
                  <input
                    data-example="30 untuk pindah lokasi, 0 untuk penanda saja"
                    aria-description="Masukkan durasi jeda atau perpindahan lokasi untuk menghitung ulang jam adegan berikutnya."
                    name="duration"
                    type="number"
                    min="0"
                    max="1440"
                    value={extraMinutes}
                    onChange={(e) => setExtraMinutes(e.target.value)}
                  />
                </label>
              ) : null}
              <div className="hs-banner-preview" aria-label="Pratinjau penanda">
                <Flag weight="fill" />
                <b>{bannerName.trim() || 'Teks penanda'}</b>
                <span>
                  {bannerType === 'unit'
                    ? 'Rekap unit'
                    : !Number.isInteger(+extraMinutes) ||
                        +extraMinutes < 0 ||
                        +extraMinutes > 1440
                      ? 'Periksa durasi'
                      : +extraMinutes
                        ? '+' + Number(extraMinutes) + ' menit'
                        : 'Tanpa tambahan waktu'}
                </span>
              </div>
              <p className="desc">
                {bannerType === 'unit'
                  ? 'Meringkas adegan sampai penanda unit berikutnya atau akhir hari. Jam syuting tetap sama.'
                  : 'Waktu tambahan menggeser jam adegan berikutnya pada hari yang sama.'}
              </p>
            </>
          )}
          {modal === 'Edit banner' && (
            <button
              aria-description="Buang baris penanda beserta waktu tambahannya dari draf."
              type="button"
              onClick={() =>
                saveChange((q) => {
                  const m = board(q).main;
                  m.strips = m.strips.filter((x) => x.id !== banner);
                })
              }
            >
              Hapus penanda
            </button>
          )}
          {modal === 'Informasi tambahan' && (
            <>
              <p className="desc">
                Durasi layar adalah perkiraan panjang adegan setelah diedit. Durasi syuting tetap
                dipakai untuk jam di Papan. Waktu terbit dan terbenam hanya acuan cahaya dan tidak
                menggeser jadwal.
              </p>
              <label>
                Halaman naskah
                <input
                  data-example="15–17"
                  aria-description="Catat letak adegan di naskah. Isi panjang adegan dalam perdelapan halaman di Edit."
                  name="pages"
                  maxLength={55}
                  placeholder="15–17"
                  defaultValue={pr.sceneInfo?.[s.id]?.pages}
                />
              </label>
              {['screen', 'sunrise', 'sunset'].map((key, i) => (
                <label key={key}>
                  {['Durasi hasil (menit:detik)', 'Matahari terbit', 'Matahari terbenam'][i]}
                  <input
                    data-example={
                      ['01:30 untuk satu menit tiga puluh detik', '05.45', '17.50'][i]
                    }
                    aria-description={
                      i
                        ? 'Catat jam setempat sebagai acuan cahaya. Periksa sendiri jam syuting di Papan.'
                        : 'Perkirakan panjang adegan setelah disunting dalam menit dan detik, misalnya 01:30. Waktu ini terpisah dari durasi syuting.'
                    }
                    name={key}
                    type={i ? 'time' : 'text'}
                    pattern={i ? undefined : '[0-9]+:[0-5][0-9]'}
                    defaultValue={pr.sceneInfo?.[s.id]?.[key as 'screen' | 'sunrise' | 'sunset']}
                  />
                </label>
              ))}
            </>
          )}
          {modal === 'Cari dan ganti' && (
            <>
              <label>
                Kolom
                <select
                  data-example="Sinopsis"
                  aria-description="Pilih bagian teks yang akan diperbarui pada adegan terpilih."
                  value={field}
                  onChange={(e) => setField(e.target.value as typeof field)}
                >
                  <option value="synopsis">Sinopsis</option>
                  <option value="location">Lokasi</option>
                  <option value="set">Set</option>
                </select>
              </label>
              <label>
                Cari dalam {group.length} adegan
                <input
                  data-example="Kedai lama"
                  aria-description="Masukkan teks yang akan diganti. Periksa daftar kecocokan sebelum menerapkan."
                  required
                  value={match}
                  onChange={(e) => find(e.target.value)}
                />
              </label>
              <label>
                Ganti dengan
                <input
                  data-example="Kedai Ratih"
                  aria-description="Masukkan teks pengganti. Kosongkan hanya jika teks yang ditemukan memang akan dihapus."
                  value={replace}
                  onChange={(e) => sub(e.target.value)}
                />
              </label>
              {group
                .map((id) => sheet(p, id))
                .filter((x) => match && original(x.id).includes(match))
                .map((x) => (
                  <p key={x.id}>
                    {x.scenes} · {original(x.id).replaceAll(match, () => replace)}
                  </p>
                ))}
            </>
          )}
          {['Tutup hari', 'Bagi hari otomatis'].includes(modal) && (
            <>
              <label>
                Tanggal syuting pertama
                <input
                  data-example="12 Januari 2027"
                  aria-description={
                    calendar.list.length
                      ? 'Hari syuting sudah dibuat. Ubah tanggal mulai melalui Kalender → Hari kerja.'
                      : 'Tentukan tanggal acuan hari pertama produksi.'
                  }
                  required
                  readOnly={!!calendar.list.length}
                  type="date"
                  name="start"
                  defaultValue={iso(main.calendar.prodStart)}
                />
              </label>
              {modal === 'Bagi hari otomatis' ? (
                <>
                  <label>
                    Patokan pembagian
                    <select
                      data-example="Waktu syuting untuk membatasi jam kerja"
                      aria-description="Pilih dasar pembagian hari, misalnya lama syuting atau panjang naskah."
                      value={basis}
                      onChange={(e) => setBasis(e.target.value as typeof basis)}
                    >
                      <option value="minutes">Waktu syuting</option>
                      <option value="pages">Panjang naskah</option>
                      <option value="screen">Durasi layar</option>
                    </select>
                  </label>
                  {basis === 'minutes' ? (
                    <ShootDuration title="Target syuting per hari" daily initial={360} />
                  ) : (
                    <label key={basis}>
                      {basis === 'pages'
                        ? 'Target per delapan halaman (8 = 1 halaman)'
                        : 'Target detik layar per hari'}
                      <input
                        data-example={
                          basis === 'pages'
                            ? '32 untuk empat halaman'
                            : '360 untuk enam menit di layar'
                        }
                        aria-description={
                          basis === 'pages'
                            ? 'Hitung seperdelapan halaman per hari. Kalikan jumlah halaman utuh dengan delapan.'
                            : 'Masukkan target durasi hasil akhir per hari dalam detik.'
                        }
                        name="target"
                        type="number"
                        required
                        min="1"
                        max="1440"
                        defaultValue={basis === 'pages' ? 32 : 360}
                      />
                    </label>
                  )}
                  <label className="hs-check">
                    <input
                      data-example="Centang hanya jika batas hari boleh berubah."
                      aria-description="Centang untuk menyusun ulang hari yang sudah ada. Biarkan kosong agar hanya adegan baru yang dijadwalkan."
                      name="reset"
                      type="checkbox"
                    />
                    Susun ulang seluruh batas hari di subpapan aktif
                  </label>
                  <p className="desc">
                    Biarkan kosong untuk hanya menjadwalkan {calendar.unscheduled.length} adegan yang
                    belum masuk hari syuting. Periksa jam selesai di pratinjau.
                  </p>
                </>
              ) : (
                <p>
                  Adegan {s.no} menjadi adegan terakhir Hari 1. Berikutnya kamu melihat tanggal, jam
                  mulai dan selesai, serta adegan yang ikut berubah. Jadwal belum berubah sampai kamu
                  memilih Terapkan ke draf.
                </p>
              )}
            </>
          )}
          <button
            aria-description={
              modal === 'Kelola papan'
                ? 'Simpan susunan bernama agar bisa dibandingkan atau digunakan nanti.'
                : ['Tutup hari', 'Urutkan strip', 'Bagi hari otomatis'].includes(modal)
                  ? 'Periksa tanggal, jam dan kendala dalam pratinjau sebelum menerapkan usulan.'
                  : modal === 'Cari dan ganti'
                    ? 'Ganti teks pada adegan terpilih. Isi kolom pencarian hingga ada kecocokan.'
                    : 'Masukkan perubahan ke draf aktif. Perubahan tersimpan otomatis setelah diterapkan.'
            }
            disabled={
              modal === 'Cari dan ganti' &&
              !group.some((id) => match && original(id).includes(match))
            }
            className="solid next"
          >
            {['Tutup hari', 'Urutkan strip', 'Bagi hari otomatis'].includes(modal)
              ? modal === 'Tutup hari'
                ? 'Lihat perubahan hari'
                : 'Tinjau jadwal'
              : modal === 'Kelola papan'
                ? 'Simpan alternatif'
                : 'Terapkan ke draf'}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}
