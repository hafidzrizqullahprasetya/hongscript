// Gunakan proyek uji di profil sementara, tanpa menyentuh draf pengguna.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://127.0.0.1:5199';

async function verify(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 800 : 920 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  const modal = page.locator('.popup');
  const click = (name, root = page) => root.getByRole('button', { name, exact: true }).click();
  const field = (name) => modal.locator('[name="' + name + '"]');
  const shot = async (name) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({
        path: process.env.HS_QC_DIR + '/' + name + width + '.png',
        animations: 'disabled',
      });
  };
  const board = page.locator('.hp-table');
  const right = page.locator('.hp-compare');
  const submit = async () => {
    await click('Tambahkan adegan', modal);
    await modal.waitFor({ state: 'detached' });
    if ((await board.count()) === 0 && (await page.locator('.hf-route').count())) {
      await click('Tutup petunjuk');
    }
    await click('Papan', page.locator('.hp-nav'));
  };
  const add = () => click('Adegan', page.locator('.hp-toolbar'));
  const twoBoards = async () => {
    const layout = page.getByLabel('Susunan panel', { exact: true });
    if (await layout.isVisible()) await layout.selectOption('Dua papan');
    else {
      await click('Tampilan strip');
      await page.locator('.hp-view-controls').getByLabel('Susunan panel').selectOption('Dua papan');
      await click('Tutup tampilan papan');
      if (!(await right.isVisible())) await click('Panel');
    }
  };
  const preview = modal.locator('.hs-scene-time output');
  try {
    await page.goto(host);
    await click('Buat proyek');
    await field('title').fill('Tes adegan');
    await click('Buat proyek', modal);
    await click('Ketik adegan');
    assert.equal(await field('day').inputValue(), '0');
    assert.equal(await preview.count(), 0);
    await field('set').fill('Taman');
    await field('day').selectOption('-1');
    await field('start').fill('2027-01-12');
    await field('crew').fill('06:00');
    await field('prep').fill('30');
    await field('minutes').fill('15');
    assert.equal(await preview.innerText(), '06.30–07.45 WIB');
    await preview.scrollIntoViewIfNeeded();
    await shot('waktu');
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await field('elementName').fill('Nara, Bima, nara');
    await click('Tambah elemen ke daftar');
    await field('elementCategory').selectOption({ label: 'Properti' });
    await field('elementName').fill('Payung merah');
    await field('elementName').press('Enter');
    await field('elementCategory').selectOption({ label: 'Kostum' });
    await field('elementName').fill('Jas hujan');
    assert.equal(await modal.locator('.hs-scene-tags button').count(), 3);
    await shot('kebutuhan');
    assert.equal(
      await modal.locator('.hs-form-body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      true,
    );
    await submit();
    assert.match(await board.innerText(), /06.30–07.45/);
    assert.doesNotMatch(await board.locator('.hp-columns').innerText(), /UNIT|SUBPAPAN/);
    await click('Breakdown', page.locator('.hp-nav'));
    await click('Edit');
    assert.deepEqual(await modal.locator('.hs-scene-tags button').allTextContents(), [
      'Nara',
      'Bima',
      'Payung merah',
      'Jas hujan',
    ]);
    await field('minutes').fill('30');
    assert.equal(await preview.innerText(), '06.30–08.00 WIB');
    await click('Terapkan', modal);
    await click('Papan', page.locator('.hp-nav'));
    for (const [no, day, range] of [
      ['2', '1', '08.30–09.30 WIB'],
      ['3', '-1', '07.00–08.00 WIB'],
      ['4', '0', ''],
    ]) {
      await add();
      await field('no').fill(no);
      await field('set').fill('Kedai');
      await field('day').selectOption(day);
      if (range) assert.equal(await preview.innerText(), range);
      else assert.equal(await preview.count(), 0);
      if (no === '2')
        assert.match(await modal.locator('.hs-scene-time').innerText(), /Pindah set 30 menit/);
      await field('elementCategory').selectOption({ label: 'Pemain' });
      await field('elementName').fill('nara');
      await submit();
    }
    await twoBoards();
    const selector = right.getByLabel('Bandingkan papan');
    assert.equal(await selector.inputValue(), 'schedule');
    const rightRows = () => right.locator('button.hs-row > b').allTextContents();
    const leftRows = () => board.locator('.hp-strip button[aria-pressed]').allTextContents();
    assert.deepEqual(await rightRows(), ['1', '2', '3', '4']);
    assert.deepEqual(await rightRows(), await leftRows());
    const headings = right.locator('.hs-compare-day');
    assert.deepEqual(
      (await headings.allTextContents()).map((s) => s.split(' · ')[0]),
      ['Hari 1', 'Hari 2', 'Belum terjadwal'],
    );
    await right.locator('.hs-row').first().click();
    assert.equal(await board.locator('.hp-strip[data-active=true] button').innerText(), '1');
    assert.match(await board.locator('.hs-unscheduled').innerText(), /Belum terjadwal · 1 adegan/i);
    await shot('papan');
    await page.getByLabel('Bagian papan').selectOption('Hari 2');
    assert.deepEqual(await rightRows(), ['3']);
    await page.getByLabel('Bagian papan').selectOption('Semua');
    // Insert the second scene in the script on day six, as in the reported case.
    for (const no of ['5', '6', '7', '1A']) {
      await add();
      await field('no').fill(no);
      await field('set').fill('Pasar');
      await field('day').selectOption('-1');
      await field('after').selectOption({ index: no === '1A' ? 1 : 0 });
      await submit();
    }
    const shooting = ['1', '2', '3', '5', '6', '7', '1A', '4'];
    assert.deepEqual(await rightRows(), shooting);
    assert.deepEqual(await rightRows(), await leftRows());
    assert.deepEqual(
      (await headings.allTextContents()).map((s) => s.split(' · ')[0]),
      ['Hari 1', 'Hari 2', 'Hari 3', 'Hari 4', 'Hari 5', 'Hari 6', 'Belum terjadwal'],
    );
    await right.locator('.hs-row').first().click();
    await shot('enamhari');
    await selector.selectOption('script');
    assert.deepEqual(await rightRows(), ['1', '1A', '2', '3', '4', '5', '6', '7']);
    assert.equal(await right.locator('button.hs-row small').nth(1).innerText(), 'Hari 6');
    await selector.selectOption('schedule');
    assert.deepEqual(await rightRows(), await leftRows());
    await page.locator('.hp-state[data-state="Tersimpan lokal"]').waitFor({ state: 'attached' });
    await page.reload();
    await page.locator('.hs-file').first().click();
    await click('Papan', page.locator('.hp-nav'));
    await twoBoards();
    assert.deepEqual(await rightRows(), shooting);
    assert.match(await board.innerText(), /06.30–08.00/);
    assert.deepEqual(errors, []);
    console.log(width, 'jadwal, elemen per divisi, dua papan dan pemulihan lulus');
  } catch (error) {
    await shot('gagal');
    console.error(width, errors, (await page.locator('body').innerText()).slice(-500));
    throw error;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [1440, 390]) await verify(browser, width);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
