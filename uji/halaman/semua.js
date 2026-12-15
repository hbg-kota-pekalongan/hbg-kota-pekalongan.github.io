// Menjalankan semua uji halaman: node uji/halaman/semua.js [nama...]
const { chromium } = require('playwright');
const DAFTAR = ['daftar', 'guru', 'ks-pic', 'rekap-admin'];

(async () => {
  const pilih = process.argv.slice(2);
  const browser = await chromium.launch();
  let gagal = 0;
  for (const nama of DAFTAR) {
    if (pilih.length && !pilih.includes(nama)) continue;
    let uji;
    try { uji = require('./' + nama); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && !pilih.length) continue; throw e; }
    for (const [judul, fn] of Object.entries(uji)) {
      try { await fn(browser); console.log('ok   ' + nama + ': ' + judul); } catch (e) { gagal++; console.log('GAGAL ' + nama + ': ' + judul + '\n      ' + String(e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
    }
  }
  await browser.close();
  console.log(gagal ? `# gagal ${gagal}` : '# semua lulus');
  process.exit(gagal ? 1 : 0);
})();
