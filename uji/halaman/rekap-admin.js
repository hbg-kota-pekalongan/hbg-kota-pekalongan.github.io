const assert = require('assert');
const fs = require('fs');
const { buatServerPalsu } = require('../server-palsu');
const { siapkanAkun } = require('../bantu');
const { bukaHalaman, masuk, periksaLebar, tanpaGalat, tungguPesan } = require('./bantu');

const B = '2026-12';
const T1 = { kode: '4827', baru: ['a', 'b', 'c'], tanya: ['d', 'e'], bawa: 'f' };

function kota() {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks1@contoh.id', 'KS', '10000001', { nama: 'Kepala Satu' });
  siapkanAkun(s, 'ks3@contoh.id', 'KS', '10000003', { nama: 'Kepala Tiga' });
  const g1 = siapkanAkun(s, 'g1@contoh.id', 'GURU', '10000001', { nama: 'Guru Satu', kepegawaian: 'PNS', nip: '197501052000031001' });
  s.panggil('ks1@contoh.id', 'putuskanAkun', { idAkun: g1.id, setuju: true });
  s.panggil('g1@contoh.id', 'kirimTahap', { bulan: B, tahap: 1, isian: T1 });
  siapkanAkun(s, 'p@contoh.id', 'PENGAWAS', '', { nama: 'Pengawas Contoh' });
  const d = siapkanAkun(s, 'dinas@contoh.id', 'DINAS', '', { nama: 'Petugas Dinas' });
  s.panggil(s.SUPER, 'putuskanAkun', { idAkun: d.id, setuju: true });
  return s;
}

module.exports = {
  'admin: tema, persetujuan pengawas, binaan; pengawas melihat binaannya': async (browser) => {
    const s = kota();
    const ad = await bukaHalaman(browser, { server: s, email: s.SUPER, lebar: 1280 });
    const a = ad.page;
    await masuk(ad);
    await a.getByRole('heading', { name: 'Atur tema bulan' }).waitFor();
    await a.selectOption('#temaBulan', '2027-01');
    await a.fill('#temaJudul', 'Tema Januari');
    for (const [i, t] of ['2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27'].entries()) await a.fill('#temaTgl' + (i + 1), t);
    await a.fill('#temaKode', '1234');
    await a.click('#simpanTema');
    await tungguPesan(ad, 'Tema tersimpan');
    await a.getByText('Januari 2027: Tema Januari').waitFor();
    assert.strictEqual(s.panggil('g1@contoh.id', 'saya', { bulan: '2027-01' }).tema.judul, 'Tema Januari');

    await a.locator('#tabAdmin [data-tab="setuju"]').click();
    await a.getByText('Pengawas Contoh').waitFor();
    await a.locator('[data-setuju="1"]').first().click();
    await tungguPesan(ad, 'Disetujui');

    await a.locator('#tabAdmin [data-tab="tunjuk"]').click();
    await a.fill('#cariAkun', 'Pengawas');
    await a.click('#cari');
    await a.locator('[data-binaan]').click();
    await a.locator('#daftarBinaan input[value="10000001"]').check();
    await a.click('#okBinaan');
    await tungguPesan(ad, 'Sekolah binaan tersimpan');
    for (const t of ['tema', 'setuju', 'tunjuk', 'sekolah', 'ks', 'admin']) {
      await a.locator(`#tabAdmin [data-tab="${t}"]`).click();
      await a.waitForTimeout(150);
      await periksaLebar(ad, 'admin laptop ' + t);
    }
    tanpaGalat(ad, 'admin');
    await ad.ctx.close();

    const pg = await bukaHalaman(browser, { server: s, email: 'p@contoh.id' });
    const p = pg.page;
    await masuk(pg);
    await p.getByRole('heading', { name: 'Per sekolah' }).waitFor();
    const sekolah = await p.locator('table').first().locator('td:first-child').allTextContents();
    assert.deepStrictEqual(sekolah, ['SD Negeri Contoh 1']);
    await p.getByText('Guru Satu, S.Pd.').waitFor();
    await periksaLebar(pg, 'pengawas');
    for (const t of ['daftar', 'acc', 'tahu']) {
      await p.locator(`#tabPantau [data-tab="${t}"]`).click();
      await p.waitForTimeout(150);
      await periksaLebar(pg, 'pengawas ' + t);
    }
    tanpaGalat(pg, 'pengawas');
    await pg.ctx.close();
  },

  'Dinas melihat rekap kota dan mengunduh CSV tanpa data pribadi': async (browser) => {
    const s = kota();
    const h = await bukaHalaman(browser, { server: s, email: 'dinas@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByRole('heading', { name: 'Per jenjang' }).waitFor();
    await p.getByRole('heading', { name: 'Per kecamatan' }).waitFor();
    await periksaLebar(h, 'rekap dinas 360');
    const [unduh] = await Promise.all([p.waitForEvent('download'), p.click('#unduhCsv')]);
    assert.strictEqual(unduh.suggestedFilename(), 'rekap-hbg-2026-12.csv');
    const isi = fs.readFileSync(await unduh.path(), 'utf8');
    assert.ok(isi.includes('Nama;Sekolah;Kecamatan;Gugus/MGMP;Tahap 1;Tahap 2;Tahap 3;Tahap 4;Capaian'));
    assert.ok(!isi.includes('@') && !isi.includes('197501052000031001'));
    tanpaGalat(h, 'dinas');
    await h.ctx.close();
  },

  'semua tampilan admin muat di ponsel 360 px': async (browser) => {
    const s = kota();
    const h = await bukaHalaman(browser, { server: s, email: s.SUPER });
    const p = h.page;
    await masuk(h);
    await p.getByRole('heading', { name: 'Atur tema bulan' }).waitFor();
    for (const t of ['tema', 'setuju', 'tunjuk', 'sekolah', 'ks', 'admin']) {
      await p.locator(`#tabAdmin [data-tab="${t}"]`).click();
      await p.waitForTimeout(150);
      await periksaLebar(h, 'admin 360 ' + t);
    }
    await p.locator('#menu [data-tab="rekap"]').click();
    await p.getByRole('heading', { name: 'Per jenjang' }).waitFor();
    await periksaLebar(h, 'rekap admin 360');
    tanpaGalat(h, 'admin 360');
    await h.ctx.close();
  },
};
