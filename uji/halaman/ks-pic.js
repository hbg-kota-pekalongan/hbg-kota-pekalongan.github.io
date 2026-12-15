const assert = require('assert');
const { buatServerPalsu } = require('../server-palsu');
const { siapkanAkun, isianDaftar } = require('../bantu');
const { bukaHalaman, masuk, periksaLebar, tanpaGalat, tungguPesan } = require('./bantu');

const B = '2026-12';

async function bukaTab(p, nama) { await p.locator('#tabKs [data-tab]', { hasText: nama }).click(); }
async function ulangGuru(p) { await p.selectOption('#pilihBulan', B); }

module.exports = {
  'alur lintas peran: guru, KS, PIC sampai 100%': async (browser) => {
    const s = buatServerPalsu();
    s.panggil('ks@contoh.id', 'daftar', isianDaftar('KS', '10000001', { nama: 'Kepala Contoh' }));
    s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000002'));
    const pic = siapkanAkun(s, 'pic@contoh.id', 'GURU', '10000002', { nama: 'Pic Contoh' });
    const lain = siapkanAkun(s, 'lain@contoh.id', 'GURU', '10000002', { nama: 'Anggota Lain' });
    s.panggil('ks2@contoh.id', 'putuskanAkun', { idAkun: pic.id, setuju: true });
    s.panggil('ks2@contoh.id', 'putuskanAkun', { idAkun: lain.id, setuju: true });
    s.g.MEMO_ = {};
    s.g.ubah_('AKUN', s.g.akunId_(pic.id)._baris, { picGugus: 'G1' });

    const guru = await bukaHalaman(browser, { server: s, email: 'guru@contoh.id' });
    const ks = await bukaHalaman(browser, { server: s, email: 'ks@contoh.id', lebar: 1280 });
    const pc = await bukaHalaman(browser, { server: s, email: 'pic@contoh.id' });
    const g = guru.page, k = ks.page, pp = pc.page;

    // guru mendaftar
    await masuk(guru);
    await g.getByRole('button', { name: /Guru/ }).first().click();
    await g.fill('#npsn', '10000001'); await g.click('#cekNpsn'); await g.getByText('SD Negeri Contoh 1').waitFor(); await g.click('#cekNpsn');
    await g.fill('#nm', 'Sri Contoh'); await g.selectOption('#stt', 'GTT'); await g.fill('#tmp', 'Kota Contoh');
    await g.click('#tglBtn'); await g.getByRole('button', { name: '1990', exact: true }).click(); await g.getByRole('button', { name: 'Jan', exact: true }).click(); await g.locator('[data-h="9"]').click();
    await g.click('#kirimDaftar');
    await g.getByText('Menunggu persetujuan Kepala Sekolah').waitFor();

    // KS menyetujui
    await masuk(ks);
    await k.locator('#tabKs').getByText('Capaian guru').waitFor();
    await bukaTab(k, 'Pendaftar');
    await k.getByText('Sri Contoh').waitFor();
    await k.getByRole('button', { name: 'Setujui' }).click();
    await tungguPesan(ks, 'Disetujui');

    // guru tahap 1
    await g.reload();
    await g.getByRole('button', { name: 'Isi kehadiran dan refleksi' }).click();
    await g.fill('#kode', '4827');
    for (const i of [0, 1, 2]) await g.fill('#baru' + i, 'Hal ' + i);
    await g.fill('#tanya0', 'a'); await g.fill('#tanya1', 'b'); await g.fill('#bawa', 'c');
    await g.click('#kirimTahap');
    await g.locator('#capaian', { hasText: '25%' }).waitFor();

    // PIC: hadir semua, hapus satu, tugas
    await masuk(pc);
    await pp.locator('#menu [data-tab="pic"]').click();
    await pp.getByRole('heading', { name: 'Gugus Contoh Utara' }).waitFor();
    await pp.getByText('belum isi minggu 1').first().waitFor();
    await pp.click('#hadirSemua');
    await pp.locator('label.cek', { hasText: 'Anggota Lain' }).locator('input').uncheck();
    await pp.fill('#tugas', 'Coba video pendek');
    await periksaLebar(pc, 'PIC 360');
    await pp.click('#simpanHadir');
    await tungguPesan(pc, 'anggota hadir');
    const hadir = s.baris('HADIR').slice(1).filter((r) => r[3] === true).length;
    assert.strictEqual(hadir, 4, 'guru, PIC, dua KS hadir; anggota lain tidak');

    // guru terima tugas, kirim rencana
    await ulangGuru(g);
    await g.getByText('Coba video pendek').waitFor();
    await g.getByRole('button', { name: 'Saya terima tugas ini' }).click();
    await g.locator('#capaian', { hasText: '50%' }).waitFor();
    await g.getByRole('button', { name: 'Kirim rencana ke Kepala Sekolah' }).click();
    await g.fill('#apa', 'Video pendek'); await g.fill('#kelas', 'Kelas 4'); await g.fill('#kapan', 'Selasa');
    await g.click('#kirimTahap');
    await g.getByText('Menunggu ACC Kepala Sekolah').first().waitFor();

    // KS ACC
    await bukaTab(k, 'ACC rencana');
    await k.getByText('Mencoba: Video pendek').waitFor();
    await k.locator('[data-k="SETUJU"]').first().click();
    await tungguPesan(ks, 'Rencana di-ACC');

    // guru tahap 4
    await ulangGuru(g);
    await g.locator('#capaian', { hasText: '75%' }).waitFor();
    await g.getByRole('button', { name: 'Kirim tautan bukti dan refleksi' }).click();
    await g.fill('#tautan', 'https://drive.google.com/contoh'); await g.check('#dapatDibuka');
    for (const x of ['jembatan', 'peristiwa', 'perasaan', 'pembelajaran', 'penerapan']) await g.fill('#' + x, 'Isi ' + x);
    await g.click('#kirimTahap');
    await g.getByText('Menunggu diketahui Kepala Sekolah').first().waitFor();

    // KS kembalikan dengan catatan
    await bukaTab(k, 'Praktik baik');
    await k.locator('[data-k="KEMBALI"]').first().click();
    await k.click('#tanyaYa');
    await tungguPesan(ks, 'Catatan wajib diisi');
    await k.fill('#tanyaCatatan', 'Tautan belum bisa dibuka');
    await k.click('#tanyaYa');
    await tungguPesan(ks, 'Dikembalikan dengan catatan');

    // guru melihat catatan, kirim ulang
    await ulangGuru(g);
    await g.getByText('Tautan belum bisa dibuka').waitFor();
    await g.getByRole('button', { name: 'Kirim tautan bukti dan refleksi' }).click();
    await g.fill('#tautan', 'https://drive.google.com/contoh2'); await g.check('#dapatDibuka');
    for (const x of ['jembatan', 'peristiwa', 'perasaan', 'pembelajaran', 'penerapan']) await g.fill('#' + x, 'Isi ' + x);
    await g.click('#kirimTahap');
    await g.getByText('Menunggu diketahui Kepala Sekolah').first().waitFor();

    // KS diketahui
    await bukaTab(k, 'Capaian guru');
    await bukaTab(k, 'Praktik baik');
    await k.getByText('contoh2').waitFor();
    await k.locator('[data-k="SETUJU"]').first().click();
    await tungguPesan(ks, 'Ditandai diketahui');
    await ulangGuru(g);
    await g.locator('#capaian', { hasText: '100%' }).waitFor();

    // KS: capaian, kelola akun, serah terima
    await bukaTab(k, 'Capaian guru');
    await k.getByText('Sri Contoh').waitFor();
    await bukaTab(k, 'Kelola akun');
    await k.getByText('guru@contoh.id').waitFor();
    await bukaTab(k, 'Serah terima');
    await k.click('#buatKode');
    assert.match((await k.textContent('#kodeSerah')).trim(), /^\d{6}$/);
    const tinggiTab = await k.locator('#tabKs .tab').evaluate((e) => e.scrollWidth <= e.clientWidth);
    assert.ok(tinggiTab, 'tab KS terbungkus di laptop');

    for (const [h, n] of [[guru, 'guru'], [ks, 'ks'], [pc, 'pic']]) { tanpaGalat(h, n); await h.ctx.close(); }
  },

  'tab KS tidak meluap di ponsel': async (browser) => {
    const s = buatServerPalsu();
    siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
    const h = await bukaHalaman(browser, { server: s, email: 'ks@contoh.id' });
    await masuk(h);
    for (const t of ['Capaian guru', 'Pendaftar', 'ACC rencana', 'Praktik baik', 'Kelola akun', 'Serah terima']) {
      await bukaTab(h.page, t);
      await h.page.waitForTimeout(100);
      await periksaLebar(h, 'KS ' + t);
    }
    await h.page.locator('#menu [data-tab="jalur"]').click();
    await h.page.getByText('Jalur belajar bulan ini').waitFor();
    await periksaLebar(h, 'KS jalur');
    tanpaGalat(h, 'KS ponsel');
    await h.ctx.close();
  },
};
