// Uji integrasi di profil sementara. Seluruh data merupakan contoh fiktif.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const host = process.argv[2] || 'http://localhost:5188';
async function run(browser, width) {
  const p = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(5500);
  const issues = [];
  p.on('pageerror', (e) => issues.push(e.message));
  const modal = p.locator('.popup'),
    nav = p.locator('.hp-nav');
  const button = (name, root = p) => root.getByRole('button', { name, exact: true });
  const click = (name, root = p) => button(name, root).click();
  const field = (name) => modal.locator('[name="' + name + '"]');
  const tab = (name) => click(name, nav);
  const active = async (name) =>
    assert.equal(await nav.locator('[aria-current]').textContent(), name);
  const shot = async (name) => {
    if (process.env.HS_QC_DIR)
      await p.screenshot({ path: path.join(process.env.HS_QC_DIR, name + width + '.png') });
  };
  async function download(action, ext) {
    const [file] = await Promise.all([p.waitForEvent('download'), action()]);
    assert.ok(
      file
        .suggestedFilename()
        .toLowerCase()
        .endsWith('.' + ext),
      file.suggestedFilename(),
    );
    const bytes = fs.readFileSync(await file.path());
    assert.ok(bytes.length > 60, ext);
    return bytes;
  }
  async function close() {
    await p.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
  }
  let phase = 'Draf impor';
  try {
    await p.goto(host);
    await click('Buat proyek');
    await field('title').fill('Senja Jakarta');
    await click('Buat proyek', modal);
    await click('Impor naskah');
    await modal.locator('textarea').fill('1 INT. KEDAI - PAGI\n1 EXT. PASAR - SIANG');
    await click('Tinjau naskah');
    assert.ok(await button('Tambahkan 2 adegan').isDisabled());
    const line = (label) => modal.getByLabel(label, { exact: true });
    await modal.getByText(/Nomor sudah digunakan/).waitFor();
    await line('Nomor').last().fill('2');
    const estimate = modal.locator('input[type=number]').first();
    await estimate.clear();
    assert.equal(await estimate.inputValue(), '');
    await modal.getByText(/angka bulat/).waitFor();
    assert.ok(await button('Tambahkan 2 adegan').isDisabled());
    await estimate.fill('1');
    await line('Pemain').first().fill('NARA');
    await line('Pemain').last().fill('NARA, BIMA');
    assert.equal(await modal.getByRole('combobox', { name: 'Tujuan' }).inputValue(), '0');
    await click('Tambahkan 2 adegan');
    await nav.waitFor();
    await active('Breakdown');
    await shot('first');
    await click('Tutup petunjuk');
    await click('Impor naskah');
    await modal.locator('input[type=file]').setInputFiles({
      name: 'uji.fdx',
      mimeType: 'text/xml',
      buffer: Buffer.from(
        '<FinalDraft><Content><Paragraph Type="Scene Heading" Number="3"><Text>INT. KAMAR - MALAM</Text></Paragraph><Paragraph Type="Character"><Text>BIMA</Text></Paragraph></Content></FinalDraft>',
      ),
    });
    assert.equal(await modal.getByRole('combobox', { name: 'Tujuan' }).inputValue(), '1');
    assert.equal(await line('Pemain').first().inputValue(), 'BIMA');
    await click('Tambahkan 1 adegan');
    await tab('Papan');
    const strips = p.locator('.hp-strip');
    assert.equal(await strips.count(), 3);
    await click('Urungkan');
    assert.equal(await strips.count(), 2);
    phase = 'Dari kebutuhan ke bentrok';
    await tab('Breakdown');
    await click('Tambah elemen');
    const summary = modal.locator('.hs-bank-new summary');
    if (!(await field('label').isVisible())) await summary.click();
    await field('label').fill('SARI');
    await click('Tambah ke adegan');
    await modal.waitFor({ state: 'detached' });
    await tab('Elemen');
    await p.getByLabel('Cari elemen atau pemeran').fill('NARA');
    await click('Red Flag');
    await field('start').fill('2027-01-12');
    await field('note').fill('Latihan di studio lain');
    await click('Simpan agenda');
    await modal.waitFor({ state: 'detached' });
    await tab('Papan');
    await click('Aksi strip');
    await click('Bagi hari otomatis', modal);
    await field('start').fill('2027-01-12');
    await field('hours').fill('1');
    await field('minutes').fill('0');
    await click('Tinjau jadwal');
    await click('Terapkan ke draf');
    await modal.waitFor({ state: 'detached' });
    assert.match(await p.locator('.hp-count').innerText(), /[1-9]\d* kendala/);
    await p.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor({ state: 'attached' });
    await tab('Kalender');
    await click('Hari kerja');
    await field('start').fill('2027-01-13');
    await click('Tinjau kalender');
    await click('Terapkan ke draf');
    await modal.waitFor({ state: 'detached' });
    await tab('Papan');
    assert.match(await p.locator('.hp-count').innerText(), /0 kendala/);
    phase = 'Kebutuhan dan laporan';
    await tab('DOOD');
    const matrix = await p.locator('.hs-matrix').innerText();
    for (const name of ['NARA', 'BIMA', 'SARI']) assert.ok(matrix.includes(name), name);
    await tab('Laporan');
    const csv = await download(() => click('CSV'), 'csv');
    assert.match(csv.toString('utf8'), /KEDAI/i);
    assert.doesNotMatch(csv.toString('utf8'), /Latihan di studio lain/);
    const excel = await download(() => click('Excel'), 'xlsx');
    assert.equal(excel.toString('ascii', 0, 2), 'PK');
    await click('Cetak / PDF');
    const pdf = await download(() => click('Unduh PDF', modal), 'pdf');
    assert.equal(pdf.toString('ascii', 0, 5), '%PDF-');
    await close();
    phase = 'Cadangan dan pemulihan';
    await p.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor({ state: 'attached' });
    await click('Menu proyek');
    await click('Cadangkan proyek', modal);
    const backup = await download(() => click('Unduh cadangan JSON', modal), 'json');
    assert.ok(JSON.parse(backup.toString('utf8')));
    if (await modal.isVisible()) await close();
    await click('Menu proyek');
    await click('Tutup proyek', modal);
    await click('Kembali ke beranda', modal);
    await click('Buka proyek');
    await modal.locator('input[type=file]:enabled').waitFor({ state: 'attached' });
    await modal
      .locator('input[type=file]')
      .setInputFiles({ name: 'contoh.json', mimeType: 'application/json', buffer: backup });
    await click('Buat salinan baru', modal);
    await nav.waitFor();
    await tab('Papan');
    assert.equal(await strips.count(), 2);
    assert.match(await p.locator('.hp-count').innerText(), /0 kendala/);
    await tab('DOOD');
    assert.match(await p.locator('.hs-matrix').innerText(), /SARI/);
    assert.deepEqual(issues, []);
    console.log(
      'Impor, koreksi, kebutuhan, bentrok, kalender, DOOD, tiga ekspor, cadangan dan pemulihan lulus',
      width,
    );
  } catch (e) {
    console.error(
      width,
      phase,
      issues,
      ((await modal.isVisible())
        ? await modal.innerText()
        : await p.locator('body').innerText()
      ).slice(-400),
    );
    await shot('flowfail');
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [1366, 390, 320]) await run(b, width);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
