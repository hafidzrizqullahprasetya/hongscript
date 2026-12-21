// Uji hubungan strip dan kalender samping di profil browser sementara.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const host = process.argv[2] || 'http://127.0.0.1:5199';

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const strip = (no) => button(no, page.locator('.hp-strips'));
  const calendar = page.locator('.hs-calendar.small');
  const selectedDay = calendar.locator('.hs-month-grid button[aria-pressed="true"]');
  const selectedRow = calendar.locator('button.hs-row[aria-current="true"]');
  const day = async (label) => {
    await calendar.locator('.hs-month-grid button[aria-pressed="true"]').filter({ hasNotText: /^$/ })
      .waitFor();
    await page.waitForFunction((text) => {
      const el = document.querySelector('.hs-calendar.small .hs-month-grid button[aria-pressed="true"]');
      return el?.getAttribute('aria-label')?.includes(text);
    }, label);
    assert.ok((await selectedDay.getAttribute('aria-label')).includes(label));
    assert.ok((await calendar.locator('.hs-pane-title h2').textContent()).includes(label));
  };
  const active = async (no) => {
    await page.waitForFunction((value) =>
      Array.from(document.querySelectorAll('.hp-strip button[aria-pressed="true"]'))
        .some((el) => el.textContent.trim() === value), no);
  };
  try {
    await page.goto(host);
    await button('Buka proyek').click();
    await button('Contoh serial').click();
    const layout = page.getByLabel('Susunan panel', { exact: true });
    await layout.selectOption('Kalender');
    await calendar.waitFor();
    const status = await page.locator('.hp-state').textContent();

    // The example has scenes 30 and 31 on 27 October, and 29B on 28 October.
    await strip('30').click();
    await day('27 Okt 2026');
    assert.match(await selectedRow.innerText(), /30.*Hutan Larangan/is);
    await strip('29B').click();
    await day('28 Okt 2026');
    await strip('31').click();
    await day('27 Okt 2026');
    assert.match(await selectedRow.innerText(), /31.*Tepi Sungai/is);
    await calendar.getByRole('button', { name: /27 Okt 2026/ }).click();
    await active('31');
    await calendar.getByRole('button', { name: /28 Okt 2026/ }).click();
    await active('29A');
    await day('28 Okt 2026');

    // Browsing an empty date or another month must not break reselecting a strip.
    await calendar.getByRole('button', { name: /31 Okt 2026/ }).click();
    assert.equal(await selectedRow.count(), 0);
    await strip('29A').click();
    await day('28 Okt 2026');
    await button('Bulan berikutnya', calendar).click();
    await strip('29A').click();
    await day('28 Okt 2026');
    await strip('6').click();
    await day('2 Nov 2026');
    await strip('30').click();
    await day('27 Okt 2026');

    // A calendar selection must reveal its strip if a board search hides it.
    await page.getByLabel('Cari strip').fill('29B');
    await calendar.getByRole('button', { name: /27 Okt 2026/ }).click();
    await active('30');
    assert.equal(await page.getByLabel('Cari strip').inputValue(), '');

    await strip('8').click();
    assert.match(await calendar.locator('.hs-pane-title').textContent(), /Belum terjadwal/);
    assert.equal(await selectedDay.count(), 0);
    assert.equal(await selectedRow.count(), 0);
    await strip('32').click();
    assert.match(await calendar.locator('.hs-pane-title').textContent(), /Cadangan/);
    await calendar.getByRole('button', { name: /26 Okt 2026/ }).click();
    await active('1');
    await day('26 Okt 2026');

    // On a narrow screen the calendar remains the selected second panel.
    await page.setViewportSize({ width: 390, height: 844 });
    await strip('30').click();
    await day('27 Okt 2026');
    assert.ok(await calendar.isVisible());
    assert.equal(await page.locator('.hp-nav [aria-current="page"]').textContent(), 'Papan');
    assert.equal(await page.locator('.hp-state').textContent(), status);

    // Open the native customizable picker where available and verify its arrow stays centered.
    await page.setViewportSize({ width: 1366, height: 900 });
    await layout.click();
    const icon = await layout.evaluate((el) => {
      if (!CSS.supports('appearance', 'base-select')) return null;
      const style = getComputedStyle(el, '::picker-icon');
      const matrix = new DOMMatrix(style.transform);
      return { open: el.matches(':open'), rotate: style.rotate, y: matrix.f, scaleY: matrix.d };
    });
    if (icon) {
      assert.equal(icon.open, true);
      assert.equal(icon.rotate, 'none');
      assert.ok(icon.y < 0 && icon.scaleY < 0, 'Panah terbuka harus tetap di tengah');
    }
    await page.keyboard.press('Escape');

    // Clicking a scheduled scene from the Calendar menu opens its Breakdown detail.
    await page.locator('.hp-nav').getByRole('button', { name: 'Kalender', exact: true }).click();
    const fullCalendar = page.locator('.hs-calendar:not(.small)').first();
    await fullCalendar.waitFor();
    await fullCalendar.getByRole('button', { name: /26 Okt 2026/ }).click();
    const agenda = fullCalendar.locator('.hs-row').filter({ hasText: 'JALAN SETAPAK DESA' });
    await agenda.click();
    await page.locator('.hp-app[data-screen="Breakdown"]').waitFor();
    assert.equal(await page.locator('.hp-detail h2').innerText(), 'Jalan Setapak Desa');
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), 'Sinkronisasi Papan dan kalender lulus');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await (process.env.CHECK_WEBKIT ? webkit : chromium).launch();
  try {
    await check(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
