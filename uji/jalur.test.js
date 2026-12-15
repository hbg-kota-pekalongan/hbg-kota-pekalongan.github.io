const test = require('node:test');
const assert = require('node:assert');
const { buatServerPalsu } = require('./server-palsu');
const { siapkanAkun } = require('./bantu');

const B = '2026-12';
const T1 = { kode: '4827', baru: ['a', 'b', 'c'], tanya: ['d', 'e'], bawa: 'f' };
const T3 = { apa: 'Apersepsi video', kelas: 'Kelas 4', kapan: 'Selasa' };
const T4 = { tautan: 'https://drive.google.com/x', dapatDibuka: true, jembatan: 'Dulu... sekarang...', peristiwa: 'p', perasaan: 'q', pembelajaran: 'r', penerapan: 's' };

function kirim(s, email, tahap, isian, id) { return s.panggil(email, 'kirimTahap', { bulan: B, tahap, isian, idKiriman: id || (email + tahap + Math.random()) }); }
function capaian(s, email) { return s.panggil(email, 'saya').capaian; }

function sekolahSiap(s) {
  const ks = siapkanAkun(s, 'ks@contoh.id', 'KS', '10000001');
  const pic = siapkanAkun(s, 'pic@contoh.id', 'GURU', '10000002');
  s.panggil('ks2@contoh.id', 'daftar', require('./bantu').isianDaftar('KS', '10000002'));
  s.panggil('ks2@contoh.id', 'putuskanAkun', { idAkun: pic.id, setuju: true });
  s.g.MEMO_ = {};
  s.g.ubah_('AKUN', s.g.akunId_(pic.id)._baris, { picGugus: 'G1' });
  const guru = siapkanAkun(s, 'guru@contoh.id', 'GURU', '10000001');
  return { ks, pic, guru };
}

test('alur penuh 0 sampai 100 persen dengan sertifikat', () => {
  const s = buatServerPalsu();
  const { guru } = sekolahSiap(s);
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 0);
  assert.strictEqual(kirim(s, 'guru@contoh.id', 1, Object.assign({}, T1, { kode: '1111' })).pesan, 'Kode sesi tidak cocok.');
  assert.strictEqual(kirim(s, 'guru@contoh.id', 1, T1).ok, true, 'akun menunggu boleh tahap 1');
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 25);
  assert.match(kirim(s, 'guru@contoh.id', 3, T3).pesan, /belum disetujui/);
  assert.match(s.panggil('guru@contoh.id', 'terimaTugas', { bulan: B }).pesan, /belum disetujui/);
  s.panggil('ks@contoh.id', 'putuskanAkun', { idAkun: guru.id, setuju: true });
  const ang = s.panggil('pic@contoh.id', 'anggotaKomunitas', { bulan: B });
  assert.ok(ang.anggota.some((x) => x.idAkun === guru.id && x.tahap1Selesai));
  assert.strictEqual(s.panggil('pic@contoh.id', 'simpanHadir', { bulan: B, hadir: [guru.id] }).ok, true);
  assert.strictEqual(s.panggil('pic@contoh.id', 'simpanTugas', { bulan: B, teks: 'Coba video pendek' }).ok, true);
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 25, 'hadir saja belum cukup');
  assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tugas, 'Coba video pendek');
  assert.strictEqual(s.panggil('guru@contoh.id', 'terimaTugas', { bulan: B }).ok, true);
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 50);
  assert.strictEqual(kirim(s, 'guru@contoh.id', 3, T3).ok, true);
  assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tahap[2].status, 'MENUNGGU');
  assert.strictEqual(s.panggil('ks@contoh.id', 'daftarTahap', { bulan: B, tahap: 3 }).daftar.length, 1);
  assert.strictEqual(s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, idAkun: guru.id, keputusan: 'SETUJU' }).ok, true);
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 75);
  assert.strictEqual(kirim(s, 'guru@contoh.id', 4, Object.assign({}, T4, { tautan: 'bukan tautan' })).kode, 'TIDAK_VALID');
  assert.strictEqual(kirim(s, 'guru@contoh.id', 4, T4).ok, true);
  assert.strictEqual(s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 4, idAkun: guru.id, keputusan: 'KEMBALI', catatan: '' }).kode, 'TIDAK_VALID');
  s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 4, idAkun: guru.id, keputusan: 'KEMBALI', catatan: 'Tautan belum bisa dibuka' });
  const t = s.panggil('guru@contoh.id', 'saya').tahap[3];
  assert.strictEqual(t.status, 'KEMBALI');
  assert.strictEqual(t.catatan, 'Tautan belum bisa dibuka');
  assert.strictEqual(kirim(s, 'guru@contoh.id', 4, T4).ok, true);
  assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tahap[3].status, 'MENUNGGU');
  s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 4, idAkun: guru.id, keputusan: 'SETUJU' });
  const saya = s.panggil('guru@contoh.id', 'saya');
  assert.strictEqual(saya.capaian, 100);
  const kode = saya.riwayat[0].kodeSertifikat;
  assert.match(kode, /^[A-HJ-NP-Z2-9]{8}$/);
  const v = s.layani({ aksi: 'verifikasi', kode });
  assert.strictEqual(v.sah, true);
  assert.strictEqual(v.sekolah, 'SD Negeri Contoh 1');
  assert.strictEqual(v.judul, 'Contoh tema');
  for (const k of ['nip', 'tglLahir', 'email']) assert.ok(!(k in v));
  assert.strictEqual(s.layani({ aksi: 'verifikasi', kode: 'ZZZZZZZZ' }).sah, false);
});

