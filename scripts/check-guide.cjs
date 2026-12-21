// Jalankan dengan Playwright dan Chromium, atau CHECK_WEBKIT=1 untuk WebKit.
// node scripts/check-guide.cjs http://localhost:5188
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

async function checkIndexNumbers(index) {
  const broken = await index.locator('small').evaluateAll((labels) =>
    labels
      .filter((label) => {
        const button = label.parentElement;
        return (
          label.offsetHeight > Math.ceil(parseFloat(getComputedStyle(label).lineHeight)) ||
          label.scrollWidth > label.clientWidth + 1 ||
          button.scrollWidth > button.clientWidth + 1
        );
      })
      .map((label) => label.textContent),
  );
  assert.deepEqual(broken, [], 'Nomor panduan harus utuh dan muat di dalam tombol');
}

async function check(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  try {
    await page.goto(process.argv[2] || 'http://localhost:5188');
    await button('Buat proyek').waitFor();
    assert.equal(await button('Mulai panduan').count(), 0);
    assert.equal(await page.getByText('Latihan Kunci Terakhir').count(), 0);
    const cover = await page.locator('.hs-cover').boundingBox();
    const library = await page.locator('.hs-library').boundingBox();
    assert.ok(Math.abs(cover.width - library.width) < 1, 'Daftar proyek mengisi lebar beranda');
    await button('Buka proyek').click();
    await button('Contoh serial').click();
    await page.locator('.hp-nav').waitFor();
    await button('Panduan penjadwalan').click();
    assert.equal(await button('Mulai panduan').count(), 0);
    const index = page.locator('.hf-index button');
    const body = page.locator('.hf-reader-body');
    assert.equal(await index.count(), 18);
    let count = 0;
    for (let i = 0; i < 18; i++) {
      assert.match(await body.innerText(), new RegExp('Bab ' + (i + 1) + ' dari 18', 'i'));
      count += await body.locator('.hf-item').count();
      assert.ok(await body.locator('.hf-check').isVisible());
      if (await index.first().isVisible()) await checkIndexNumbers(index);
      if (i < 17) await button('Bab berikutnya').click();
    }
    assert.equal(count, 120);
    if (width > 800) {
      await index.nth(15).click();
      await checkIndexNumbers(index);
      assert.equal(await index.nth(15).locator('small').textContent(), '16');
    }
    const search = page.getByRole('searchbox', { name: 'Cari fitur di panduan' });
    await search.fill('a');
    await index.getByText('16.1', { exact: true }).waitFor();
    await checkIndexNumbers(index);
    await search.fill('dua papan');
    await index.first().click();
    assert.match(await body.innerText(), /Dua papan/i);
    await button('Ikuti di proyek').click();
    assert.equal(await page.locator('.hp-nav [aria-current]').textContent(), 'Papan');
    const task = page.locator('.hs-task');
    await button('Baca alur kerja').click();
    if (width <= 800) await page.getByLabel('Pilih bab', { exact: true }).selectOption('3');
    else await index.nth(3).click();
    await button('Ikuti di proyek').click();
    for (const [label, n] of [
      ['Breakdown', 6],
      ['Breakdown', 6],
      ['Elemen', 9],
      ['Papan', 7],
      ['Papan', 7],
      ['Papan', 6],
      ['Kalender', 5],
      ['Papan', 8],
      ['Kalender', 6],
      ['Papan', 5],
      ['DOOD', 7],
      ['Laporan', 5],
      ['Laporan', 7],
      ['Laporan', 7],
      ['Papan', 6],
    ]) {
      assert.equal(await page.locator('.hp-nav [aria-current]').textContent(), label);
      for (let i = 0; i < n; i++) {
        assert.ok(await task.locator('strong').innerText());
        await button(
          (await button('Selesai', task).count()) ? 'Selesai' : 'Berikutnya',
          task,
        ).click();
      }
    }
    assert.equal(await task.count(), 0);
    await button('Panduan penjadwalan').click();
    if (width <= 800) await page.getByLabel('Pilih bab', { exact: true }).selectOption('15');
    else await index.nth(15).click();
    await button('Ikuti di Laporan', body).first().click();
    assert.equal(await page.locator('.hp-nav [aria-current]').textContent(), 'Laporan');
    assert.equal(await page.locator('.hs-report-picker').inputValue(), '5');
    if (width > 800) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        button('Excel').click(),
      ]);
      assert.equal(download.suggestedFilename(), 'Hari kerja.xlsx');
    }
    assert.deepEqual(errors, []);
    console.log('Panduan selesai pada ' + width + ' × ' + height);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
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
