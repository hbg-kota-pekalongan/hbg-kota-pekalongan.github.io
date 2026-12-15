const test = require('node:test');
const assert = require('node:assert');
const { buatServerPalsu, HARI } = require('./server-palsu');
const { isianDaftar, siapkanAkun } = require('./bantu');

function setujui(s, oleh, idAkun) { return s.panggil(oleh, 'putuskanAkun', { idAkun, setuju: true }); }

test('cekSekolah menampilkan nama sekolah dan MGMP untuk SMP', () => {
  const s = buatServerPalsu();
  const j = s.panggil('g@contoh.id', 'cekSekolah', { npsn: '10000002' });
  assert.strictEqual(j.sekolah.nama, 'SD Negeri Contoh 2');
  assert.strictEqual(j.adaKs, false);
  assert.ok(s.panggil('g@contoh.id', 'cekSekolah', { npsn: '10000007' }).mgmp.length >= 2);
  assert.strictEqual(s.panggil('g@contoh.id', 'cekSekolah', { npsn: '99999999' }).kode, 'TIDAK_ADA');
});

test('guru daftar menunggu; KS pertama aktif; KS kedua ditolak', () => {
  const s = buatServerPalsu();
  assert.strictEqual(siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001').status, 'MENUNGGU');
  assert.strictEqual(siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001').status, 'AKTIF');
  const j = s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000001'));
  assert.strictEqual(j.kode, 'DITOLAK');
  assert.match(j.pesan, /sudah punya Kepala Sekolah/);
});

test('serah terima KS dengan kode 6 angka, berlaku 7 hari', () => {
  const s = buatServerPalsu();
  const ksLama = siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const k = s.panggil('ks@contoh.id', 'buatKodeSerah');
  assert.match(k.kode, /^\d{6}$/);
  assert.ok(!JSON.stringify(s.baris('SERAH')).includes(k.kode), 'kode tidak disimpan mentah');
  assert.strictEqual(s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000001', { kodeSerah: '000000' })).kode, 'DITOLAK');
  const j = s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000001', { kodeSerah: k.kode }));
  assert.strictEqual(j.akun.status, 'AKTIF');
  assert.strictEqual(j.akun.peran, 'KS');
  const lama = s.panggil('ks@contoh.id', 'saya').akun;
  assert.strictEqual(lama.id, ksLama.id);
  assert.strictEqual(lama.peran, 'GURU');
  assert.strictEqual(lama.status, 'AKTIF');
});

test('kode serah kedaluwarsa setelah 7 hari', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const k = s.panggil('ks@contoh.id', 'buatKodeSerah');
  s.maju(7 * HARI + 1000);
  assert.strictEqual(s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000001', { kodeSerah: k.kode })).kode, 'DITOLAK');
});

test('KS menyetujui guru sekolahnya, bukan sekolah lain', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  siapkanAkun(s, 'ksb@contoh.id', 'KS', '10000002');
  const g = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001');
  assert.strictEqual(s.panggil('ks@contoh.id', 'daftarPendaftar').akun.length, 1);
  assert.strictEqual(s.panggil('ksb@contoh.id', 'daftarPendaftar').akun.length, 0);
  assert.strictEqual(setujui(s, 'ksb@contoh.id', g.id).kode, 'DITOLAK');
  assert.strictEqual(setujui(s, 'ks@contoh.id', g.id).akun.status, 'AKTIF');
  assert.strictEqual(s.panggil('guru@contoh.id', 'daftarPendaftar').kode, 'DITOLAK');
});

test('sekolah tanpa KS: guru disetujui pengawas binaan, bukan pengawas lain', () => {
  const s = buatServerPalsu();
  const p1 = siapkanAkun(s, 'p1@contoh.id', 'PENGAWAS', '');
  const p2 = siapkanAkun(s, 'p2@contoh.id', 'PENGAWAS', '');
  assert.strictEqual(p1.status, 'MENUNGGU');
  const sup = s.masuk(s.SUPER);
  assert.strictEqual(s.panggil(s.SUPER, 'daftarPendaftar').akun.length, 2);
  setujui(s, s.SUPER, p1.id); setujui(s, s.SUPER, p2.id);
  s.g.MEMO_ = {};
  s.g.ubah_('AKUN', s.g.akunId_(p1.id)._baris, { binaan: '10000003,10000004' });
  const g = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000003');
  assert.strictEqual(setujui(s, 'p2@contoh.id', g.id).kode, 'DITOLAK');
  assert.strictEqual(setujui(s, 'p1@contoh.id', g.id).akun.status, 'AKTIF');
  assert.ok(sup.akun.super);
});

test('validasi isian pendaftaran', () => {
  const s = buatServerPalsu();
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000001', { kepegawaian: 'PNS', nip: '' })).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000001', { kepegawaian: 'Kontrak' })).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000001', { tglLahir: '1985-02-30' })).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '99999999')).kode, 'TIDAK_ADA');
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000007')).kode, 'TIDAK_VALID', 'guru SMP wajib MGMP');
  assert.strictEqual(s.panggil('a@contoh.id', 'daftar', isianDaftar('ADMIN', '')).kode, 'TIDAK_VALID');
  const j = s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000007', { mgmp: 'M1', kepegawaian: 'PNS', nip: '197501052000031001', gelarDepan: 'Drs.' }));
  assert.strictEqual(j.akun.namaLengkap, 'Drs. Nama Contoh, S.Pd.');
  assert.strictEqual(j.akun.tglLahirTampil, '12 April 1985');
  assert.strictEqual(j.akun.sub, undefined);
});

