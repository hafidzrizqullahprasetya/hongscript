import { useState } from 'react';
import { Choice } from '../../components/ui/select';
import type { Doc } from '../../domain/model';
import { addCategory, sceneCategories } from '../../domain/projects';

// Keep new categories local until the parent form commits the corresponding elements.
export function useSceneCategories(p: Doc, allowCast = true) {
  const [pending, setPending] = useState<Record<string, string>>({});
  const categories = sceneCategories(p).filter(([, c]) => allowCast || !c.code);
  function picker(name: string, value: string, choose: (id: string) => void) {
    return (
      <>
        <Choice
          name={name}
          required
          value={value}
          aria-label="Kategori elemen"
          aria-description="Pilih kategori atau ketik nama kategori baru."
          data-example="Properti"
          existingNames={[
            ...Object.values(p.contents.category).map((c) => c.name),
            ...Object.values(pending),
          ]}
          onValueChange={choose}
          onCreate={(title) => {
            const id = crypto.randomUUID();
            setPending((prev) => ({ ...prev, [id]: title }));
            choose(id);
          }}
        >
          {categories.map(([id, c]) => (
            <option key={id} value={id}>
              {c.name}
            </option>
          ))}
          {Object.entries(pending).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </Choice>
        {Object.entries(pending).map(([id, title]) => (
          <input key={id} type="hidden" name={'category-' + id} value={title} />
        ))}
      </>
    );
  }
  return { picker, pending, categories };
}

export function readCategory(p: Doc, data: FormData, field: string) {
  const id = String(data.get(field));
  const title = data.get('category-' + id);
  return title ? addCategory(p, String(title)) : id;
}
