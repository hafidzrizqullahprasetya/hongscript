// Playwright, dengan profil baru per pengujian. Dapat dijalankan pada berkas mandiri.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PDFDocument } = require('node:module').createRequire(
  require.resolve('../desktop/package.json'),
)('pdf-lib');
const host = process.argv[2] || 'http://localhost:5188';
async function check(browser, width, examples) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 640 : 900 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  const external = [];
  page.setDefaultTimeout(5500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && host.startsWith('file:')) external.push(r.url());
  });
  const save = process.env.HS_QC_DIR;
  const modal = page.getByRole('dialog'),
    button = (name, scope = page) => scope.getByRole('button', { name, exact: true }),
    tap = (name, scope) => button(name, scope).click();
  const nav = (n) => tap(n, page.locator('.hp-nav'));
  const input = (n) => modal.locator('[name="' + n + '"]');
  const snap = async (key) => {
    if (save) await page.screenshot({ path: save + '/' + key + width + '.png' });
    const over = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '.hs-home,.popup,.hs-chat,.hf-reader,.hf-item,.hf-reader-body,.hp-top,.hs-task,.hs-pdf-actions,.hs-side,.hs-report-help,.hs-home-bar',
        ),
      )
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    );
    assert.deepEqual(over, [], key + ' ' + width + ' overflow ' + over);
  };
  async function ask(text) {
    await tap('Tanya HongFilms');
    await snap('chat');
    const q = modal.getByLabel('Perintah untuk asisten');
    await q.fill(text);
    await q.press('Enter');
    await modal.locator('.hai-latest .hs-chat-thread').waitFor();
    await snap('answer');
  }
  const close = async () => {
    await tap((await modal.getAttribute('id')) === 'tanya-hongfilms' ? 'Tutup panel' : 'Tutup', modal);
    await modal.waitFor({ state: 'detached' });
  };
  async function pdf(key) {
    await tap('Cetak / PDF');
    await button('Unduh PDF', modal).waitFor();
    const [file] = await Promise.all([page.waitForEvent('download'), tap('Unduh PDF', modal)]);
    assert.match(file.suggestedFilename(), /\.pdf$/);
    const bytes = fs.readFileSync(await file.path());
    assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
    assert.ok((await PDFDocument.load(bytes)).getPageCount() > 0);
    if (save) fs.writeFileSync(save + '/' + key + '.pdf', bytes);
    await modal.getByText(/PDF siap/).waitFor();
    if (key === 'jadwal') await snap('receipt');
    await close();
  }
  try {
    await page.goto(host);
    if (host.startsWith('file:')) await page.context().setOffline(true);
    if (examples) {
      await tap('Buka proyek');
      await tap('Contoh serial');
      await nav('Laporan');
      const reports = page.locator('.hs-reports .hs-list button');
      assert.equal(await reports.count(), 12);
      for (let i = 0; i < 12; i++) {
        await reports.nth(i).click();
        await pdf('report-' + i);
      }
      console.log('12 jenis PDF berhasil diunduh dan dibaca');
    } else {
      await button('Buat proyek').waitFor();
      await snap('home');
      await tap('Alur kerja lengkap');
      await snap('journey');
      await close();
      await ask('Kenapa ada fitur banner?');
      await tap('Baca bab 8', modal);
      assert.match(await modal.locator('.hf-item[data-current]').innerText(), /Banner/);
      await close();
      await ask('Buat proyek Senja di Glodok');
      await tap('Buat proyek', modal);
      assert.equal(await input('title').inputValue(), 'Senja di Glodok');
      await tap('Buat proyek', modal);
      await button('Ketik adegan').waitFor();
      await snap('blank');
      await ask('Tambah adegan 1 di Kedai Ratih, pagi, 45 menit, pemain Nara dan Bima');
      await tap('Periksa isian', modal);
      for (const [field, value] of Object.entries({
        no: '1',
        set: 'Kedai Ratih',
        players: 'Nara, Bima',
        dayNight: 'Pagi',
        hours: '0',
        minutes: '45',
      }))
        assert.equal(await input(field).inputValue(), value);
      await snap('filled');
      await tap('Tambahkan adegan', modal);
      await page.locator('.hs-task').waitFor();
      await snap('board');
      await ask('Siapa pemain adegan 1?');
      assert.match(await modal.innerText(), /Nara.*Bima|Bima.*Nara/);
      await close();
      await ask('ubah durasi adegan 1 menjadi 90 menit');
      await tap('Terapkan ke draf', modal);
      await tap('Urungkan');
      await ask('ubah durasi adegan 1 menjadi 65 menit');
      assert.match(await modal.innerText(), /45 menit → 1 jam 5 menit/);
      await tap('Buang usulan dan mulai lagi', modal);
      await close();
      await nav('Laporan');
      assert.equal(await button('Cetak / PDF').isDisabled(), true);
      await snap('empty');
      await tap('Jadwalkan adegan');
      await input('start').waitFor();
      await close();
      await ask('jadwalkan semua mulai 12 Januari 2027, 8 jam per hari');
      await button('Terapkan ke draf', modal).waitFor();
      await snap('review');
      await tap('Buang usulan dan mulai lagi', modal);
      await close();
      await nav('Laporan');
      assert.equal(await button('Cetak / PDF').isDisabled(), true);
      await tap('Jadwalkan adegan');
      await input('start').fill('2027-01-12');
      await tap('Tinjau jadwal', modal);
      await tap('Terapkan ke draf', modal);
      await nav('DOOD');
      await page.locator('.hs-matrix').waitFor();
      assert.match(await page.locator('.hs-matrix').innerText(), /Nara/);
      await page.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor({ state: 'attached' });
      await ask('unduh PDF hari kerja');
      await tap('Buka Laporan', modal);
      await page.locator('.hs-preview').waitFor();
      assert.match(await page.locator('.hs-preview').innerText(), /Hari kerja/i);
      await pdf('kerja');
      await ask('unduh PDF jadwal ringkas');
      await tap('Buka Laporan', modal);
      await snap('reports');
      assert.match(await page.locator('.hs-preview').innerText(), /Kedai Ratih/);
      await pdf('jadwal');
      console.log('Proyek, asisten, urungkan, pratinjau, jadwal, DOOD dan PDF lulus', width);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  } catch (e) {
    if (save) await page.screenshot({ path: save + '/fail' + width + '.png' });
    console.error(errors, (await modal.count()) ? (await modal.innerText()).slice(0, 400) : '');
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [1440, 390, 320]) await check(browser, width, false);
    await check(browser, 1280, true);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