test('email yang sudah tertaut tidak membuat akun ganda', () => {
  const s = buatServerPalsu();
  const a = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001');
  const n = s.baris('AKUN').length;
  const j = s.panggil('guru@contoh.id', 'daftar', isianDaftar('GURU', '10000002'));
  assert.strictEqual(j.akun.id, a.id);
  assert.strictEqual(j.akun.npsn, '10000001');
  assert.strictEqual(s.baris('AKUN').length, n);
});

test('ganti email dan lepas tautan oleh KS', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const g = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001');
  siapkanAkun(s, 'lain@contoh.id', 'GURU', '10000001');
  assert.strictEqual(s.panggil('ks@contoh.id', 'gantiEmail', { idAkun: g.id, emailBaru: 'lain@contoh.id' }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil('ks@contoh.id', 'gantiEmail', { idAkun: g.id, emailBaru: 'bukan-email' }).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil('ks@contoh.id', 'gantiEmail', { idAkun: g.id, emailBaru: 'Baru@Contoh.id' }).ok, true);
  assert.strictEqual(s.masuk('baru@contoh.id').akun.id, g.id, 'email baru tertaut ke akun lama');
  assert.strictEqual(s.masuk('guru@contoh.id').akun, null, 'email lama tidak lagi masuk ke akun itu');
  assert.strictEqual(s.panggil('ks@contoh.id', 'lepasTautan', { idAkun: g.id }).ok, true);
  assert.strictEqual(s.masuk('baru@contoh.id').akun, null);
  assert.strictEqual(s.panggil('guru@contoh.id', 'gantiEmail', { idAkun: g.id, emailBaru: 'x@contoh.id' }).kode, 'DITOLAK');
});

test('angkatAdmin hanya untuk super admin', () => {
  const s = buatServerPalsu();
  const d = siapkanAkun(s, 'dinas@contoh.id', 'DINAS', '');
  s.panggil(s.SUPER, 'putuskanAkun', { idAkun: d.id, setuju: true });
  assert.strictEqual(s.panggil('dinas@contoh.id', 'angkatAdmin', { idAkun: d.id, jadikan: true }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'angkatAdmin', { idAkun: d.id, jadikan: true }).akun.peran, 'ADMIN');
  assert.strictEqual(s.panggil(s.SUPER, 'angkatAdmin', { idAkun: d.id, jadikan: false }).akun.peran, 'DINAS');
});

test('guruSekolah: KS melihat akun guru sekolahnya beserta email', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  siapkanAkun(s, 'ksb@contoh.id', 'KS', '10000002');
  siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001');
  siapkanAkun(s, 'lain@contoh.id', 'GURU', '10000002');
  const j = s.panggil('ks@contoh.id', 'guruSekolah');
  assert.deepStrictEqual(j.akun.map((a) => a.email), ['guru@contoh.id']);
  assert.strictEqual(s.panggil('guru@contoh.id', 'guruSekolah').kode, 'DITOLAK');
});

test('akun pengembang aplikasi tidak bisa dicabut dari Admin', () => {
  const s = buatServerPalsu();
  const sup = s.masuk(s.SUPER).akun;
  assert.strictEqual(s.panggil(s.SUPER, 'angkatAdmin', { idAkun: sup.id, jadikan: false }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'daftarAkun', { cari: '' }).ok, true);
});
