import { Choice } from '../../components/ui/select';
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { native } from '../../lib/data';
import { fields, reports, message, csv, type Report } from '../../domain/outputs';
import { prod, name, sheet, type Doc, type Template } from '../../domain/model';
import { days, calendarDate } from '../../domain/schedule';
export type Action = (fn: (p: Doc) => void, note?: string) => void | string;
export function Preview({ doc, crew = false }: { doc: Report; crew?: boolean }) {
  // Escape the entire user-supplied label as CSS code points, including quotes and line breaks.
  const heading = Array.from(
    doc.title + ' · ' + doc.subtitle,
    (c) => '\\' + c.codePointAt(0)!.toString(16) + ' ',
  ).join('');
  return (
    <article className={crew ? 'proof recipient' : 'proof'}>
      <style>
        {'@page { @top-left { content: "' +
          heading +
          '"; font: bold 9pt Arial; vertical-align:middle; } }'}
      </style>
      <h2>{doc.title}</h2>
      <p>{doc.subtitle}</p>
      {doc.sections.map((sec) => (
        <section key={sec.name}>
          <h3>{sec.name}</h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {sec.headers.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sec.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j} data-column={sec.headers[j]}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </article>
  );
}
export async function output(doc: Report, paper: string, format: string) {
  const content = format === 'txt' ? message(doc) : format === 'csv' ? csv(doc) : '';
  if (format === 'copy') {
    await navigator.clipboard.writeText(message(doc));
    return 'Teks disalin. Tempel di WhatsApp untuk mengirim.';
  }
  if (native)
    return (
      'Tersimpan di ' +
      (await invoke('download', { format, report: doc, letter: paper === 'Letter', content }))
    );
  if (format === 'pdf') {
    window.print();
    return 'Pilih Simpan sebagai PDF di dialog cetak.';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  a.download = doc.title + '.' + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'Unduhan disiapkan.';
}
function Backup({ p, extras }: { p: Doc; extras: React.ReactNode }) {
  return (
    <details>
      <summary>Cadangkan proyek · Berkas kerja</summary>
      <p>JSON proyek menyertakan catatan pribadi dan foto. Simpan sendiri.</p>
      {native ? (
        extras
      ) : (
        <button
          className="linkrow"
          onClick={() => {
            const link = document.createElement('a');
            link.download = 'HongScript-draf-' + prod(p).revision + '.json';
            link.href = URL.createObjectURL(
              new Blob([JSON.stringify(p)], { type: 'application/json' }),
            );
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 2000);
          }}
        >
          Unduh salinan JSON
        </button>
      )}
    </details>
  );
}
export function Documents({
  p,
  initial,
  change,
  extras,
}: {
  p: Doc;
  initial: number;
  change: Action;
  extras: React.ReactNode;
}) {
  const [day, pick] = useState(initial || 1),
    [unit, select] = useState(''),
    [index, set] = useState(0),
    [feedback, say] = useState('');
  const [manual, setManual] = useState('');
  const [template, config] = useState<Template>(prod(p).template);
  const options = days(p).list;
  const units = [
    ...new Set(
      options
        .find((d) => d.day === day)
        ?.ids.map((id) => sheet(p, id).unit)
        .filter(Boolean),
    ),
  ];
  const copy = { ...p, contents: { ...p.contents, production: { ...prod(p), template } } };
  const doc = options.length ? reports(copy, day, unit)[index] : undefined;
  if (!doc)
    return (
      <>
        <p>Tutup satu hari pada papan sebelum mencetak.</p>
        <Backup p={p} extras={extras} />
      </>
    );
  return (
    <>
      <style>{'@page{size:' + template.paper + ';margin:23mm 14mm 14mm}'}</style>
      <div className="actions">
        <Choice
          data-example="Hari 1"
          aria-description="Pilih hari syuting untuk laporan."
          aria-label="Pilih hari laporan"
          value={day}
          onValueChange={(nextValue) => {
            pick(+nextValue);
            select('');
          }}
        >
          {options.map((d) => (
            <option key={d.day} value={d.day}>
              Hari {d.day} · {calendarDate(d.date)}
            </option>
          ))}
        </Choice>
        <Choice data-example="Semua unit" aria-description="Pilih unit produksi untuk laporan." aria-label="Unit laporan" value={unit} onValueChange={select}>
          <option value="">Semua unit</option>
          {units.map((id) => (
            <option value={id} key={id}>
              {name(p, id)}
            </option>
          ))}
        </Choice>
        <Choice
          data-example="A4"
          aria-description="Pilih ukuran kertas untuk PDF."
          aria-label="Ukuran kertas"
          value={template.paper}
          onValueChange={(nextValue) => config({ ...template, paper: nextValue as Template['paper'] })}
        >
          <option>A4</option>
          <option>Letter</option>
        </Choice>
        <label className="hs-check">
          <input
            type="checkbox"
            checked={template.compact}
            onChange={(e) => config({ ...template, compact: e.target.checked })}
          />
          Ringkas
        </label>
      </div>
      <details>
        <summary>Kolom urutan syuting dan templat proyek</summary>
        <p className="desc">Versi ringkas menyembunyikan sinopsis, lokasi dan rincian blok.</p>
        <div className="actions">
          {template.columns.map((col, i) => (
            <span key={col}>
              <button
                disabled={!i}
                onClick={() => {
                  const next = [...template.columns];
                  next.splice(i, 1);
                  next.splice(i - 1, 0, col);
                  config({ ...template, columns: next });
                }}
                aria-label={'Majukan ' + col}
              >
                ←
              </button>
              {col}
              <button
                disabled={col === 'Scene' || col === 'Jam'}
                onClick={() =>
                  config({ ...template, columns: template.columns.filter((c) => c !== col) })
                }
                aria-label={'Hapus ' + col}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="actions">
          {fields
            .filter((c) => !template.columns.includes(c))
            .map((c) => (
              <button
                className="outline"
                onClick={() => config({ ...template, columns: [...template.columns, c] })}
                key={c}
              >
                + {c}
              </button>
            ))}
          <button
            className="solid"
            onClick={() =>
              change(
                (q) => (prod(q).template = template),
                'Templat diubah.',
              )
            }
          >
            Terapkan templat
          </button>
        </div>
      </details>
      <div className="actions">
        {['Call sheet', 'Continuity', 'Departemen'].map((item, i) => (
          <button
            key={item}
            className={i === index ? 'solid' : 'outline'}
            onClick={() => {
              set(i);
              say('');
            }}
          >
            {item}
          </button>
        ))}
      </div>
      <Preview doc={doc} />
      <div className="actions">
        {Object.entries({
          pdf: native ? 'Unduh PDF' : 'Cetak / PDF',
          csv: 'CSV',
          txt: 'Teks',
          copy: 'Salin WhatsApp',
        }).map(([k, label]) => (
          <button
            className={k === 'pdf' ? 'solid' : 'outline'}
            key={k}
            onClick={() =>
              output(doc, template.paper, k)
                .then((note) => {
                  setManual('');
                  say(note);
                })
                .catch((e) => {
                  if (k === 'copy') {
                    setManual(message(doc));
                    say('Pilih dan salin teks secara manual.');
                  } else say(String(e));
                })
            }
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status">{feedback}</p>
      {manual && manual === message(doc) && (
        <textarea
          readOnly
          rows={8}
          aria-label="Salin manual"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
      <Backup p={p} extras={extras} />
    </>
  );
}
