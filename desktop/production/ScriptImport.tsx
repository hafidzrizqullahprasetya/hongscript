import { useState } from 'react';
import { FileArrowUp, ArrowRight } from '@phosphor-icons/react';
import { type Doc, sheets, name } from './model';
import { addScene } from './projects';
import { move } from './schedule';

type Draft = {
  no: string;
  ie: string;
  set: string;
  time: string;
  players: string;
  selected: boolean;
  synopsis: string;
};
function parseScript(text: string, fdx: boolean) {
  const rows: Draft[] = [];
  const heading = (raw: string, no = '') => {
    const line = raw.trim().replace(/\s+#([^#]+)#\s*$/, (_, id) => {
      no ||= id;
      return '';
    });
    const match = line.match(
      /^(?:(\d+[A-Z0-9-]*)[. ]+\s*)?(INT\.?\/EXT|INT|EXT|I\/E|DALAM|LUAR)\.?\s+(.+?)(?:\s+[-–—]\s+(.+))?$/i,
    );
    if (!match && !fdx) return false;
    const ie = match?.[2].toUpperCase() || '';
    rows.push({
      no: no || match?.[1] || String(rows.length + 1),
      ie: ie === 'DALAM' ? 'INT' : ie === 'LUAR' ? 'EXT' : ie,
      set: match?.[3] || line,
      time: match?.[4] || '',
      players: '',
      selected: true,
      synopsis: '',
    });
    return true;
  };
  if (fdx) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('Deklarasi eksternal tidak didukung.');
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'FinalDraft')
      throw Error('Berkas FDX tidak valid.');
    for (const node of doc.querySelectorAll('FinalDraft > Content > Paragraph')) {
      const line = Array.from(node.querySelectorAll('Text'))
        .map((n) => n.textContent)
        .join('')
        .trim();
      if (!line) continue;
      const kind = node.getAttribute('Type');
      if (kind === 'Scene Heading') heading(line, node.getAttribute('Number') || '');
      else if (kind === 'Character' && rows.length) {
        const row = rows.at(-1)!;
        row.players = [
          ...new Set(
            [...row.players.split(', '), line.replace(/\s*\([^)]*\)$/, '').trim()].filter(Boolean),
          ),
        ].join(', ');
      }
    }
  } else for (const line of text.split(/\r?\n/)) heading(line);
  if (!rows.length)
    throw Error(
      'Tidak ada judul adegan yang dikenali. Gunakan baris seperti 12 INT. KEDAI RATIH - SIANG.',
    );
  return rows;
}
export function ScriptImport({ p, apply }: { p: Doc; apply: (fn: (doc: Doc) => void) => void }) {
  const [source, setSource] = useState(''),
    [rows, setRows] = useState<Draft[]>([]),
    [error, say] = useState('');
  const [episode, ep] = useState(''),
    [estimate, duration] = useState('60'),
    [parking, park] = useState(() => sheets(p).length > 0);
  function read(text: string, fdx = false) {
    say('');
    try {
      setRows(parseScript(text, fdx));
    } catch (err) {
      say((err as Error).message);
      setRows([]);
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
    if (!key) bad.set(i, 'Isi nomor adegan sesuai naskah.');
    else if (keys.has(key))
      bad.set(i, 'Nomor sudah digunakan di episode ini. Ubah nomor atau hilangkan centang.');
    else if (!r.set.trim()) bad.set(i, 'Isi tempat adegan pada kolom Set.');
    keys.add(key);
  });
  const mins = Number(estimate);
  const validMinutes = Number.isInteger(mins) && mins >= 1 && mins <= 1440;
  const count = rows.filter((r) => r.selected).length;
  return (
    <div className="hs-import">
      <label className="hs-file-picker">
        <FileArrowUp weight="duotone" />
        <span>
          <b>{rows.length ? 'Pilih berkas lain' : 'Pilih berkas naskah'}</b>
          <small>Final Draft (.fdx), Fountain atau TXT · Maks. 8 MB</small>
        </span>
        <input
          data-example="Senja.fdx"
          aria-description="Pilih naskah FDX, Fountain atau TXT untuk diperiksa sebelum masuk ke proyek."
          type="file"
          aria-label="Berkas naskah"
          accept=".fdx,.txt,.fountain"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setRows([]);
            try {
              if (f.size > 8000000) throw Error('Gunakan naskah di bawah 8 MB.');
              read(await f.text(), /\.fdx$/i.test(f.name));
            } catch (err) {
              say(String(err));
            }
          }}
        />
      </label>
      <p className="desc">
        Periksa kembali judul adegan dan pemain. Untuk berkas FDX, hanya tokoh yang berdialog yang
        terdeteksi.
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
          <div className="grid3">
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
              Estimasi awal (menit)
              <input
                data-example="45 untuk 45 menit per adegan"
                required
                aria-description="Atur perkiraan waktu syuting tiap adegan impor. Koreksi kemudian di Breakdown."
                type="number"
                min={1}
                max={1440}
                value={estimate}
                onChange={(e) => duration(e.target.value)}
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
              ? 'Cadangan menyisihkan adegan. Pilih Belum terjadwal jika adegan ini siap masuk jadwal.'
              : 'Adegan akan masuk Papan tanpa tanggal. Setelah memeriksa Breakdown, tentukan hari syuting di Papan.'}
          </p>
          {!validMinutes && (
            <p role="alert">Isi estimasi awal dengan angka bulat dari 1 sampai 1440 menit.</p>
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
                  {['Nomor', 'Ruang', 'Set', 'Waktu', 'Pemain'][k]}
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
                          'Periksa daftar karakter dan pisahkan namanya dengan koma. Tambahkan juga tokoh tanpa dialog.',
                      }[key]
                    }
                    data-help-group={
                      ['Nomor', 'Ruang', 'Set', 'Waktu', 'Pemain'][k] + ' hasil impor'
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
              disabled={!!bad.size || !count || !validMinutes}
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
                          synopsis: '',
                          minutes: mins,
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
