import { Choice } from '../../components/ui/select';
import { useState } from 'react';
import type { Doc } from '../../domain/model';
import { resolveSceneElement, type SceneElement } from '../../domain/projects';
import { useSceneCategories } from './SceneCategory';

export function elementGroups(p: Doc, ids: string[]) {
  const byCategory = new Map<string, Doc['contents']['element'][string][]>();
  for (const id of new Set(ids)) {
    const el = p.contents.element[id];
    if (!el) continue;
    const group = byCategory.get(el.category_id) || [];
    group.push(el);
    byCategory.set(el.category_id, group);
  }
  return Object.entries(p.contents.category)
    .sort((a, b) => a[1].sortOrder - b[1].sortOrder)
    .map(([id, category]) => ({
      id,
      title: category.name,
      elements: byCategory.get(id) || [],
    }))
    .filter((group) => group.elements.length > 0);
}

// Selection and new names stay local while switching between usage records.
export function useElementPicker(
  p: Doc,
  {
    initial,
    used = [],
    exclude,
    beforeChange,
  }: {
    initial?: string;
    used?: string[];
    exclude?: string;
    beforeChange?: () => void | boolean;
  },
) {
  const { picker, pending, categories } = useSceneCategories(p, !exclude);
  const [added, setAdded] = useState<Record<string, SceneElement>>({});
  const [group, setGroup] = useState(
    () =>
      p.contents.element[initial ?? '']?.category_id ??
      categories.find(([id]) =>
        Object.values(p.contents.element).some((e) => e.id !== exclude && e.category_id === id),
      )?.[0] ??
      categories[0]?.[0] ??
      '',
  );
  const [selection, select] = useState(initial);
  const existing = Object.values(p.contents.element).filter((e) => e.category_id === group);
  const usedSet = new Set(used);
  const options = [
    ...existing
      .filter((e) => e.id !== exclude)
      .sort(
        (a, b) =>
          Number(usedSet.has(b.id)) - Number(usedSet.has(a.id)) || a.sortOrder - b.sortOrder,
      ),
    ...Object.entries(added)
      .filter(([, e]) => e.category === group)
      .map(([id, e]) => ({ id, name: e.name })),
  ];
  const key = options.find((e) => e.id === selection)?.id ?? options[0]?.id ?? '';
  const label = exclude ? 'Elemen pendamping' : 'Elemen bersama';
  const fields = (
    <div className="hs-element-picker">
      <label>
        Kategori / divisi
        {picker('category', group, (id) => {
          if (beforeChange?.() === false) return;
          setGroup(id);
          select(undefined);
        })}
      </label>
      <label>
        {label}
        <Choice
          data-example="Kamera"
          aria-description="Cari atau tambah elemen dalam kategori ini. Centang menandai elemen yang sudah dipakai."
          aria-label={label}
          value={key}
          disabled={!group}
          existingNames={[
            ...options.map((e) => e.name),
            ...existing.filter((e) => e.id === exclude).map((e) => e.name),
          ]}
          onValueChange={(id) => {
            if (beforeChange?.() !== false) select(id);
          }}
          onCreate={(name) => {
            if (beforeChange?.() === false) return;
            const id = crypto.randomUUID();
            setAdded((prev) => ({
              ...prev,
              [id]: { category: group, newCategory: pending[group], name },
            }));
            select(id);
          }}
        >
          {options.map((el) => (
            <option key={el.id} value={el.id}>
              {usedSet.has(el.id) ? '✓ ' : ''}
              {el.name}
            </option>
          ))}
        </Choice>
      </label>
    </div>
  );
  function resolve(q: Doc, id: string, created = new Map<string, string>()) {
    return added[id] ? resolveSceneElement(q, added[id], created) : id;
  }
  return { fields, key, added, resolve };
}
