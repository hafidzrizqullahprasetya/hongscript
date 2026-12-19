import { useState } from 'react';
import type { EditorProps } from './Editor';
import { prod, sheets, name, sheet } from './model';
import { chunks } from './evidence';
export function SourceManager({ p, id, change }: EditorProps) {
  const [title, setTitle] = useState(''),
    [text, setText] = useState(''),
    [error, warn] = useState('');
  const docs = prod(p).documents ?? [];
  return (
    <>
      <p className="desc">
        Tambahkan kutipan naskah, rapat atau transkrip yang boleh dipakai. Teks disimpan di proyek dan
        ikut dalam salinan JSON. Catatan pribadi, kontak dan foto tidak masuk pencarian.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const item = {
            key: crypto.randomUUID(),
            title: title.trim(),
            scene: String(data.get('scene')),
            location: String(data.get('locator')).trim(),
            text: text.trim(),
          };
          if (!item.title || !item.text || item.text.length > 60000 || !chunks(item).length) {
            warn('Periksa judul dan isi. Maksimal 60.000 karakter per sumber.');
            return;
          }
          change((q) => {
            (prod(q).documents ??= []).push(item);
          }, 'Sumber ditambahkan ke pencarian lokal.');
        }}
      >
        <label>
          Scene terkait
          <select name="scene" defaultValue={id}>
            {sheets(p).map((s) => (
              <option key={s.id} value={s.id}>
                {name(p, s.sequence)} / {s.scenes} · {name(p, s.set)}
              </option>
            ))}
          </select>
        </label>
        <label className="file">
          Baca TXT, MD atau SRT
          <input
            type="file"
            accept=".md,.txt,.srt"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 240000) throw Error();
                const body = await f.text();
                if (body.length > 60000 || body.includes('\0')) throw Error();
                setTitle(f.name.slice(0, 70));
                setText(body);
                warn('');
              } catch {
                warn('Pilih berkas teks hingga 60.000 karakter.');
              }
            }}
          />
        </label>
        <div className="grid2">
          <label>
            Judul sumber
            <input required maxLength={70} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Halaman atau waktu
            <input name="locator" maxLength={42} placeholder="Hal. 12 atau 00:08:14" />
          </label>
        </div>
        <label>
          Teks yang diizinkan
          <textarea
            rows={5}
            required
            maxLength={60000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="solid">Tambahkan ke Tanya</button>
      </form>
      <h3 className="meta">Sumber tambahan · {docs.length}</h3>
      {docs.map((d) => (
        <details key={d.key}>
          <summary>
            {d.title} · Sc. {sheet(p, d.scene).scenes} · {chunks(d).length} bagian
          </summary>
          <p>{d.location}</p>
          <p className="copy">{d.text}</p>
          <button
            className="text"
            onClick={() =>
              change((q) => {
                prod(q).documents = docs.filter((x) => x.key !== d.key);
              }, 'Sumber dihapus dari draf dan pencarian.')
            }
          >
            Hapus sumber
          </button>
        </details>
      ))}
    </>
  );
}
