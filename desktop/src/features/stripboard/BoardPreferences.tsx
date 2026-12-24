import { Choice } from '../../components/ui/select';
import { fields } from '../planner/types';
import { Button } from '../../components/ui/button';

type Props = {
  visible: string[];
  compact: boolean;
  color: string;
  onSave: (list: string[], compact: boolean, scheme: string) => void;
};

export function BoardPreferences({ visible, compact, color, onSave }: Props) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        onSave(
          fields.filter((k) => data.has(k)),
          data.has('compact'),
          String(data.get('scheme')),
        );
      }}
    >
      <fieldset>
        <legend className="mb-2 font-semibold">Kolom jadwal</legend>
        <div className="grid grid-cols-2 gap-x-3">
          {fields.map((k) => (
            <label className="hs-check" key={k}>
              <input
                type="checkbox"
                name={k}
                defaultChecked={visible.includes(k)}
                aria-description="Tampilkan kolom ini pada papan aktif."
                data-example="Centang lokasi untuk melihat tempat syuting."
              />
              {k}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="hs-check border-t border-[var(--hf-line)] pt-3">
        <input
          type="checkbox"
          name="compact"
          defaultChecked={compact}
          aria-description="Sembunyikan sinopsis untuk melihat lebih banyak adegan sekaligus."
          data-example="Aktifkan untuk jadwal panjang."
        />
        Baris ringkas tanpa sinopsis
      </label>
      <label>
        Warna strip
        <Choice
          name="scheme"
          defaultValue={color}
          data-example="Warna lembut"
          aria-description="Pilih tingkat kontras atau monokrom untuk strip."
        >
          <option>Warna lembut</option>
          <option>Kontras</option>
          <option>Monokrom</option>
        </Choice>
      </label>
      <Button
        type="submit"
        variant="primary"
        aria-description="Simpan pilihan tampilan untuk perangkat ini."
      >
        Terapkan
      </Button>
    </form>
  );
}
