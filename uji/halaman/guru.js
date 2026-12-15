const assert = require('assert');
const { buatServerPalsu, JAM } = require('../server-palsu');
const { siapkanAkun, isianDaftar } = require('../bantu');
const { bukaHalaman, masuk, periksaLebar, tanpaGalat, tungguPesan } = require('./bantu');

const B = '2026-12';

// KS 10000001 aktif, guru aktif di sekolah itu, PIC gugus G1 dari sekolah 10000002.
function siapkan() {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const guru = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001', { nama: 'Sri Contoh' });
  s.panggil('ks@contoh.id', 'putuskanAkun', { idAkun: guru.id, setuju: true });
  s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000002'));
  const pic = siapkanAkun(s, 'pic@contoh.id', 'GURU', '10000002');
  s.panggil('ks2@contoh.id', 'putuskanAkun', { idAkun: pic.id, setuju: true });
  s.g.MEMO_ = {};
  s.g.ubah_('AKUN', s.g.akunId_(pic.id)._baris, { picGugus: 'G1' });
  return { s, guru };
}

async function isiTahap1(p) {
  await p.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
  await p.fill('#kode', '4827');
  for (const [i, v] of ['PID membuat fokus', 'Video pendek', 'Gambar bergerak'].entries()) await p.fill('#baru' + i, v);
  await p.fill('#tanya0', 'Bila listrik padam?');
  await p.fill('#tanya1', 'Berapa menit?');
  await p.fill('#bawa', 'Mencoba PID untuk apersepsi');
  await p.click('#kirimTahap');
}

