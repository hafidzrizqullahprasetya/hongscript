import { useState } from 'react';
import type { Doc } from '../../domain/model';
import { defaultSceneElementCategory, sceneCategories } from '../../domain/projects';

export function QuickElement({ p }: { p: Doc }) {
  const categories = sceneCategories(p);
  const [group, select] = useState(defaultSceneElementCategory(p));
  return (
    <>
      <label>
        Kategori / divisi
        <select
          name="category"
          value={group}
          required
          data-example="Properti"
          aria-description="Pilih kategori untuk mencari atau menambah elemen."
          onChange={(e) => select(e.target.value)}
        >
          {categories.map(([id, c]) => (
            <option key={id} value={id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nama elemen
        <input
          data-example="Sepeda merah"
          aria-description="Cari nama dalam kategori terpilih atau ketik nama baru."
          name="name"
          list="quick-elements"
          placeholder="Pilih atau ketik nama baru"
        />
        <datalist id="quick-elements">
          {Object.values(p.contents.element)
            .filter((el) => el.category_id === group)
            .map((el) => (
              <option key={el.id} value={el.name} />
            ))}
        </datalist>
      </label>
    </>
  );
}
