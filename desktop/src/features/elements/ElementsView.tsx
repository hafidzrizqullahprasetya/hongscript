import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowsCounterClockwise,
  ArrowsLeftRight,
  CheckCircle,
  FilmSlate,
  Hash,
  ImageSquare,
  LinkSimple,
  PencilSimple,
  Plus,
  Stack,
  Trash,
  UploadSimple,
  UsersThree,
  Warning,
} from '@phosphor-icons/react';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { screensForTools } from '../../domain/agent/agentTools';
import type { Focus } from '../../domain/agent/agentExecute';
import { mergeElements, renumber } from '../../domain/catalog';
import { manageCategory, removeElement } from '../../domain/manage';
import { category, name, prod, sheet, sheets, type Doc } from '../../domain/model';
import { castGroup, shortDate } from '../../domain/planReports';
import { assigned, attach, categoryIds, iso, values } from '../../domain/planning';
import { element } from '../../domain/projects';
import { ElementPicker, elementGroups } from '../breakdown/ElementPicker';
import { EditEvent, EventForm } from '../calendar/CalendarPanel';
import { Modal } from '../workspace/Modal';
import { RecordActions } from '../workspace/RecordActions';
import { Categories, now } from '../planner/planHelpers';
import type { PlannerProps } from '../planner/types';

