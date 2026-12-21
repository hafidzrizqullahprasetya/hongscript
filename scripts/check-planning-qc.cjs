// Jalankan pada profil sementara agar data proyek pengguna tidak berubah.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { PDFDocument } = createRequire(require.resolve('../desktop/package.json'))('pdf-lib');

function checkWorkbook(bytes) {
  const files = new Map();
  let offset = 0;
  while (offset + 30 <= bytes.length && bytes.readUInt32LE(offset) === 0x04034b50) {
    const method = bytes.readUInt16LE(offset + 8);
    const size = bytes.readUInt32LE(offset + 18);
    const nameLength = bytes.readUInt16LE(offset + 26);
    const extraLength = bytes.readUInt16LE(offset + 28);
    const start = offset + 30 + nameLength + extraLength;
    const name = bytes.toString('utf8', offset + 30, offset + 30 + nameLength);
    assert.equal(method, 0);
    files.set(name, bytes.toString('utf8', start, start + size));
    offset = start + size;
  }
  assert.match(files.get('xl/workbook.xml') || '', /<workbook/);
  assert.match(files.get('xl/worksheets/sheet1.xml') || '', /<sheetData><row>/);
  assert.match(files.get('[Content_Types].xml') || '', /worksheet/);
}

async function run() {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const dialog = page.getByRole('dialog');
  const click = (label, root = page) => root.getByRole('button', { name: label, exact: true }).click();
  const nav = (label) => click(label, page.locator('.hp-nav'));
  const report = async (i) => {
    const picker = page.getByLabel('Jenis laporan');
    if (await picker.isVisible()) await picker.selectOption(String(i));
    else await page.locator('.hs-reports .hs-list button').nth(i).click();
  };
  const saved = () => page.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor();
  const choose = async (control, value, label) => {
    const fallback = await page.evaluate(
      () => !CSS.supports('appearance', 'base-select') && 'showPopover' in HTMLElement.prototype,
    );
    if (fallback) {
      await control.focus();
      await control.press('ArrowDown');
      await page.locator('.hs-options').getByRole('option', { name: label, exact: true }).click();
      assert.equal(await control.inputValue(), value);
    } else await control.selectOption(value);
  };
  const download = async (action, ext) => {
    const [file] = await Promise.all([page.waitForEvent('download'), action()]);
    assert.ok(file.suggestedFilename().toLowerCase().endsWith('.' + ext));
    const bytes = fs.readFileSync(await file.path());
    assert.ok(bytes.length > 10);
    if (ext === 'pdf') {
      const pdf = await PDFDocument.load(bytes);
      assert.ok(pdf.getPageCount() > 0);
    }
    if (ext === 'xlsx') checkWorkbook(bytes);
    return bytes;
  };
  try {
    await page.goto(process.argv[2] || 'http://127.0.0.1:5199');
    await click('Buka proyek');
    await click('Contoh serial', dialog);
    await click('Tanya HongFilms');
    const assistant = page.locator('.hai-panel');
    await click('Fungsi tombol', assistant);
    await page.locator('.hc-sheet').waitFor();
    // Escape can arrive before the help dialog receives focus.
    await assistant.locator('[data-help-launch]').dispatchEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    await page.locator('.hc-sheet').waitFor({ state: 'detached' });
    assert.ok(await assistant.isVisible());
    await click('Tutup panel', assistant);
    await nav('DOOD');
    await choose(page.getByLabel('Urutan DOOD'), 'work', 'Terbanyak bekerja');
    await click('Kode & urutan');
    await dialog.locator('[name=sort1]').selectOption('first');
    await dialog.locator('[name=sort2]').selectOption('name');
    await dialog.locator('[name=W]').fill('KER');
    await click('Simpan pengaturan', dialog);
    await saved();
    await nav('Papan');
    await nav('DOOD');
    assert.equal(await page.getByLabel('Urutan DOOD').inputValue(), 'work');
    await click('Kode & urutan');
    assert.equal(await dialog.locator('[name=sort1]').inputValue(), 'first');
    assert.equal(await dialog.locator('[name=sort2]').inputValue(), 'name');
    assert.equal(await dialog.locator('[name=W]').inputValue(), 'KER');
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('.hs-file').first().click();
    await saved();
    await nav('DOOD');
    assert.equal(await page.getByLabel('Urutan DOOD').inputValue(), 'work');
    await click('Kode & urutan');
    assert.equal(await dialog.locator('[name=sort1]').inputValue(), 'first');
    await page.keyboard.press('Escape');

    await nav('Kalender');
    await click('Agenda');
    await dialog.locator('select').first().selectOption('flag');
    await dialog.locator('[name=start]').fill('2027-01-02');
    await dialog.locator('[name=end]').fill('2027-01-04');
    await dialog.getByRole('checkbox', { name: 'ELLA', exact: true }).check();
    await dialog.locator('[name=note]').fill('Izin untuk QC');
    await click('Simpan agenda', dialog);
    await saved();
    const filter = page.getByLabel('Filter kalender');
    const side = page.locator('.hs-calendar .hs-side');
    await side.getByText('Izin untuk QC').waitFor();
    await filter.selectOption('shoot');
    assert.equal(await side.getByText('Izin untuk QC').count(), 0);
    await filter.selectOption('extra');
    assert.equal(await side.getByText('Izin untuk QC').count(), 0);
    await choose(filter, 'alert', 'Kendala');
    await side.getByText('Izin untuk QC').waitFor();
    const person = page.getByLabel('Filter elemen kalender');
    const tessi = await person.locator('option').filter({ hasText: /^TESSI$/ }).getAttribute('value');
    await choose(person, tessi, 'TESSI');
    assert.equal(await side.getByText('Izin untuk QC').count(), 0);
    await person.selectOption({ label: 'ELLA' });
    await side.getByText('Izin untuk QC').waitFor();
    await person.selectOption('');
    await click('Agenda');
    await dialog.locator('select').first().selectOption('unavailable');
    await dialog.locator('[name=start]').fill('2027-01-06');
    await click('Simpan agenda', dialog);
    await dialog.getByRole('alert').filter({ hasText: 'ketidaktersediaan' }).waitFor();
    await dialog.getByRole('checkbox', { name: 'ELLA', exact: true }).check();
    await click('Simpan agenda', dialog);
    await saved();
    await nav('DOOD');
    const row = page.locator('.hs-matrix tbody tr').filter({ hasText: 'ELLA' });
    assert.ok(await row.getByText('X', { exact: true }).count() >= 3);
    await nav('Laporan');
    await report(11);
    assert.match(await page.locator('.hs-reports .hs-side').innerText(), /2027-01-02/);
    await page.getByLabel('Sampai').fill('2027-01-03');
    await page.getByLabel('Mulai').fill('2027-01-04');
    await page.getByRole('alert').filter({ hasText: 'Periksa rentang tanggal' }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'CSV', exact: true }).isDisabled());
    await click('Reset tanggal');
    await page.getByLabel('Hanya yang bentrok').check();
    await page.getByLabel('Hanya yang bentrok').uncheck();
    if (process.env.CHECK_EXPORTS) {
      for (let i = 0; i < 12; i++) {
        await report(i);
        await download(() => click('Unduh PDF'), 'pdf');
        assert.equal(await dialog.count(), 0);
        const status = page.locator('.hs-report-help [role="status"]');
        assert.match(await status.innerText(), /PDF siap/);
        await download(() => click('CSV'), 'csv');
        assert.equal(await status.innerText(), 'Unduhan disiapkan.');
        await download(() => click('Excel'), 'xlsx');
        assert.equal(await status.innerText(), 'Unduhan Excel disiapkan.');
        console.log('Laporan', i + 1, 'CSV, Excel dan PDF lulus');
        // Buka kembali proyek agar batas unduhan beruntun browser tidak mengganggu uji.
        if ((i + 1) % 2 === 0 && i < 11) {
          await saved();
          await page.reload();
          await page.locator('.hs-file').first().click();
          await saved();
          await nav('Laporan');
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), 'Urutan DOOD, autosave, kalender, ketersediaan dan laporan lulus');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'hongscript-planning-fail.png'), fullPage: true });
    console.error('Dialog', await dialog.allTextContents(), 'Kesalahan', errors);
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => { console.error(e); process.exitCode = 1; });
