import { readDuration, ShootDuration } from './ShootDuration';
import { detach, element, setSceneElements, setSceneEpisode } from '../../domain/projects';
import { useRef, useState } from 'react';
import { ElementPicker } from './ElementPicker';
import { FormActions } from '../workspace/Modal';
import { readSceneElements } from './SceneElements';
import { SceneFields } from './SceneFields';
import {
  type Doc,
  type Part,
  name,
  prod,
  sheet,
  castIds,
  minutes,
  durationLabel,
  split,
  checklist,
  setUse,
  members,
  defaultUse,
  category,
  edit,
} from '../../domain/model';
import { type Action } from '../workspace/Documents';
export type EditorProps = { p: Doc; id: string; change: Action };
export function Split({ p, id, change }: EditorProps) {
  const s = sheet(p, id),
    cast = castIds(p, s);
  const distribute = (value: number, i: number) => Math.floor(value / 3) + (i < value % 3 ? 1 : 0);
  const [rows, set] = useState<Part[]>(
    ['', 'A', 'B'].map((suffix, i) => ({
      no: s.scenes + suffix,
      eighths: distribute(s.eigths, i),
      minutes: distribute(minutes(s), i),
      cast,
      set: s.set,
    })),
  );
  const patch = (i: number, x: Partial<Part>) =>
    set(rows.map((r, j) => (i === j ? { ...r, ...x } : r)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change(
          (q) => split(q, id, rows),
          'Tiga bagian dibuat. Tinjau kebutuhan dan acuan setiap bagian.',
        );
      }}
    >
      <p className="desc">
        Nomor pertama mempertahankan ID, acuan dan take. Kedua bagian baru perlu ditinjau. Kebutuhan
        produksi disalin untuk diperiksa.
      </p>
      {rows.map((r, i) => (
        <section className="meta" key={i}>
          <h3>
            Bagian {i + 1} <small>dari {rows.length}</small>
          </h3>
          <div className="grid3">
            <label>
              Nomor
              <input
                data-example={['12', '12A', '12B'][i]}
                aria-description="Gunakan nomor unik untuk tiap bagian agar kru dapat membedakannya di papan."
                required
                value={r.no}
                onChange={(e) => patch(i, { no: e.target.value })}
              />
            </label>
            <label>
              Halaman dalam 1/8
              <input
                data-example="4 untuk setengah halaman"
                aria-description="Tulis panjang bagian dalam satuan seperdelapan halaman. Angka 8 berarti satu halaman."
                type="number"
                min={0}
                required
                value={r.eighths}
                onChange={(e) => patch(i, { eighths: +e.target.value })}
              />
            </label>
            <ShootDuration
              title={'Estimasi bagian ' + (i + 1)}
              initial={r.minutes}
              onTotal={(value) => patch(i, { minutes: value })}
            />
          </div>
          <label>
            Set
            <select
              data-example="Dapur"
              aria-description="Pilih tempat cerita untuk bagian adegan ini."
              value={r.set}
              onChange={(e) => patch(i, { set: e.target.value })}
            >
              {Object.values(p.contents.element)
                .filter((el) => category(p, el.id)?.code === 'set')
                .map((el) => (
                  <option key={el.id} value={el.id}>
                    {el.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="actions">
            {cast.map((k) => (
              <label className="inline" key={k}>
                <input
                  data-example="Kosongkan jika pemain baru muncul di bagian berikutnya."
                  aria-description="Centang pemain yang muncul pada bagian ini."
                  type="checkbox"
                  checked={r.cast.includes(k)}
                  onChange={(e) =>
                    patch(i, {
                      cast: e.target.checked ? [...r.cast, k] : r.cast.filter((x) => x !== k),
                    })
                  }
                />
                {name(p, k)}
              </label>
            ))}
          </div>
        </section>
      ))}
      <p className="desc">
        Selisih total {rows.reduce((n, r) => n + r.eighths, 0) - s.eigths}/8 halaman ·{' '}
        {durationLabel(rows.reduce((n, r) => n + r.minutes, 0) - minutes(s))}
      </p>
      <button
        aria-description="Bagi adegan menjadi tiga bagian. Periksa total durasi, halaman dan pemain terlebih dahulu."
        className="solid next"
      >
        Terapkan pemecahan
      </button>
    </form>
  );
}
export function Details({ p, id, change }: EditorProps) {
  const sh = sheet(p, id),
    d = prod(p).details[id];
  const options = Object.values(p.contents.element)
    .filter((el) => !category(p, el.id)?.code || category(p, el.id)?.code === 'castMember')
    .map((el) => el.id);
  const used = members(sh).filter((k) => options.includes(k));
  const initial = used.find((k) => d.uses[k]?.minutes) || used[0] || options[0] || '';
  const [key, choose] = useState(initial);
  const form = useRef<HTMLFormElement>(null);
  const drafts = useRef(new Map<string, FormData>());
  const dirty = useRef(false);
  const u = key ? d.uses[key] || defaultUse(p, key) : undefined;
  const cast = castIds(p, sh);
  function switchElement(next: string) {
    const invalid = form.current?.querySelector<HTMLInputElement | HTMLSelectElement>(
      'section :invalid',
    );
    if (invalid) {
      invalid.reportValidity();
      return false;
    }
    if (key && dirty.current && form.current) drafts.current.set(key, new FormData(form.current));
    dirty.current = false;
    choose(next);
  }
  return (
    <>
      <p className="desc">
        Adegan {sh.scenes} · {name(p, sh.set)}. Jumlah dan hitung harian tersinkron dengan
        daftar Jumlah & hitung harian. Gunakan daftar itu untuk mengubah beberapa elemen sekaligus;
        rincian pemakai, divisi, durasi persiapan dan kondisi diatur di sini.
      </p>
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const pending = new Map(drafts.current);
          if (key) pending.set(key, new FormData(e.currentTarget));
          change((q) => {
            for (const [elementId, data] of pending) {
              const field = (k: string) => String(data.get(k) || '').trim();
              if (!field('include') && sh.elements[elementId]) detach(q, sheet(q, id), elementId);
              if (field('include')) {
                const people = field('people')
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean);
                if (people.length && new Set(people).size !== +field('qty'))
                  throw Error('Jumlah ID figuran unik harus sama dengan jumlah orang.');
                setUse(q, id, elementId, {
                  user: field('user'),
                  department: field('department'),
                  minutes: +field('minutes'),
                  condition: field('condition'),
                  daily: field('daily') === 'on',
                  quantity: +field('qty'),
                  people,
                });
              }
            }
          }, 'Pemakaian elemen diperbarui.');
        }}
      >
        <ElementPicker p={p} ids={options} initial={initial} used={used} onChange={switchElement} />
        {key && u && (
          <UsageFields
            key={key}
            p={p}
            use={u}
            draft={drafts.current.get(key)}
            included={!!sh.elements[key]}
            scene={sh.scenes}
            sceneId={id}
            cast={cast}
            changed={() => {
              dirty.current = true;
            }}
          />
        )}
        <button
          aria-description="Simpan rincian semua elemen yang diubah dalam adegan ini."
          className="solid next"
          disabled={!key}
        >
          Simpan pemakaian
        </button>
      </form>
    </>
  );
}

