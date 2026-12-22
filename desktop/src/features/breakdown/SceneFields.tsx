import { SceneSchedule } from './SceneSchedule';
import { SceneElements } from './SceneElements';
import { ShootDuration } from './ShootDuration';
import { days } from '../../domain/schedule';
import { useId, useState } from 'react';
import { CaretDown, MapPin, SlidersHorizontal, Hash, FilmStrip } from '@phosphor-icons/react';
import { castIds, category, minutes, name, type Doc, type Sheet } from '../../domain/model';
import type { dimensions, SceneSpec } from '../../domain/projects';

type Dimension = (typeof dimensions)[number];
const dimensionHelp: Record<Dimension, string> = {
  set: 'Isi nama tempat seperti di naskah. Alamat syuting diisi di Detail produksi.',
  location: 'Tulis tempat kru merekam adegan. Pakai ejaan yang sama untuk satu lokasi.',
  unit: 'Pilih tim yang merekam adegan ini agar jadwal bisa disaring per unit.',
  sequence: 'Kelompokkan nomor adegan menurut episode film atau serial.',
  scriptDay: 'Tentukan hari dalam cerita untuk menjaga kesinambungan kostum dan properti.',
  intExt:
    'INT berarti di dalam ruangan, EXT di luar. Gunakan INT/EXT bila adegan meliputi keduanya.',
  dayNight: 'Pilih kondisi waktu dalam cerita, misalnya malam, meski syuting dilakukan siang hari.',
};
const suggestions: Partial<Record<Dimension, string[]>> = {
  intExt: ['INT', 'EXT', 'INT/EXT'],
  dayNight: ['Siang', 'Malam', 'Pagi', 'Sore'],
};

// Both forms submit the same field names. Collapsing details must keep their values.
export function SceneFields({
  p,
  current,
  editing = false,
  preview = false,
  first = false,
  seed,
}: {
  p: Doc;
  current?: Sheet;
  editing?: boolean;
  preview?: boolean;
  first?: boolean;
  seed?: Partial<SceneSpec>;
}) {
  const scene = editing ? current : undefined;
  const groupId = useId();
  const initial = scene ? minutes(scene) : (seed?.minutes ?? 0);
  const scheduled = scene ? days(p).list.some((day) => day.ids.includes(scene.id)) : false;
  const [duration, setDuration] = useState(initial);
  const [setName, setPlace] = useState(seed?.set ?? (scene ? name(p, scene.set) : ''));
  const [open, setOpen] = useState(
    Boolean(preview || seed?.dayNight || seed?.intExt || seed?.location || seed?.unit || seed?.sequence),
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
      current && (editing || k === 'sequence') && current[k] ? name(p, current[k]) : '';
    return (
      <label key={k}>
        <span>{title}</span>
        <span className="hs-control">
          {k === 'set' && <FilmStrip />}
          {k === 'location' && <MapPin />}
          <input
            data-example={example}
            aria-description={dimensionHelp[k]}
            name={k}
            aria-label={title}
            required={k === 'set'}
            pattern={k === 'set' ? '.*\\S.*' : undefined}
            defaultValue={seed?.[k] ?? initial}
            onChange={k === 'set' ? (e) => setPlace(e.target.value) : undefined}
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
          <span>Scene</span>
          <span className="hs-control">
            <Hash />
            <input
              data-example="17A"
              aria-description="Isi nomor adegan dalam episode. Contoh 17A untuk nomor naskah 8.17A; isi Episode 8 terpisah di Detail produksi."
              name="no"
              aria-label="Scene"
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
          Sinopsis <small>Opsional</small>
        </span>
        <textarea
          data-example="Nara menunggu bus pertama."
          aria-description="Rangkum tindakan utama agar kru mengenali adegan saat membaca jadwal."
          name="synopsis"
          rows={2}
          defaultValue={seed?.synopsis ?? scene?.synopsis}
          placeholder="Nara menunggu bus pertama."
        />
      </label>
      <div className="hs-scene-numbers">
        {editing && (
          <ShootDuration
            initial={initial}
            title="Durasi syuting per adegan"
            onTotal={setDuration}
            optional={initial === 0 && !scheduled}
          />
        )}
        <div className="hs-pages" role="group" aria-label="Panjang naskah">
          <span>Halaman naskah</span>
          <div className="hs-control">
            <input
              data-example="2 untuk dua halaman penuh"
              aria-description="Isi panjang adegan dalam halaman penuh. Pilih sisanya di kolom pecahan."
              aria-label="Halaman utuh"
              name="pages"
              type="number"
              min={0}
              required
              defaultValue={Math.floor(eighths / 8)}
            />
            <select
              data-example="4/8 untuk setengah halaman"
              aria-description="Pilih sisa panjang adegan setelah halaman penuh. Jika pas satu halaman, pilih 0/8."
              aria-label="Pecahan halaman"
              name="part"
              defaultValue={eighths % 8}
            >
              {Array.from({ length: 8 }, (_, i) => (
                <option key={i} value={i}>
                  {i}/8
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {!preview && (
        <>
          {duration > 0 ? (
            <SceneSchedule p={p} scene={scene} first={first} duration={duration} set={setName} />
          ) : (
            <p className="desc">
              {editing
                ? 'Durasi belum diisi. Isi di atas sebelum menjadwalkan adegan.'
                : 'Adegan ditambahkan tanpa jadwal. Isi durasi lewat Breakdown → Edit sebelum menjadwalkannya.'}
            </p>
          )}
          <SceneElements p={p} scene={scene} seed={seed?.players} />
        </>
      )}
      {preview && (
        <label>
          <span>Karakter</span>
          <span className="hs-control">
            <input
              data-example="Nara, Bima"
              aria-description="Daftar karakter dalam pratinjau adegan."
              name="players"
              defaultValue={
                scene
                  ? castIds(p, scene)
                      .map((k) => name(p, k))
                      .join(', ')
                  : seed?.players
              }
              placeholder="Nara, Bima"
            />
          </span>
        </label>
      )}
      {editing && !preview && (
        <label>
          <span>
            Catatan adegan <small>Opsional</small>
          </span>
          <textarea
            data-example="Siapkan baju ganti sebelum adegan hujan."
            aria-description="Tambahkan instruksi untuk adegan ini. Periksa isinya sebelum membagikan laporan."
            rows={2}
            name="comments"
            defaultValue={scene?.comments}
            placeholder="Tambahkan catatan untuk adegan ini"
          />
        </label>
      )}
      <div className="hs-production">
        <button
          aria-description="Buka atau lipat isian lokasi, episode, waktu cerita dan INT/EXT. Isian tetap ada saat dilipat."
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
            <small>Lokasi, episode, hari dan waktu cerita</small>
          </span>
          <CaretDown weight="bold" />
        </button>
        <div id={groupId} hidden={!open}>
          <div className="hs-field-grid">
            {field('location', 'Lokasi syuting', 'Ruko Tebet')}
            {field('sequence', 'Episode', 'Episode 1')}
            {field('scriptDay', 'Hari cerita', 'Hari 1')}
            {field('intExt', 'INT / EXT', 'INT')}
            {field('dayNight', 'Waktu cerita', 'Siang / Malam')}
          </div>
        </div>
      </div>
    </>
  );
}
