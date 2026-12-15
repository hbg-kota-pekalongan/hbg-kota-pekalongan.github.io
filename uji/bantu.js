// Data pendaftaran contoh untuk uji server dan halaman.
function isianDaftar(peran, npsn, lain) {
  return Object.assign({
    peran, npsn: npsn || '', mgmp: '', gelarDepan: '', nama: 'Nama Contoh', gelarBelakang: 'S.Pd.',
    kepegawaian: 'GTY', nip: '', tempatLahir: 'Kota Contoh', tglLahir: '1985-04-12',
  }, lain || {});
}

// Membuat akun aktif dengan cepat: KS (otomatis aktif), guru (disetujui KS), pengawas/dinas (disetujui super admin).
function siapkanAkun(s, email, peran, npsn, lain) {
  const j = s.panggil(email, 'daftar', isianDaftar(peran, npsn, lain));
  if (!j.ok) throw new Error('daftar gagal: ' + j.pesan);
  return j.akun;
}

module.exports = { isianDaftar, siapkanAkun };
