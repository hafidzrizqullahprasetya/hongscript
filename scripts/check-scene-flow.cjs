// Run against a local build using disposable browser contexts and the bundled sample.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const path = require('node:path');

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 710 : 850 },
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Jakarta',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(6500);
  const popup = page.getByRole('dialog');
  const nav = page.locator('.hp-nav');
  const current = popup.locator('.hf-current');
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => button(name, root).click();
  const shot = async (key) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: path.join(process.env.HS_QC_DIR, key + width + '.png') });
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'detached' });
  };
  const open = async () => {
    await click('Alur adegan');
    await current.waitFor();
  };
  const pick = async (i) => {
    if (width <= 800) await popup.getByLabel('Pilih langkah alur').selectOption(String(i));
    else await popup.locator('.hf-index button').nth(i).click();
    assert.equal(
      await popup.locator('.hf-index [aria-current] small').textContent(),
      String(i + 1).padStart(2, '0'),
    );
    assert.deepEqual(
      await popup.evaluate((root) =>
        [
          root,
          ...root.querySelectorAll(
            '.hf-reader-body,.hf-current,footer,.hf-decision,.hf-index button',
          ),
        ]
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className),
      ),
      [],
    );
  };
  try {
    await page.goto(process.argv[2] || 'http://localhost:5188');
    await click('Buka proyek');
    await click('Contoh serial');
    await open();
    assert.match(await current.innerText(), /29B[\s\S]*2 pemain · 4 elemen lain/);
    await shot('flowStart');
    for (let n = 0; n < 11; n++) await pick(n);
    await pick(5);
    assert.match(await current.innerText(), /Belum terjadwal · 8[\s\S]*Cadangan · 32/);
    await pick(8);
    assert.match(await current.innerText(), /ADI .*29 Okt 2026 · W · X · Adegan 4/);
    await shot('flowDood');
    await click('Buka DOOD', popup);
    await page.locator('.hs-matrix').waitFor();
    assert.equal(await button('Simpan').count(), 0);
    await open();
    await click('Buka Kendala jadwal', popup);
    await popup.getByText(/H4 .*ADI/).waitFor();
    await close();
    await open();
    await pick(1);
    assert.match(await current.innerText(), /14\.00.*16\.00.*2 jam/);
    await shot('flowUse');
    await click('Buka Pemakaian elemen', popup);
    await popup.locator('input[name="qty"]').fill('2');
    await popup.locator('input[name="daily"]').uncheck();
    await click('Simpan pemakaian', popup);
    await open();
    await click('Buka Jumlah harian', popup);
    const amount = popup.getByLabel(/Jumlah Ning Narok.*prostetik/i);
    assert.equal(await amount.inputValue(), '2');
    assert.equal(await popup.getByLabel(/Hitung Ning Narok.*prostetik/i).isChecked(), false);
    await close();
    await open();
    await pick(7);
    assert.match(await current.innerText(), /ELLA \(29A, 29C\).*NING NAROK \(29C, 2\)/);
    assert.match(await current.innerText(), /Dikecualikan.*prostetik/);
    await click('Buka Total per kategori', popup);
    assert.equal(await page.locator('.hs-report-picker').inputValue(), '9');
    await open();
    await pick(4);
    await click('Buka Pindahkan strip', popup);
    await popup.getByRole('button', { name: /Hari 4/ }).click();
    await click('Batal', popup);
    await open();
    await pick(6);
    assert.match(await current.innerText(), /Hari 3 .*28 Okt/);
    await pick(10);
    await click('Selesai', popup);
    await page.locator('.hp-status .hf-open-flow').waitFor();
    await click('Breakdown', nav);
    await click('Tambah adegan');
    await popup.locator('[name="no"]').fill('90A');
    await popup.locator('[name="set"]').fill('Pasar');
    await click('Tambahkan adegan', popup);
    const bar = page.locator('.hf-route');
    await popup.waitFor({state: 'detached'});
    assert.equal(await bar.count(), 0, 'Selesai menyembunyikan petunjuk');
    await open();
    await close();
    await bar.getByText(/90A belum punya tanggal/).waitFor();
    await shot('flowAfter');
    await open();
    assert.match(await current.innerText(), /90A .*Pasar/);
    await close();
    await click('Tutup petunjuk');
    await click('Impor naskah');
    await popup.locator('textarea').fill('91 EXT. JEMBATAN - PAGI');
    await click('Tinjau naskah');
    await click('Tambahkan 1 adegan');
    await popup.waitFor({state: 'detached'});
    assert.equal(await bar.count(), 0, 'Petunjuk yang ditutup tetap tersembunyi');
    await open();
    await pick(5);
    assert.match(await current.innerText(), /Cadangan/);
    await close();
    await click('Tutup petunjuk');
    assert.deepEqual(errors, []);
    console.log('Alur adegan lulus', width);
  } catch (error) {
    await shot('flowError');
    console.error(
      width,
      errors,
      (await popup.count())
        ? (await popup.first().innerText()).slice(0, 240)
        : await page.locator('.hp-status').innerText(),
    );
    throw error;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [930, 1440, 390, 320]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
