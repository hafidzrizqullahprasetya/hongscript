import { Choice } from '../../components/ui/select';
import { LoadingRows, LoadingStatus, yieldToScreen } from '../../components/layout/Loading';
import { useState } from 'react';
import { FileArrowUp, ArrowRight } from '@phosphor-icons/react';
import { type Doc, sheets, name, prod } from '../../domain/model';
import { addScene } from '../../domain/projects';
import { move } from '../../domain/schedule';
import {
  parseFinalDraft,
  parseScriptText,
  scriptNumber,
  episodeName,
  type ParsedScript,
  type ScriptDraft,
} from '../../domain/scriptReader';
export function ScriptImport({
  p,
  apply,
}: {
  p: Doc;
  apply: (fn: (doc: Doc) => Promise<void>) => Promise<void>;
}) {
  const [progress, progressTo] = useState<number>();
  const [duration, setDuration] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState(''),
    [rows, setRows] = useState<ScriptDraft[]>([]),
    [error, say] = useState('');
  const [omitted, omit] = useState(0);
  const [format, choose] = useState(
    prod(p).scriptFormat ?? (sheets(p).some((s) => s.sequence) ? 'series' : undefined),
  );
  const [detected, detect] = useState(false);
  const [multiple, multi] = useState(false);
  const series = format ? format === 'series' : detected;
  const [episode, ep] = useState(''),
    [parking, park] = useState(false);
  function review(parsed: ParsedScript) {
    setRows(parsed.rows);
    omit(parsed.omitted);
    multi(!!parsed.multiple);
    detect(!!parsed.episode || !!parsed.multiple);
    ep(parsed.episode ?? (rows.length ? '' : episode));
  }
  function read(text: string, fdx = false) {
    say('');
    try {
      review(fdx ? parseFinalDraft(text) : parseScriptText(text));
    } catch (err) {
      say((err as Error).message);
      setRows([]);
      omit(0);
    }
  }
  async function readFile(file: File) {
    if (loading) return;
    setLoading(true);
    await yieldToScreen();
    setFileName(file.name);
    setRows([]);
    omit(0);
    say('');
    try {
      if (file.size > 8000000) throw Error('Gunakan naskah di bawah 8 MB.');
      if (!/\.(pdf|fdx|txt|fountain)$/i.test(file.name))
        throw Error('Gunakan PDF, FDX, Fountain atau TXT.');
      if (/\.pdf$/i.test(file.name)) {
        const { parsePdfScript } = await import('../../domain/scriptPdfReader');
        const parsed = await parsePdfScript(new Uint8Array(await file.arrayBuffer()));
        review(parsed);
      } else read(await file.text(), /\.fdx$/i.test(file.name));
    } catch (err) {
      say(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }
  const missingEpisode = series && !multiple && !episodeName(episode);
  const sequence = (r: ScriptDraft) =>
    series ? episodeName(multiple ? (r.prefix ?? '') : episode) : '';
  const keyFor = (ep: string, no: string) =>
    JSON.stringify([episodeName(ep).toLowerCase(), no.trim().toLowerCase()]);
  const keys = new Set(sheets(p).map((s) => keyFor(name(p, s.sequence), s.scenes)));
  const bad = new Map<number, string>();
  rows.forEach((r, i) => {
    if (!r.selected) return;
    if (series && multiple && !r.prefix) {
      bad.set(i, 'Periksa nomor episode pada sumber naskah.');
      return;
    }
    const key = keyFor(sequence(r), scriptNumber(r, series));
    if (!r.no.trim()) bad.set(i, 'Isi Scene sesuai naskah.');
    else if (keys.has(key))
      bad.set(i, 'Nomor sudah digunakan. Perbaiki nomor atau hilangkan centang.');
    else if (!r.set.trim()) bad.set(i, 'Isi tempat adegan pada kolom Tempat dalam cerita.');
    keys.add(key);
  });
  const count = rows.filter((r) => r.selected).length;
  const invalidDuration =
    !!duration && (!Number.isInteger(+duration) || +duration < 1 || +duration > 1440);
  return (
    <div className="hs-import">
      <ol aria-label="Tahapan impor" className="import-phases">
        {['Pilih naskah', 'Periksa adegan', 'Tambahkan ke proyek'].map((step, i) => (
          <li key={step} aria-current={i === (rows.length ? 1 : 0) ? 'step' : undefined}>
            <span>{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div className="import-kind" role="group" aria-label="Jenis naskah">
        <button
          type="button"
          aria-pressed={!series}
          disabled={loading}
          aria-description="Pertahankan nomor adegan film tanpa membuat episode."
          onClick={() => choose('film')}
        >
          Film
        </button>
        <button
          type="button"
          aria-pressed={series}
          disabled={loading}
          aria-description="Pisahkan nomor episode dan adegan untuk naskah serial."
          onClick={() => choose('series')}
        >
          Serial
        </button>
      </div>
      {series && !multiple && (
        <label>
          Episode
          <input
            data-example="Episode 8"
            aria-label="Episode"
            required
            aria-description="Isi nomor atau judul episode. Nomor yang terbaca dari naskah bisa dikoreksi."
            maxLength={80}
            placeholder="Episode 8"
            value={episode}
            onChange={(e) => ep(e.target.value)}
          />
        </label>
      )}
      {rows.length > 0 && series && multiple && (
        <p className="desc">Beberapa episode terdeteksi. Nomor episode tertera di tiap baris.</p>
      )}
      {rows.length > 0 && !format && detected && (
        <p className="desc">
          Nomor naskah menunjukkan serial. Pilih Film untuk mempertahankan nomor lengkap.
        </p>
      )}
      <label
        className="hs-file-picker"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) void readFile(file);
        }}
      >
        <FileArrowUp weight="duotone" />
        <span>
          <b>
            {loading
              ? 'Membaca naskah…'
              : rows.length
                ? 'Pilih berkas lain'
                : 'Tarik naskah ke sini atau pilih berkas'}
          </b>
          <small>PDF, Final Draft, Fountain atau TXT · Maks. 8 MB</small>
        </span>
        <input
          data-example="Senja.fdx"
          aria-description="Pilih naskah PDF, FDX, Fountain atau TXT untuk diperiksa sebelum masuk ke proyek."
          type="file"
          aria-label="Berkas naskah"
          accept=".pdf,.fdx,.txt,.fountain"
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void readFile(file);
          }}
        />
      </label>
      {fileName && (
        <p className="import-file" role="status">
          {fileName}
        </p>
      )}

      {progress != null ? (
        <LoadingStatus label={'Menambahkan adegan ' + progress + ' dari ' + count + '…'} />
      ) : loading ? (
        <LoadingRows label="Membaca naskah…" />
      ) : !rows.length ? (
        <>
          <label>
            Atau tempel judul adegan
            <textarea
              data-example="12 INT. KEDAI RATIH - SIANG"
              data-field-kind="Teks atau berkas"
              aria-description="Tempel satu judul adegan per baris. Gunakan nomor, INT atau EXT, tempat dan waktu."
              rows={5}
              value={source}
              placeholder={'12 INT. KEDAI RATIH - SIANG\n13 EXT. HALAMAN - MALAM'}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <button
            aria-description="Pisahkan teks menjadi daftar adegan. Isi teks dulu agar tombol aktif."
            className="solid"
            disabled={loading || !source.trim()}
            onClick={() => {
              setFileName('');
              read(source);
            }}
          >
            Tinjau naskah <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <div>
            <label>
              Tujuan
              <Choice
                data-example="Belum terjadwal untuk proyek baru"
                aria-label="Tujuan"
                aria-description="Pilih Belum terjadwal untuk segera menyusun jadwal, atau Cadangan untuk menyisihkan adegan."
                value={Number(parking)}
                onValueChange={(nextValue) => park(!!+nextValue)}
              >
                <option value={1}>Cadangan</option>
                <option value={0}>Belum terjadwal</option>
              </Choice>
            </label>
          </div>
          <label>
            Durasi awal per adegan (menit)
            <input
              type="number"
              min={1}
              max={1440}
              step={1}
              value={duration}
              placeholder="Opsional"
              aria-description="Berlaku untuk semua adegan terpilih. Sesuaikan tiap durasi di Breakdown."
              data-example="30"
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
          {invalidDuration && <p role="alert">Isi 1 sampai 1440 menit atau kosongkan durasi.</p>}
          <p className="desc">Periksa lokasi dan pemain, termasuk tokoh tanpa dialog.</p>
          {missingEpisode && <p role="alert">Isi episode sebelum menambahkan adegan serial.</p>}
          {omitted > 0 && (
            <p className="desc" role="status">
              {omitted} nomor adegan berstatus OMITTED dilewati dan tidak akan dibuat.
            </p>
          )}
          <p role="status" className={bad.size ? 'hs-import-issue' : undefined}>
            {count} dari {rows.length} adegan dipilih.{' '}
            {bad.size
              ? 'Periksa ' + bad.size + ' baris bertanda merah.'
              : 'Nomor dapat diubah sebelum menambahkan.'}
          </p>
          {rows.map((r, i) => (
            <div className="hs-import-row" data-invalid={bad.has(i) || undefined} key={i}>
              <input
                data-example="Hilangkan centang pada adegan yang sudah ada."
                aria-description="Centang hanya adegan yang akan ditambahkan ke proyek."
                data-help-group="Pilih baris naskah"
                aria-label={'Ambil baris ' + (i + 1)}
                type="checkbox"
                checked={r.selected}
                onChange={() =>
                  setRows(rows.map((x, j) => (i === j ? { ...x, selected: !x.selected } : x)))
                }
              />
              {(['no', 'ie', 'set', 'time', 'players'] as const).map((key, k) => (
                <label key={key}>
                  {
                    [
                      series && multiple ? 'Ep. ' + r.prefix + ' · Scene' : 'Scene',
                      'INT / EXT',
                      'Tempat dalam cerita',
                      'Waktu cerita',
                      'Karakter (elemen)',
                    ][k]
                  }
                  <input
                    data-example={['12A', 'INT', 'Kedai Ratih', 'Pagi', 'Nara, Bima'][k]}
                    required={r.selected && (key === 'no' || key === 'set')}
                    aria-description={
                      {
                        no: 'Perbaiki nomor kosong atau ganda sebelum menambahkan adegan.',
                        ie: 'Periksa INT untuk adegan dalam ruangan atau EXT untuk luar ruangan.',
                        set: 'Cocokkan tempat dalam cerita dengan kepala adegan di naskah.',
                        time: 'Periksa kapan peristiwa terjadi dalam cerita, misalnya pagi atau malam.',
                        players:
                          'Pisahkan nama dengan koma. Karakter akan masuk sebagai elemen kategori pemain; tambahkan juga tokoh tanpa dialog.',
                      }[key]
                    }
                    data-help-group={
                      ['Scene', 'INT / EXT', 'Tempat dalam cerita', 'Waktu cerita', 'Karakter'][k] +
                      ' hasil impor'
                    }
                    value={key === 'no' ? scriptNumber(r, series) : r[key]}
                    onChange={(e) =>
                      setRows(
                        rows.map((x, j) =>
                          i === j
                            ? {
                                ...x,
                                ...(key === 'no' && !series ? { prefix: undefined } : {}),
                                [key]: e.target.value,
                              }
                            : x,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              {bad.has(i) && <p role="alert">{bad.get(i)}</p>}
            </div>
          ))}
          <div className="actions hs-import-actions">
            <button
              aria-description="Kembali memeriksa sumber naskah sebelum mengimpor."
              onClick={() => setRows([])}
            >
              Kembali
            </button>
            <button
              aria-description="Masukkan baris yang dicentang. Perbaiki semua baris merah agar tombol aktif."
              className="solid"
              disabled={!!bad.size || !count || missingEpisode || invalidDuration}
              onClick={async () => {
                progressTo(0);
                let imported = 0;
                try {
                  await apply(async (doc) => {
                    prod(doc).scriptFormat = series ? 'series' : 'film';
                    for (const r of rows)
                      if (r.selected) {
                        const id = addScene(
                          doc,
                          {
                            no: scriptNumber(r, series),
                            sequence: sequence(r),
                            players: r.players,
                            set: r.set,
                            dayNight: r.time,
                            intExt: r.ie,
                            location: '',
                            scriptDay: '',
                            unit: '',
                            synopsis: r.synopsis,
                            minutes: Number(duration),
                            pages: 0,
                          },
                          0,
                        );
                        if (parking) move(doc, id, '', true);
                        if (++imported % 20 === 0) {
                          progressTo(imported);
                          await yieldToScreen();
                        }
                      }
                  });
                } finally {
                  progressTo(undefined);
                }
              }}
            >
              Tambahkan {count} adegan
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
