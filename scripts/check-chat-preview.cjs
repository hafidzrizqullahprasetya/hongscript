// Local dev server only. The prompts use the bundled fictitious series.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.argv[2] || 'http://localhost:5174';
assert.equal(new URL(origin).hostname, 'localhost');
(async () => {
  const browser = await chromium.launch(process.env.CHECK_CHROME ? { channel: 'chrome' } : {});
  try {
    for (const width of [1420, 390, 320]) {
      const page = await browser.newPage({
        viewport: { width, height: 825 },
        reducedMotion: width === 320 ? 'reduce' : 'no-preference',
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(30000);
      const click = (name) => page.getByRole('button', { name, exact: true }).click();
      await page.goto(origin);
      await click('Buka proyek');
      await click('Contoh serial');
      if (width >= 1100) {
        const trigger = page.getByRole('button', { name: 'Tanya HongFilms', exact: true });
        await trigger.hover();
        await page.waitForTimeout(220);
        assert.notEqual(
          await trigger.evaluate((el) => getComputedStyle(el).color),
          'rgb(255, 255, 255)',
        );
      }
      await click('Tanya HongFilms');
      const latest = page.locator('.hai-latest');
      const field = page.getByLabel('Perintah untuk asisten');
      await page.route('**/api/hongfilms-ai', async (route) => {
        const input = route.request().postDataJSON();
        assert.deepEqual(
          Object.keys(input).sort(),
          input.history ? ['consent', 'history', 'mode', 'text'] : ['consent', 'mode', 'text'],
        );
        if (input.text.includes('DOOD')) {
          assert.ok(input.history.some((t) => t.question === 'coba kamu bisa tambah scene?'));
          assert.doesNotMatch(JSON.stringify(input.history), /Studio Senja|Kebun Teh|Zona Merah/);
        }
        await new Promise((resolve) => setTimeout(resolve, 350));
        const data =
          input.text === 'halo'
            ? {
                answer:
                  'Halo!\n\n- **Papan** untuk menyusun jadwal.\n- **Elemen** untuk memeriksa kebutuhan.\n- <script>test</script>',
              }
            : input.text === 'Beri 2 ide properti'
              ? {
                  answer:
                    '- **Payung Hijau** — hujan\n- **Topi Abu** — penyamaran\n\nMau saya tambahkan ke katalog proyek ini?',
                }
              : input.text === 'Buat elemen baru payung'
                ? { tool: { name: 'buat_elemen', nama: 'Payung', kategori: 'Properti', adegan: '' } }
                : input.text === 'ya buatkan'
                  ? {
                      tool: {
                        name: 'buat_elemen',
                        nama: 'Payung Hijau',
                        kategori: 'Properti',
                        adegan: '',
                      },
                    }
                  : input.text.includes('DOOD')
                    ? { tool: { name: 'buka_fitur', tujuan: 'Kode dan urutan DOOD' } }
                    : { answer: 'Periksa draf.' };
        await route.fulfill({ json: data });
      });
      const send = async (text) => {
        await field.fill(text);
        await field.press('Enter');
        await latest.locator('.hai-dots').waitFor();
        assert.equal(await field.inputValue(), '');
        await latest.locator('.hai-wait').waitFor({ state: 'detached' });
      };
      await field.focus();
      await field.hover();
      await page.waitForTimeout(700);
      assert.equal(await page.locator('.hc-tip').count(), 0);
      await field.fill('halo');
      await field.press('Enter');
      await click('Hentikan');
      assert.equal(await field.inputValue(), 'halo');
      await send('halo');
      const typing = latest.locator('.hai-typing');
      {
        await typing.waitFor();
        await typing.getByText('Halo!', { exact: true }).waitFor();
        const prefix = await typing.innerText();
        assert.equal(
          await typing
            .locator('.hai-answer > :last-child')
            .evaluate((el) => getComputedStyle(el, '::after').content),
          'none',
        );
        assert.ok(!prefix.includes('kebutuhan.'));
        assert.ok(!prefix.includes('**'));
      }
      await click('Tampilkan jawaban lengkap');
      await typing.waitFor({ state: 'detached' });
      assert.equal(await latest.locator('li').count(), 3);
      assert.equal(await latest.locator('script').count(), 0);
      assert.equal(await latest.locator('strong').count(), 2);
      assert.doesNotMatch(await latest.innerText(), /Lihat contoh lain/);
      assert.equal(await page.getByRole('button', { name: 'Teks bertahap' }).count(), 0);
      await send('Ubah lokasi adegan 1 jadi Pasar Solo. Ubah unit adegan 1 jadi Unit B.');
      await latest.locator('.hai-window').waitFor();
      assert.equal(await latest.locator('.hai-target [name=location]').count(), 1);
      const box = await latest.locator('.hai-window').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      await click('Isian berikutnya');
      await latest.locator('.hai-target [name=unit]').waitFor();
      await click('Buang usulan dan mulai lagi');
      await send('coba kamu bisa tambah scene?');
      const quick = latest.getByRole('form', { name: 'Adegan baru' });
      await quick.getByLabel('Tempat dalam cerita').fill('Studio Senja');
      await quick.getByLabel('Durasi (menit)').fill('45');
      await field.fill('emang format isinya apa aja');
      await field.press('Enter');
      await latest
        .getByText(/INT\/EXT/)
        .first()
        .waitFor();
      await latest.locator('.hai-typing').waitFor({ state: 'detached' });
      assert.equal(await quick.getByLabel('Tempat dalam cerita').inputValue(), 'Studio Senja');
      assert.equal(await quick.getByLabel('Durasi (menit)').inputValue(), '45');
      await click('Tambahkan adegan');
      await latest.locator('.hai-typing').waitFor({ state: 'detached' });
      assert.match(await latest.innerText(), /ditambahkan di Studio Senja/);
      await send('Tolong bukain tab DOOD dong');
      await page.locator('[data-tab="DOOD"].hai-destination').waitFor();
      if (width < 1100) await click('Tanya HongFilms');
      await latest.getByText('DOOD', { exact: true }).waitFor();
      await send('Beri 2 ide properti');
      await send('ya buatkan');
      if (width < 1100) await click('Tanya HongFilms');
      await latest.getByText(/Draf diperbarui/).waitFor();
      if (width >= 1100) {
        await page.locator('.hs-elements .hs-list .hai-destination').waitFor();
        await field.fill('Pesan belum dikirim');
        for (const name of ['Papan', 'Breakdown', 'Kalender', 'DOOD', 'Laporan', 'Elemen']) {
          await page.locator('[data-tab="' + name + '"]').click();
          assert.equal(await field.inputValue(), 'Pesan belum dikirim');
          assert.equal(await latest.getByText('ya buatkan').count(), 1);
          assert.equal(
            await page.locator('.hai-past').filter({ hasText: 'Tolong bukain tab DOOD dong' }).count(),
            1,
          );
        }
        await click('Tutup panel');
        await click('Tanya HongFilms');
        assert.equal(await field.inputValue(), 'Pesan belum dikirim');
        assert.equal(await latest.getByText('ya buatkan').count(), 1);
        await field.fill('halo');
        await field.press('Enter');
        await page.locator('[data-tab="Breakdown"]').click();
        await latest.getByText('Halo!', { exact: true }).waitFor();
        await field.fill('Buat elemen baru');
        await field.press('Enter');
        await latest.locator('.hai-choices').waitFor();
        await page.locator('[data-tab="Papan"]').click();
        await field.fill('payung');
        await field.press('Enter');
        await click('Tutup panel');
        await page.locator('.hai-notice button').filter({ hasText: 'Selesai' }).click();
        await page
          .locator('.hs-elements .hs-list [aria-pressed=true]')
          .filter({ hasText: 'Payung' })
          .waitFor();
        await field.fill('Tautkan itu ke adegan 1');
        await field.press('Enter');
        await click('Terapkan ke draf');
        await page
          .locator('.hs-elements .hs-list [aria-pressed=true]')
          .filter({ hasText: '1 adegan' })
          .waitFor();
        await click('Urungkan');
        await page
          .locator('.hs-elements .hs-list [aria-pressed=true]')
          .filter({ hasText: '0 adegan' })
          .waitFor();
        await click('Sesi baru');
        await field.waitFor();
        assert.equal(await page.locator('.hai-past').count(), 0);
        await field.fill('dipapan ada apa');
        await field.press('Enter');
        await latest.getByText('Status papan').waitFor();
        await click('Riwayat');
        await page.locator('.hai-session-menu > button:not([aria-current])').first().click();
        await page.locator('.hai-past').first().waitFor();
        await click('Hapus sesi');
        await click('Batal');
        await click('Hapus sesi');
        await click('Ya, hapus sesi');
        await click('Riwayat');
        await page.locator('.hai-session-menu > button').first().waitFor();
        assert.equal(await page.locator('.hai-session-menu > button').count(), 1);
        await page.locator('.hai-session-menu > button').click();
        await page.locator('.hai-past').getByText('Status papan').waitFor();
      }
      assert.doesNotMatch(
        await page.locator('.hai-panel').innerText(),
        /Mau mengubah apa|Periksa pilihan di/,
      );
      assert.deepEqual(errors, []);
      console.log('Percakapan, pratinjau, pembatalan dan DOOD lulus', width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
