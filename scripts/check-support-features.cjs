// QC pintasan rincian adegan yang disederhanakan. Gunakan browser baru agar proyek pengguna aman.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function checkFirstScene(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 760 : 900 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(8000);
  const popup = page.locator('.popup').last();
  const click = (label, root = page) => root.getByRole('button', { name: label, exact: true }).click();
  try {
    await page.goto(process.argv[2] || 'http://127.0.0.1:5199/');
    await click('Buat proyek');
    await popup.locator('[name="title"]').fill('QC adegan pertama');
    await click('Buat proyek', popup);
    await click('Ketik adegan');
    assert.equal(await popup.locator('.hs-duration').count(), 0, 'Tambah adegan tidak meminta durasi');
    assert.equal(await popup.getByLabel('Hari syuting', { exact: true }).count(), 0, 'Adegan tanpa durasi belum punya pilihan jadwal');
    assert.equal(await popup.getByLabel('Scene', { exact: true }).count(), 1, 'Kolom nomor disebut Scene');
    await popup.locator('[name="set"]').fill('Halte QC');
    const category = popup.getByLabel('Kategori elemen');
    const player = category.locator('option').filter({ hasText: /^Pemain/ }).first();
    assert.notEqual(await category.inputValue(), await player.getAttribute('value'), 'Pemain bukan pilihan awal');
    const props = category.locator('option').filter({ hasText: /^Properti/ }).first();
    await category.selectOption(await props.getAttribute('value'));
    await popup.getByLabel('Nama elemen').fill('Payung QC');
    await click('Tambah elemen ke daftar', popup);
    await popup.getByRole('button', { name: 'Lepas Payung QC dari Properti', exact: true }).waitFor();
    await click('Tambahkan adegan', popup);
    await popup.waitFor({ state: 'detached' });
    assert.match(await page.locator('body').innerText(), /Payung QC/);
    console.log(width, 'form adegan pertama dapat langsung menambahkan properti');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1366, 390]) {
      await checkFirstScene(browser, width);
      const page = await browser.newPage({
        viewport: { width, height: width < 500 ? 760 : 900 },
        reducedMotion: 'reduce',
      });
      page.setDefaultTimeout(8000);
      await page.goto(process.argv[2] || 'http://127.0.0.1:5199/');
      const popup = page.locator('.popup').last();
      await page.getByRole('button', { name: 'Buka proyek', exact: true }).click();
      await popup.getByRole('button', { name: 'Contoh serial', exact: true }).click();
      const nav = page.locator('.hp-nav');
      await nav.getByRole('button', { name: 'Breakdown', exact: true }).click();
      for (const label of [
        'Jumlah & hitung harian',
        'Info layar & cahaya',
        'Detail pemakaian elemen',
      ]) {
        assert.equal(
          await page.getByRole('button', { name: label, exact: true }).count(),
          0,
          `${label} tidak lagi tampil sebagai pintasan di rincian adegan`,
        );
      }
      await page.close();
      console.log(width, 'pintasan rincian adegan tidak lagi membingungkan');
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
