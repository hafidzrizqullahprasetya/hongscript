// Gunakan profil sementara. Uji transisi ini sengaja mengaktifkan animasi.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://localhost:5188';

// A gradient disappearing on pointer entry can leave white text over a transparent
// fill for one frame. Sampling only the idle and final colors misses the flash.
async function checkFill(page, button) {
  await page.mouse.move(0, 0);
  await button.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})));
  });
  await button.evaluate((el) => {
    const frames = [];
    const canvas = document.createElement('canvas').getContext('2d');
    function sample() {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = getComputedStyle(el).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      frames.push([...canvas.getImageData(0, 0, 1, 1).data]);
    }
    function loop() {
      sample();
      el.frameID = requestAnimationFrame(loop);
    }
    el.samples = frames;
    el.addEventListener('pointerenter', sample, { once: true });
    loop();
  });
  await button.hover();
  await page.waitForTimeout(190);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(180);
  const samples = await button.evaluate((el) => {
    cancelAnimationFrame(el.frameID);
    return el.samples;
  });
  assert.ok(samples.length > 2, 'Tidak ada sampel transisi');
  for (const [red, green, blue, alpha] of samples) {
    assert.equal(alpha, 255, 'Latar tombol sempat transparan');
    assert.ok(red > green * 2 && red > blue * 2, 'Latar tombol harus tetap merah');
  }
  assert.ok(
    samples.some(([red]) => red < samples[0][0]),
    'Hover harus terlihat',
  );
}
async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1240, height: 855 },
      reducedMotion: 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(6500);
    const dialog = page.getByRole('dialog');
    const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
    const nav = (name) => button(name, page.locator('.hp-nav')).click();
    const close = async () => {
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
    };
    await page.goto(host);
    await button('Buka proyek').click();
    await button('Contoh serial', dialog).click();
    await page.getByLabel('Susunan panel').selectOption('Dua papan');
    await page.locator('.hp-strip button').filter({ hasText: /^27$/ }).click();
    await button('Aksi strip').click();
    const caption = dialog.locator('.hs-action-filter b');
    assert.match(await caption.innerText(), /Adegan 27/);
    assert.ok(await caption.evaluate((el) => el.clientWidth > 100), 'Judul tertutup oleh filter');
    await close();
    await button('Tampilan strip').click();
    const view = page.locator('.hp-view-controls');
    await view.getByLabel('Strip satu baris').check();
    await view.getByLabel('Lokasi', { exact: true }).check();
    await button('Tutup tampilan papan').click();
    assert.equal(
      await page.locator('.hp-table').evaluate((el) => el.scrollWidth - el.clientWidth),
      0,
    );
    assert.equal(
      await page
        .locator('.hp-compare .hs-row')
        .evaluateAll((els) => els.some((el) => el.scrollWidth > el.clientWidth + 1)),
      false,
    );
    for (const [tab, control] of [
      ['Papan', 'Adegan'],
      ['Breakdown', 'Tambah adegan'],
    ]) {
      await nav(tab);
      const target = button(control);
      await checkFill(page, target);
      await target.click();
      await dialog.getByRole('heading', { name: 'Tambah adegan' }).waitFor();
      await close();
    }
    await page.setViewportSize({ width: 320, height: 640 });
    await page.getByLabel('Cari di naskah').fill('Hutan Larangan');
    const picker = page.getByLabel('Pilih adegan', { exact: true });
    const value = await picker
      .locator('option')
      .filter({ hasText: '30 · Hutan Larangan' })
      .first()
      .getAttribute('value');
    await picker.selectOption(value);
    assert.match(await page.locator('.hp-title h2').innerText(), /Hutan Larangan/i);
    await page.getByLabel('Cari di naskah').clear();
    await nav('Kalender');
    await button('Agenda').click();
    await button('Biru', dialog).click();
    await dialog.getByRole('checkbox', { name: 'ELLA', exact: true }).check();
    await dialog.getByLabel('Cari elemen terkait').fill('Tessi');
    await dialog.getByRole('checkbox', { name: 'TESSI', exact: true }).check();
    const selected = () => dialog.locator('[name=element]').count();
    assert.equal(await selected(), 2);
    await button('Lepas ELLA', dialog).click();
    assert.equal(await selected(), 1);
    await button('Simpan agenda', dialog).click();
    await dialog.waitFor({ state: 'detached' });
    await nav('Laporan');
    await button('Pratinjau cetak').click();
    const row = dialog.locator('.proof tbody tr').first();
    assert.equal(await row.evaluate((el) => getComputedStyle(el).display), 'grid');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await row.evaluate((el) => getComputedStyle(el).display), 'table-row');
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'Tombol, dua papan, pencarian, agenda dan pratinjau lulus');
  } finally {
    await browser.close();
  }
}
(async () => {
  if (!process.env.CHECK_WEBKIT) await verify(chromium);
  else await verify(webkit);
})();