function UsageFields({
  p,
  use,
  draft,
  included,
  scene,
  sceneId,
  cast,
  changed,
}: {
  p: Doc;
  use: import('../../domain/model').Use;
  draft?: FormData;
  included: boolean;
  scene: string;
  sceneId: string;
  cast: string[];
  changed: () => void;
}) {
  const value = (key: string, fallback: string | number) =>
    draft?.has(key) ? String(draft.get(key)) : fallback;
  const [department, setDepartment] = useState(String(value('department', use.department)));
  return (
    <section onChange={changed}>
      <label className="inline">
        <input
          data-example="Centang bila barang dibawa ke set."
          aria-description="Centang agar kebutuhan terhubung ke adegan ini. Lepas centang lalu simpan untuk mengeluarkannya."
          type="checkbox"
          name="include"
          defaultChecked={draft ? draft.has('include') : included}
        />
        Gunakan rincian ini di {scene}
      </label>
      <label className="inline">
        <input
          data-example="Dua adegan memakai mobil yang sama, hitung sekali."
          aria-description="Matikan bila orang atau barang yang sama sudah dihitung di adegan lain hari ini."
          type="checkbox"
          name="daily"
          defaultChecked={draft ? draft.has('daily') : use.daily !== false}
        />
        Hitung dalam total harian
      </label>
      <p className="desc">
        Matikan jika orang atau barang yang sama sudah dihitung di adegan lain hari ini.
      </p>
      <div className="grid3">
        <label>
          Jumlah
          <input
            data-example="3 untuk tiga kursi"
            aria-description="Catat berapa orang atau barang yang diperlukan."
            type="number"
            name="qty"
            min={1}
            required
            defaultValue={value('qty', use.quantity)}
          />
        </label>
        <label>
          Durasi (menit)
          <input
            data-example="45 untuk 45 menit"
            aria-description="Durasi persiapan pada adegan pertama hari itu."
            type="number"
            min={0}
            max={1440}
            name="minutes"
            required
            defaultValue={value('minutes', use.minutes)}
          />
        </label>
        <label>
          Pemakai
          <select
            data-example="Bersama untuk barang bergantian"
            aria-description="Tentukan pemain yang menggunakan barang, atau pilih Bersama."
            name="user"
            defaultValue={value('user', use.user)}
          >
            <option value="">Bersama</option>
            {cast.map((k) => (
              <option key={k} value={k}>
                {name(p, k)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid2">
        <label>
          Divisi
          <input
            data-example="Tata artistik"
            aria-description="Catat divisi yang harus menyiapkan kebutuhan ini."
            name="department"
            required
            pattern={'.*\\S.*'}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            list="departments"
          />
        </label>
        <datalist id="departments">
          {checklist(p, sheet(p, sceneId)).map((c) => (
            <option key={c.label}>{c.label}</option>
          ))}
        </datalist>
        <label>
          Kondisi
          <input
            data-example="Baju basah setelah hujan"
            aria-description="Catat kondisi kebutuhan untuk menjaga kontinuitas."
            name="condition"
            defaultValue={value('condition', use.condition)}
          />
        </label>
      </div>
      {department.trim().toLowerCase() === 'figuran' && (
        <label>
          ID figuran, pisahkan dengan koma
          <input
            data-example="F01, F02 untuk dua figuran"
            aria-description="Pisahkan identitas figuran dengan koma agar orang yang sama bisa dikenali."
            name="people"
            defaultValue={value('people', use.people?.join(', ') || '')}
          />
        </label>
      )}
    </section>
  );
}

export function SceneEdit({ p, id, change }: EditorProps) {
  const sh = sheet(p, id);
  return (
    <form
      className="hs-compose"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        change((q) => {
          const row = sheet(q, id);
          setSceneEpisode(q, row, String(data.get('sequence') || ''));
          setSceneElements(q, row, readSceneElements(p, data));
          edit(
            q,
            id,
            String(data.get('no')).trim(),
            String(data.get('synopsis')),
            String(data.get('comments')),
          );
          const min = readDuration(data);
          row.eigths = Number(data.get('pages')) * 8 + Number(data.get('part'));
          row.estHours = Math.floor(min / 60);
          row.estMinutes = min % 60;
          for (const k of ['set', 'location', 'scriptDay', 'intExt', 'dayNight'] as const) {
            const group = Object.entries(q.contents.category).find(([, c]) => c.code === k)?.[0];
            const label = String(data.get(k) || '').trim();
            if (group && label !== name(q, row[k])) row[k] = label ? element(q, group, label) : '';
          }
        }, 'Perubahan diterapkan pada draf.');
      }}
    >
      <div className="hs-form-body">
        <SceneFields p={p} current={sh} editing />
      </div>
      <FormActions label="Terapkan" edit />
    </form>
  );
}
