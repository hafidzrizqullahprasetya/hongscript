// Profil browser sementara. Semua perubahan dan simulasi kegagalan memakai contoh serial.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function test() {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch(process.env.CHECK_CHROME ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 860 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(6500);
    const modal = page.locator('.popup').last();
    const lane = page.locator('.hs-current-lane');
    const click = (name, root = page) => root.getByRole('button', { name, exact: true }).click();
    const saved = () => page.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor();
    const reopen = async (expected) => {
      await page.reload();
      await page.locator('.hs-file').first().click();
      await saved();
      assert.equal(await lane.locator('b').textContent(), expected);
      assert.equal(await page.locator('.popup').count(), 0);
    };
    const switchUnit = async () => {
      await lane.click();
      await click('Buka', modal);
    };
    await page.goto(process.argv[2] || 'http://localhost:5188');
    await click('Buka proyek');
    await click('Contoh serial');
    await click('Papan', page.locator('.hp-nav'));
    assert.equal(await page.locator('.hp-top').getByRole('button', { name: 'Simpan', exact: true }).count(), 0);
    const layout = page.getByLabel('Susunan panel', { exact: true });
    const old = await layout.inputValue();
    const custom = await layout.evaluate((el) => getComputedStyle(el).appearance === 'base-select');
    await layout.click();
    if (custom) await page.locator('select:open').waitFor();
    else await page.locator('.hs-options').waitFor();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    assert.notEqual(await layout.inputValue(), old);
    await layout.selectOption(old);
    await click('Aksi strip');
    await click('Subpapan', modal);
    await modal.locator('[name=title]').fill('Unit B');
    await click('Buat subpapan', modal);
    await saved();
    // Switching back adds crewState to the new lane, alongside laneId and title.
    await switchUnit();
    await switchUnit();
    await saved();
    await reopen('Unit utama');
    await click('Papan', page.locator('.hp-nav'));
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 740 });
      const status = page.locator('.hs-mobile-storage');
      await status.waitFor();
      assert.equal(await status.evaluate((el) => el.getClientRects().length), 1);
      assert.ok(await status.evaluate((el) => el.getBoundingClientRect().right <=
        document.querySelector('.hp-status .hp-mobile').getBoundingClientRect().left));
    }
    await page.setViewportSize({ width: 1440, height: 860 });

    await page.evaluate(() => {
      const original = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        if (args[1] === 'readwrite') {
          IDBDatabase.prototype.transaction = original;
          throw new DOMException('Kuota penuh', 'QuotaExceededError');
        }
        return original.apply(this, args);
      };
    });
    await switchUnit();
    const warning = page.locator('.hs-save-warning');
    await warning.waitFor();
    assert.equal(await lane.locator('b').textContent(), 'Unit B');
    await click('Unduh salinan', warning);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      click('Unduh cadangan JSON', modal),
    ]);
    const doc = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
    const segments = Object.values(doc.contents.stripboard).flatMap((board) => board.segments);
    const second = segments.find((segment) => segment.title === 'Unit B');
    assert.ok(second.laneId);
    assert.equal(doc.contents.production.activeLane, second.laneId);
    assert.ok(segments.some((segment) => segment.crewState));
    await click('Coba lagi', warning);
    await saved();
    await click('Urungkan');
    assert.equal(await lane.locator('b').textContent(), 'Unit utama');
    await click('Ulangi');
    await saved();
    await reopen('Unit B');
    // A legacy draft deferred via Nanti must survive the next committed write.
    await page.evaluate(() => new Promise((resolve, reject) => {
      const req = indexedDB.open('hongscript-local', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('documents', 'readwrite');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
        const store = tx.objectStore('documents');
        const key = localStorage.getItem('hongscript.last-web');
        const old = store.get(key);
        old.onsuccess = () => store.put(old.result, 'draft:' + key);
      };
    }));
    await page.reload();
    await page.locator('.hs-file').first().click();
    await click('Nanti', modal);
    await switchUnit();
    await saved();
    await page.reload();
    await page.locator('.hs-file').first().click();
    await click('Pulihkan draf', modal);
    await modal.waitFor({ state: 'detached' });
    await saved();
    assert.equal(await lane.locator('b').textContent(), 'Unit B');
    console.log(browser.browserType().name(), 'Subpapan, simpan otomatis, cadangan, coba lagi, undo, redo dan pemulihan lulus');
  } finally {
    await browser.close();
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
