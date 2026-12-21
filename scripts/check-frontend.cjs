// Jalankan dengan Playwright dan Chromium atau CHECK_WEBKIT=1. Seluruh perubahan memakai profil uji sementara.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://localhost:5188';
const sizes = [
  [1366, 800],
  [1150, 720],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 640],
  [844, 390],
];

async function check(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 1025,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  const dialog = page.getByRole('dialog');
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const tap = (name, scope) => button(name, scope).click();
  const field = (name) => dialog.locator('[name="' + name + '"]');
  async function verifyFrame(action) {
    const target = button(action, dialog);
    await target.waitFor();
    const details = await target.evaluate((btn) => {
      const box = btn.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const inside =
        box.top >= 0 && box.bottom <= innerHeight && box.right <= innerWidth && box.left >= 0;
      const clipped = Array.from(
        document.querySelectorAll(
          '.popup,.hs-form-body,.hs-form-actions,.hs-scene-line,.hs-scene-numbers,.hs-field-grid,.hs-steps,.hs-source-actions,.hs-home',
        ),
      )
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className);
      return { inside, clickable: btn.contains(hit), clipped };
    });
    assert.deepEqual(
      details,
      { inside: true, clickable: true, clipped: [] },
      action + ' harus terjangkau',
    );
  }
  try {
    await page.goto(host);
    await tap('Buat proyek');
    await verifyFrame('Buat proyek');
    await field('title').fill('Senja di Glodok');
    await tap('Buat proyek', dialog);
    await button('Ketik adegan').waitFor();
    assert.doesNotMatch(await page.locator('main').innerText(), /Kunci Terakhir/);
    await tap('Ketik adegan');
    await verifyFrame('Tambahkan adegan');
    assert.equal(await field('hours').inputValue(), '1');
    assert.equal(await field('minutes').inputValue(), '0');
    await field('set').fill('Kedai Ratih');
    await field('minutes').fill('25');
    await field('part').selectOption('3');
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await field('elementName').fill('Nara, Bima');
    const details = button('Detail produksi', dialog);
    await details.focus();
    await page.keyboard.press('Space');
    assert.equal(await details.getAttribute('aria-expanded'), 'true');
    await field('location').fill('Glodok');
    await field('dayNight').fill('Sore');
    await verifyFrame('Tambahkan adegan');
    await details.click();
    assert.equal(await details.getAttribute('aria-expanded'), 'false');
    assert.equal(await field('location').isVisible(), false);
    await tap('Batal', dialog);
    await tap('Lanjutkan mengedit');
    assert.equal(await field('hours').inputValue(), '1');
    assert.equal(await field('minutes').inputValue(), '25');
    await tap('Tambahkan adegan', dialog);
    await page.locator('.hp-app').waitFor();
    await tap('Tutup petunjuk');
    await tap('Breakdown', page.locator('.hp-nav'));
    await tap('Edit');
    await verifyFrame('Terapkan');
    assert.equal(await field('part').inputValue(), '3');
    assert.equal(await field('hours').inputValue(), '1');
    assert.equal(await field('minutes').inputValue(), '25');
    await tap('Detail produksi');
    assert.equal(await field('location').inputValue(), 'Glodok');
    await field('location').clear();
    await tap('Terapkan', dialog);
    await tap('Edit');
    await tap('Detail produksi');
    assert.equal(await field('location').inputValue(), '');
    assert.equal(await field('dayNight').inputValue(), 'Sore');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await tap('Papan', page.locator('.hp-nav'));
    await tap('Adegan', page.locator('.hp-toolbar'));
    await field('no').fill('1');
    await field('set').fill('Pasar');
    await tap('Tambahkan adegan');
    await dialog.getByRole('alert').waitFor();
    await verifyFrame('Tambahkan adegan');
    await field('no').fill('2');
    await tap('Tambahkan adegan');
    await dialog.waitFor({ state: 'detached' });
    assert.equal(await page.locator('.hp-strip').count(), 2);
    assert.deepEqual(errors, []);
    console.log('Formulir lulus', width, height);
  } catch (error) {
    console.error(width, height, error.message.slice(0, 600), error.stack?.split('\n').at(-1));
    if (process.env.QC_DIR)
      await page.screenshot({ path: process.env.QC_DIR + '/form-' + width + '.png' });
    process.exitCode = 1;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const [w, h] of sizes) await check(browser, w, h);
  } finally {
    await browser.close();
  }
})();
