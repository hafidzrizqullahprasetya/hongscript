import { useState } from 'react';
import type { Doc } from '../../domain/model';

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

export function ElementPicker({
  p,
  ids,
  initial,
  label = 'Elemen bersama',
  fieldName,
  onChange,
  used = [],
}: {
  p: Doc;
  ids: string[];
  initial?: string;
  label?: string;
  fieldName?: string;
  onChange?: (id: string) => void | boolean;
  used?: string[];
}) {
  const groups = elementGroups(p, ids);
  const [selection, select] = useState(initial && ids.includes(initial) ? initial : ids[0] || '');
  const current = ids.includes(selection) ? selection : ids[0] || '';
  const group = groups.find((g) => g.elements.some((el) => el.id === current));
  const usedSet = new Set(used);
  function choose(id: string) {
    if (onChange?.(id) === false) return;
    select(id);
  }
  return (
    <div className="hs-element-picker">
      <label>
        Kategori / divisi
        <select
          data-example="Properti"
          aria-description="Pilih kategori untuk membatasi daftar elemen yang ditampilkan."
          aria-label="Kategori elemen"
          value={group?.id || ''}
          disabled={!groups.length}
          onChange={(e) => {
            const next = groups.find((g) => g.id === e.target.value);
            if (next)
              choose(next.elements.find((el) => usedSet.has(el.id))?.id || next.elements[0].id);
          }}
        >
          {!groups.length && <option value="">Belum ada kategori berisi elemen</option>}
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} ({g.elements.length})
            </option>
          ))}
        </select>
      </label>
      <label>
        {label}
        <select
          name={fieldName}
          data-example="Kamera"
          aria-description="Pilih elemen dalam kategori ini. Tanda centang menunjukkan elemen yang sudah dipakai."
          aria-label={label}
          value={current}
          disabled={!group}
          required
          onChange={(e) => choose(e.target.value)}
        >
          {!group && <option value="">Belum ada elemen</option>}
          {group?.elements
            .slice()
            .sort(
              (a, b) =>
                Number(usedSet.has(b.id)) - Number(usedSet.has(a.id)) || a.sortOrder - b.sortOrder,
            )
            .map((el) => (
              <option key={el.id} value={el.id}>
                {usedSet.has(el.id) ? '✓ ' : ''}
                {el.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
