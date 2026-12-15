// Permintaan yang tumpang tindih: data yang dibaca sebelum kunci tidak boleh dipakai tanpa diperiksa ulang.
const test = require('node:test');
const assert = require('node:assert');
const { buatServerPalsu } = require('./server-palsu');
const { siapkanAkun, isianDaftar } = require('./bantu');

const B = '2026-12';
const T1 = { kode: '4827', baru: ['a', 'b', 'c'], tanya: ['d', 'e'], bawa: 'f' };

// Menjalankan permintaan kedua tepat saat permintaan pertama menunggu kunci (setelah ia membaca sesi).
function tumpang(s, kedua) {
  s.palsu.kunci.saatMenunggu = () => {
    const simpan = s.g.MEMO_;
    s.g.MEMO_ = {};
    kedua();
    s.g.MEMO_ = simpan;
  };
}

test('daftar ganda tumpang tindih dari email yang sama: satu akun saja', () => {
  const s = buatServerPalsu();
  s.masuk('a@contoh.id');
  tumpang(s, () => s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000001')));
  s.panggil('a@contoh.id', 'daftar', isianDaftar('GURU', '10000001'));
  assert.strictEqual(s.baris('AKUN').slice(1).filter((r) => r[1] === "'a@contoh.id").length, 1);
});

test('dua pendaftar KS tumpang tindih di satu sekolah: yang kedua ditolak', () => {
  const s = buatServerPalsu();
  s.masuk('ks1@contoh.id'); s.masuk('ks2@contoh.id');
  tumpang(s, () => s.panggil('ks1@contoh.id', 'daftar', isianDaftar('KS', '10000001')));
  const j = s.panggil('ks2@contoh.id', 'daftar', isianDaftar('KS', '10000001'));
  assert.strictEqual(j.kode, 'DITOLAK');
  assert.strictEqual(s.baris('AKUN').slice(1).filter((r) => r[3] === "'KS" && r[4] === "'AKTIF").length, 1);
});

test('ganti email tumpang tindih ke email yang sama: yang kedua ditolak', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const g1 = siapkanAkun(s, 'g1@contoh.id', 'GURU', '10000001');
  const g2 = siapkanAkun(s, 'g2@contoh.id', 'GURU', '10000001');
  s.masuk(s.SUPER);
  tumpang(s, () => s.panggil(s.SUPER, 'gantiEmail', { idAkun: g1.id, emailBaru: 'baru@contoh.id' }));
  assert.strictEqual(s.panggil('ks@contoh.id', 'gantiEmail', { idAkun: g2.id, emailBaru: 'baru@contoh.id' }).kode, 'DITOLAK');
});

test('tahap sama dikirim dua kali tumpang tindih dengan idKiriman berbeda: satu baris', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'g@contoh.id', 'GURU', '10000001');
  s.masuk('g@contoh.id');
  tumpang(s, () => s.panggil('g@contoh.id', 'kirimTahap', { bulan: B, tahap: 1, isian: T1, idKiriman: 'x1' }));
  const j = s.panggil('g@contoh.id', 'kirimTahap', { bulan: B, tahap: 1, isian: T1, idKiriman: 'x2' });
  assert.strictEqual(j.kode, 'DITOLAK');
  assert.strictEqual(s.baris('JALUR').length, 2);
});

test('kirim tahap membaca JALUR paling banyak sekali', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'g@contoh.id', 'GURU', '10000001');
  s.masuk('g@contoh.id');
  const awal = s.palsu.hitung.baca.JALUR || 0;
  assert.strictEqual(s.panggil('g@contoh.id', 'kirimTahap', { bulan: B, tahap: 1, isian: T1 }).capaian, 25);
  assert.ok((s.palsu.hitung.baca.JALUR || 0) - awal <= 1, 'JALUR dibaca ' + ((s.palsu.hitung.baca.JALUR || 0) - awal) + ' kali');
});

test('simpan hadir tanpa perubahan tidak menulis; ACC semua mencatat LOG sekali', () => {
  const s = buatServerPalsu();
  siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const ids = [];
  for (let i = 0; i < 3; i++) {
    const g = siapkanAkun(s, `g${i}@contoh.id`, 'GURU', '10000001');
    s.panggil('ks@contoh.id', 'putuskanAkun', { idAkun: g.id, setuju: true });
    ids.push(g.id);
  }
  s.g.MEMO_ = {};
  s.g.ubah_('AKUN', s.g.akunId_(ids[0])._baris, { picGugus: 'G1' });
  s.panggil('g0@contoh.id', 'simpanHadir', { bulan: B, hadir: ids });
  const t = Object.assign({}, s.palsu.hitung.tulis);
  s.panggil('g0@contoh.id', 'simpanHadir', { bulan: B, hadir: ids });
  assert.strictEqual(s.palsu.hitung.tulis.HADIR || 0, t.HADIR || 0, 'tidak ada tulisan HADIR baru');
  for (let i = 0; i < 3; i++) {
    s.panggil(`g${i}@contoh.id`, 'kirimTahap', { bulan: B, tahap: 1, isian: T1 });
    s.panggil(`g${i}@contoh.id`, 'terimaTugas', { bulan: B });
    s.panggil(`g${i}@contoh.id`, 'kirimTahap', { bulan: B, tahap: 3, isian: { apa: 'a', kelas: 'b', kapan: 'c' } });
  }
  const log = s.palsu.hitung.tulis.LOG || 0, jalur = s.palsu.hitung.tulis.JALUR || 0;
  assert.strictEqual(s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, semua: true, keputusan: 'SETUJU' }).jumlah, 3);
  assert.strictEqual((s.palsu.hitung.tulis.LOG || 0) - log, 1, 'LOG ditulis sekali');
  assert.ok((s.palsu.hitung.tulis.JALUR || 0) - jalur <= 3);
});

test('Admin Dinas tidak bisa mengganti email akun Admin lain; pengembang bisa', () => {
  const s = buatServerPalsu();
  const a1 = siapkanAkun(s, 'a1@contoh.id', 'DINAS', '');
  const a2 = siapkanAkun(s, 'a2@contoh.id', 'DINAS', '');
  for (const a of [a1, a2]) { s.panggil(s.SUPER, 'putuskanAkun', { idAkun: a.id, setuju: true }); s.panggil(s.SUPER, 'angkatAdmin', { idAkun: a.id, jadikan: true }); }
  assert.strictEqual(s.panggil('a1@contoh.id', 'gantiEmail', { idAkun: a2.id, emailBaru: 'x@contoh.id' }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil('a1@contoh.id', 'lepasTautan', { idAkun: a2.id }).kode, 'DITOLAK');
  const sup = s.masuk(s.SUPER).akun;
  assert.strictEqual(s.panggil('a1@contoh.id', 'gantiEmail', { idAkun: sup.id, emailBaru: 'y@contoh.id' }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'gantiEmail', { idAkun: a2.id, emailBaru: 'x@contoh.id' }).ok, true);
  assert.strictEqual(s.panggil(s.SUPER, 'daftarAkun', { peran: 'ADMIN' }).akun.find((x) => x.id === sup.id).super, true);
});
