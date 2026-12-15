const assert = require('assert');
const { buatServerPalsu } = require('../server-palsu');
const { siapkanAkun } = require('../bantu');
const { bukaHalaman, masuk, periksaLebar, tanpaGalat, tungguPesan } = require('./bantu');

async function daftarGuru(browser, lebar) {
  const s = buatServerPalsu();
  const h = await bukaHalaman(browser, { lebar, server: s, email: 'guru.baru@contoh.id' });
  const p = h.page;
  await masuk(h);
  await p.getByRole('button', { name: /Guru/ }).first().click();
  await p.fill('#npsn', '10000002');
  await p.click('#cekNpsn');
  await p.getByText('SD Negeri Contoh 2').waitFor();
  await periksaLebar(h, 'npsn ' + lebar);
  await p.click('#cekNpsn');
  await p.fill('#nm', 'Sri Contoh');
  await p.fill('#gb', 'S.Pd.');
  await p.selectOption('#stt', 'PNS');
  await p.fill('#nip', '197501052000031001');
  assert.strictEqual(await p.textContent('#tglTeks'), '5 Januari 1975');
  await p.fill('#tmp', 'Kota Contoh');
  await periksaLebar(h, 'data diri ' + lebar);
  await p.click('#kirimDaftar');
  await p.getByText('Menunggu persetujuan Kepala Sekolah').waitFor();
  await p.getByText('Minggu 1').first().waitFor();
  await periksaLebar(h, 'jalur menunggu ' + lebar);
  tanpaGalat(h, 'daftar guru');
  await h.ctx.close();
}

module.exports = {
  'guru mendaftar di ponsel 360 px': (b) => daftarGuru(b, 360),
  'guru mendaftar di laptop': (b) => daftarGuru(b, 1280),

  'kalender tanggal lahir dan status non-PNS': async (browser) => {
    const s = buatServerPalsu();
    const h = await bukaHalaman(browser, { server: s, email: 'pengawas.baru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByRole('button', { name: /Pengawas/ }).click();
    await p.fill('#nm', 'Pengawas Contoh');
    await p.selectOption('#stt', 'GTY');
    await p.fill('#tmp', 'Kota Contoh');
    await p.click('#tglBtn');
    await p.getByRole('button', { name: '1980', exact: true }).click();
    await p.getByRole('button', { name: 'Mar', exact: true }).click();
    await p.locator('[data-h="7"]').click();
    assert.strictEqual(await p.textContent('#tglTeks'), '7 Maret 1980');
    await p.click('#kirimDaftar');
    await p.getByText('menunggu persetujuan Admin Dinas').waitFor();
    tanpaGalat(h, 'kalender');
    await h.ctx.close();
  },

  'KS kedua ditolak dengan pesan di layar': async (browser) => {
    const s = buatServerPalsu();
    siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
    const h = await bukaHalaman(browser, { server: s, email: 'ks2@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByRole('button', { name: /Kepala Sekolah/ }).click();
    await p.fill('#npsn', '10000001');
    await p.click('#cekNpsn');
    await p.getByText('sudah punya Kepala Sekolah').waitFor();
    await p.click('#cekNpsn');
    await tungguPesan(h, 'kode serah terima');
    await periksaLebar(h, 'KS kedua');
    tanpaGalat(h, 'KS kedua');
    await h.ctx.close();
  },

  'belum dipasang: tidak memanggil server': async (browser) => {
    const s = buatServerPalsu();
    const h = await bukaHalaman(browser, { server: s, email: 'x@contoh.id' });
    await h.page.route('http://hbg.uji/konfigurasi.js', (r) => r.fulfill({ body: "window.HBG_KONFIG={CLIENT_ID:'',SERVER_URL:''};", contentType: 'application/javascript' }));
    await h.page.reload();
    await h.page.getByText('Aplikasi belum dipasang').waitFor();
    tanpaGalat(h, 'belum dipasang');
    await h.ctx.close();
  },
};
