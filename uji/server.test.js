const test = require('node:test');
const assert = require('node:assert');
const { buatServerPalsu, JAM } = require('./server-palsu');

test('masuk dengan token sah memberi token sesi, akun belum ada', () => {
  const s = buatServerPalsu();
  const j = s.layani({ aksi: 'masuk', idToken: 'palsu:guru1@contoh.id' });
  assert.strictEqual(j.ok, true);
  assert.ok(j.token && j.token.length > 20);
  assert.strictEqual(j.akun, null);
});

test('token rusak atau aud lain ditolak', () => {
  const s = buatServerPalsu();
  assert.strictEqual(s.layani({ aksi: 'masuk', idToken: 'palsu:tolak@contoh.id' }).kode, 'DITOLAK');
  s.aud = 'lain.apps.googleusercontent.com';
  assert.strictEqual(s.layani({ aksi: 'masuk', idToken: 'palsu:guru1@contoh.id' }).kode, 'DITOLAK');
});

test('aksi tak dikenal, tanpa sesi, dan sesi kedaluwarsa', () => {
  const s = buatServerPalsu();
  assert.strictEqual(s.layani({ aksi: 'entah' }).kode, 'TIDAK_VALID');
  assert.strictEqual(s.layani('bukan json').kode, 'TIDAK_VALID');
  s.g.AKSI.uji = () => ({ halo: 1 });
  assert.strictEqual(s.layani({ aksi: 'uji' }).kode, 'SESI_HABIS');
  assert.strictEqual(s.panggil('a@contoh.id', 'uji').halo, 1);
  s.palsu.cache.kosongkan();
  assert.strictEqual(s.panggil('a@contoh.id', 'uji').halo, 1, 'sesi dibaca dari tab SESI bila cache hilang');
  s.maju(6 * JAM + 1000);
  assert.strictEqual(s.panggil('a@contoh.id', 'uji').kode, 'SESI_HABIS');
});

test('teks berawalan = disimpan sebagai teks dan dibaca kembali utuh', () => {
  const s = buatServerPalsu();
  assert.strictEqual(s.g.tulis_('=SUM(A1)'), "'=SUM(A1)");
  s.g.MEMO_ = {};
  s.g.tambah_('LOG', { waktu: 'x', idAkun: 'A1', aksi: '=SUM(A1)', sasaran: '' });
  const r = s.baris('LOG').at(-1);
  assert.strictEqual(r[2], "'=SUM(A1)");
  s.g.MEMO_ = {};
  assert.strictEqual(s.g.baca_('LOG').at(-1).aksi, '=SUM(A1)');
});

test('siapkan dua kali tidak menggandakan data contoh', () => {
  const s = buatServerPalsu();
  const n = s.baris('SEKOLAH').length;
  s.g.siapkan();
  assert.strictEqual(s.baris('SEKOLAH').length, n);
  assert.strictEqual(n, 9);
  assert.strictEqual(s.baris('TEMA').length, 2);
});

test('super admin masuk menjadi ADMIN dengan tanda super', () => {
  const s = buatServerPalsu();
  const j = s.masuk(s.SUPER);
  assert.strictEqual(j.akun.peran, 'ADMIN');
  assert.strictEqual(j.akun.super, true);
  assert.strictEqual(s.masuk(s.SUPER).akun.id, j.akun.id, 'tidak membuat akun ganda');
});

test('kunci sibuk menjawab SIBUK', () => {
  const s = buatServerPalsu();
  s.palsu.kunci.sibuk = true;
  assert.strictEqual(s.layani({ aksi: 'masuk', idToken: 'palsu:x@contoh.id' }).kode, 'SIBUK');
});

test('idKiriman sama hanya dijalankan sekali', () => {
  const s = buatServerPalsu();
  let n = 0;
  s.g.AKSI.tulisUji = (b, ses) => s.g.sekaliSaja_(b, ses, () => ({ ke: ++n }));
  assert.strictEqual(s.panggil('a@contoh.id', 'tulisUji', { idKiriman: 'k1' }).ke, 1);
  assert.strictEqual(s.panggil('a@contoh.id', 'tulisUji', { idKiriman: 'k1' }).ke, 1);
  assert.strictEqual(s.panggil('a@contoh.id', 'tulisUji', { idKiriman: 'k2' }).ke, 2);
});
