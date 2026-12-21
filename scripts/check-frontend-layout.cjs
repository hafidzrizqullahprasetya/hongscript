// Uji tampilan dan interaksi kategori pada profil browser sementara.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://127.0.0.1:5199';

async function open(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 900 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const click = (name, root = page) => root.getByRole('button', { name, exact: true }).click();
  await page.goto(host);
  await click('Buka proyek');
  await click('Contoh serial', page.locator('.popup'));
  return { page, click, errors };
}

async function board(browser, width) {
  const { page, click, errors } = await open(browser, width);
  try {
    const head = page.locator('.hp-board-head');
    await head.waitFor();
    assert.equal(await head.getByLabel('Filter unit').count(), 0);
    assert.equal(await head.getByRole('button', { name: 'Subpapan' }).count(), 0);
    await click('Aksi strip');
    const menu = page.locator('.popup');
    for (const control of [
      menu.getByLabel('Filter unit'),
      menu.getByRole('button', { name: 'Subpapan' }),
    ]) {
      assert.ok(await control.isVisible(), 'Kontrol papan tersembunyi pada ' + width);
      const box = await control.boundingBox();
      assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, 'Kontrol terpotong pada ' + width);
    }
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    assert.ok(await head.getByLabel('Bagian papan').isVisible());
    const icons = await head.locator('select').evaluateAll((fields) =>
      fields.filter((field) => field.getClientRects().length).map((field) => {
        const style = getComputedStyle(field);
        const icon = getComputedStyle(field, '::picker-icon');
        const canvas = document.createElement('canvas').getContext('2d');
        canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const textWidth = canvas.measureText(field.selectedOptions[0]?.label || '').width;
        return {
          appearance: style.appearance,
          position: icon.position,
          right: icon.right,
          width: field.clientWidth,
          needed: textWidth + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
          paddingRight: parseFloat(style.paddingRight),
        };
      }),
    );
    for (const icon of icons.filter((x) => x.appearance === 'base-select')) {
      assert.equal(icon.position, 'absolute', 'Panah harus berada di dalam pilihan');
      assert.notEqual(icon.right, 'auto');
      assert.ok(icon.paddingRight >= 20, 'Pilihan perlu ruang untuk panah');
      assert.ok(icon.width + 2 >= icon.needed, 'Teks pilihan terpotong');
    }
    await click('Tampilan strip');
    const view = page.locator('.hp-view-controls');
    await view.waitFor();
    assert.equal(await page.locator('.popup').count(), 0);
    const slider = view.locator('input[type=range]');
    await slider.press('ArrowRight');
    assert.equal(await slider.inputValue(), '35');
    assert.equal(await page.evaluate(() => localStorage.getItem('hongscript.planSize')), '35');
    await click('Tutup tampilan papan');
    const split = page.locator('.hp-split');
    if (width < 850) {
      await click('Panel');
      assert.ok(await split.locator('.hp-detail').isVisible(), 'Panel ponsel harus terbuka');
      await click('Panel');
      assert.equal(await split.locator('.hp-detail').isVisible(), false);
    } else {
      const handle = page.getByRole('separator', { name: 'Lebar panel kanan' });
      await handle.press('ArrowLeft');
      assert.equal(await handle.getAttribute('aria-valuenow'), '36');
      const box = await handle.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + 40);
      await page.mouse.down();
      await page.mouse.move(box.x - 35, box.y + 40, { steps: 4 });
      await page.mouse.up();
      assert.ok(Number(await handle.getAttribute('aria-valuenow')) > 36, 'Pembagi tidak bergerak');
      assert.equal(
        await page.evaluate(() => localStorage.getItem('hongscript.planSize')),
        await handle.getAttribute('aria-valuenow'),
      );
    }
    assert.ok(await page.locator('.hp-table').isVisible());
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function categories(browser) {
  const { page, click, errors } = await open(browser, 1366);
  try {
    await click('Breakdown', page.locator('.hp-nav'));
    await click('Pemakaian elemen');
    const popup = page.locator('.popup');
    const category = popup.getByLabel('Kategori elemen');
    const element = popup.getByLabel('Elemen bersama');
    const originalGroup = await category.inputValue();
    const original = await element.inputValue();
    const properti = await category.locator('option').filter({ hasText: /^Properti \(/ }).getAttribute('value');
    assert.ok(properti && properti !== originalGroup);
    await popup.locator('[name=qty]').fill('2');
    await popup.locator('[name=daily]').uncheck();
    await category.selectOption(properti);
    const prop = await element.inputValue();
    assert.notEqual(prop, original);
    assert.ok((await element.locator('option').count()) > 0);
    await popup.locator('[name=include]').check();
    await popup.locator('[name=qty]').fill('3');
    await category.selectOption(originalGroup);
    await element.selectOption(original);
    assert.equal(await popup.locator('[name=qty]').inputValue(), '2', 'Draf kategori hilang');
    assert.equal(await popup.locator('[name=daily]').isChecked(), false);
    await category.selectOption(properti);
    await element.selectOption(prop);
    assert.equal(await popup.locator('[name=qty]').inputValue(), '3');
    await click('Simpan pemakaian', popup);
    await popup.waitFor({ state: 'detached' });
    await click('Pemakaian elemen');
    await category.selectOption(originalGroup);
    await element.selectOption(original);
    assert.equal(await popup.locator('[name=qty]').inputValue(), '2', 'Perubahan pertama belum tersimpan');
    await category.selectOption(properti);
    await element.selectOption(prop);
    assert.equal(await popup.locator('[name=qty]').inputValue(), '3', 'Perubahan kedua belum tersimpan');
    await page.keyboard.press('Escape');
    await click('Kalender', page.locator('.hp-nav'));
    await click('Agenda');
    const search = popup.getByLabel('Cari elemen terkait');
    await search.fill('ELLA');
    await popup.getByRole('checkbox', { name: 'ELLA', exact: true }).check();
    await search.fill('Properti');
    assert.ok(await popup.locator('.hs-element-group').count());
    await popup.getByRole('button', { name: 'Lepas ELLA' }).click();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

(async () => {
  const engine = process.env.CHECK_WEBKIT ? webkit : chromium;
  const browser = await engine.launch();
  try {
    for (const width of [320, 390, 768, 850, 1024, 1366, 1920]) await board(browser, width);
    await categories(browser);
    console.log(process.env.CHECK_WEBKIT ? 'WebKit lulus' : 'Chromium lulus');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
