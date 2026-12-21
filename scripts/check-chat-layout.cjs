// Use only the bundled serial project in a fresh local browser context.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.argv[2] || 'http://localhost:5175';
assert.equal(new URL(origin).hostname, 'localhost');

(async () => {
  const browser = await chromium.launch(process.env.CHECK_CHROME ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 696 },
      reducedMotion: 'reduce',
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const trigger = button('Tanya HongFilms');
    const dialog = page.locator('.hai-panel');
    await page.goto(origin);
    await button('Buka proyek').click();
    await button('Contoh serial').click();
    await trigger.hover();
    assert.ok(await trigger.evaluate((el) => el.getBoundingClientRect().right === innerWidth));
    assert.notEqual(await trigger.evaluate((el) => getComputedStyle(el).color), 'rgb(255, 255, 255)');
    await page.evaluate(() => {
      window.transitions = [];
      document.addEventListener('transitionstart', (e) => {
        if (e.target.matches('.hai-panel') && e.propertyName === 'opacity')
          window.transitions.push(e.target.hasAttribute('data-shown'));
      });
    });
    await trigger.click();
    await dialog.waitFor();
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.hai-panel')).opacity === '1',
    );
    await button('Tutup panel').click();
    await dialog.waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => window.transitions), [true, false]);
    await trigger.click();
    await dialog.waitFor();
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.hai-panel')).opacity === '1',
    );
    for (const width of [1440, 1366, 1280, 1150, 1100, 1536]) {
      await page.setViewportSize({ width, height: 696 });
      await page.waitForTimeout(350);
      assert.equal(await trigger.isVisible(), false);
      for (const screen of ['Breakdown', 'Elemen', 'Papan', 'Kalender', 'DOOD', 'Laporan']) {
        await page.locator('[data-tab="' + screen + '"]').click();
        const label = width + ' ' + screen;
        const clipped = await page.locator('.hp-app').evaluate((app) => {
          const selectors =
            '.hp-top,.hp-space,.hp-status,.hp-breakdown,.hs-elements,.hp-toolbar,.hp-board-head>.hs-line,.hp-split,.hs-calendar,.hs-reports';
          return [...app.querySelectorAll(selectors)]
            .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className);
        });
        assert.deepEqual(clipped, [], label);
        if (screen === 'Breakdown') {
          const side = page.locator('.hp-breakdown > .hs-side');
          const right = await dialog.boundingBox();
          const rect = await side.boundingBox();
          if (width >= 1150) assert.ok(rect && rect.x + rect.width < right.x, label);
        }
      }
      console.log(width, 'enam tab muat');
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
