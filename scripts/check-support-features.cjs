// QC alur kebutuhan adegan: hitungan harian, info layar/cahaya, dan rincian pemakaian.
// Gunakan konteks browser baru supaya draf proyek pengguna tidak tersentuh.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function checkFirstScene(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 760 : 900 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const popup = page.locator('.popup').last();
  const click = (label, root = page) => root.getByRole('button', { name: label, exact: true }).click();
  try {
    await page.goto(process.argv[2] || 'http://127.0.0.1:5199/');
    await click('Buat proyek');
    await popup.locator('[name="title"]').fill('QC adegan pertama');
    await click('Buat proyek', popup);
    await click('Ketik adegan');
    await popup.locator('[name="set"]').fill('Halte QC');
    const category = popup.getByLabel('Kategori elemen');
    const player = category.locator('option').filter({ hasText: /^Pemain/ }).first();
    assert.notEqual(await category.inputValue(), await player.getAttribute('value'), 'Pemain tidak boleh jadi pilihan awal');
    const props = category.locator('option').filter({ hasText: /^Properti/ }).first();
    await category.selectOption(await props.getAttribute('value'));
    await popup.getByLabel('Nama elemen').fill('Payung QC');
    await click('Tambah elemen ke daftar', popup);
    await popup.getByRole('button', { name: 'Lepas Payung QC dari Properti', exact: true }).waitFor();
    await click('Tambahkan adegan', popup);
    await popup.waitFor({ state: 'detached' });
    assert.match(await page.locator('body').innerText(), /Payung QC/);
    assert.deepEqual(errors, []);
    console.log(width, 'adegan pertama bisa langsung menambahkan properti');
  } finally {
    await page.close();
  }
}

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 760 : 900 },
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Jakarta',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(8000);
  const popup = page.locator('.popup').last();
  const nav = page.locator('.hp-nav');
  const click = (label, root = page) => root.getByRole('button', { name: label, exact: true }).click();
  const tab = (label) => click(label, nav);
  const side = () => page.locator('.hp-detail:visible, .hs-side:visible').last();
  const openPopup = async (label) => {
    await side().getByRole('button', label instanceof RegExp ? { name: label } : { name: label, exact: true }).click();
    await popup.waitFor();
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'detached' });
  };

  try {
    await page.goto(process.argv[2] || 'http://127.0.0.1:5199/');
    await click('Buka proyek');
    await click('Contoh serial', popup);
    await tab('Breakdown');
    await side().waitFor();

    // Ubah jumlah dan centang harian, lalu tambah elemen baru dari tempat yang sama.
    await openPopup('Jumlah & hitung harian');
    const daily = popup.locator('input[name^="daily-"]').first();
    const count = popup.locator('input[name^="count-"]').first();
    assert.ok(await daily.count(), 'Daftar kebutuhan adegan kosong');
    const countName = await count.getAttribute('name');
    await daily.uncheck();
    await count.fill('2');
    const category = popup.locator('[name="category"]');
    const propsId = await category.locator('option').filter({ hasText: /^Properti/ }).first().getAttribute('value');
    assert.ok(propsId, 'Kategori Properti tidak tersedia');
    await category.selectOption(propsId);
    await popup.locator('[name="name"]').fill('Tripod QC');
    await popup.locator('[name="qty"]').fill('2');
    await click('Simpan kebutuhan', popup);
    await popup.waitFor({ state: 'detached' });
    await side().getByText(/Tripod QC/).waitFor();
    await openPopup('Jumlah & hitung harian');
    assert.equal(await popup.locator(`[name="${countName}"]`).inputValue(), '2');
    assert.equal(await popup.locator(`[name="${await daily.getAttribute('name')}"]`).isChecked(), false);
    await close();

    // Simpan informasi halaman, durasi hasil, dan waktu matahari secara terpisah.
    await openPopup('Info layar & cahaya');
    await popup.locator('[name="pages"]').fill('12–13');
    await popup.locator('[name="screen"]').fill('01:45');
    await popup.locator('[name="sunrise"]').fill('05:50');
    await popup.locator('[name="sunset"]').fill('18:05');
    await click('Terapkan ke draf', popup);
    await popup.waitFor({ state: 'detached' });
    await openPopup('Info layar & cahaya');
    assert.equal(await popup.locator('[name="pages"]').inputValue(), '12–13');
    assert.equal(await popup.locator('[name="screen"]').inputValue(), '01:45');
    assert.equal(await popup.locator('[name="sunrise"]').inputValue(), '05:50');
    assert.equal(await popup.locator('[name="sunset"]').inputValue(), '18:05');
    await close();

    // Rincian harus membaca jumlah/centang yang disimpan oleh dialog jumlah harian.
    await openPopup(/(?:Detail )?pemakaian elemen/i);
    const groups = popup.locator('[aria-label="Kategori elemen"]');
    const elements = popup.locator('[aria-label="Elemen bersama"]');
    await groups.selectOption(propsId);
    const tripod = elements.locator('option').filter({ hasText: 'Tripod QC' });
    await elements.selectOption(await tripod.getAttribute('value'));
    assert.equal(await popup.locator('[name="qty"]').inputValue(), '2');
    assert.equal(await popup.locator('[name="daily"]').isChecked(), true);
    await popup.locator('[name="daily"]').uncheck();
    await popup.locator('[name="department"]').fill('Tata artistik');
    await popup.locator('[name="minutes"]').fill('12');
    await popup.locator('[name="condition"]').fill('Tripod siap dipakai');
    await click('Simpan pemakaian', popup);
    await popup.waitFor({ state: 'detached' });
    await openPopup(/(?:Detail )?pemakaian elemen/i);
    await groups.selectOption(propsId);
    await elements.selectOption(await elements.locator('option').filter({ hasText: 'Tripod QC' }).getAttribute('value'));
    assert.equal(await popup.locator('[name="qty"]').inputValue(), '2');
    assert.equal(await popup.locator('[name="daily"]').isChecked(), false);
    assert.equal(await popup.locator('[name="department"]').inputValue(), 'Tata artistik');
    assert.equal(await popup.locator('[name="minutes"]').inputValue(), '12');
    assert.equal(await popup.locator('[name="condition"]').inputValue(), 'Tripod siap dipakai');
    await close();
    await openPopup('Jumlah & hitung harian');
    const tripodRow = popup.locator('label').filter({ hasText: 'Tripod QC' }).last();
    assert.equal(await tripodRow.locator('input[type="number"]').inputValue(), '2');
    assert.equal(await tripodRow.locator('input[type="checkbox"]').isChecked(), false);
    await close();
    assert.deepEqual(errors, []);
    console.log(width, 'jumlah harian, tambah cepat, info layar/cahaya, dan rincian pemakaian lulus');
  } catch (error) {
    console.error(width, errors, (await page.locator('body').innerText()).slice(0, 900));
    throw error;
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1366, 390]) {
      await checkFirstScene(browser, width);
      await check(browser, width);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
