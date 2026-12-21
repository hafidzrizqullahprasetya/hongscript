const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const origin = process.argv[2] || 'http://localhost:5174/';
assert.equal(new URL(origin).hostname, 'localhost');
(async () => {
  const b = await chromium.launch(process.env.CHECK_CHROME ? { channel: 'chrome' } : {});
  try {
    const p = await b.newPage({ viewport: { width: 1420, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(7500);
    p.setDefaultNavigationTimeout(30000);
    const click = (name) => p.getByRole('button', { name, exact: true }).click();
    const tab = (name) => p.locator('.hp-nav [data-tab="' + name + '"]');
    async function reload() {
      const before = p.url();
      await p.reload();
      await p.locator('.hp-nav,.hs-home').first().waitFor();
      await p.waitForTimeout(180);
      assert.equal(p.url(), before);
    }
    async function modal(label, path) {
      const popup = p.locator('.popup[data-tool="' + label + '"]');
      await popup.waitFor();
      assert.ok(new URL(p.url()).pathname.endsWith('/' + path), p.url());
      await reload();
      await popup.waitFor();
      console.log('Pulih', label);
      await popup.getByRole('button', { name: 'Tutup', exact: true }).click();
    }
    await p.goto(origin);
    await click('Buat proyek');
    const title = p.locator('.popup input[name=title]');
    await title.fill('Isian sementara');
    await p.goBack();
    await p.getByRole('button', { name: 'Lanjutkan mengedit' }).click();
    assert.equal(await title.inputValue(), 'Isian sementara');
    await click('Batal');
    await click('Buang perubahan');
    await click('Buka proyek');
    await reload();
    await click('Contoh serial');
    await tab('Papan').click();
    for (const name of ['Breakdown', 'Papan', 'DOOD', 'Kalender', 'Laporan', 'Elemen']) {
      await tab(name).click();
      await reload();
      await p.locator('.hp-nav [aria-current=page][data-tab="' + name + '"]').waitFor();
      assert.ok(new URL(p.url()).pathname.endsWith('/' + name.toLowerCase()), p.url());
    }
    console.log('Enam tab pulih.');
    await click('Elemen baru');
    await modal('Elemen baru', 'elemen-baru');
    await tab('Kalender').click();
    await p.locator('[data-date="2026-10-22"]').first().click();
    await click('Agenda');
    await modal('Tambah agenda', 'tambah-agenda');
    assert.equal(new URL(p.url()).searchParams.get('tanggal'), '2026-10-22');
    await tab('Papan').click();
    await click('Menu proyek');
    await modal('Menu proyek', 'menu-proyek');
    await click('Akun dan login');
    await modal('Ruang kerja', 'ruang-kerja');
    await click('Tanya HongFilms');
    await reload();
    await p.getByLabel('Perintah untuk asisten').waitFor();
    await tab('Elemen').click();
    await tab('DOOD').click();
    await p.goBack();
    await p.locator('[aria-current=page][data-tab="Elemen"]').waitFor();
    await p.goForward();
    await p.locator('[aria-current=page][data-tab="DOOD"]').waitFor();
    await p.getByLabel('Perintah untuk asisten').waitFor();
    await click('Tutup panel');
    await p.goto(new URL('/proyek/tidak-ada/elemen/elemen-baru', origin).href);
    await p.getByRole('alert').filter({ hasText: 'tidak tersedia' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('Chat, riwayat browser dan isolasi proyek lulus.');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
