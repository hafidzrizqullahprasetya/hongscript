// Jalankan dengan Playwright dan Chromium di lingkungan pengujian.
// node scripts/check-guide.cjs http://localhost:5188
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const tab = (name) => button(name, page.locator('.hp-nav')).click();
  const steps = [
    'scene-12',
    'warnings',
    'conflict',
    'date-2027-01-13',
    'Papan',
    'scene-12',
    'move',
    'before',
    'apply',
    'Breakdown',
    'quantity',
    'daily',
    'save-qty',
    'Elemen',
    'DOOD',
    'Laporan',
    'working',
    'excel',
    'save',
  ];
  try {
    await page.goto(process.argv[2] || 'http://localhost:5188');
    await button('Mulai panduan').click();
    for (const [index, id] of steps.entries()) {
      const target = page.locator('[data-lit][data-learn="' + id + '"]');
      await target.waitFor();
      assert.match(
        await page.locator('.hs-instructions').innerText(),
        new RegExp('Langkah ' + (index + 1) + ' dari ' + steps.length, 'i'),
      );
      if (id === 'before') {
        await target.selectOption({ label: '19 · Kedai Ratih' });
      } else if (id === 'working' && (await target.evaluate((el) => el.tagName === 'SELECT'))) {
        await target.selectOption('5');
      } else if (id === 'excel') {
        if (width < 600) {
          await button('Lewati').click();
        } else {
          const [download] = await Promise.all([page.waitForEvent('download'), target.click()]);
          assert.equal(download.suggestedFilename(), 'Hari kerja.xlsx');
        }
      } else {
        await target.click();
      }
    }
    await button('Selesai').click();
    await tab('Papan');
    assert.match(await page.locator('.hp-count').innerText(), /0 kendala/);
    await tab('DOOD');
    const bima = page.locator('.hs-matrix tbody tr').filter({ hasText: 'Bima' });
    assert.equal(await bima.locator('td').nth(1).innerText(), '1');
    await button('Panduan penjadwalan').click();
    const tips = page.locator('.hp-lessons button');
    assert.equal(await tips.count(), 7);
    await tips.first().click();
    for (const label of ['Papan', 'Breakdown', 'Elemen', 'Kalender', 'Papan', 'DOOD', 'Laporan']) {
      assert.equal(await page.locator('.hp-nav [aria-current]').textContent(), label);
      await button(
        label === 'Laporan' ? 'Selesai' : 'Berikutnya',
        page.locator('.hs-task'),
      ).click();
    }
    assert.deepEqual(errors, []);
    console.log('Panduan selesai pada ' + width + ' × ' + height);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [320, 640],
    ])
      await check(browser, width, height);
  } finally {
    await browser.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
