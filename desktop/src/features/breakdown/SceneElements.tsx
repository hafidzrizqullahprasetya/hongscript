import { SuggestionInput } from '../../components/ui/suggestion-input';
import { useSceneCategories } from './SceneCategory';
import { useRef, useState } from 'react';
import { Plus, X } from '@phosphor-icons/react';
import { members, type Doc, type Sheet } from '../../domain/model';
import { defaultSceneElementCategory, type SceneElement } from '../../domain/projects';

const normalize = (text: string) => text.trim().toLowerCase();

function include(p: Doc, selected: SceneElement[], category: string, value: string) {
  const items = Object.values(p.contents.element).filter((e) => e.category_id === category);
  const find = (label: string) => items.find((e) => normalize(e.name) === normalize(label));
  const cast = p.contents.category[category]?.code === 'castMember';
  const names = cast && !find(value) ? value.split(',') : [value];
  const next = [...selected];
  for (const label of names) {
    const name = label.trim();
    if (!name || next.some((e) => e.category === category && normalize(e.name) === normalize(name)))
      continue;
    const item = find(name);
    next.push({ category, name: item?.name ?? name, id: item?.id });
  }
  return next;
}

export function readSceneElements(p: Doc, data: FormData): SceneElement[] {
  const entries = data.getAll('sceneElement').map((e) => JSON.parse(String(e)) as SceneElement);
  return include(
    p,
    entries,
    String(data.get('elementCategory')),
    String(data.get('elementName') ?? ''),
  ).map((entry) => {
    const title = data.get('category-' + entry.category);
    return title ? { ...entry, newCategory: String(title) } : entry;
  });
}

export function SceneElements({ p, scene, seed }: { p: Doc; scene?: Sheet; seed?: string }) {
  const { picker, pending, categories } = useSceneCategories(p);
  const categoryName = (id: string) => pending[id] ?? p.contents.category[id].name;
  const cast = categories.find(([, c]) => c.code === 'castMember')?.[0];
  const firstGroup = defaultSceneElementCategory(p);
  const hasCast =
    !!cast &&
    (!!seed?.trim() ||
      (!!scene && members(scene).some((id) => p.contents.element[id]?.category_id === cast)));
  const [group, select] = useState(hasCast ? cast! : firstGroup);
  const [value, type] = useState('');
  const [entries, setEntries] = useState<SceneElement[]>(() =>
    scene
      ? members(scene).map((id) => {
          const e = p.contents.element[id];
          return { id, category: e.category_id, name: e.name };
        })
      : cast && seed
        ? include(p, [], cast, seed)
        : [],
  );
  const input = useRef<HTMLInputElement>(null);
  const [message, say] = useState('');
  const available = Object.values(p.contents.element)
    .filter((e) => e.category_id === group && !entries.some((item) => item.id === e.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  function add(text = value) {
    if (!text.trim()) return;
    const next = include(p, entries, group, text);
    say(next.length === entries.length ? 'Nama ini sudah ada di adegan.' : '');
    setEntries(next);
    type('');
  }
  return (
    <section className="hs-scene-elements" aria-label="Elemen adegan">
      <div className="hs-elements-heading">
        <b>Elemen adegan</b>
        <small>{entries.length ? entries.length + ' dipilih' : 'Opsional'}</small>
      </div>
      {entries.length > 0 && (
        <div className="hs-scene-tags">
          {Array.from(new Set(entries.map((e) => e.category)), (category) => (
            <div key={category}>
              <strong>{categoryName(category)}</strong>
              {entries
                .filter((e) => e.category === category)
                .map((entry) => (
                  <button
                    key={entry.id || entry.name}
                    type="button"
                    aria-label={'Lepas ' + entry.name + ' dari ' + categoryName(category)}
                    aria-description="Lepas elemen dari adegan ini saja. Elemen di proyek tetap tersedia."
                    onClick={() => {
                      setEntries(entries.filter((e) => e !== entry));
                      say('');
                      input.current?.dispatchEvent(new Event('input', { bubbles: true }));
                    }}
                  >
                    {entry.name}
                    <X />
                  </button>
                ))}
            </div>
          ))}
          {entries.map((entry, i) => (
            <input key={i} type="hidden" name="sceneElement" value={JSON.stringify(entry)} />
          ))}
        </div>
      )}
      <div className="hs-scene-pick">
        <label>
          Kategori / divisi
          {picker('elementCategory', group, (id) => {
            add();
            select(id);
            say('');
          })}
        </label>
        <label>
          Nama elemen
          <SuggestionInput
            ref={input}
            name="elementName"
            aria-label="Nama elemen"
            aria-description={
              group === cast
                ? 'Pilih atau ketik nama karakter. Pisahkan beberapa nama pemain dengan koma.'
                : 'Pilih elemen yang ada atau ketik satu nama baru untuk divisi ini.'
            }
            data-example={group === cast ? 'Nara, Bima' : 'Payung merah'}
            items={available.map((e) => e.name)}
            value={value}
            onPick={add}
            onValueChange={(text) => {
              type(text);
              say('');
            }}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.nativeEvent.isComposing &&
                !e.currentTarget.hasAttribute('aria-activedescendant')
              ) {
                e.preventDefault();
                add();
              }
            }}
            placeholder={group === cast ? 'Nara, Bima' : 'Pilih atau ketik nama'}
          />
        </label>
        <button
          type="button"
          className="lined"
          aria-label="Tambah elemen ke daftar"
          aria-description="Masukkan nama ke daftar adegan ini, lalu lanjutkan dengan elemen berikutnya."
          disabled={!value.trim()}
          onClick={() => {
            add();
            input.current?.focus();
          }}
        >
          <Plus weight="bold" />
        </button>
      </div>
      {message && <small role="status">{message}</small>}
    </section>
  );
}
