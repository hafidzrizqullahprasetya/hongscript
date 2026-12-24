import { Choice } from '../../components/ui/select';
import { useMemo, useState } from 'react';
import {
  ArrowsCounterClockwise,
  ArrowsLeftRight,
  CaretLeft,
  CaretRight,
  PencilSimple,
  SlidersHorizontal,
  UsersThree,
  Warning,
} from '@phosphor-icons/react';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { name, prod, sheet } from '../../domain/model';
import { assigned, categoryIds, values } from '../../domain/planning';
import {
  castGroup,
  displayDoodCode,
  doodCode,
  doodSymbols,
  grid,
  shortDate,
} from '../../domain/planReports';
import { calendarDate, days, laneClashes } from '../../domain/schedule';
import { Modal } from '../workspace/Modal';
import type { PlannerProps } from '../planner/types';
import { Categories } from '../planner/planHelpers';

export function WorkView({ v, pick, change, show, unit, unitChoice }: PlannerProps) {
  const p = v.source;
  const [cid, set] = useRouteState((r) =>
      r.category && categoryIds(p).includes(r.category) ? r.category : castGroup(p),
    ),
    [id, edit] = useRouteState((r) =>
      r.modal === 'Aturan kerja' && r.element && Object.hasOwn(p.contents.element, r.element)
        ? r.element
        : '',
    ),
    [vertical, flip] = useState(false);
  const rule = prod(p).dayRules?.[id],
    el = p.contents.element[id],
    cat = p.contents.category[cid];
  const g = useMemo(() => grid(p, cid, unit), [p, cid, unit]);
  const [custom, configure] = useRouteState((r) => r.modal === 'Kode dan urutan DOOD');
  useAddress({
    category: cid,
    element: id || undefined,
    modal: custom ? 'Kode dan urutan DOOD' : id ? 'Aturan kerja' : undefined,
  });
  const options = [
    ['name', 'Nama A–Z'],
    ['work', 'Terbanyak bekerja'],
    ['id', 'ID papan'],
    ['first', 'Mulai terawal'],
  ];
  const sortKeys = new Set(options.map(([key]) => key));
  const savedSort = prod(p).doodSort ?? [];
  const order = sortKeys.has(savedSort[0]) ? savedSort[0] : 'name';
  const extra = [1, 2, 3].map((i) => (sortKeys.has(savedSort[i]) ? savedSort[i] : ''));
  const [invalid, explain] = useState('');
  const rows = g.rows.sort((a, b) => {
    for (const key of [order, ...extra]) {
      if (!key) continue;
      const cmp =
        key === 'work'
          ? b.work - a.work
          : key === 'id'
            ? String(p.contents.element[a.id].boardId).localeCompare(
                String(p.contents.element[b.id].boardId),
                'id',
                { numeric: true },
              )
            : key === 'first'
              ? (a.days.findIndex((x) => x.includes('W')) + 1 || Infinity) -
                (b.days.findIndex((x) => x.includes('W')) + 1 || Infinity)
              : a.name.localeCompare(b.name, 'id');
      if (cmp) return cmp;
    }
    return 0;
  });
  const columns = g.columns.map((column, index) => ({ ...column, index })).filter((c) => c.day > 0);
  const cross = columns.map((c) => new Set(laneClashes(p, c.date).map((x) => x.element)));
  const cell = (r: (typeof rows)[number], c: (typeof columns)[number], i: number) => {
    const raw = r.days[c.day - 1] || '';
    const content = r.cells[c.index] || '';
    const code = doodCode(raw);
    const meaning = [...code]
      .map((letter) => doodSymbols[letter as keyof typeof doodSymbols])
      .join(', ');
    const unavailable = content.split(' · ').includes('X');
    const warning = unavailable || cross[i].has(r.id);
    const sceneDay = days(p).list[c.day - 1];
    const sceneId = sceneDay?.ids.find(
      (sceneId) => assigned(sheet(p, sceneId), r.id) && (!unit || sheet(p, sceneId).unit === unit),
    );
    const title = [meaning, warning ? (unavailable ? 'Tidak tersedia' : 'Bentrok antarunit') : '']
      .filter(Boolean)
      .join(' · ');
    return (
      <td
        key={r.id + c.date}
        title={title || undefined}
        className={warning ? 'unavailable' : code.includes('W') ? 'working' : code ? 'extra' : ''}
      >
        {sceneId ? (
          <button
            aria-description="Buka adegan yang memakai nama ini pada tanggal tersebut. Tanda peringatan menunjukkan bentrok antarunit."
            data-help-group="Kode hari kerja"
            title={
              r.name +
              ' · ' +
              shortDate(c.date) +
              (title ? ' · ' + title : '') +
              ' · Buka adegan ' +
              sheet(p, sceneId).scenes
            }
            onClick={() => {
              pick(sceneId);
              show('Papan');
            }}
          >
            {warning && (
              <Warning aria-label={unavailable ? 'Tidak tersedia' : 'Bentrok antarunit'} />
            )}
            <span>{displayDoodCode(p, raw)}</span>
          </button>
        ) : warning ? (
          <Warning aria-label={unavailable ? 'Tidak tersedia' : 'Bentrok antarunit'} />
        ) : (
          '–'
        )}
      </td>
    );
  };
  const who = (r: (typeof rows)[number]) => (
    <button
      aria-description="Atur urutan nama di tabel hari kerja."
      data-help-group="Nama di tabel hari kerja"
      title={'Atur hari kerja ' + r.name}
      onClick={() => edit(r.id)}
    >
      {r.name} <PencilSimple />
    </button>
  );
  return (
    <div className="hs-page">
      <div className="hs-line wrap">
        <h2>
          <UsersThree /> Hari kerja <small>DOOD</small>
        </h2>
        {unitChoice}
        <Categories p={p} value={cid} set={set} />
        <Choice
          data-example="Terbanyak bekerja"
          aria-description="Urutkan daftar nama untuk membaca tabel sesuai keperluan divisi."
          aria-label="Urutan DOOD"
          value={order}
          onValueChange={(nextValue) => {
            const primary = nextValue;
            change((q) => {
              prod(q).doodSort = [primary, ...extra];
            });
          }}
        >
          {options.map(([k, title]) => (
            <option key={k} value={k}>
              {title}
            </option>
          ))}
        </Choice>
        <button
          data-agent-tool="Kode dan urutan DOOD"
          aria-description="Tentukan arti singkatan yang dipakai kru dan urutan tambahan bila nilainya sama."
          className="lined"
          onClick={() => {
            explain('');
            configure(true);
          }}
        >
          <SlidersHorizontal /> Kode & urutan
        </button>
        {custom && (
          <Modal name="Kode dan urutan DOOD" close={() => configure(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const entries = Object.keys(doodSymbols).map((k) => [
                  k,
                  String(f.get(k)).trim().toUpperCase(),
                ]);
                if (new Set(entries.map((x) => x[1])).size !== entries.length) {
                  explain('Gunakan kode yang berbeda untuk Mulai, Kerja, dan Selesai.');
                  return;
                }
                const nextSort = [order, ...[1, 2, 3].map((i) => String(f.get('sort' + i)))];
                change((q) => {
                  prod(q).codes = { ...prod(q).codes, ...Object.fromEntries(entries) };
                  prod(q).doodSort = nextSort;
                });
                configure(false);
              }}
            >
              <p className="desc">
                Jika nilai sama, lanjutkan dengan aturan berikutnya. Urutan utama saat ini adalah{' '}
                {options.find(([k]) => k === order)?.[1]}.
              </p>
              {extra.map((key, i) => (
                <label key={i}>
                  Urutan {i + 2}
                  <Choice
                    data-example="Nama A–Z setelah jumlah hari kerja"
                    aria-description="Pilih pembanding tambahan bila aturan urutan sebelumnya menghasilkan nilai sama."
                    name={'sort' + (i + 1)}
                    defaultValue={key}
                  >
                    <option value="">Lewati</option>
                    {options.map(([k, title]) => (
                      <option key={k} value={k}>
                        {title}
                      </option>
                    ))}
                  </Choice>
                </label>
              ))}
              <strong>Kode proyek</strong>
              <div className="grid3">
                {Object.entries(doodSymbols).map(([k, v]) => (
                  <label key={k}>
                    {v}
                    <input
                      data-example={k + ' untuk ' + v.toLowerCase()}
                      aria-description="Gunakan satu sampai empat huruf atau angka yang dikenali kru untuk status ini."
                      name={k}
                      required
                      pattern="[a-zA-Z0-9]{1,4}"
                      maxLength={4}
                      defaultValue={prod(p).codes?.[k] || k}
                    />
                  </label>
                ))}
              </div>
              {invalid && <p role="alert">{invalid}</p>}
              <button
                aria-description="Terapkan singkatan dan urutan ke tabel hari kerja."
                className="solid"
              >
                Simpan pengaturan
              </button>
            </form>
          </Modal>
        )}
        <button
          aria-description="Tukar posisi nama dan tanggal tanpa mengubah jadwal."
          className="lined"
          onClick={() => flip(!vertical)}
        >
          <ArrowsCounterClockwise /> {vertical ? 'Tanggal di atas' : 'Tanggal di kiri'}
        </button>
      </div>
      <div className="dood-quick" role="group" aria-label="Departemen yang dijadwalkan">
        {categoryIds(p)
          .filter((key) => {
            const group = p.contents.category[key];
            return (
              group.code === 'castMember' ||
              ['Alat Khusus', 'Kendaraan', 'Kostum'].includes(group.name)
            );
          })
          .map((key) => (
            <button
              key={key}
              aria-pressed={cid === key}
              aria-description="Tampilkan hari kerja untuk kategori ini."
              onClick={() => set(key)}
            >
              {p.contents.category[key].name} <span>{values(p, key).length}</span>
            </button>
          ))}
      </div>
      {!rows.length || !columns.length ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center">
          <UsersThree size={28} />
          <strong>
            {!rows.length
              ? 'Belum ada elemen di kategori ' + cat.name
              : 'Hari syuting belum disusun'}
          </strong>
          <button
            className="lined"
            aria-description="Hubungkan elemen ke adegan dan susun hari syuting untuk melihat hari kerja."
            onClick={() => show(!rows.length ? 'Elemen' : 'Papan')}
          >
            {!rows.length ? 'Buka Elemen' : 'Susun di Papan'}
          </button>
        </div>
      ) : (
        <>
          <div className="hs-matrix" tabIndex={0} role="region" aria-label="Tabel hari kerja">
            <table>
              {!vertical ? (
                <>
                  <thead>
                    <tr>
                      <th>{cat.name}</th>
                      <th>Kerja</th>
                      {columns.map((c) => (
                        <th key={c.date}>
                          {shortDate(c.date)}
                          <br />
                          {c.day ? 'H' + c.day : 'Agenda'}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{who(r)}</td>
                        <td>{r.work}</td>
                        {columns.map((c, i) => cell(r, c, i))}
                      </tr>
                    ))}
                  </tbody>
                </>
              ) : (
                <>
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      {rows.map((r) => (
                        <th key={r.id}>{who(r)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {columns.map((c, i) => (
                      <tr key={c.date}>
                        <td>{calendarDate(c.date)}</td>
                        {rows.map((r) => cell(r, c, i))}
                      </tr>
                    ))}
                  </tbody>
                </>
              )}
            </table>
          </div>
          {(vertical ? rows.length : columns.length) > 3 && (
            <div className="hs-pan-hint">
              <ArrowsLeftRight />
              Geser tabel untuk melihat kolom berikutnya
            </div>
          )}
          <div className="hs-legend" aria-label="Arti kode hari kerja">
            <span>
              <Warning /> Bentrok atau tidak tersedia
            </span>
            {Object.entries(doodSymbols).map(([k, v]) => (
              <span key={k}>
                <b>{prod(p).codes?.[k] || k}</b>
                {v}
              </span>
            ))}
          </div>
        </>
      )}
      {id && (
        <Modal name={'Aturan kerja · ' + el.name} close={() => edit('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              change((q) => {
                (prod(q).dayRules ??= {})[id] = {
                  hold: f.has('hold'),
                  drop: f.has('drop'),
                  gap: Number(f.get('gap')),
                };
              });
              edit('');
            }}
          >
            <label className="hs-check">
              <input
                data-example="Senin dan Rabu syuting, Selasa menunggu."
                aria-description="Hitung hari di antara dua panggilan sebagai hari tunggu."
                type="checkbox"
                name="hold"
                defaultChecked={rule?.hold ?? (el.allowHoldDays || cat.allowHoldDays)}
              />
              Hitung hari tunggu (Hold)
            </label>
            <label className="hs-check">
              <input
                data-example="Aktifkan untuk jeda panjang antarjadwal pemain."
                aria-description="Tandai waktu ketika pemain boleh dilepas dan dipanggil kembali setelah jeda."
                type="checkbox"
                name="drop"
                defaultChecked={rule?.drop ?? (el.allowDrop || cat.allowDrop)}
              />
              Lepas dan panggil kembali (Drop / Pickup)
            </label>
            <label>
              Minimal jeda hari kerja
              <input
                data-example="3 untuk minimal tiga hari kerja"
                aria-description="Masukkan batas jumlah hari kerja agar jeda bisa dianggap pelepasan."
                type="number"
                min="1"
                name="gap"
                required
                defaultValue={rule?.gap || el.minDropDays || cat.minDropDays || 1}
              />
            </label>
            <button
              aria-description="Simpan aturan per nama lalu periksa perubahan kode pada tabel."
              className="solid"
            >
              Simpan aturan
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
