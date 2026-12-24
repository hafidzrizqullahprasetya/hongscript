import { useEffect, useRef, useState } from 'react';
import { DownloadSimple, MagnifyingGlassMinus, MagnifyingGlassPlus } from '@phosphor-icons/react';
import { invoke } from '@tauri-apps/api/core';
import { Button } from '../../components/ui/button';
import { IconButton } from '../../components/ui/icon-button';
import { Choice } from '../../components/ui/select';
import { SuggestionInput } from '../../components/ui/suggestion-input';
import { LoadingStatus, yieldToScreen } from '../../components/layout/Loading';
import { Notification } from '../../components/layout/Notification';
import { native } from '../../lib/data';
import { type Doc, prod, name, sheet, minutes, time, update } from '../../domain/model';
import { commonFields, editSheet, type MasterSheet } from '../../domain/callSheet';
import { callSheetPdf, paper, type Area } from '../../domain/callSheetPdf';
import { settings } from '../../domain/schedule';
import { Modal } from '../workspace/Modal';

type Props = {
  p: Doc;
  data: MasterSheet;
  apply: (doc: Doc, note: string) => void;
  busy: boolean;
};
type Proof = Awaited<ReturnType<typeof callSheetPdf>>;

function EditCell({
  p,
  data,
  area,
  close,
  apply,
  busy,
}: Props & { area: Area; close: () => void }) {
  const [error, warn] = useState('');
  const { label } = area;
  const [usage, chooseUsage] = useState(area.edit.kind === 'need' ? area.edit.id : '');
  const edit = area.edit.kind === 'need' ? { ...area.edit, id: usage } : area.edit;
  const { day } = data;
  const pr = prod(p);
  const scene = edit.kind === 'scene' ? sheet(p, edit.id) : null;
  const need = edit.kind === 'need' ? pr.details[edit.id].uses[edit.item] : null;
  const attendance =
    edit.kind === 'attendance' ? pr.divisionCalls?.[day + '/' + edit.team] : undefined;
  const text =
    edit.kind === 'credit'
      ? pr.credits?.[edit.role]?.join('\n')
      : edit.kind === 'info'
        ? data.info[edit.key]
        : edit.kind === 'meeting'
          ? data.meeting
          : edit.kind === 'actor'
            ? p.contents.element[edit.id].properties.actor
            : '';
  const common =
    edit.kind === 'credit' ||
    edit.kind === 'actor' ||
    (edit.kind === 'info' && commonFields.includes(edit.key));
  return (
    <Modal name={label} close={close}>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<
            string,
            string
          >;
          try {
            const doc = update(p, (q) => editSheet(q, day, edit, fields));
            apply(doc, label + ' diperbarui.');
            close();
          } catch (err) {
            warn((err as Error).message);
          }
        }}
      >
        {scene ? (
          <>
            <label>
              Sinopsis
              <textarea
                name="synopsis"
                rows={3}
                defaultValue={scene.synopsis}
                aria-description="Ubah sinopsis di Breakdown dan lembar produksi."
                data-example="Ayu membuka pintu."
              />
            </label>
            <label>
              Lokasi syuting
              <SuggestionInput
                name="location"
                defaultValue={name(p, scene.location)}
                items={Object.values(p.contents.element)
                  .filter((e) => p.contents.category[e.category_id]?.code === 'location')
                  .map((e) => e.name)}
                aria-description="Ubah lokasi syuting adegan ini."
                data-example="Studio utama"
              />
            </label>
            <label>
              Instruksi kru
              <textarea
                name="instruction"
                defaultValue={pr.details[scene.id].shared}
                aria-description="Instruksi untuk semua penerima adegan ini."
                data-example="Siapkan payung."
              />
            </label>
          </>
        ) : need && edit.kind === 'need' ? (
          <>
            <strong>{name(p, edit.item)}</strong>
            {edit.scenes && (
              <label>
                Adegan
                <Choice
                  value={usage}
                  onValueChange={chooseUsage}
                  aria-description="Pilih satu adegan untuk diperbarui."
                  data-example="8.24"
                >
                  {edit.scenes.map((id) => (
                    <option key={id} value={id}>
                      {data.scenes.find((s) => s.id === id)?.no}
                    </option>
                  ))}
                </Choice>
              </label>
            )}
            <label>
              Jumlah
              <input
                type="number"
                required
                min={1}
                max={100000}
                defaultValue={need.quantity}
                key={usage}
                name="quantity"
                aria-description="Perbarui jumlah di Breakdown."
                data-example="2"
              />
            </label>
            <label>
              Kondisi
              <input
                key={usage}
                name="condition"
                maxLength={500}
                defaultValue={need.condition}
                aria-description="Kondisi barang untuk divisi terkait."
                data-example="Kering"
              />
            </label>
          </>
        ) : edit.kind === 'crew' || edit.kind === 'attendance' ? (
          <>
            <label>
              {label}
              <input
                name="value"
                type="time"
                required={edit.kind === 'crew'}
                defaultValue={
                  edit.kind === 'crew'
                    ? time(data.crew)
                    : attendance == null
                      ? ''
                      : time(attendance)
                }
                aria-description="Jam lokal pada hari produksi."
                data-example="07:00"
              />
            </label>
            {edit.kind === 'attendance' && (
              <label>
                Hari panggilan
                <Choice
                  name="offset"
                  defaultValue={Math.floor((attendance ?? 0) / 1440)}
                  aria-description="Tentukan hari relatif terhadap jadwal."
                  data-example="Hari syuting"
                >
                  <option value="-1">Sehari sebelumnya</option>
                  <option value="0">Hari syuting</option>
                  <option value="1">Sehari sesudahnya</option>
                </Choice>
              </label>
            )}
          </>
        ) : edit.kind === 'prep' ? (
          <label>
            Persiapan kru (menit)
            <input
              name="value"
              type="number"
              required
              min={0}
              max={1440}
              defaultValue={settings(p, day).prep}
              aria-description="Jam kamera dihitung dari panggilan kru, persiapan, dan jeda."
              data-example="90"
            />
          </label>
        ) : (
          <label>
            {edit.kind === 'credit' ? 'Nama, satu per baris' : label}
            <textarea
              name="value"
              rows={3}
              data-initial=""
              maxLength={edit.kind === 'credit' ? 300 : 1200}
              defaultValue={text || ''}
              aria-description="Gunakan hanya informasi yang boleh dicetak."
              data-example={label}
            />
          </label>
        )}
        {(need || scene) && (
          <label>
            {scene ? 'Durasi syuting' : 'Persiapan'} (menit)
            <input
              type="number"
              key={usage}
              name="minutes"
              required
              min={scene ? 1 : 0}
              max={1440}
              defaultValue={scene ? minutes(scene) : need?.minutes}
              aria-description="Jam kerja dan panggilan dihitung ulang."
              data-example="30"
            />
          </label>
        )}
        <small>
          {common ? 'Berlaku untuk seluruh proyek.' : 'Hari ' + day + ' · ' + data.date} Revisi
          terbit tetap sama.
        </small>
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button aria-description="Batalkan perubahan isian." onClick={close}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            aria-description="Perbarui draf dan hitung ulang jadwal."
            disabled={busy}
          >
            Simpan
          </Button>
        </div>
      </form>
    </Modal>
  );
}

