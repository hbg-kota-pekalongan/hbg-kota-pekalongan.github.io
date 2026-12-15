// Bantuan uji halaman: membuka index.html dengan server tiruan, tombol Google tiruan, dan pemeriksa galat.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const AKAR = path.resolve(__dirname, '..', '..');
const BASIS = 'http://hbg.uji/';
const SERVER = 'http://server.uji/exec';
const GSI = fs.readFileSync(path.join(AKAR, 'uji', 'gsi-palsu.js'), 'utf8');
const KONFIG = `window.HBG_KONFIG = { CLIENT_ID: 'uji.apps.googleusercontent.com', SERVER_URL: '${SERVER}' };`;

async function bukaHalaman(browser, opsi) {
  const lebar = opsi.lebar || 360;
  const ctx = await browser.newContext({ viewport: { width: lebar, height: opsi.tinggi || 740 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const galat = [];
  page.on('pageerror', (e) => galat.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') galat.push('console: ' + m.text()); });
  page.on('dialog', (d) => { galat.push('dialog bawaan browser: ' + d.message()); d.dismiss(); });
  await page.addInitScript((email) => { window.__GSI_EMAIL = email; window.HBG = { skalaJeda: 0 }; }, opsi.email);
  await page.route(BASIS + '**', (r) => {
    const u = new URL(r.request().url());
    let fp = path.join(AKAR, decodeURIComponent(u.pathname));
    if (u.pathname.endsWith('/')) fp = path.join(fp, 'index.html');
    if (u.pathname === '/konfigurasi.js') return r.fulfill({ body: KONFIG, contentType: 'application/javascript' });
    if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: 'tidak ada' });
    return r.fulfill({ path: fp });
  });
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ body: GSI, contentType: 'application/javascript' }));
  await page.route(SERVER + '*', (r) => r.fulfill(opsi.server.balas(r.request().postData())));
  await page.goto(BASIS + (opsi.jalan || ''));
  return { page, ctx, galat, lebar,
    async gantiEmail(e) { await page.evaluate((x) => { window.__GSI_EMAIL = x; }, e); },
  };
}

async function masuk(h) {
  await h.page.locator('.gsi-palsu').first().click();
}

// Tidak ada isi yang melebar keluar layar.
async function periksaLebar(h, nama) {
  const r = await h.page.evaluate(() => {
    const w = document.documentElement.clientWidth, keluar = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width && b.right > w + 1 && !el.closest('.gulir')) keluar.push(el.tagName + '.' + el.className + ' ' + Math.round(b.right));
    });
    return { sw: document.documentElement.scrollWidth, w, keluar: keluar.slice(0, 5) };
  });
  assert.ok(r.sw <= r.w && r.keluar.length === 0, `${nama}: isi keluar layar ${JSON.stringify(r)}`);
}

function tanpaGalat(h, nama) {
  assert.deepStrictEqual(h.galat, [], `${nama}: ada galat di halaman`);
}

async function tungguPesan(h, teks) {
  await h.page.locator('.pesan', { hasText: teks }).first().waitFor({ timeout: 5000 });
}

module.exports = { bukaHalaman, masuk, periksaLebar, tanpaGalat, tungguPesan, AKAR };
