import { SuggestionInput } from '../../components/ui/suggestion-input';
import { useSceneCategories } from '../breakdown/SceneCategory';
import { useState } from 'react';
import type { Doc } from '../../domain/model';
import { defaultSceneElementCategory } from '../../domain/projects';

export function QuickElement({ p }: { p: Doc }) {
  const { picker } = useSceneCategories(p);
  const [group, select] = useState(defaultSceneElementCategory(p));
  return (
    <>
      <label>
        Kategori / divisi
        {picker('category', group, select)}
      </label>
      <label>
        Nama elemen
        <SuggestionInput
          data-example="Sepeda merah"
          aria-description="Cari nama dalam kategori terpilih atau ketik nama baru."
          name="name"
          items={Object.values(p.contents.element)
            .filter((el) => el.category_id === group)
            .map((el) => el.name)}
          placeholder="Pilih atau ketik nama baru"
        />
      </label>
    </>
  );
}