test('kiriman ganda dengan idKiriman sama hanya satu baris', () => {
  const s = buatServerPalsu();
  sekolahSiap(s);
  kirim(s, 'guru@contoh.id', 1, T1, 'sama');
  const r = kirim(s, 'guru@contoh.id', 1, T1, 'sama');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(s.baris('JALUR').length, 2);
});

test('isian berawalan = tersimpan sebagai teks dan kembali utuh', () => {
  const s = buatServerPalsu();
  sekolahSiap(s);
  kirim(s, 'guru@contoh.id', 1, Object.assign({}, T1, { bawa: '=HYPERLINK("x")' }));
  assert.strictEqual(s.baris('JALUR')[1][3].charAt(0), "'");
  assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tahap[0].isian.bawa, '=HYPERLINK("x")');
});

test('kode sesi kedaluwarsa dan bulan ditutup', () => {
  const s = buatServerPalsu();
  sekolahSiap(s);
  s.atur(Date.parse('2026-12-03T17:00:00Z'));
  s.masuk('guru@contoh.id');
  assert.match(kirim(s, 'guru@contoh.id', 1, T1).pesan, /sudah tidak berlaku/);
  s.masuk(s.SUPER);
  s.panggil(s.SUPER, 'perpanjangKode', { bulan: B, sampai: '2026-12-05T17:00:00Z' });
  assert.strictEqual(kirim(s, 'guru@contoh.id', 1, T1).ok, true);
  s.atur(Date.parse('2027-01-07T17:00:00Z'));
  s.masuk('guru@contoh.id');
  assert.strictEqual(s.panggil('guru@contoh.id', 'terimaTugas', { bulan: B }).pesan, 'Bulan ini sudah ditutup.');
});

test('KS tidak bisa memutuskan guru sekolah lain; ACC semua hanya sekolahnya', () => {
  const s = buatServerPalsu();
  const { guru, pic } = sekolahSiap(s);
  s.panggil('ks@contoh.id', 'putuskanAkun', { idAkun: guru.id, setuju: true });
  for (const [email, id] of [['guru@contoh.id', guru.id], ['pic@contoh.id', pic.id]]) {
    kirim(s, email, 1, T1);
    s.panggil('pic@contoh.id', 'simpanHadir', { bulan: B, hadir: [guru.id, pic.id] });
    s.panggil(email, 'terimaTugas', { bulan: B });
    assert.strictEqual(kirim(s, email, 3, T3).ok, true, email + ' ' + id);
  }
  assert.strictEqual(s.panggil('ks2@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, idAkun: guru.id, keputusan: 'SETUJU' }).kode, 'DITOLAK');
  const j = s.panggil('ks@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, semua: true, keputusan: 'SETUJU' });
  assert.strictEqual(j.jumlah, 1);
  assert.strictEqual(capaian(s, 'guru@contoh.id'), 75);
  assert.strictEqual(capaian(s, 'pic@contoh.id'), 50);
  assert.strictEqual(s.panggil('guru@contoh.id', 'simpanHadir', { bulan: B, hadir: [] }).kode, 'DITOLAK');
});

test('KS menjalani jalur; tahap 3 diputuskan pengawas binaan', () => {
  const s = buatServerPalsu();
  const { ks } = sekolahSiap(s);
  const p = siapkanAkun(s, 'p@contoh.id', 'PENGAWAS', '');
  s.panggil(s.SUPER, 'putuskanAkun', { idAkun: p.id, setuju: true });
  s.g.MEMO_ = {};
  s.g.ubah_('AKUN', s.g.akunId_(p.id)._baris, { binaan: '10000001' });
  kirim(s, 'ks@contoh.id', 1, T1);
  s.panggil('pic@contoh.id', 'simpanHadir', { bulan: B, hadir: [ks.id] });
  s.panggil('ks@contoh.id', 'terimaTugas', { bulan: B });
  kirim(s, 'ks@contoh.id', 3, T3);
  assert.strictEqual(s.panggil('ks@contoh.id', 'daftarTahap', { bulan: B, tahap: 3 }).daftar.length, 0, 'KS tidak memutuskan dirinya');
  assert.strictEqual(s.panggil('p@contoh.id', 'daftarTahap', { bulan: B, tahap: 3 }).daftar.length, 1);
  s.panggil('p@contoh.id', 'putuskanTahap', { bulan: B, tahap: 3, idAkun: ks.id, keputusan: 'SETUJU' });
  assert.strictEqual(capaian(s, 'ks@contoh.id'), 75);
});

test('aturTema oleh Admin; guru tidak boleh', () => {
  const s = buatServerPalsu();
  sekolahSiap(s);
  const tema = { bulan: '2027-01', judul: 'Tema Januari', tgl1: '2027-01-06', tgl2: '2027-01-13', tgl3: '2027-01-20', tgl4: '2027-01-27', kodeSesi: '1234' };
  assert.strictEqual(s.panggil('guru@contoh.id', 'aturTema', tema).kode, 'DITOLAK');
  assert.strictEqual(s.panggil(s.SUPER, 'aturTema', Object.assign({}, tema, { kodeSesi: '12a' })).kode, 'TIDAK_VALID');
  assert.strictEqual(s.panggil(s.SUPER, 'aturTema', tema).ok, true);
  s.atur(Date.parse('2027-01-06T03:00:00Z'));
  s.masuk('guru@contoh.id');
  assert.strictEqual(s.panggil('guru@contoh.id', 'saya').tema.judul, 'Tema Januari');
});
