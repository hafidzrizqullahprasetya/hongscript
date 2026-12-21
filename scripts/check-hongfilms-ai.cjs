// Playwright with a disposable browser. Optional capture goes only to HS_QC_DIR.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const host = process.argv[2] || 'http://127.0.0.1:5197/ai';
const save = process.env.HS_QC_DIR;
async function check(browser, width, creative) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 640 : 820 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const m = page.getByRole('dialog');
  const b = (name, root = page) => root.getByRole('button', { name, exact: true });
  const field = m.getByLabel('Perintah untuk asisten');
  const snap = async (name) => {
    if (save) await page.screenshot({ path: save + '/agent-' + name + '-' + width + '.png' });
    assert.equal(await m.evaluate((e) => e.scrollWidth - e.clientWidth < 3), true);
    assert.doesNotMatch(await m.innerText(), /deepseek|qwen|llama/i);
  };
  try {
    await page.goto(host);
    await b('Tanya HongFilms').click();
    if (creative && (await m.getByRole('checkbox').count())) await m.getByRole('checkbox').check();
    await snap('start');
    await b(creative ? 'Tulis cerita dan susun jadwal' : 'Susun dua adegan sampai PDF', m).click();
    await field.fill((await field.inputValue()).replace('siapkan PDF', 'unduh PDF'));
    const waitDownload = page.waitForEvent('download', { timeout: 100000 });
    await b('Kirim perintah', m).click();
    const first = await Promise.race([
      waitDownload,
      m
        .getByRole('alert')
        .waitFor({ timeout: 98000 })
        .then(async () => {
          throw Error(await m.getByRole('alert').innerText());
        }),
    ]);
    assert.equal(
      fs
        .readFileSync(await first.path())
        .subarray(0, 5)
        .toString(),
      '%PDF-',
    );
    await b('Simpan dan buka proyek', m).waitFor();
    const text = await m.innerText();
    assert.match(text, /Hari 1.*2027-01-12/);
    if (!creative) assert.match(text, /08.30/);
    await snap('draft');
    await field.fill('Kirim laporan ke kru');
    await field.press('Enter');
    await m.getByText(/Saya tidak menjalankan permintaan ini/).waitFor();
    await b('Simpan dan buka proyek', m).waitFor();
    assert.match(await m.innerText(), /Hari 1.*2027-01-12/);
    await field.fill('Siapkan PDF, Excel dan CSV hari kerja');
    await field.press('Enter');
    for (const ext of ['pdf', 'xlsx', 'csv']) {
      await b('HongScript - Hari kerja.' + ext, m).waitFor();
    }
    await field.fill('Ubah durasi adegan 1 menjadi 80 menit');
    await field.press('Enter');
    await m
      .getByText(/→ 1 jam 20 menit/)
      .first()
      .waitFor();
    await b('Simpan dan buka proyek', m).click();
    await page.locator('.hp-nav').waitFor();
    await b('Tanya HongFilms').click();
    await field.fill('Ubah durasi adegan 1 menjadi 90 menit lalu cek bentrok dan siapkan Excel');
    await field.press('Enter');
    await b('Terapkan ke draf', m).waitFor();
    await snap('edit');
    await b('Tutup panel', m).click();
    await b('Tanya HongFilms').click();
    await field.fill('Ubah durasi adegan 1 menjadi 90 menit lalu cek bentrok dan siapkan CSV');
    await field.press('Enter');
    await b('Terapkan ke draf', m).waitFor();
    assert.match(await m.innerText(), /1 jam 20 menit → 1 jam 30 menit/);
    await b('Terapkan ke draf', m).click();
    await b('Urungkan').click();
    await b('Tanya HongFilms').click();
    await field.fill('berapa durasi adegan 1?');
    await field.press('Enter');
    await m.locator('.hs-chat-thread').waitFor();
    assert.match(await m.innerText(), /1 jam 20 menit/);
    assert.deepEqual(errors, []);
    console.log(
      'Draf, PDF, revisi, batal dan urungkan lulus',
      width,
      creative ? 'dengan ide cerita' : 'dengan rincian',
    );
  } catch (e) {
    console.error((await m.count()) ? (await m.innerText()).slice(-600) : errors);
    if (save) await page.screenshot({ path: save + '/fail-agent' + width + '.png' });
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [1280, 390, 320])
      await check(browser, width, process.env.HS_INFER === '1' && width === 1280);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
