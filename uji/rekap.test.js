const test = require('node:test');
const assert = require('node:assert');
const { buatServerPalsu } = require('./server-palsu');
const { siapkanAkun, isianDaftar } = require('./bantu');

const B = '2026-12';
const T1 = { kode: '4827', baru: ['a', 'b', 'c'], tanya: ['d', 'e'], bawa: 'f' };

function kota(s) {
  const ks1 = siapkanAkun(s, 'ks1@contoh.id', 'KS', '10000001', { nip: '', nama: 'Kepala Satu' });
  const ks3 = siapkanAkun(s, 'ks3@contoh.id', 'KS', '10000003', { nama: 'Kepala Tiga' });
  const g1 = siapkanAkun(s, 'g1@contoh.id', 'GURU', '10000001', { kepegawaian: 'PNS', nip: '197501052000031001', nama: 'Guru Satu' });
  const g3 = siapkanAkun(s, 'g3@contoh.id', 'GURU', '10000003', { nama: 'Guru Tiga' });
  s.panggil('ks1@contoh.id', 'putuskanAkun', { idAkun: g1.id, setuju: true });
  s.panggil('ks3@contoh.id', 'putuskanAkun', { idAkun: g3.id, setuju: true });
  s.panggil('g1@contoh.id', 'kirimTahap', { bulan: B, tahap: 1, isian: T1 });
  const d = siapkanAkun(s, 'dinas@contoh.id', 'DINAS', '');
  const p = siapkanAkun(s, 'p@contoh.id', 'PENGAWAS', '');
  s.panggil(s.SUPER, 'putuskanAkun', { idAkun: d.id, setuju: true });
  s.panggil(s.SUPER, 'putuskanAkun', { idAkun: p.id, setuju: true });
  return { ks1, ks3, g1, g3, d, p };
}

test('admin menetapkan binaan; pengawas hanya melihat sekolah binaannya', () => {
  const s = buatServerPalsu();
  const { p, g1 } = kota(s);
  assert.strictEqual(s.panggil('p@contoh.id', 'aturBinaan', { idAkun: p.id, binaan: ['10000001'] }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'aturBinaan', { idAkun: p.id, binaan: ['99999999'] }).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil(s.SUPER, 'aturBinaan', { idAkun: p.id, binaan: ['10000001'] }).ok, true);
  const r = s.panggil('p@contoh.id', 'rekap', { bulan: B });
  assert.strictEqual(r.lingkup.jenis, 'binaan');
  assert.deepStrictEqual(r.guru.map((x) => x.namaSekolah).sort(), ['SD Negeri Contoh 1', 'SD Negeri Contoh 1']);
  const satu = r.guru.find((x) => x.idAkun === g1.id);
  assert.strictEqual(satu.capaian, 25);
});

test('PIC kecamatan hanya kecamatannya; Dinas seluruh kota', () => {
  const s = buatServerPalsu();
  const { g3 } = kota(s);
  assert.strictEqual(s.panggil(s.SUPER, 'tunjukPic', { idAkun: g3.id, picKecamatan: 'Kecamatan Selatan' }).ok, true);
  const r = s.panggil('g3@contoh.id', 'rekap', { bulan: B });
  assert.strictEqual(r.lingkup.jenis, 'kecamatan');
  const sekolah = r.kelompok.find((k) => k.judul === 'Sekolah').baris.map((b) => b.nama);
  assert.ok(sekolah.every((n) => /Contoh (3|4|6|8)$/.test(n)), sekolah.join());
  const d = s.panggil('dinas@contoh.id', 'rekap', { bulan: B });
  assert.strictEqual(d.lingkup.jenis, 'kota');
  const jenjang = d.kelompok.find((k) => k.judul === 'Jenjang').baris;
  const sd = jenjang.find((b) => b.nama === 'SD');
  assert.strictEqual(sd.jumlah, 4);
  assert.strictEqual(sd.t1, 1);
  assert.strictEqual(sd.tuntas, 0);
});

test('guru biasa tidak boleh rekap; KS melihat sekolahnya', () => {
  const s = buatServerPalsu();
  kota(s);
  assert.strictEqual(s.panggil('g1@contoh.id', 'rekap', { bulan: B }).kode, 'DITOLAK');
  const r = s.panggil('ks1@contoh.id', 'rekap', { bulan: B });
  assert.strictEqual(r.lingkup.jenis, 'sekolah');
  assert.strictEqual(r.guru.length, 2);
});