async function download(proof: Proof, data: MasterSheet) {
  if (native)
    return (
      'Tersimpan di ' +
      (await invoke<string>('save_call_sheet', { bytes: Array.from(proof.bytes) }))
    );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(proof.bytes)], { type: 'application/pdf' }),
  );
  a.download =
    (
      'Call Sheet D' +
      data.day +
      ' - ' +
      data.title +
      ' - ' +
      (data.published ? 'R' : 'Draf ') +
      data.revision
    ).replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'Unduhan dimulai · ' + a.download;
}

export function SheetTemplate(props: Props) {
  const { data, busy } = props;
  const [proof, show] = useState<Proof>();
  const [area, edit] = useState<Area>();
  const [error, warn] = useState('');
  const [notice, say] = useState('');
  const [zoom, scale] = useState(100);
  const [saving, save] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    show(undefined);
    warn('');
    edit(undefined);
    async function render() {
      await yieldToScreen();
      if (!active) return;
      const [next, pdfjs, worker] = await Promise.all([
        callSheetPdf(data),
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
      ]);
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const task = pdfjs.getDocument({ data: next.bytes.slice(), useSystemFonts: true });
      dispose = () => {
        void task.destroy();
      };
      const doc = await task.promise;
      const canvases = [];
      for (let i = 1; i <= doc.numPages && active; i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: 3 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        canvases.push(canvas);
      }
      if (!active) return;
      container.current?.replaceChildren(...canvases);
      show(next);
      dispose();
      dispose = undefined;
    }
    render().catch((err) => {
      if (active) warn('Gagal menyiapkan PDF. ' + (err as Error).message);
    });
    return () => {
      active = false;
      dispose?.();
    };
  }, [data]);
  return (
    <>
      <div className="sheet-options">
        <small>
          {data.published ? 'Revisi terkunci' : 'Klik kolom pada lembar untuk mengedit.'}
        </small>
        <IconButton
          icon={MagnifyingGlassMinus}
          disabled={zoom === 100}
          aria-label="Perkecil lembar"
          aria-description="Kurangi perbesaran lembar."
          onClick={() => scale(zoom - 25)}
        />
        <span>{zoom}%</span>
        <IconButton
          icon={MagnifyingGlassPlus}
          disabled={zoom >= 300}
          aria-label="Perbesar lembar"
          aria-description="Perbesar lembar untuk membaca kolom."
          onClick={() => scale(zoom + 25)}
        />
        <Button
          disabled={!proof || saving}
          aria-description="Unduh PDF A4 yang sama dengan pratinjau."
          onClick={async () => {
            if (!proof) return;
            save(true);
            try {
              say(await download(proof, data));
            } catch (err) {
              warn(String(err));
            } finally {
              save(false);
            }
          }}
        >
          <DownloadSimple /> Unduh PDF
        </Button>
      </div>
      {notice && (
        <Notification kind="file" title="Call Sheet" detail={notice} close={() => say('')} />
      )}
      {error && <p role="alert">{error}</p>}
      {((!proof && !error) || saving) && (
        <LoadingStatus label={saving ? 'Menyimpan PDF…' : 'Menyiapkan Call Sheet…'} />
      )}
      <div className="sheet-viewport">
        <div className="sheet-stack" style={{ width: zoom + '%' }} hidden={!proof}>
          <div ref={container} className="sheet-pages" aria-hidden="true" />
          <div className="sheet-layers">
            {proof?.areas.map((page, i) => (
              <div key={i} role="group" aria-label={'Call Sheet halaman ' + (i + 1)}>
                {!data.published &&
                  page.map(({ x, y, w, h, label }, j) => (
                    <button
                      key={j}
                      type="button"
                      title={label}
                      aria-label={'Edit ' + label}
                      aria-description="Edit data langsung dari templat Call Sheet."
                      disabled={busy}
                      onClick={() => edit(page[j])}
                      style={{
                        left: (x / paper.width) * 100 + '%',
                        top: (y / paper.height) * 100 + '%',
                        width: (w / paper.width) * 100 + '%',
                        height: (h / paper.height) * 100 + '%',
                      }}
                    />
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {area && !data.published && <EditCell {...props} area={area} close={() => edit(undefined)} />}
    </>
  );
}