module.exports = {
  'guru menuntaskan jalur sampai sertifikat dan verifikasi': async (browser) => {
    const { s, guru } = siapkan();
    const h = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByText('Contoh tema').waitFor();
    await isiTahap1(p);
    await tungguPesan(h, 'Capaian bertambah 25%');
    await p.locator('#capaian', { hasText: '25%' }).waitFor();
    assert.strictEqual(await p.getByRole('button', { name: /Kirim rencana/ }).count(), 0, 'tahap 3 masih terkunci');
    s.panggil('pic@contoh.id', 'simpanHadir', { bulan: B, hadir: [guru.id] });
    s.panggil('pic@contoh.id', 'simpanTugas', { bulan: B, teks: 'Coba video pendek' });
    await p.selectOption('#pilihBulan', B);
    await p.getByText('Coba video pendek').waitFor();
    await p.getByRole('button', { name: 'Saya terima tugas ini' }).click();
    await p.locator('#capaian', { hasText: '50%' }).waitFor();
    await p.getByRole('button', { name: 'Kirim rencana ke Kepala Sekolah' }).click();
    await p.fill('#apa', 'Apersepsi video pendek');
    await p.fill('#kelas', 'Kelas 4');
    await p.fill('#kapan', 'Selasa');
    await p.click('#kirimTahap');
    await p.getByText('Menunggu ACC Kepala Sekolah').first().waitFor();
    s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, idAkun: guru.id, keputusan: 'SETUJU' });
    await p.selectOption('#pilihBulan', B);
    await p.locator('#capaian', { hasText: '75%' }).waitFor();
    await p.getByRole('button', { name: 'Kirim tautan bukti dan refleksi' }).click();
    await p.fill('#tautan', 'https://drive.google.com/contoh');
    await p.check('#dapatDibuka');
    for (const k of ['jembatan', 'peristiwa', 'perasaan', 'pembelajaran', 'penerapan']) await p.fill('#' + k, 'Isi ' + k);
    await p.click('#kirimTahap');
    await p.getByText('Menunggu diketahui Kepala Sekolah').first().waitFor();
    await periksaLebar(h, 'jalur 75%');
    s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 4, idAkun: guru.id, keputusan: 'SETUJU' });
    await p.selectOption('#pilihBulan', B);
    await p.locator('#capaian', { hasText: '100%' }).waitFor();
    await p.getByRole('button', { name: 'Lihat sertifikat' }).click();
    const kode = (await p.textContent('#kodeSerti')).trim();
    assert.match(kode, /^[A-HJ-NP-Z2-9]{8}$/);
    await p.locator('.serti .nm', { hasText: 'Sri Contoh, S.Pd.' }).waitFor();
    await periksaLebar(h, 'sertifikat');
    tanpaGalat(h, 'jalur guru');

    await p.goto('http://hbg.uji/verifikasi.html?kode=' + kode);
    await p.getByText('Sah', { exact: true }).waitFor();
    await p.getByRole('heading', { name: 'Sri Contoh, S.Pd.' }).waitFor();
    await p.fill('#kode', 'ZZZZZZZZ');
    await p.click('#cek');
    await p.getByText('Tidak ditemukan').waitFor();
    await periksaLebar(h, 'verifikasi');
    tanpaGalat(h, 'verifikasi');
    await h.ctx.close();
  },

  'sesi habis saat mengisi: masuk lagi, isian tetap, terkirim': async (browser) => {
    const { s } = siapkan();
    const h = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByText('Contoh tema').waitFor();
    await p.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
    await p.fill('#baru0', 'Catatan yang tidak boleh hilang');
    s.maju(6 * JAM + 60000);
    s.atur(Date.parse('2026-12-03T10:00:00Z'));
    await p.fill('#kode', '4827');
    for (const i of [1, 2]) await p.fill('#baru' + i, 'Hal ' + i);
    await p.fill('#tanya0', 'a'); await p.fill('#tanya1', 'b'); await p.fill('#bawa', 'c');
    await p.click('#kirimTahap');
    await p.getByRole('heading', { name: 'Masuk lagi' }).waitFor();
    assert.strictEqual(await p.inputValue('#baru0'), 'Catatan yang tidak boleh hilang');
    await p.locator('#tombolGoogleLagi .gsi-palsu').click();
    await tungguPesan(h, 'Capaian bertambah 25%');
    s.masuk('guru@contoh.id');
    const isian = s.panggil('guru@contoh.id', 'saya').tahap[0].isian;
    assert.strictEqual(isian.baru[0], 'Catatan yang tidak boleh hilang');
    tanpaGalat(h, 'sesi habis');
    await h.ctx.close();
  },

  'sesi habis lalu masuk dengan akun Google lain: isian tidak dikirim atas nama akun itu': async (browser) => {
    const { s } = siapkan();
    const h = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByText('Contoh tema').waitFor();
    await p.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
    s.maju(6 * JAM + 60000);
    s.atur(Date.parse('2026-12-03T10:00:00Z'));
    await p.fill('#kode', '4827');
    for (const i of [0, 1, 2]) await p.fill('#baru' + i, 'Hal ' + i);
    await p.fill('#tanya0', 'a'); await p.fill('#tanya1', 'b'); await p.fill('#bawa', 'c');
    await p.click('#kirimTahap');
    await p.getByRole('heading', { name: 'Masuk lagi' }).waitFor();
    await h.gantiEmail('pic@contoh.id');
    await p.locator('#tombolGoogleLagi .gsi-palsu').click();
    await tungguPesan(h, 'akun Google lain');
    s.masuk('pic@contoh.id');
    assert.strictEqual(s.panggil('pic@contoh.id', 'saya').tahap[0].status, 'BELUM', 'tidak terkirim atas nama akun lain');
    s.masuk('guru@contoh.id');
    assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tahap[0].status, 'BELUM');
    tanpaGalat(h, 'akun lain');
    await h.ctx.close();
  },

  'gangguan internet saat membuka halaman: tanda masuk tidak dihapus': async (browser) => {
    const { s } = siapkan();
    const h = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByText('Contoh tema').waitFor();
    await p.route('http://server.uji/exec*', (r) => r.abort());
    await p.reload();
    await p.getByRole('heading', { name: 'Belum tersambung' }).waitFor();
    assert.ok(await p.evaluate(() => localStorage.getItem('hbg-token')), 'tanda masuk masih ada');
    await p.unroute('http://server.uji/exec*');
    await p.route('http://server.uji/exec*', (r) => r.fulfill(s.balas(r.request().postData())));
    await p.click('#cobaLagi');
    await p.getByText('Contoh tema').waitFor();
    h.galat = h.galat.filter((g) => !/Failed to load resource|ERR_FAILED/.test(g));
    tanpaGalat(h, 'gangguan');
    await h.ctx.close();
  },

  'draf tersimpan bila halaman ditutup': async (browser) => {
    const { s } = siapkan();
    const h = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const p = h.page;
    await masuk(h);
    await p.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
    await p.fill('#bawa', 'Draf saya');
    await p.reload();
    await p.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
    assert.strictEqual(await p.inputValue('#bawa'), 'Draf saya');
    tanpaGalat(h, 'draf');
    await h.ctx.close();
  },
};
