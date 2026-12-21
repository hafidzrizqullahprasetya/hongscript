// Jalankan hanya pada preview build web. Tidak mengirim sesi, pesan atau proyek ke produksi.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.argv[2] || 'http://localhost:5186/';
assert.equal(new URL(url).hostname, 'localhost');
(async () => {
  const browser = await chromium.launch(process.env.CHECK_CHROME ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage({
      serviceWorkers: 'block',
      viewport: { width: 1420, height: 850 },
    });
    page.setDefaultTimeout(7000);
    page.setDefaultNavigationTimeout(30000);
    let signed = false;
    const prompts = [];
    let revision = 0,
      payload;
    const messages = [];
    const saved = () => page.locator('.hp-state[data-state="Tersimpan di akun"]').waitFor();

    const button = (name) => page.getByRole('button', { name, exact: true });
    await page.route('**/api/**', async (r) => {
      const req = r.request();
      const path = new URL(req.url()).pathname;
      if (path === '/api/account')
        return r.fulfill({
          json: {
            providers: ['google'],
            googleAccount: signed,
            account: signed ? 'test' : null,
            ai: true,
          },
        });
      if (path === '/api/auth/sign-out' && signed) {
        signed = false;
        return r.fulfill({ json: { success: true } });
      }
      if (path === '/api/auth/sign-in/social') {
        assert.equal(req.postDataJSON().provider, 'google');
        signed = true;
        return r.fulfill({ json: { url: req.postDataJSON().callbackURL } });
      }
      if (path === '/api/project' && signed) {
        const d = req.postDataJSON();
        assert.equal(d.account, 'test');
        if (d.action === 'list')
          return r.fulfill({
            json: {
              projects: payload
                ? [{ name: payload.name, key: payload.id, revision, updated: new Date().toISOString() }]
                : [],
            },
          });
        if (d.action === 'read') return r.fulfill({ json: { payload, revision } });
        assert.equal(d.consent, true);
        if (d.revision !== revision)
          return r.fulfill({ status: 409, json: { error: 'Versi akun lebih baru.' } });
        payload = d.payload;
        return r.fulfill({ json: { revision: ++revision } });
      }
      if (path === '/api/chat' && signed) {
        const d = req.postDataJSON();
        assert.equal(d.account, 'test');
        if (d.action === 'read') return r.fulfill({ json: { turns: messages } });
        messages.push({ question: d.question, answer: d.answer });
        return r.fulfill({ json: { saved: true } });
      }
      if (path === '/api/hongfilms-ai' && signed) {
        const data = req.postDataJSON();
        assert.deepEqual(
          Object.keys(data).sort(),
          data.history ? ['consent', 'history', 'mode', 'text'] : ['consent', 'mode', 'text'],
        );
        if (data.text.includes('Posko')) {
          assert.deepEqual(
            data.history.map((t) => t.question),
            ['halo', 'kamu bisa ngapain aja'],
          );
          assert.doesNotMatch(JSON.stringify(data.history), /Balasan AI|Zona Merah/);
        }
        prompts.push(data.text);
        return data.text === 'Ringkas proyek ini'
          ? r.fulfill({ status: 503, json: {} })
          : r.fulfill({ json: { answer: 'Balasan AI ' + prompts.length } });
      }
      return r.fulfill({ status: 404, json: {} });
    });
    await page.goto(url);
    await button('Masuk dengan Google').waitFor();
    assert.equal(await button('Buka proyek').count(), 0);
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: process.env.HS_QC_DIR + '/google-login.png' });
    await button('Masuk dengan Google').click();
    await button('Buka proyek').click();
    await button('Contoh serial').click();
    await page.locator('.hp-nav').getByRole('button', { name: 'Papan', exact: true }).click();
    await button('Tanya HongFilms').click();
    const field = page.getByLabel('Perintah untuk asisten');
    for (const [i, text] of ['halo', 'kamu bisa ngapain aja', 'Ringkas proyek ini'].entries()) {
      await field.fill(text);
      await field.press('Enter');
      if (i === 2) await page.getByRole('alert').filter({ hasText: 'AI belum tersambung' }).waitFor();
      else await page.getByText('Balasan AI ' + (i + 1), { exact: true }).waitFor();
      assert.equal(prompts[i], text);
    }
    assert.equal(await field.inputValue(), 'Ringkas proyek ini');
    assert.doesNotMatch(
      await page.locator('.hai-panel').innerText(),
      /Mode perintah lokal|belum paham|Di panduan/,
    );
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: process.env.HS_QC_DIR + '/google-chat.png' });
    await saved();
    assert.equal(revision, 1);
    assert.equal(messages.length, 2);
    const address = page.url();
    assert.match(address, /proyek\/[^/]+\/papan.*tanya=1/);
    await page.reload();
    await field.waitFor();
    assert.equal(page.url(), address);
    await page.locator('.hai-past').filter({ hasText: 'Balasan AI 2' }).waitFor();
    await field.fill('Ubah judul proyek jadi Posko');
    await field.press('Enter');
    await button('Terapkan ke draf').click();
    await saved();
    assert.equal(payload.name, 'Posko');
    assert.equal(revision, 2);
    revision++;
    await button('Urungkan').click();
    await page.locator('.hs-save-warning').filter({ hasText: 'Versi akun lebih baru' }).waitFor();
    assert.equal(payload.name, 'Posko');
    await button('Tutup panel').click();
    await button('Akun Google').click();
    await button('Keluar').click();
    await button('Masuk dengan Google').waitFor();
    assert.equal(signed, false);
    assert.equal(page.url(), url);
    await page.goto(address);
    await button('Masuk dengan Google').waitFor();
    assert.equal(await field.count(), 0);
    await button('Masuk dengan Google').click();
    await field.waitFor();
    assert.equal(page.url(), address);
    console.log('Keluar, lindungi tautan proyek dan masuk kembali lulus.');
    console.log('Simpan akun, pulihkan chat, revisi proyek dan konflik antarsalinan lulus.');
    console.log('Login Google simulasi, dua pesan ke API, kegagalan tanpa balasan lokal lulus.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
