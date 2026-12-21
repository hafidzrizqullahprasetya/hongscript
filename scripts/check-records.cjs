// Selalu gunakan profil browser sementara dan proyek baru.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const host = process.argv[2] || 'http://localhost:5188';
async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 400 ? 740 : 850 },
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Jakarta',
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const modal = page.locator('.popup').last(),
    nav = page.locator('.hp-nav');
  const btn = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => btn(name, root).click();
  const tab = (name) => click(name, nav);
  const field = (name) => modal.locator('[name="' + name + '"]');
  const fill = (name, v) => field(name).fill(v);
  const shot = async (name) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: path.join(process.env.HS_QC_DIR, name + width + '.png') });
  };
  const save = () => click('Simpan perubahan', modal);
  const menu = async (name) => {
    await click('Menu proyek');
    await click(name, modal);
  };
  let phase = 'Sinopsis';
  try {
    await page.goto(host);
    await click('Buat proyek');
    await fill('title', 'Uji CRUD');
    await fill('start', '2026-10-01');
    await click('Buat proyek', modal);
    await click('Ketik adegan');
    await fill('set', 'Kedai');
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await fill('elementName', 'Nara, Bima');
    await modal.getByLabel(/^Sinopsis/).fill('Nara datang.');
    await fill('hours', '1');
    await fill('minutes', '30');
    await click('Tambahkan adegan');
    await click('Tutup petunjuk');
    await click('Edit');
    assert.equal(await modal.getByLabel(/^Sinopsis/).inputValue(), 'Nara datang.');
    assert.equal(await field('hours').inputValue(), '1');
    assert.equal(await field('minutes').inputValue(), '30');
    await fill('synopsis', 'Nara pulang.');
    await click('Lepas Bima dari Pemain', modal);
    await field('elementCategory').selectOption({ label: 'Pemain' });
    await fill('elementName', 'Rani');
    await click('Detail produksi');
    await fill('sequence', 'Episode 2');
    await fill('hours', '2');
    await fill('minutes', '15');
    await click('Terapkan', modal);
    await shot('sceneManage');
    await click('Hapus adegan');
    await click('Batal', modal);
    await click('Hapus adegan');
    await shot('sceneDelete');
    await click('Ya, hapus adegan', modal);
    await click('Urungkan hapus adegan');
    await click('Edit');
    assert.equal(await field('synopsis').inputValue(), 'Nara pulang.');
    assert.deepEqual(await modal.locator('.hs-scene-tags button').allTextContents(), ['Nara', 'Rani']);
    assert.equal(await field('sequence').inputValue(), 'Episode 2');
    assert.equal(await field('hours').inputValue(), '2');
    assert.equal(await field('minutes').inputValue(), '15');
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
    phase = 'Elemen dan properti';
    await tab('Elemen');
    await click('Kategori baru');
    await fill('name', 'Busana');
    await click('Simpan', modal);
    await click('Kelola kategori');
    await fill('title', 'Busana tari');
    await save();
    await click('Elemen baru');
    await fill('name', 'Selendang');
    await click('Simpan', modal);
    await click('Edit', page.locator('.hs-elements'));
    await fill('name', 'Selendang merah');
    await fill('property', 'Ukuran');
    await fill('value', 'M');
    await click('Tambah properti', modal);
    await field('property').last().fill('Bahan');
    await field('value').last().fill('Katun');
    await shot('properties');
    await click('Simpan', modal);
    await click('Edit', page.locator('.hs-elements'));
    assert.equal(await field('value').first().inputValue(), 'M');
    await field('value').first().fill('L');
    await click('Hapus properti Bahan');
    await click('Simpan', modal);
    const side = page.locator('.hs-elements .hs-side');
    assert.match(await side.innerText(), /Ukuran · L/);
    assert.doesNotMatch(await side.innerText(), /Katun/);
    await click('Kelola kategori');
    await click('Hapus kategori');
    await click('Ya, hapus kategori');
    await modal
      .getByText(/Kosongkan kategori/)
      .first()
      .waitFor();
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
    await click('Hapus elemen');
    await click('Ya, hapus elemen');
    await click('Kelola kategori');
    await click('Hapus kategori');
    await click('Ya, hapus kategori');
    phase = 'Red Flag';
    await page.getByLabel('Cari elemen atau pemeran').fill('Nara');
    await click('Red Flag');
    await fill('start', '2026-10-01');
    await fill('note', 'Sakit');
    await click('Simpan agenda');
    await click('Edit batas');
    assert.equal(await field('note').inputValue(), 'Sakit');
    await fill('note', 'Izin');
    await save();
    await tab('Kalender');
    await click('Edit batas');
    assert.equal(await field('note').inputValue(), 'Izin');
    await fill('end', '2026-10-02');
    await save();
    await click('Hapus batas');
    phase = 'Agenda';
    await click('Agenda');
    await fill('note', 'Latihan');
    await fill('end', '2026-10-05');
    await click('Hijau', modal);
    await click('Simpan agenda');
    await click('Edit agenda');
    assert.equal(await field('note').inputValue(), 'Latihan');
    assert.equal(await field('end').inputValue(), '2026-10-05');
    assert.equal(await field('color').inputValue(), '#128064');
    await fill('start', '2026-11-01');
    await fill('note', 'Latihan baru');
    await save();
    await modal
      .getByText(/Tanggal akhir tidak boleh/)
      .first()
      .waitFor();
    await fill('end', '2026-11-02');
    await shot('agendaEdit');
    await save();
    await page
      .locator('.hs-side')
      .getByText(/Latihan baru/)
      .waitFor();
    assert.equal(await btn('Edit agenda').count(), 1);
    await click('Hapus agenda');
    phase = 'Subpapan';
    await tab('Papan');
    const lanes = async () => {
      if (await btn('Subpapan').first().isVisible()) await btn('Subpapan').first().click();
      else {
        await click('Aksi strip');
        await click('Subpapan', modal);
      }
    };
    await lanes();
    await fill('title', 'Unit B');
    await click('Buat subpapan');
    await lanes();
    await click('Kelola subpapan');
    await fill('title', 'Unit C');
    await save();
    await lanes();
    await modal.locator('.hs-lanes').getByText('Unit C', { exact: true }).waitFor();
    await click('Kelola subpapan');
    await click('Hapus subpapan');
    await click('Ya, hapus subpapan');
    phase = 'Alternatif';
    await menu('Kelola papan');
    await fill('name', 'Hujan');
    await click('Simpan alternatif');
    await menu('Kelola papan');
    await click('Kelola alternatif');
    await fill('title', 'Gerimis');
    await save();
    await menu('Kelola papan');
    await modal.getByText('Gerimis', { exact: true }).waitFor();
    await click('Kelola alternatif');
    await click('Hapus alternatif');
    await click('Ya, hapus alternatif');
    phase = 'Proyek dan Sampah';
    await menu('Ubah judul proyek');
    await fill('title', 'Glodok revisi');
    await save();
    await menu('Tutup proyek');
    await click('Kembali ke beranda', modal);
    await click('Buka proyek');
    await modal.getByText('Glodok revisi', { exact: true }).waitFor();
    await click('Pindahkan ke Sampah');
    await click('Ya, pindahkan');
    await modal.locator('.hs-trash summary').waitFor();
    await page.reload();
    await click('Buka proyek');
    await modal.locator('.hs-trash summary').click();
    await shot('trash');
    await click('Pulihkan proyek');
    await modal.locator('.hs-file').click();
    await tab('Breakdown');
    await click('Edit');
    assert.equal(await field('synopsis').inputValue(), 'Nara pulang.');
    assert.deepEqual(await modal.locator('.hs-scene-tags button').allTextContents(), ['Nara', 'Rani']);
    assert.equal(await field('sequence').inputValue(), 'Episode 2');
    assert.equal(await field('hours').inputValue(), '2');
    assert.equal(await field('minutes').inputValue(), '15');
    assert.deepEqual(errors, []);
    console.log(width, 'CRUD, durasi, sinopsis, undo, simpan dan pulihkan OK');
  } catch (err) {
    await shot('failedRecords');
    console.error(phase, width, errors, (await page.locator('body').innerText()).slice(-520));
    throw err;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    for (const width of [1366, 390, 320]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
