import { invoke } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './m0.css';

interface Sheet {
  scenes: string;
  synopsis: string;
  comments: string;
  eigths: number;
  estHours: number;
  estMinutes: number;
}

const trace = (message: string, code?: number) => invoke('trace', {message, code});
const fail = (e: unknown) => trace(String(e), 1);
const load = () => invoke<Sheet[]>('load');
const save = (synopsis: string) => invoke<string>('save', {synopsis});

function Demo({sheets, verify}: {sheets: Sheet[], verify: boolean}) {
  const [selected, select] = useState('29B');
  const [text, setText] = useState(sheets.find(s => s.scenes === '29B')!.synopsis);
  const [status, report] = useState('Hanya salinan contoh yang dapat diubah.');
  const [busy, setBusy] = useState(false);
  const sheet = sheets.find(s => s.scenes === selected)!;
  const editable = selected === '29B';
  const value = editable ? text : sheet.synopsis;

  async function exportDraft() {
    setBusy(true);
    try {
      const path = await save(text);
      const saved = (await load()).find(s => s.scenes === '29B');
      if (saved?.synopsis !== text) throw Error('Isi setelah buka ulang berbeda.');
      report('Salinan diverifikasi. PDF siap di ' + path);
      if (verify) await trace('29B → 29C → 29B, simpan, buka ulang dan ekspor PDF lulus', 0);
    } catch (e) {
      report(String(e));
      if (verify) await fail(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (verify) void verifyForm().catch(fail);
  }, [verify]);

  return <main>
    <header><img src="/icon.png" alt="" width="38" height="38"/>HongScript <span>Zona Merah · Uji desktop M0</span></header>
    <article>
      <section><small>Episode 4 · INT · Malam</small><h1>Kamar Ning Narok</h1>
        <div>Hari cerita 7 · Unit utama</div><strong>{selected}</strong></section>
      <nav>{sheets.map(s => <button key={s.scenes} data-id={s.scenes}
        aria-pressed={selected === s.scenes} onClick={()=>select(s.scenes)}>Scene {s.scenes}</button>)}</nav>
      <p>{Math.floor(sheet.eigths / 8)} {sheet.eigths % 8}/8 halaman · Estimasi {sheet.estHours} jam {sheet.estMinutes} menit</p>
      <label>Sinopsis<textarea id="synopsis" readOnly={!editable || busy} value={value}
        onChange={e=>setText(e.target.value)}/></label>
      <p><b>Catatan</b> {sheet.comments}</p>
      {editable ? <button id="save" disabled={busy||!text.trim()} onClick={exportDraft}>Simpan salinan dan ekspor PDF hari 3</button>
        : <small>Mode baca. Pilih 29B untuk menguji penyuntingan.</small>}
      <output>{status}</output>
    </article>
  </main>;
}

async function verifyForm() {
  const tick = () => new Promise(resolve=>setTimeout(resolve,100));
  const field = document.querySelector<HTMLTextAreaElement>('#synopsis')!;
  if (!field.value.includes('Ning Narok')) throw Error('Scene awal salah');
  const updated = 'M0-29B. ' + field.value;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, updated);
  field.dispatchEvent(new Event('input', {bubbles:true}));
  await tick();
  for (const id of ['29C','29B']) {
    document.querySelector<HTMLButtonElement>('[data-id="'+id+'"]')!.click();
    await tick();
    if (document.querySelector('strong')!.textContent !== id) throw Error('Navigasi gagal');
  }
  if (field.value !== updated) throw Error('Edit hilang');
  document.getElementById('save')!.click();
}

async function start() {
  const mode = await invoke<string>('mode');
  if (mode === '--sync') {
    const {probe} = await import('./sync');
    await probe(message => trace(message));
    return trace('sinkronisasi lulus', 0);
  }
  const sheets = await load();
  createRoot(document.getElementById('root')!).render(<Demo sheets={sheets} verify={mode==='--verify'}/>);
}
void start().catch(fail);
