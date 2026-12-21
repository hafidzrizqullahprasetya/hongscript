// Profil baru untuk setiap ukuran layar. Tidak mengubah berkas milik pengguna.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width > 500 ? 900 : 720 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(7000);
  const modal = page.getByRole('dialog');
  const guide = page.locator('.hf-route');
  const click = (label, target = page) =>
    target.getByRole('button', { name: label, exact: true }).click();
  const field = (name) => modal.locator('[name="' + name + '"]');
  const shot = async (name) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({
        path: process.env.HS_QC_DIR + '/' + name + width + '.png',
        animations: 'disabled',
      });
  };
  const step = async (name) => {
    await guide.waitFor();
    assert.ok(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await click(name, guide);
  };
  try {
    await page.goto(process.argv[2] || 'http://127.0.0.1:5199');
    await click('Buat proyek');
    await field('title').fill('Jalan Pulang');
    await click('Buat proyek', modal);
    await click('Ketik adegan');
    await field('set').fill('Halte bus');
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await field('elementName').fill('Nara');
    await click('Tambahkan adegan', modal);
    await guide.waitFor();
    await shot('awal');
    await step('Buat Hari 1');
    await field('start').fill('2027-01-12');
    await click('Lihat perubahan hari', modal);
    await modal.getByText('Akhiri Hari 1 setelah adegan 1').waitFor();
    await shot('batas');
    await click('Batal', modal);
    await step('Buat Hari 1');
    await field('start').fill('2027-01-12');
    await click('Lihat perubahan hari', modal);
    await click('Terapkan ke draf', modal);
    await step('Cek tanggal');
    await step('Cek hari kerja');
    const cell = page.locator('.hs-matrix tbody button').filter({ hasText: 'SWF' });
    assert.match(await cell.getAttribute('title'), /Mulai, Kerja, Selesai/);
    await shot('rekap');
    await step('Lihat laporan');
    await page.locator('.hs-preview').waitFor();
    await shot('ekspor');
    assert.deepEqual(errors, []);
    console.log(width, 'proyek kosong sampai pratinjau laporan lulus');
  } catch (e) {
    console.error(width, errors, (await page.locator('body').innerText()).slice(0, 640));
    await shot('awal-error');
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1440, 390, 320]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
