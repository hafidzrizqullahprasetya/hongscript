import { Choice } from '../../components/ui/select';
import type { Doc } from '../../domain/model';
import { categoryIds, values } from '../../domain/planning';

export const fmt = (n: number) => String(n).padStart(2, '0');

export const now = () => {
  const d = new Date();
  return [d.getFullYear(), fmt(d.getMonth() + 1), fmt(d.getDate())].join('-');
};

export const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function Categories({ p, value, set, create }: {
  p: Doc;
  value: string;
  set: (id: string) => void;
  create?: (title: string) => void;
}) {
  return (
    <Choice
      data-example="Pemain"
      aria-description="Pilih kelompok yang akan diperiksa, misalnya Pemain atau Properti."
      aria-label="Kategori"
      value={value}
      onValueChange={set}
      onCreate={create}
      existingNames={Object.values(p.contents.category).map((c) => c.name)}
    >
      {categoryIds(p).map((id) => (
        <option value={id} key={id}>
          {p.contents.category[id].name} ({values(p, id).length})
        </option>
      ))}
    </Choice>
  );
}
