import { useState } from 'react';
import { FileArrowUp, ArrowRight } from '@phosphor-icons/react';
import { type Doc, sheets, name } from '../../domain/model';
import { addScene } from '../../domain/projects';
import { move } from '../../domain/schedule';
import { parseFinalDraft, parseScriptText, type ScriptDraft } from '../../domain/scriptReader';
export function ScriptImport({ p, apply }: { p: Doc; apply: (fn: (doc: Doc) => void) => void }) {
  const [source, setSource] = useState(''),
    [rows, setRows] = useState<ScriptDraft[]>([]),
    [error, say] = useState('');
  const [omitted, omit] = useState(0);
  const [episode, ep] = useState(''),
    [parking, park] = useState(false);
  function read(text: string, fdx = false) {
    say('');
    try {
      const parsed = fdx ? parseFinalDraft(text) : parseScriptText(text);
      setRows(parsed.rows);
      omit(parsed.omitted);
      ep(parsed.episode || '');
    } catch (err) {
      say((err as Error).message);
      setRows([]);
      omit(0);
    }
  }
  const keys = new Set(
    sheets(p)
      .filter((s) => name(p, s.sequence).trim().toLowerCase() === episode.trim().toLowerCase())
      .map((s) => s.scenes.toLowerCase()),
  );
  const bad = new Map<number, string>();
  rows.forEach((r, i) => {
    if (!r.selected) return;
    const key = r.no.trim().toLowerCase();
    if (!key) bad.set(i, 'Isi Scene sesuai naskah.');
    else if (keys.has(key))
      bad.set(i, 'Scene sudah digunakan di episode ini. Ubah Scene atau hilangkan centang.');
    else if (!r.set.trim()) bad.set(i, 'Isi tempat adegan pada kolom Tempat dalam cerita.');
    keys.add(key);
  });
  const count = rows.filter((r) => r.selected).length;
  return (
    <div className="hs-import">
      <label className="hs-file-picker">
        <FileArrowUp weight="duotone" />
        <span>
          <b>{rows.length ? 'Pilih berkas lain' : 'Pilih berkas naskah'}</b>
          <small>PDF, Final Draft, Fountain atau TXT · Maks. 8 MB</small>
        </span>
        <input
          data-example="Senja.fdx"
          aria-description="Pilih naskah PDF, FDX, Fountain atau TXT untuk diperiksa sebelum masuk ke proyek."
          type="file"
          aria-label="Berkas naskah"
          accept=".pdf,.fdx,.txt,.fountain"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setRows([]);
            omit(0);
            try {
              if (f.size > 8000000) throw Error('Gunakan naskah di bawah 8 MB.');
              if (/\.pdf$/i.test(f.name)) {
                const { parsePdfScript } = await import('../../domain/scriptPdfReader');
                const parsed = await parsePdfScript(new Uint8Array(await f.arrayBuffer()));
                setRows(parsed.rows);
                omit(parsed.omitted);
                ep(parsed.episode || '');
              } else read(await f.text(), /\.fdx$/i.test(f.name));
            } catch (err) {
              say(err instanceof Error ? err.message : String(err));
            }
          }}
        />
      </label>
      <p className="desc">
        Periksa nomor, ruang, tempat dalam cerita, waktu cerita dan karakter. Karakter yang terbaca masuk ke Elemen
        kategori pemain; cek lagi karakter yang tidak berdialog.
      </p>
      {!rows.length ? (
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
            disabled={!source.trim()}
            onClick={() => read(source)}
          >
            Tinjau naskah <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <div className="grid2">
            <label>
              Episode
              <input
                data-example="Episode 2"
                aria-description="Isi nama episode untuk membedakan nomor adegan yang berulang dalam serial."
                placeholder="Opsional"
                value={episode}
                onChange={(e) => ep(e.target.value)}
              />
            </label>
            <label>
              Tujuan
              <select
                data-example="Belum terjadwal untuk proyek baru"
                aria-label="Tujuan"
                aria-description="Pilih Belum terjadwal untuk segera menyusun jadwal, atau Cadangan untuk menyisihkan adegan."
                value={Number(parking)}
                onChange={(e) => park(!!+e.target.value)}
              >
                <option value={1}>Cadangan</option>
                <option value={0}>Belum terjadwal</option>
              </select>
            </label>
          </div>
          <p className="desc">
            {parking
              ? 'Adegan masuk Cadangan. Isi durasi lewat Breakdown → Edit sebelum memindahkannya ke jadwal.'
              : 'Adegan masuk Belum terjadwal. Isi durasi lewat Breakdown → Edit sebelum menjadwalkannya.'}
          </p>
          {omitted > 0 && (
            <p className="desc" role="status">
              {omitted} nomor adegan berstatus OMITTED dilewati dan tidak akan dibuat.
            </p>
          )}
          <p className="desc">
            Durasi dibiarkan kosong karena naskah tidak mencantumkan estimasi syuting. Setelah diisi
            lewat Breakdown → Edit, jam mulai dan selesai bisa dihitung saat adegan dijadwalkan.
          </p>
          <p className="desc">
            Sinopsis, halaman naskah, alamat syuting, dan hari cerita tidak ditebak dari PDF. Lengkapi
            bila diperlukan setelah impor di Breakdown → Edit.
          </p>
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
          {['Scene', 'INT / EXT', 'Tempat dalam cerita', 'Waktu cerita', 'Karakter (elemen)'][k]}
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
                      ['Scene', 'INT / EXT', 'Tempat dalam cerita', 'Waktu cerita', 'Karakter'][k] + ' hasil impor'
                    }
                    value={r[key]}
                    onChange={(e) =>
                      setRows(rows.map((x, j) => (i === j ? { ...x, [key]: e.target.value } : x)))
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
              disabled={!!bad.size || !count}
              onClick={() =>
                apply((doc) => {
                  for (const r of rows)
                    if (r.selected) {
                      const id = addScene(
                        doc,
                        {
                          no: r.no,
                          sequence: episode,
                          players: r.players,
                          set: r.set,
                          dayNight: r.time,
                          intExt: r.ie,
                          location: '',
                          scriptDay: '',
                          unit: '',
                          synopsis: r.synopsis,
                          minutes: 0,
                          pages: 0,
                        },
                        0,
                      );
                      if (parking) move(doc, id, '', true);
                    }
                })
              }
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