test('CSV tanpa email, NIP, tanggal lahir; KS tidak boleh unduh', () => {
  const s = buatServerPalsu();
  kota(s);
  const c = s.panggil('dinas@contoh.id', 'unduhCsv', { bulan: B });
  assert.strictEqual(c.namaBerkas, 'rekap-hbg-2026-12.csv');
  const baris = c.isi.split('\r\n');
  assert.strictEqual(baris[0], 'Nama;Sekolah;Kecamatan;Gugus/MGMP;Tahap 1;Tahap 2;Tahap 3;Tahap 4;Capaian');
  assert.strictEqual(baris.length, 5);
  for (const bocor of ['@', '197501052000031001', '1985', 'April']) assert.ok(!c.isi.includes(bocor), bocor);
  assert.ok(c.isi.includes('Guru Satu, S.Pd.;SD Negeri Contoh 1;Kecamatan Utara;Gugus Contoh Utara;Selesai;Belum;Belum;Belum;25%'));
  assert.strictEqual(s.panggil('ks1@contoh.id', 'unduhCsv', { bulan: B }).kode, 'DITOLAK');
});

test('rekap kedua dalam 180 detik memakai simpanan', () => {
  const s = buatServerPalsu();
  kota(s);
  s.panggil('dinas@contoh.id', 'saya');
  let a = s.palsu.hitung.getValues;
  s.panggil('dinas@contoh.id', 'rekap', { bulan: B });
  const pertama = s.palsu.hitung.getValues - a;
  a = s.palsu.hitung.getValues;
  s.panggil('dinas@contoh.id', 'rekap', { bulan: B });
  const kedua = s.palsu.hitung.getValues - a;
  assert.ok(kedua < pertama, `kedua ${kedua} < pertama ${pertama}`);
  assert.ok(kedua <= 1);
});

test('lepasKs lalu KS baru mendaftar tanpa kode', () => {
  const s = buatServerPalsu();
  kota(s);
  assert.strictEqual(s.panggil('dinas@contoh.id', 'lepasKs', { npsn: '10000001' }).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'lepasKs', { npsn: '10000001' }).ok, true);
  assert.strictEqual(s.panggil('ksbaru@contoh.id', 'daftar', isianDaftar('KS', '10000001')).akun.status, 'AKTIF');
});

test('admin mengelola sekolah, komunitas, mencari akun', () => {
  const s = buatServerPalsu();
  kota(s);
  assert.strictEqual(s.panggil(s.SUPER, 'kelolaSekolah', { sekolah: { npsn: '10000009', nama: 'SD Baru', jenjang: 'SD', kecamatan: 'Kecamatan Utara', gugus: 'G1' } }).ok, true);
  assert.strictEqual(s.panggil(s.SUPER, 'kelolaSekolah', { sekolah: { npsn: '123', nama: 'X', jenjang: 'SD', kecamatan: 'K', gugus: '' } }).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil('g1@contoh.id', 'cekSekolah', { npsn: '10000009' }).sekolah.nama, 'SD Baru');
  const k = s.panggil(s.SUPER, 'kelolaKomunitas', { komunitas: { nama: 'MGMP Bahasa Contoh', jenis: 'MGMP', jenjang: 'SMP', kecamatan: '', mapel: 'Bahasa' } });
  assert.ok(k.komunitas.id);
  const c = s.panggil(s.SUPER, 'daftarAkun', { cari: 'guru' });
  assert.strictEqual(c.akun.length, 2);
  assert.strictEqual(s.panggil('dinas@contoh.id', 'daftarAkun', { cari: '' }).kode, 'DITOLAK');
  const induk = s.panggil('dinas@contoh.id', 'dataInduk');
  assert.ok(induk.sekolah.length >= 9 && induk.komunitas.length >= 6);
  assert.deepStrictEqual(induk.kecamatan, ['Kecamatan Selatan', 'Kecamatan Utara']);
});

test('rekap KS (satu sekolah) langsung terbarui', () => {
  const s = buatServerPalsu();
  const { g1 } = kota(s);
  assert.strictEqual(s.panggil('ks1@contoh.id', 'rekap', { bulan: B }).guru.find((x) => x.idAkun === g1.id).capaian, 25);
  s.panggil('g1@contoh.id', 'terimaTugas', { bulan: B });
  s.g.MEMO_ = {};
  s.g.tambah_('HADIR', { bulan: B, komunitas: 'G1', idAkun: g1.id, hadir: true, oleh: 'x', waktu: 'x' });
  assert.strictEqual(s.panggil('ks1@contoh.id', 'rekap', { bulan: B }).guru.find((x) => x.idAkun === g1.id).capaian, 50);
});
