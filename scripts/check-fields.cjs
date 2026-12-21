// Test with a disposable project. Use CHECK_WEBKIT=1 to run the same flows in WebKit.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const host = process.argv[2] || 'http://localhost:5188';
async function verify(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 700,
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Jakarta',
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const modal = page.locator('.popup'),
    guide = modal.locator('.hc-guide'),
    nav = page.locator('.hp-nav');
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => button(name, root).click();
  const field = (name) => modal.locator('[name="' + name + '"]');
  const shot = async (name) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: path.join(process.env.HS_QC_DIR, name + width + '.png') });
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
  };
  async function checkField(name, example) {
    const el = field(name);
    await el.focus();
    await guide.getByText(example).first().waitFor();
    assert((await guide.innerText()).includes(await el.getAttribute('aria-description')), name);
    assert(
      await guide.evaluate(
        (n) =>
          n.scrollWidth <= n.clientWidth + 1 && n.getBoundingClientRect().bottom <= innerHeight,
      ),
      name,
    );
  }
  const tab = (n) => click(n, nav);
  let step = 'adegan';
  try {
    await page.goto(host);
    await click('Buat proyek');
    await checkField('title', /Senja di Glodok/);
    await field('title').fill('Senja di Glodok');
    await field('start').fill('2026-10-01');
    await click('Buat proyek', modal);
    await click('Ketik adegan');
    await checkField('no', /12A/);
    await checkField('set', /Kedai Ratih/);
    await shot('scene');
    await click('Tambahkan adegan');
    await guide
      .locator('[aria-live]')
      .getByText(/wajib diisi/)
      .waitFor();
    await modal.locator('[name=set]:focus').waitFor();
    await field('set').fill('Kedai Ratih');
    await checkField('hours', /1 jam 30 menit/);
    await field('hours').fill('0');
    await checkField('minutes', /0 jam 45 menit/);
    await field('minutes').fill('0');
    await click('Tambahkan adegan');
    await guide.getByText(/Nilai minimal 1/).waitFor();
    await field('hours').fill('1');
    await field('minutes').fill('60');
    await click('Tambahkan adegan');
    await guide.getByText(/Nilai maksimal 59/).waitFor();
    await field('hours').fill('24');
    await field('minutes').fill('30');
    await click('Tambahkan adegan');
    await guide.getByText(/Nilai maksimal 0/).waitFor();
    await field('hours').fill('1');
    await field('minutes').fill('30');
    await shot('duration');
    await checkField('pages', /dua halaman/);
    await checkField('part', /4\/8/);
    await field('part').selectOption('4');
    assert.equal(await field('day').inputValue(), '-1');
    await field('day').selectOption('0');
    const properties = field('elementCategory').locator('option', { hasText: 'Properti' });
    assert.equal(await field('elementCategory').inputValue(), await properties.getAttribute('value'));
    await checkField('elementName', /Payung merah/);
    await field('elementCategory').focus();
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await field('elementCategory').press('Tab');
    await checkField('elementName', /Nara, Bima/);
    await field('elementName').fill('Nara, Bima');
    await click('Ringkas petunjuk isian');
    await click('Tampilkan petunjuk isian');
    assert.equal(await field('elementName').inputValue(), 'Nara, Bima');
    await click('Detail produksi');
    await checkField('location', /Ruko Tebet/);
    await field('location').fill('Ruko Tebet');
    await checkField('dayNight', /Siang/);
    await shot('production');
    await click('Tambahkan adegan');
    await click('Tutup petunjuk');
    await tab('Papan');
    step = 'banner';
    if (await button('Banner').isVisible()) await click('Banner');
    else {
      await click('Aksi strip');
      await click('Tambah banner', modal);
    }
    await checkField('name', /Pindah lokasi/);
    await field('name').fill('Pindah lokasi ke pasar');
    await field('duration').fill('30');
    await modal.locator('select').focus();
    await modal.locator('select').selectOption('unit');
    await guide
      .getByText(/merangkum/)
      .first()
      .waitFor();
    assert.equal(await field('duration').count(), 0);
    await modal.locator('select').focus();
    await modal.locator('select').selectOption('schedule');
    assert.equal(await field('duration').inputValue(), '30');
    await checkField('duration', /30 untuk/);
    assert.match(await modal.locator('.hs-banner-preview').innerText(), /\+30 menit/);
    await shot('banner');
    await click('Terapkan ke draf', modal);
    const strip = page.locator('.hp-banner').filter({ hasText: 'Pindah lokasi' });
    await strip.click();
    await field('name').fill('   ');
    await click('Terapkan ke draf', modal);
    await guide.getByText(/spasi/).waitFor();
    await field('name').fill('Unit kedua');
    await modal.locator('select').focus();
    await modal.locator('select').selectOption('unit');
    await click('Terapkan ke draf', modal);
    await page.locator('.hp-banner').filter({ hasText: 'Unit kedua' }).waitFor();
    assert.doesNotMatch(await page.locator('.hp-banner').first().innerText(), /\+30 menit/);
    await click('Urungkan');
    await strip.waitFor();
    step = 'kalender';
    await tab('Kalender');
    const grid = page.locator('.hs-month-grid');
    async function month(year, m) {
      const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
      const offset = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
      const state = await grid.evaluate((n) => ({
        days: Array.from(n.querySelectorAll('button b'), (x) => Number(x.textContent)),
        selected: n.querySelector('button[aria-pressed=true] b')?.textContent,
        index: Array.from(n.children).indexOf(n.querySelector('button')),
        slots: n.children.length,
        invalid: n.querySelectorAll('.hs-month-blank:not(:empty),.outside').length,
      }));
      assert.deepEqual(state, {
        days: Array.from({ length: count }, (_, i) => i + 1),
        selected: '1',
        index: offset,
        slots: Math.ceil((offset + count) / 7) * 7,
        invalid: 0,
      });
      assert.match(await page.locator('.hs-month h2').innerText(), new RegExp(year));
    }
    await month(2026, 10);
    await grid.locator('button').last().click();
    await click('Bulan berikutnya');
    await month(2026, 11);
    await click('Bulan sebelumnya');
    await month(2026, 10);
    if (width > 1000) {
      await grid.locator('button').first().hover();
      await page.waitForTimeout(700);
      assert.equal(await page.locator('.hc-tip').isVisible(), false);
    }
    await shot('month');
    for (let i = 1; i <= 16; i++) {
      await click('Bulan berikutnya');
      await month(2026 + Math.floor((9 + i) / 12), 1 + ((9 + i) % 12));
    }
    await click('Hari aktif');
    await month(2026, 10);
    if (width > 1000) {
      await tab('Papan');
      await page.getByLabel('Susunan panel', { exact: true }).selectOption('Kalender');
      const calendar = page.locator('.hs-calendar.small');
      await calendar.waitFor();
      assert.match(await calendar.locator('.hs-pane-title').innerText(), /Belum terjadwal/);
      assert.equal(await calendar.locator('.hs-month-grid button[aria-pressed="true"]').count(), 0);
      await click('Hari aktif', calendar);
      await month(2026, 10);
      await click('Bulan berikutnya');
      await month(2026, 11);
      await tab('Kalender');
    }
    await click('Agenda');
    await checkField('start', /12 Januari/);
    await checkField('note', /perawatan/);
    await close();
    assert.deepEqual(errors, []);
    console.log(width, 'petunjuk, koreksi, banner, kalender Oktober 2026–Februari 2028 lulus');
  } catch (e) {
    console.error(step, width, errors, (await modal.allInnerTexts()).join(' ').slice(0, 280));
    await shot('fail-fields');
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const b = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const [w, h] of [
      [1366, 800],
      [390, 844],
      [320, 640],
    ])
      await verify(b, w, h);
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
