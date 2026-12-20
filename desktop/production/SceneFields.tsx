import { useId, useState } from 'react';
import {
  Clock,
  CaretDown,
  MapPin,
  SlidersHorizontal,
  Users,
  Hash,
  FilmStrip,
  NotePencil,
} from '@phosphor-icons/react';
import { category, minutes, name, type Doc, type Sheet } from './model';
import type { dimensions, SceneSpec } from './projects';

type Dimension = (typeof dimensions)[number];
const suggestions: Partial<Record<Dimension, string[]>> = {
  intExt: ['INT', 'EXT', 'INT/EXT'],
  dayNight: ['Siang', 'Malam', 'Pagi', 'Sore'],
};

// Both forms submit the same field names. Collapsing details must keep their values.
export function SceneFields({
  p,
  current,
  editing = false,
  first = false,
  seed,
}: {
  p: Doc;
  current?: Sheet;
  editing?: boolean;
  first?: boolean;
  seed?: Partial<SceneSpec>;
}) {
  const scene = editing ? current : undefined;
  const groupId = useId();
  const [open, setOpen] = useState(
    Boolean(seed?.dayNight || seed?.intExt || seed?.location || seed?.unit || seed?.sequence),
  );
  const eighths = scene?.eigths ?? 8;
  function field(k: Dimension, title: string, example: string) {
    const options = new Set(
      Object.values(p.contents.element)
        .filter((x) => category(p, x.id)?.code === k)
        .map((x) => x.name),
    );
    for (const value of suggestions[k] || []) options.add(value);
    const initial =
      current && (editing || k === 'unit' || k === 'sequence') && current[k]
        ? name(p, current[k])
        : '';
    return (
      <label key={k}>
        <span>{title}</span>
        <span className="hs-control">
          {k === 'set' && <FilmStrip />}
          {k === 'location' && <MapPin />}
          <input
            name={k}
            aria-label={title}
            required={k === 'set'}
            pattern={k === 'set' ? '.*\\S.*' : undefined}
            defaultValue={seed?.[k] ?? initial}
            placeholder={example}
            list={options.size ? groupId + k : undefined}
          />
        </span>
        {!!options.size && (
          <datalist id={groupId + k}>
            {Array.from(options, (value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        )}
      </label>
    );
  }
  return (
    <>
      <div className="hs-scene-line">
        <label>
          <span>Nomor</span>
          <span className="hs-control">
            <Hash />
            <input
              name="no"
              aria-label="Nomor adegan"
              required
              pattern=".*\S.*"
              defaultValue={seed?.no ?? scene?.scenes ?? (first ? '1' : '')}
              placeholder="3A"
            />
          </span>
        </label>
        {field('set', 'Tempat dalam cerita', 'Kedai Ratih')}
      </div>
      <label>
        <span>
          Ringkasan <small>Opsional</small>
        </span>
        <textarea
          name="synopsis"
          rows={2}
          defaultValue={seed?.synopsis ?? scene?.synopsis}
          placeholder="Apa yang terjadi dalam adegan ini?"
        />
      </label>
      <div className="hs-scene-numbers">
        <label>
          Estimasi syuting
          <span className="hs-control hs-time">
            <Clock />
            <input
              type="number"
              aria-label="Estimasi (menit)"
              name="minutes"
              required
              min={1}
              max={1440}
              defaultValue={scene ? minutes(scene) : (seed?.minutes ?? 60)}
            />
            <span>menit</span>
          </span>
        </label>
        <div className="hs-pages" role="group" aria-label="Panjang naskah">
          <span>Halaman naskah</span>
          <div className="hs-control">
            <input
              aria-label="Halaman utuh"
              name="pages"
              type="number"
              min={0}
              required
              defaultValue={Math.floor(eighths / 8)}
            />
            <select aria-label="Pecahan halaman" name="part" defaultValue={eighths % 8}>
              {Array.from({ length: 8 }, (_, i) => (
                <option key={i} value={i}>
                  {i}/8
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {editing ? (
        <label>
          <span>
            Catatan adegan <small>Opsional</small>
          </span>
          <textarea
            rows={2}
            name="comments"
            defaultValue={scene?.comments}
            placeholder="Tambahkan catatan untuk adegan ini"
          />
        </label>
      ) : (
        <label>
          <span>
            Karakter <small>Pisahkan dengan koma</small>
          </span>
          <span className="hs-control">
            <Users />
            <input name="players" defaultValue={seed?.players} placeholder="Nara, Bima" />
          </span>
        </label>
      )}
      <div className="hs-production">
        <button
          type="button"
          aria-label="Detail produksi"
          aria-expanded={open}
          aria-controls={groupId}
          onClick={(e) => {
            const trigger = e.currentTarget;
            setOpen(!open);
            if (!open)
              requestAnimationFrame(() => {
                const body = trigger.closest('.hs-form-body');
                if (
                  body &&
                  trigger.getBoundingClientRect().bottom + 150 > body.getBoundingClientRect().bottom
                )
                  trigger.scrollIntoView({ block: 'start', behavior: 'instant' });
              });
          }}
        >
          <span className="hs-tune">
            <SlidersHorizontal weight="bold" />
          </span>
          <span>
            <b>Detail produksi</b>
            <small>Lokasi, unit, hari dan waktu cerita</small>
          </span>
          <CaretDown weight="bold" />
        </button>
        <div id={groupId} hidden={!open}>
          <div className="hs-field-grid">
            {field('location', 'Lokasi syuting', 'Ruko Tebet')}
            {field('unit', 'Unit', 'Unit utama')}
            {!editing ? (
              field('sequence', 'Episode', 'Episode 1')
            ) : (
              <div className="hs-episode">
                <NotePencil /> {(scene && name(p, scene.sequence)) || 'Tanpa episode'}
              </div>
            )}
            {field('scriptDay', 'Hari cerita', 'Hari 1')}
            {field('intExt', 'INT / EXT', 'Pilih atau ketik')}
            {field('dayNight', 'Waktu cerita', 'Siang / Malam')}
          </div>
        </div>
      </div>
    </>
  );
}
