// Uji lokal dengan profil sementara. Gunakan CHECK_WEBKIT=1 untuk WebKit.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const host = process.argv[2] || 'http://localhost:5188';
async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 400 ? 740 : 860 },
    reducedMotion: 'reduce',
  });
  const errors = [],
    seen = new Set();
  let inspected = 0,
    guided = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(4500);
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root = page) => button(name, root).click();
  const modal = page.locator('.popup,.hai-panel');
  const sheet = page.locator('.hc-sheet');
  const nav = page.locator('.hp-nav');
  const tab = (name) => click(name, nav);
  const dismiss = async () => {
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
  };
  const screenshot = async (id) => {
    if (process.env.HS_QC_DIR)
      await page.screenshot({ path: path.join(process.env.HS_QC_DIR, id + width + '.png') });
  };
  async function inspect(label, locate) {
    const root = (await modal.count()) ? modal : page.locator('.hs-home,.hp-app');
    seen.add(label);
    const report = await root.evaluate(async (root) => {
      const visible = (e) =>
        e.getClientRects().length > 0 &&
        getComputedStyle(e).visibility !== 'hidden' &&
        !e.closest('details:not([open]) > :not(summary),[hidden]');
      const controls = Array.from(
        root.querySelectorAll('button,summary,input:not([type=hidden]),textarea,select'),
      ).filter(visible);
      const missing = controls
        .filter((c) => !c.getAttribute('aria-description')?.trim())
        .map((c) => c.outerHTML.slice(0, 120));
      const clipped = Array.from(
        root.querySelectorAll(
          '.hc-route,.hc-route button,.hs-home-bar,.hp-status,.hf-index button,.line:first-child,.hs-tools button',
        ),
      )
        .filter((c) => visible(c) && c.scrollWidth > c.clientWidth + 2)
        .map((c) => c.className || c.textContent);
      const fields = controls.filter((c) => c.matches('input,textarea,select'));
      const examples = [];
      const bar = root.querySelector('.hc-guide');
      let checked = 0;
      for (const field of fields) {
        const sample = field.dataset.example?.trim();
        if (!sample) missing.push(field.outerHTML.slice(0, 120));
        else examples.push(sample);
        if (!bar || field.matches(':disabled') || field.tabIndex < 0) continue;
        field.focus({ preventScroll: true });
        if (document.activeElement !== field) continue;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (
          !visible(bar) ||
          !bar.textContent.includes(sample) ||
          !bar.textContent.includes(field.getAttribute('aria-description')) ||
          bar.scrollWidth > bar.clientWidth + 1
        ) {
          missing.push({
            field: field.getAttribute('name') || field.getAttribute('aria-label'),
            sample,
            text: bar.textContent,
          });
        }
        checked++;
      }
      return { n: controls.length, missing, clipped, examples, checked };
    });
    assert.deepEqual(report.missing, [], label + ' kontrol tanpa penjelasan');
    assert.deepEqual(report.clipped, [], label + ' terpotong');
    inspected += report.n;
    guided += report.checked;
    await click('Fungsi tombol', root);
    await sheet.waitFor();
    assert.ok(await sheet.locator('.hc-results button').count(), label);
    assert.ok(
      await sheet.evaluate(
        (n) =>
          n.scrollWidth <= n.clientWidth + 1 && n.getBoundingClientRect().bottom <= innerHeight + 1,
      ),
      label,
    );
    const help = await sheet.locator('.hc-results').textContent();
    for (const example of report.examples)
      assert.ok(help.includes(example), label + ' tidak memuat contoh ' + example);
    const unknown = await sheet.locator('.hc-results strong').allTextContents();
    assert.ok(!unknown.includes('Isian'), label + ' kolom tanpa nama');
    if (['Beranda', 'Papan', 'Edit', 'Laporan'].includes(label)) await screenshot('help-' + label);
    if (locate) {
      await sheet.getByRole('searchbox').fill(locate);
      await click('Tunjukkan ' + locate, sheet);
      await sheet.waitFor({ state: 'detached' });
      await root.locator('[data-help-target]').last().waitFor();
    } else {
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'detached' });
    }
    assert.ok(await root.isVisible(), label + ' tertutup saat kembali dari bantuan');
  }
  try {
    await page.goto(host, { timeout: 30000 });
    await button('Buat proyek').waitFor();
    await inspect('Beranda', 'Buat proyek');
    assert.equal(await modal.count(), 0);
    if (width > 800) {
      await button('Buat proyek').hover();
      await page.waitForTimeout(700);
      assert.equal(await page.locator('.hc-tip').count(), 0);
      assert.match(await button('Buat proyek').getAttribute('aria-description'), /zona waktu/);
    }
    const stages = ['Breakdown', 'Elemen', 'Papan', 'Kalender', 'DOOD', 'Laporan'];
    const navOrder = ['Breakdown', 'Papan', 'Elemen', 'Kalender', 'DOOD', 'Laporan'];
    for (const [i, n] of stages.entries()) {
      await click(n, page.locator('.hc-route'));
      assert.match(
        await modal.locator('.hf-reader-body').innerText(),
        new RegExp('Bab ' + [4, 6, 7, 10, 14, 15][i] + ' dari 18', 'i'),
      );
      if (i === 0) await inspect('Buku');
      await dismiss();
    }
    await click('Buat proyek');
    await modal.locator('[name=title]').fill('Pagi di Bandung');
    await inspect('Proyek baru', 'Buat proyek');
    assert.equal(await modal.locator('[name=title]').inputValue(), 'Pagi di Bandung');
    await click('Batal', modal);
    await inspect('Konfirmasi');
    await click('Buang perubahan', modal);
    await click('Buka proyek');
    await inspect('Proyek lokal');
    await click('Contoh serial', modal);
    await nav.waitFor();
    assert.deepEqual(
      await nav.locator('button').evaluateAll(
        (buttons, count) => buttons.slice(0, count).map((button) => button.textContent.trim()),
        navOrder.length,
      ),
      navOrder,
      'Urutan navigasi harus menempatkan Papan sebelum Elemen',
    );
    for (const name of navOrder) {
      await tab(name);
      await inspect(name, name === 'Papan' ? 'Tampilan strip' : undefined);
      if (name === 'Breakdown') {
        assert.equal(await button('Impor naskah').count(), 1);
        for (const shortcut of [
          'Jumlah & hitung harian',
          'Info layar & cahaya',
          'Detail pemakaian elemen',
        ])
          assert.equal(await button(shortcut).count(), 0, `${shortcut} tidak lagi menjadi pintasan`);
        for (const act of [
          'Tambah adegan',
          'Edit',
          'Salin',
          'Pecah',
          'Tambah elemen',
          'Impor naskah',
        ]) {
          await click(act);
          await modal.waitFor();
          await inspect(act);
          if (act === 'Tambah elemen') {
            const add = modal.locator('.hs-bank-new');
            if (!(await add.evaluate((d) => d.open))) await add.locator('summary').click();
            await inspect('Formulir elemen baru', 'Nama elemen atau karakter');
          }
          if (act === 'Tambah adegan' || act === 'Edit') {
            const detail = button('Detail produksi', modal);
            if ((await detail.getAttribute('aria-expanded')) === 'false') await detail.click();
            await inspect(act + ' · Detail produksi', 'Lokasi syuting');
          }
          await dismiss();
        }
        if (width > 800) {
          await click('Impor naskah');
          await modal.locator('textarea').fill('112 INT. DAPUR - PAGI\n113 EXT. HALTE - SIANG');
          await click('Tinjau naskah');
          await modal.locator('input[type=checkbox]').first().waitFor();
          assert.equal(await modal.locator('.hs-duration').count(), 0, 'Impor tidak meminta durasi perkiraan');
          assert.equal(await modal.getByLabel('Scene', { exact: true }).count(), 2, 'Impor memakai label Scene');
          await inspect('Tinjau naskah');
          await dismiss();
        }
      }
      if (name === 'Papan') {
        if (width > 1000) {
          // Check both edges of toolbar, menu, sidebar and phone breakpoints.
          const original = page.viewportSize();
          for (const w of [
            320, 375, 390, 600, 690, 691, 720, 768, 779, 780, 800, 849, 850, 980, 981, 1024, 1149,
            1150, 1440,
          ]) {
            await page.setViewportSize({ width: w, height: original.height });
            const clipped = await page
              .locator('.hp-toolbar,.hp-status,.hp-top,.hp-nav')
              .evaluateAll((nodes) =>
                nodes.filter((el) => el.scrollWidth > el.clientWidth + 2).map((el) => el.className),
              );
            assert.deepEqual(clipped, [], 'Baris tombol terpotong di ' + w);
            assert.equal(await button('Pindah').count(), 1, 'Pindah harus tersedia sekali di ' + w);
            assert.equal(
              await button('Fungsi tombol').count(),
              1,
              'Bantuan harus terlihat di ' + w,
            );
          }
          await page.setViewportSize(original);
          await page.locator('.hp-strip[data-active=true]').first().click({ button: 'right' });
          await button('Pindahkan strip', modal).waitFor();
          await dismiss();
        }
        await click('Tampilan strip');
        await page.locator('.hp-view-controls').waitFor();
        await inspect('Tampilan papan');
        await click('Tutup tampilan papan');
        for (const act of ['Papan utama', '1 kendala']) {
          await click(act);
          await modal.waitFor();
          await inspect(act);
          await dismiss();
        }
        for (const act of [
          'Pindahkan strip',
          'Tutup hari',
          'Bagi hari otomatis',
          'Urutkan strip',
          'Atur unit',
          'Duplikat adegan',
          'Informasi tambahan',
          'Cari dan ganti',
          'Tambah banner',
          'Subpapan',
        ]) {
          const direct = {
            'Pindahkan strip': 'Pindah',
            'Urutkan strip': 'Urutkan',
            'Tambah banner': 'Banner',
            'Tutup hari': 'Akhiri hari',
            Subpapan: 'Subpapan',
          }[act];
          if (direct && (await button(direct).first().isVisible()))
            await button(direct).first().click();
          else {
            await click('Aksi strip');
            if (act === 'Bagi hari otomatis') await inspect('Aksi strip');
            await click(act === 'Tutup hari' ? 'Akhiri hari' : act, modal);
          }
          await page.locator('.popup:not([data-tool="Aksi strip"])').waitFor();
          await inspect(act);
          await dismiss();
        }
      }
      if (name === 'Kalender') {
        // This project has H4 on October 29 and H5 on November 2.
        const month = page.locator('.hs-month-grid');
        await click('Bulan berikutnya');
        assert.match(await month.innerText(), /\bH5\b/);
        assert.doesNotMatch(await month.innerText(), /\bH4\b/);
        await click('Bulan sebelumnya');
        assert.equal(await month.locator('[aria-pressed=true] b').innerText(), '1');
        assert.match(await month.innerText(), /\bH4\b/);
        assert.doesNotMatch(await month.innerText(), /\bH5\b/);
        await click('Hari aktif');
        for (const act of ['Agenda', 'Hari kerja']) {
          await click(act);
          await modal.waitFor();
          await inspect(act);
          await dismiss();
        }
      }
      if (name === 'Elemen') {
        for (const act of [
          'Kategori baru',
          'Elemen baru',
          'Edit',
          'Red Flag',
          'Tautkan',
          'Acuan',
          'Kelola ID',
          'Gabungkan',
        ]) {
          await click(act, page.locator('.hs-elements'));
          await modal.waitFor();
          await inspect('Elemen ' + act);
          await dismiss();
        }
      }
      if (name === 'DOOD') {
        await click('Kode & urutan');
        await modal.waitFor();
        await inspect('Kode');
        await dismiss();
        await page.locator('.hs-matrix button[title]').first().click();
        await modal.waitFor();
        await inspect('Aturan kerja');
        await dismiss();
        await click('Tanggal di kiri');
        await inspect('Transpose');
      }
      if (name === 'Laporan') {
        for (let i = 0; i < 12; i++) {
          if (await page.locator('.hs-report-picker').isVisible())
            await page.locator('.hs-report-picker').selectOption(String(i));
          else await page.locator('.hs-reports .hs-list button').nth(i).click();
          await inspect('Laporan ' + (i + 1));
        }
        await click('Pratinjau cetak');
        await modal.waitFor();
        await inspect('Pratinjau');
        await dismiss();
      }
    }
    await click('Panduan penjadwalan');
    await inspect('Panduan');
    await dismiss();
    await click('Tanya HongFilms');
    await inspect('Asisten');
    await dismiss();
    const url = new URL(page.url());
    const hasAccount = ["http:", "https:"].includes(url.protocol);
    for (const action of [
      'Gunakan sebagai templat',
      'Kelola papan',
      ...(hasAccount ? ['Ruang kerja'] : []),
      'Cadangkan proyek',
      'Tutup proyek',
    ]) {
      await click('Menu proyek');
      if (action === 'Kelola papan') {
        assert.equal(await button('Ruang kerja', modal).count(), Number(hasAccount));
        await inspect('Menu');
      }
      await click(action, modal);
      await page.locator('.popup:not([data-tool="Menu proyek"])').waitFor();
      await inspect(action);
      await dismiss();
    }
    await click('Menu proyek');
    await modal.locator('.hs-command-search').click();
    await page.locator('.choices button').first().waitFor();
    await inspect('Pencarian');
    if (!hasAccount)
      assert.equal(
        await modal.locator('.choices').getByText('Ruang kerja', { exact: true }).count(),
        0,
      );
    await modal.getByRole('searchbox').fill('29B');
    await page.keyboard.press('Enter');
    await modal.waitFor({ state: 'detached' });
    assert.equal(await nav.locator('[aria-current]').textContent(), 'Breakdown');
    assert.equal(await page.locator('.hp-title strong').textContent(), '29B');
    await click('Menu proyek');
    await modal.locator('.hs-command-search').click();
    await modal.getByRole('searchbox').fill('Red Flag');
    await modal
      .getByRole('button', { name: /Baca · .*Red Flag/i })
      .first()
      .click();
    await modal.locator('.hf-item[data-current]').waitFor();
    assert.match(await modal.locator('.hf-item[data-current]').innerText(), /Red Flag/i);
    await dismiss();
    assert.equal(await nav.locator('[aria-current]').textContent(), 'Breakdown');
    assert.deepEqual(errors, []);
    console.log(
      width,
      seen.size,
      'tampilan',
      inspected,
      'kontrol teramati',
      guided,
      'isian difokuskan',
    );
  } catch (err) {
    console.error(width, [...seen].slice(-3), errors);
    await screenshot('fail');
    throw err;
  } finally {
    await page.close();
  }
}
(async () => {
  const b = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch(process.env.CHECK_CHROME ? {channel:'chrome'} : {});
  try {
    for (const w of process.env.HS_WIDTH ? [Number(process.env.HS_WIDTH)] : [1366, 390, 320])
      await check(b, w);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
