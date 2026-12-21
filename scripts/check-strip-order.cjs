// Periksa urutan syuting dan pratinjau tanpa mengubah proyek di profil utama.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://127.0.0.1:5199';

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const board = page.locator('.hp-strips');
  const strip = (no) => board.locator('.hp-strip button[aria-pressed]').filter({ hasText: new RegExp('^' + no + '$') });
  const modal = page.locator('.popup');
  try {
    await page.goto(host);
    await button('Buka proyek').click();
    await button('Contoh serial').click();
    await page.getByLabel('Susunan panel', { exact: true }).selectOption('Rincian');
    const rows = await board.locator(':scope > .hp-break, :scope > .hp-strip').evaluateAll((els) =>
      els.map((el) => el.classList.contains('hp-break')
        ? { day: Number(el.querySelector('button').textContent.match(/Hari\s+(\d+)/)[1]) }
        : { no: el.querySelector('button[aria-pressed]').textContent.trim() }));
    let day = 0;
    for (const row of rows) {
      if (row.day) { day = row.day; continue; }
      await strip(row.no).click();
      const label = (await page.locator('.hp-detail-day').innerText()).trim();
      if (/^Hari /.test(label)) assert.equal(label, 'Hari ' + day, row.no);
      if (row.no === '2') {
        assert.equal(label, 'Hari ' + day);
        const position = await page.locator('.hp-detail-bar small').last().innerText();
        assert.match(position, /^Strip \d+ \/ \d+$/);
        const start = rows.slice(0, rows.indexOf(row)).findLastIndex((r) => r.day);
        const end = rows.findIndex((r, i) => i > start && r.day);
        const group = rows.slice(start + 1, end < 0 ? rows.length : end).filter((r) => r.no);
        assert.equal(position, `Strip ${group.findIndex((r) => r.no === '2') + 1} / ${group.length}`);
        const previous = rows.slice(0, rows.indexOf(row)).filter((r) => r.no).at(-1);
        await button('Adegan sebelumnya').click();
        assert.equal(await strip(previous.no).getAttribute('aria-pressed'), 'true');
        await button('Adegan berikutnya').click();
        assert.equal(await strip('2').getAttribute('aria-pressed'), 'true');
      }
    }
    await strip('29A').click();
    await button('Urutkan').click();
    const range = modal.locator('select[name="range"]');
    assert.equal(await range.inputValue(), 'day:3');
    const directions = modal.getByLabel('Urutan 1', { exact: true }).locator('option');
    assert.deepEqual(await directions.allTextContents(), ['A–Z', 'Z–A']);
    await modal.getByLabel('Aturan 1', { exact: true }).selectOption('minutes');
    assert.deepEqual(await directions.allTextContents(), ['Tersingkat', 'Terlama']);
    await range.selectOption('regroup');
    await modal.getByText(/Batas hari dan banner unit akan dihapus/).waitFor();
    await range.selectOption('day:3');
    await button('Nomor adegan', modal).click();
    assert.deepEqual(await directions.allTextContents(), ['Kecil ke besar', 'Besar ke kecil']);
    const preview = modal.getByRole('region', { name: 'Pratinjau urutan strip' });
    const list = preview.locator('li b');
    const ascending = await list.allTextContents();
    assert.ok(ascending.length > 1);
    await modal.getByLabel('Urutan 1', { exact: true }).selectOption('1');
    const descending = await list.allTextContents();
    assert.deepEqual(descending, [...ascending].reverse());
    await range.selectOption('all');
    assert.ok((await list.count()) > descending.length);
    const expected = await list.allTextContents();
    await page.setViewportSize({ width: 390, height: 844 });
    const fits = await modal.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll('.hs-sort-rule select')).every((field) => {
        const r = field.getBoundingClientRect();
        return r.left >= box.left && r.right <= box.right;
      });
    });
    assert.ok(fits, 'Aturan urutan harus muat di layar ponsel');
    await page.setViewportSize({ width: 1366, height: 900 });
    await button('Tinjau jadwal', modal).click();
    await button('Terapkan ke draf', modal).click();
    await modal.waitFor({ state: 'detached' });
    const actual = await board.locator(':scope > .hp-strip').evaluateAll((els) =>
      els.map((el) => el.querySelector('button[aria-pressed]').textContent.trim()));
    const scheduled = expected.map((text) => text.match(/^Adegan (.*?) · /)[1]);
    assert.deepEqual(actual.filter((no) => scheduled.includes(no)), scheduled);
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), 'Urutan strip dan pratinjau lulus');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try { await check(browser); } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
