import { SuggestionInput } from '../../components/ui/suggestion-input';
import { Choice } from '../../components/ui/select';
import { readDuration } from './ShootDuration';
import { detach, element, setSceneElements, setSceneEpisode } from '../../domain/projects';
import { useRef, useState } from 'react';
import { useElementPicker } from './ElementPicker';
import { FormActions } from '../workspace/Modal';
import { readSceneElements } from './SceneElements';
import { SceneFields } from './SceneFields';
import {
  type Doc,
  name,
  prod,
  sheet,
  castIds,
  checklist,
  setUse,
  members,
  defaultUse,
  category,
  edit,
} from '../../domain/model';
import { type Action } from '../workspace/Documents';
export type EditorProps = { p: Doc; id: string; change: Action };
export function Details({ p, id, change }: EditorProps) {
  const sh = sheet(p, id),
    d = prod(p).details[id];
  const used = members(sh).filter(
    (k) => !category(p, k)?.code || category(p, k)?.code === 'castMember',
  );
  const initial = used.find((k) => d.uses[k]?.minutes) ?? used[0];
  const form = useRef<HTMLFormElement>(null);
  const drafts = useRef(new Map<string, FormData>());
  const dirty = useRef(false);
  const { fields, key, added, resolve } = useElementPicker(p, {
    initial,
    used,
    beforeChange: switchElement,
  });
  const fresh = added[key];
  const u = fresh
    ? {
        department: fresh.newCategory ?? p.contents.category[fresh.category].name,
        user: '',
        quantity: 1,
        minutes: 0,
        condition: '',
      }
    : key
      ? d.uses[key] || defaultUse(p, key)
      : undefined;
  const cast = castIds(p, sh);
  function switchElement() {
    const invalid = form.current?.querySelector<HTMLInputElement | HTMLSelectElement>(
      'section :invalid',
    );
    if (invalid) {
      invalid.reportValidity();
      return false;
    }
    if (key && (dirty.current || fresh) && form.current)
      drafts.current.set(key, new FormData(form.current));
    dirty.current = false;
  }
  return (
    <>
      <p className="desc">
        Adegan {sh.scenes} · {name(p, sh.set)}
      </p>
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const pending = new Map(drafts.current);
          if (key) pending.set(key, new FormData(e.currentTarget));
          change((q) => {
            const created = new Map<string, string>();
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
                setUse(q, id, resolve(q, elementId, created), {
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
        {fields}
        {key && u && (
          <UsageFields
            key={key}
            p={p}
            use={u}
            draft={drafts.current.get(key)}
            included={!!fresh || !!sh.elements[key]}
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
    <section className="grid min-w-0 gap-3" onChange={changed}>
      <label className="hs-check">
        <input
          data-example="Centang bila barang dibawa ke set."
          aria-description="Centang agar kebutuhan terhubung ke adegan ini. Lepas centang lalu simpan untuk mengeluarkannya."
          type="checkbox"
          name="include"
          defaultChecked={draft ? draft.has('include') : included}
        />
        Gunakan rincian ini di {scene}
      </label>
      <label className="hs-check">
        <input
          data-example="Dua adegan memakai mobil yang sama, hitung sekali."
          aria-description="Matikan bila orang atau barang yang sama sudah dihitung di adegan lain hari ini."
          type="checkbox"
          name="daily"
          defaultChecked={draft ? draft.has('daily') : use.daily !== false}
        />
        Hitung dalam total harian
      </label>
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
          <Choice
            onValueChange={changed}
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
          </Choice>
        </label>
      </div>
      <div className="grid2">
        <label>
          Divisi
          <SuggestionInput
            data-example="Tata artistik"
            aria-description="Catat divisi yang harus menyiapkan kebutuhan ini."
            name="department"
            required
            pattern={'.*\\S.*'}
            value={department}
            onValueChange={(text) => {
              setDepartment(text);
              changed();
            }}
            items={checklist(p, sheet(p, sceneId)).map((c) => c.label)}
          />
        </label>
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