function PropertyFields({ properties }: { properties: Record<string, string> }) {
  const [rows, set] = useState(() => [
    ...Object.entries(properties).filter(([key]) => key !== 'actor'),
    ['', ''],
  ]);
  return (
    <fieldset className="hs-properties">
      <legend>Properti tambahan</legend>
      {rows.map(([key, value], i) => (
        <div className="hs-property" key={i}>
          <label>
            Nama properti
            <input
              name="property"
              maxLength={45}
              placeholder="Ukuran kostum"
              value={key}
              required={!!value}
              aria-description="Beri nama untuk informasi tambahan seperti ukuran kostum, atau ubah nama yang sudah ada."
              data-example="Ukuran kostum"
              onChange={(e) =>
                set(rows.map((pair, j) => (i === j ? [e.target.value, value] : pair)))
              }
            />
          </label>
          <label>
            Nilai
            <input
              name="value"
              maxLength={180}
              placeholder="M"
              value={value}
              required={!!key}
              aria-description="Catat rincian untuk properti di sampingnya. Gunakan ikon tempat sampah untuk melepas satu baris."
              data-example="M untuk ukuran kostum"
              onChange={(e) => set(rows.map((pair, j) => (i === j ? [key, e.target.value] : pair)))}
            />
          </label>
          <button
            type="button"
            className="lined"
            aria-label={'Hapus properti ' + (key || String(i + 1))}
            aria-description="Keluarkan baris ini dari isian. Perubahan berlaku setelah menekan Simpan. Tutup formulir untuk membatalkan."
            disabled={!key && !value && rows.length === 1}
            onClick={() => set(rows.length === 1 ? [['', '']] : rows.filter((_, j) => j !== i))}
          >
            <Trash />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="lined"
        aria-description="Tambahkan satu baris nama dan nilai properti sebelum menyimpan."
        onClick={() => set([...rows, ['', '']])}
      >
        <Plus />
        Tambah properti
      </button>
    </fieldset>
  );
}
export function ElementsView({ v, s, change, pick, show, focus }: PlannerProps & {focus?:Focus}) {
  const p = v.source,
    pr = prod(p);
  const [selectedCategory, set] = useRouteState(r=>r.category && categoryIds(p).includes(r.category)?r.category:castGroup(p)),
    [key, choose] = useRouteState(r=>r.element??''),
    [modal, popup] = useRouteState(r=>{
      const name=r.modal;
      if(!name || screensForTools[name as keyof typeof screensForTools]!=='Elemen')return '';
      if(['Kategori baru','Elemen baru'].includes(name))return name;
      const category=r.category && categoryIds(p).includes(r.category)?r.category:castGroup(p);
      return values(p,category).some(item=>item.id===r.element)?name:'';
    }),
    [query, search] = useState(''),
    [err, say] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const [point, highlight] = useState('');
  useEffect(() => {
    if (!focus) return;
    set(focus.cid);
    search('');
    const ids = matchMedia('(prefers-reduced-motion: reduce)').matches ? focus.ids.slice(-1) : focus.ids;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => { clearTimeout(timer); highlight(''); };
    function showNext() {
      const next = ids[i++];
      if (!next) { stop(); return; }
      choose(next);
      highlight(next);
      timer = setTimeout(showNext, i === ids.length ? 1800 : 900);
    }
    showNext();
    const area = listRef.current?.closest('.hs-elements');
    area?.addEventListener('pointerdown',stop);
    area?.addEventListener('keydown',stop);
    return () => {
      clearTimeout(timer);
      area?.removeEventListener('pointerdown',stop);
      area?.removeEventListener('keydown',stop);
    };
  }, [focus]);
  useEffect(() => {
    if (point) listRef.current?.querySelector('.hai-destination')?.scrollIntoView({block:'nearest'});
  },[point]);
  const cid = p.contents.category[selectedCategory] ? selectedCategory : castGroup(p);
  const group = p.contents.category[cid],
    list = values(p, cid).filter((e) =>
      (e.name + ' ' + (e.properties.actor || '')).toLowerCase().includes(query.toLowerCase()),
    );
  const item = list.find((e) => e.id === key) || list[0],
    id = item?.id;
  useAddress({category:cid,element:id,modal:modal||undefined});
  const canAttach = !group.code || group.code === 'castMember';
  const close = () => {
    popup('');
    say('');
  };
  const apply = (fn: (q: Doc) => void) => {
    const issue = change(fn);
    if (issue) say(issue);
    else close();
    return issue;
  };
  return (
    <div className="hs-elements">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <Stack /> Elemen <small>{list.length}</small>
        </h2>
        <div className="hs-line">
          <Categories
            p={p}
            value={cid}
            set={(k) => {
              set(k);
              search('');
            }}
          />
          <button
            aria-label="Kategori baru"
            aria-description="Buat kelompok kebutuhan baru untuk divisi yang belum tersedia."
            className="lined"
            data-agent-tool="Kategori baru"
            onClick={() => popup('Kategori baru')}
          >
            <Plus /> Kategori
          </button>
          {!group.code && (
            <RecordActions
              compact
              kind="kategori"
              name={group.name}
              change={change}
              example="Kendaraan khusus"
              rename={(q, title) => manageCategory(q, cid, title)}
              remove={(q) => manageCategory(q, cid)}
              impact="Kategori hanya bisa dihapus jika semua elemennya sudah dipindahkan atau dihapus."
            />
          )}
        </div>
        <div className="hs-line">
          <input
            data-example="Nara"
            aria-description="Temukan karakter, pemeran atau kebutuhan yang sudah ada."
            type="search"
            placeholder="Cari elemen atau pemeran"
            aria-label="Cari elemen atau pemeran"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button
            aria-label="Elemen baru"
            aria-description="Buat nama baru di kategori terpilih. Hubungkan ke adegan yang memerlukannya."
            className="primary"
            data-agent-tool="Elemen baru"
            onClick={() => popup('Elemen baru')}
          >
            <Plus /> Elemen
          </button>
        </div>
        <div className="hs-list" ref={listRef}>
          {list.map((e) => (
            <button className={point === e.id ? 'hai-destination' : undefined}
              aria-description="Lihat rincian, ketersediaan dan adegan yang memakai nama ini."
              data-help-group="Daftar elemen"
              key={e.id}
              aria-pressed={e.id === id}
              onClick={() => choose(e.id)}
            >
              <small>{e.boardId}</small>
              <span>
                <b>{e.name}</b>
                <small>{e.properties.actor}</small>
              </span>
              <small>{sheets(p).filter((sh) => assigned(sh, e.id)).length} adegan</small>
            </button>
          ))}
        </div>
      </div>
      {item ? (
        <div className="hs-side" key={id}>
          <div className="hs-pane-title">
            <small>
              {group.name} · ID {item.boardId}
            </small>
            <h2>{item.name}</h2>
            {item.properties.actor && <small>{item.properties.actor}</small>}
          </div>
          {Object.entries(item.properties)
            .filter(([k]) => k !== 'actor')
            .map(([k, v]) => (
              <p key={k}>
                {k} · {v}
              </p>
            ))}
          <div className="hs-line wrap hs-item-tools">
            {canAttach && (
              <button
                aria-description="Tambahkan kebutuhan ke adegan aktif. Tanda centang berarti sudah terhubung."
                className="primary"
                disabled={!!sheet(p, s.id).elements[id]}
                onClick={() => change((q) => attach(q, s.id, id))}
              >
                {sheet(p, s.id).elements[id] ? <CheckCircle /> : <Plus />}
                {sheet(p, s.id).elements[id] ? 'Ada di ' : 'Tambahkan ke '}
                {s.no}
              </button>
            )}
            <button
              aria-description="Ubah nama, pemeran atau sifat elemen pada semua adegan yang memakainya."
              className="lined"
              data-agent-tool="Edit elemen"
              onClick={() => popup('Edit elemen')}
            >
              <PencilSimple /> Edit
            </button>
            <button
              aria-description="Tandai kapan elemen tidak tersedia agar bentrok bisa ditemukan di Papan."
              data-hint="flag"
              className="lined"
              data-agent-tool="Batas ketersediaan"
              onClick={() => popup('Batas ketersediaan')}
            >
              <Warning /> Red Flag
            </button>
            {canAttach && (
              <button
                aria-description="Sertakan kebutuhan lain setiap kali elemen ini dipakai, misalnya kostum karakter."
                className="lined"
                data-agent-tool="Tautkan kebutuhan"
                onClick={() => popup('Tautkan kebutuhan')}
              >
                <LinkSimple /> Tautkan
              </button>
            )}
            <button
              aria-description="Tambahkan atau periksa foto rujukan untuk menjaga kesesuaian antaradegan."
              className="lined"
              data-agent-tool="Foto acuan"
              onClick={() => popup('Foto acuan')}
            >
              <ImageSquare /> Acuan
            </button>
            <button
              aria-description="Atur atau kunci nomor identitas yang muncul pada strip dan laporan."
              className="lined"
              data-agent-tool="Kelola ID"
              onClick={() => popup('Kelola ID')}
            >
              <Hash /> {pr.lockedIds?.includes(id) ? 'ID terkunci' : 'Kelola ID'}
            </button>
            {canAttach && values(p, cid).length > 1 && (
              <button
                aria-description="Satukan dua entri yang mewakili orang atau barang yang sama agar tidak dihitung ganda."
                className="lined"
                data-agent-tool="Gabungkan elemen"
                onClick={() => popup('Gabungkan elemen')}
              >
                <ArrowsLeftRight /> Gabungkan
              </button>
            )}
            <RecordActions
              kind="elemen"
              name={item.name}
              change={change}
              remove={(q) => removeElement(q, id)}
              impact={
                'Elemen ini dipakai di ' +
                sheets(p).filter((sh) => assigned(sh, id)).length +
                ' adegan. Rincian pemakaian, foto dan aturan elemen ikut terhapus. Untuk melepas dari satu adegan saja, buka Breakdown.'
              }
            />
          </div>
          {(pr.links?.[id] || []).map((x) => (
            <div className="hs-row" key={x}>
              {name(p, x)}
              <button
                aria-description="Putuskan hubungan otomatis antara kedua kebutuhan ini."
                aria-label="Lepas tautan"
                onClick={() =>
                  change((q) => {
                    prod(q).links![id] = pr.links![id].filter((k) => k !== x);
                  })
                }
              >
                <Trash />
              </button>
            </div>
          ))}
          {pr.references?.[id] &&
            /^data:image\/(png|jpeg|webp);base64,/.test(pr.references[id]) && (
              <img className="hs-reference" src={pr.references[id]} alt={'Acuan ' + item.name} />
            )}
          {Object.entries(p.contents.redflag)
            .filter(([, f]) => f.elementId === id)
            .map(([k, f]) => (
              <div className="hs-row" key={k}>
                <Warning /> {iso(f.startDate)} – {iso(f.endDate)} · {f.note}
                <EditEvent p={p} editing={{ flag: k }} change={change} />
                <button
                  aria-description="Cabut batas ketersediaan ini lalu cek kembali kendala jadwal."
                  aria-label="Hapus batas"
                  onClick={() =>
                    change((q) => {
                      delete q.contents.redflag[k];
                    })
                  }
                >
                  <Trash />
                </button>
              </div>
            ))}
          <h3 className="hs-subhead">
            <FilmSlate />
            Pemakaian di naskah
          </h3>
          {!v.scenes.some((x) => assigned(sheet(p, x.id), id)) && (
            <p className="hs-hint">Belum dipakai di adegan mana pun.</p>
          )}
          {v.scenes
            .filter((x) => assigned(sheet(p, x.id), id))
            .map((x) => (
              <button
                aria-description="Lihat posisi adegan yang menggunakan elemen ini di Papan."
                data-help-group="Adegan terkait"
                className="hs-row"
                key={x.id}
                onClick={() => {
                  pick(x.id);
                  show('Breakdown');
                }}
              >
                <b>{x.no}</b>
                <span>
                  {x.set}
                  <small>
                    {x.slot
                      ? 'Hari ' + x.slot.day + ' · ' + shortDate(x.slot.date)
                      : 'Di luar jadwal'}
                  </small>
                </span>
                <ArrowRight />
              </button>
            ))}
        </div>
      ) : (
        <div className="hs-empty">
          <Stack size={36} />
          <h3>{query ? 'Tidak ada hasil' : 'Kategori masih kosong'}</h3>
          {query ? (
            <button
              aria-description="Kosongkan kata pencarian agar seluruh daftar kembali terlihat."
              className="lined"
              onClick={() => search('')}
            >
              Hapus pencarian
            </button>
          ) : (
            <p>Pilih + Elemen di samping pencarian untuk mencatat kebutuhan pertama.</p>
          )}
        </div>
      )}
      {modal && (
        <Modal name={modal} close={close}>
          {modal === 'Kelola ID' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const number = String(f.get('boardId')).trim();
                if (!number || values(p, cid).some((el) => el.id !== id && el.boardId === number)) {
                  say('ID kosong atau sudah terpakai.');
                  return;
                }
                apply((q) => {
                  const data = prod(q);
                  data.lockedIds = (data.lockedIds ?? []).filter((k) => k !== id);
                  if (f.has('lock')) data.lockedIds.push(id);
                  q.contents.element[id].boardId = number;
                  if (f.has('renumber')) renumber(q, cid);
                });
              }}
            >
              <label>
                ID papan untuk {item.name}
                <input
                  data-example="12A"
                  aria-description="Nomor ini mewakili nama di papan dan laporan. Pilih nomor yang belum digunakan."
                  name="boardId"
                  readOnly={pr.lockedIds?.includes(id)}
                  required
                  maxLength={18}
                  defaultValue={item.boardId}
                />
              </label>
              <label className="hs-check">
                <input
                  data-example="Kunci ID pemain yang sudah dicetak di jadwal."
                  aria-description="Pertahankan nomor ini bila kategori dinomori ulang."
                  name="lock"
                  type="checkbox"
                  defaultChecked={pr.lockedIds?.includes(id)}
                />
                Kunci ID ini
              </label>
              <label className="hs-check">
                <input
                  data-example="Centang setelah memeriksa nomor yang dikunci."
                  aria-description="Atur kembali nomor dalam satu kategori. Nomor yang dikunci tetap sama."
                  name="renumber"
                  type="checkbox"
                />
                Nomori ulang semua ID yang tidak terkunci di {group.name}
              </label>
              <button
                aria-description="Terapkan perubahan nomor. Cocokkan daftar ID dengan laporan sebelum dibagikan."
                className="solid"
              >
                Simpan ID
              </button>
            </form>
          ) : modal === 'Gabungkan elemen' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const to = String(new FormData(e.currentTarget).get('target'));
                try {
                  mergeElements(structuredClone(p), id, to);
                } catch (err) {
                  say((err as Error).message);
                  return;
                }
                apply((q) => mergeElements(q, id, to));
                choose(to);
                search('');
              }}
            >
              <p>
                Semua adegan, agenda dan batas milik {item.name} akan beralih ke elemen tujuan. Nama
                sumber akan hilang dari daftar aktif.
              </p>
              <label>
                Gabungkan {item.name} ke
                <select
                  data-example="Pertahankan Nara saat menggabungkan NARA dan Nara."
                  aria-description="Pilih nama yang dipertahankan. Periksa ejaan dan kategori keduanya sebelum melanjutkan."
                  name="target"
                  required
                  defaultValue=""
                >
                  <option value="">Pilih elemen yang dipertahankan</option>
                  {values(p, cid)
                    .filter((x) => x.id !== id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.boardId} · {x.name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                aria-description="Alihkan pemakaian ke nama tujuan dan satukan entri ganda di draf."
                className="solid"
              >
                Gabungkan elemen
              </button>
            </form>
          ) : modal === 'Batas ketersediaan' ? (
            <EventForm p={p} date={s.slot?.date || now()} id={id} apply={apply} />
          ) : modal === 'Foto acuan' ? (
            <>
              <label className="hs-reference-picker">
                <UploadSimple /> Pilih foto acuan
                <small>JPG, PNG atau WebP hingga 1 MB. Hanya untuk proyek ini.</small>
                <input
                  data-example="Foto kostum saat latihan"
                  aria-description="Pilih gambar untuk dijadikan rujukan elemen ini."
                  aria-label="Foto acuan"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 1000000) {
                      say('Periksa format dan ukuran foto.');
                      return;
                    }
                    const r = new FileReader();
                    r.onload = () =>
                      apply((q) => {
                        (prod(q).references ??= {})[id] = String(r.result);
                      });
                    r.onerror = () => say('Foto gagal dibaca.');
                    r.readAsDataURL(f);
                  }}
                />
              </label>
              {pr.references?.[id] && (
                <button
                  aria-description="Lepaskan gambar rujukan ini dari elemen di proyek."
                  onClick={() =>
                    apply((q) => {
                      delete prod(q).references![id];
                    })
                  }
                >
                  Hapus foto
                </button>
              )}
            </>
          ) : modal === 'Tautkan kebutuhan' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = String(new FormData(e.currentTarget).get('target'));
                apply((q) => {
                  const links = (prod(q).links ??= {});
                  links[id] = [...new Set([...(links[id] || []), target])];
                  for (const sh of sheets(q)) if (sh.elements[id]) attach(q, sh.id, target);
                });
              }}
            >
              <p>
                Tambahkan kebutuhan ini ke semua adegan yang memakai {item.name} dan setiap kali
                elemen ini ditambahkan ke adegan baru.
              </p>
              <ElementPicker
                p={p}
                ids={Object.values(p.contents.element)
                  .filter((e) => e.id !== id && !category(p, e.id).code)
                  .map((e) => e.id)}
                label="Elemen pendamping"
                fieldName="target"
              />
              <button
                aria-description="Hubungkan kebutuhan dan tambahkan ke adegan yang memakai elemen utama."
                className="solid"
                disabled={
                  !Object.values(p.contents.element).some(
                    (e) => e.id !== id && !category(p, e.id).code,
                  )
                }
              >
                Tautkan ke adegan
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  text = String(f.get('name')).trim(),
                  actor = String(f.get('actor') || '').trim();
                const isCat = modal === 'Kategori baru',
                  editing = modal === 'Edit elemen';
                if (
                  !text ||
                  (isCat
                    ? Object.values(p.contents.category)
                    : values(p, cid).filter((x) => !editing || x.id !== id)
                  ).some((x) => x.name.toLowerCase() === text.toLowerCase())
                ) {
                  say('Nama kosong atau sudah digunakan.');
                  return;
                }
                const props: Record<string, string> = {};
                const vals = f.getAll('value').map((v) => String(v).trim());
                for (const [i, k] of f.getAll('property').entries()) {
                  const key = String(k).trim(),
                    value = vals[i];
                  if (!key && !value) continue;
                  if (
                    !key ||
                    !value ||
                    ['actor', '__proto__', 'constructor', 'prototype'].includes(
                      key.toLowerCase(),
                    ) ||
                    Object.keys(props).some((x) => x.toLowerCase() === key.toLowerCase())
                  ) {
                    say(
                      'Isi nama dan nilai tiap properti. Gunakan nama berbeda dan hindari kata khusus seperti actor.',
                    );
                    return;
                  }
                  props[key] = value;
                }
                apply((q) => {
                  if (isCat) {
                    const k = crypto.randomUUID();
                    q.contents.category[k] = {
                      name: text,
                      sortOrder: categoryIds(q).length + 1,
                      id: k,
                    };
                    set(k);
                  } else if (editing) {
                    const el = q.contents.element[id];
                    el.name = text;
                    el.properties =
                      group.code !== 'castMember' && el.properties.actor
                        ? { ...props, actor: el.properties.actor }
                        : props;
                    if (group.code === 'castMember') el.properties.actor = actor;
                  } else choose(element(q, cid, text, actor));
                  search('');
                });
              }}
            >
              <label>
                Nama
                <input
                  data-example={
                    modal === 'Kategori baru'
                      ? 'Kendaraan'
                      : group.code === 'castMember'
                        ? 'Nara'
                        : 'Motor merah'
                  }
                  aria-description="Gunakan nama yang mudah dikenali oleh seluruh divisi."
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={modal === 'Edit elemen' ? item.name : ''}
                />
              </label>
              {modal !== 'Kategori baru' && group.code === 'castMember' && (
                <label>
                  Pemeran
                  <input
                    data-example="Sari Putri untuk karakter Nara"
                    aria-description="Tulis nama orang yang memerankan karakter ini."
                    name="actor"
                    defaultValue={modal === 'Edit elemen' ? item.properties.actor : ''}
                  />
                </label>
              )}
              {modal === 'Edit elemen' && (
                <>
                  <PropertyFields properties={item.properties} />
                  <p>Nama akan berubah di semua adegan yang memakai ID ini.</p>
                </>
              )}
              <button
                aria-description="Simpan rincian yang diisi. Perubahan nama berlaku pada semua adegan pemakai."
                className="solid"
              >
                Simpan
              </button>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
