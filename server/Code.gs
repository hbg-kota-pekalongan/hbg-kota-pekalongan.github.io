// Server HBG Kota Pekalongan: web app Apps Script yang terikat pada Google Sheet "Server HBG".
// Logika murni ada di Inti.gs. Berkas ini memegang layanan Google, tab data, sesi, dan daftar aksi.

var LAYANAN = 'Hari Belajar Guru Kota Pekalongan';
var TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo?id_token=';
var MASA_SESI_DETIK = 6 * 3600;
var MASA_KIRIMAN_DETIK = 6 * 3600;
var MASA_REKAP_DETIK = 180;
var TUNGGU_KUNCI_MS = 10000;
var MAKS_TEKS = 1000;

var SKEMA = {
  PENGATURAN: ['kunci', 'nilai'],
  SEKOLAH: ['npsn', 'nama', 'jenjang', 'kecamatan', 'gugus'],
  KOMUNITAS: ['id', 'nama', 'jenis', 'jenjang', 'kecamatan', 'mapel'],
  AKUN: ['id', 'email', 'sub', 'peran', 'status', 'npsn', 'mgmp', 'gelarDepan', 'nama', 'gelarBelakang', 'kepegawaian', 'nip',
    'tempatLahir', 'tglLahir', 'picGugus', 'picKecamatan', 'binaan', 'dibuat', 'disetujuiOleh', 'ptkId'],
  TEMA: ['bulan', 'judul', 'tgl1', 'tgl2', 'tgl3', 'tgl4', 'kodeSesi', 'batasKode'],
  JALUR: ['idAkun', 'bulan', 'tahap', 'isian', 'status', 'catatan', 'oleh', 'waktu', 'idKiriman'],
  HADIR: ['bulan', 'komunitas', 'idAkun', 'hadir', 'oleh', 'waktu'],
  TUGAS: ['bulan', 'komunitas', 'teks', 'oleh', 'waktu'],
  TERIMA: ['bulan', 'idAkun', 'waktu'],
  SERTIFIKAT: ['kode', 'idAkun', 'bulan', 'waktu'],
  SERAH: ['npsn', 'sidik', 'kedaluwarsa', 'oleh'],
  SESI: ['sidik', 'email', 'sub', 'kedaluwarsa'],
  LOG: ['waktu', 'idAkun', 'aksi', 'sasaran']
};

// ---------- Jam, galat, balasan ----------

function sekarang_() { return Date.now(); }   // uji boleh menimpa
function iso_(ms) { return new Date(ms).toISOString(); }

function galat_(kode, pesan) { throw { hbg: true, balasan: { ok: false, kode: kode, pesan: pesan } }; }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// segar: tab yang harus dibaca ulang setelah kunci didapat, karena permintaan lain mungkin baru saja mengubahnya.
function denganKunci_(fn, segar) {
  var kunci = LockService.getScriptLock();
  try { kunci.waitLock(TUNGGU_KUNCI_MS); } catch (e) { galat_('SIBUK', 'Server sedang ramai. Mencoba lagi...'); }
  try {
    (segar || []).forEach(function (tab) { lupakan_(tab); });
    return fn();
  } finally { kunci.releaseLock(); }
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function normalEmail_(e) { return String(e || '').trim().toLowerCase(); }

function teks_(v, nama, wajib, maks) {
  var s = typeof v === 'string' ? v.trim() : (v === undefined || v === null ? '' : String(v).trim());
  if (wajib && !s) galat_('TIDAK_VALID', nama + ' wajib diisi.');
  if (s.length > (maks || MAKS_TEKS)) galat_('TIDAK_VALID', nama + ' terlalu panjang.');
  return s;
}

// ---------- Lembar ----------

// Semua teks ditulis berawalan apostrof agar Sheets tidak mengubahnya menjadi angka, tanggal, atau rumus.
function tulis_(v) {
  if (typeof v === 'string') return v === '' ? '' : "'" + v;
  return v;
}
function bersih_(v) {
  return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v;
}

var MEMO_ = {};

function lembar_(tab) {
  var l = SpreadsheetApp.getActive().getSheetByName(tab);
  if (!l) galat_('GAGAL', 'Server belum disiapkan. Hubungi Admin Dinas.');
  return l;
}

// Baris lembar menjadi objek menurut SKEMA; _baris = nomor baris di lembar.
function baca_(tab) {
  if (MEMO_[tab]) return MEMO_[tab];
  var l = lembar_(tab), kolom = SKEMA[tab], n = l.getLastRow(), hasil = [];
  if (n >= 2) {
    var nilai = l.getRange(2, 1, n - 1, kolom.length).getValues();
    for (var i = 0; i < nilai.length; i++) {
      var o = { _baris: i + 2 }, kosong = true;
      for (var j = 0; j < kolom.length; j++) {
        var v = bersih_(nilai[i][j]);
        if (v !== '' && v !== null) kosong = false;
        o[kolom[j]] = v === null || v === undefined ? '' : v;
      }
      if (!kosong) hasil.push(o);
    }
  }
  MEMO_[tab] = hasil;
  return hasil;
}

function lupakan_(tab) {
  delete MEMO_[tab];
  lupakanIndeks_(tab);
}

// Indeks baris menurut kunci, dibuat sekali per permintaan: { kunci: baris terakhir dengan kunci itu }.
function indeks_(tab, nama, kunciFn) {
  var k = '#' + tab + ':' + nama;
  if (!MEMO_[k]) {
    var m = {};
    baca_(tab).forEach(function (r) { m[kunciFn(r)] = r; });
    MEMO_[k] = m;
  }
  return MEMO_[k];
}

function keBaris_(tab, obj) {
  return SKEMA[tab].map(function (k) { return tulis_(obj[k] === undefined || obj[k] === null ? '' : obj[k]); });
}

function lupakanIndeks_(tab) {
  Object.keys(MEMO_).forEach(function (k) { if (k.indexOf('#' + tab + ':') === 0) delete MEMO_[k]; });
}

// Objek baris seperti hasil baca_ (semua kolom ada, nilai bersih).
function objekBaris_(tab, obj, baris) {
  var o = { _baris: baris };
  SKEMA[tab].forEach(function (k) { o[k] = obj[k] === undefined || obj[k] === null ? '' : obj[k]; });
  return o;
}

function tambah_(tab, obj) {
  var l = lembar_(tab);
  l.appendRow(keBaris_(tab, obj));
  if (MEMO_[tab]) { MEMO_[tab].push(objekBaris_(tab, obj, l.getLastRow())); lupakanIndeks_(tab); }
  return obj;
}

// Menambah banyak baris dengan satu tulisan.
function tambahBanyak_(tab, daftar) {
  if (!daftar.length) return;
  var l = lembar_(tab), awal = l.getLastRow() + 1;
  l.getRange(awal, 1, daftar.length, SKEMA[tab].length).setValues(daftar.map(function (o) { return keBaris_(tab, o); }));
  if (MEMO_[tab]) { daftar.forEach(function (o, i) { MEMO_[tab].push(objekBaris_(tab, o, awal + i)); }); lupakanIndeks_(tab); }
}

function ubah_(tab, baris, perubahan) {
  var kolom = SKEMA[tab], l = lembar_(tab);
  var dikenal = MEMO_[tab] ? MEMO_[tab].filter(function (r) { return r._baris === baris; })[0] : null;
  var lama = dikenal ? kolom.map(function (k) { return dikenal[k]; }) : l.getRange(baris, 1, 1, kolom.length).getValues()[0].map(bersih_);
  var baru = kolom.map(function (k, j) { return Object.prototype.hasOwnProperty.call(perubahan, k) ? perubahan[k] : lama[j]; });
  l.getRange(baris, 1, 1, kolom.length).setValues([baru.map(function (v) { return tulis_(v === null || v === undefined ? '' : v); })]);
  if (dikenal) { kolom.forEach(function (k, j) { dikenal[k] = baru[j] === null || baru[j] === undefined ? '' : baru[j]; }); lupakanIndeks_(tab); }
  else lupakan_(tab);
}

// Mengosongkan baris (tanpa menggeser baris lain, agar nomor _baris yang sudah dibaca tetap benar).
function kosongkan_(tab, baris) {
  var n = SKEMA[tab].length, kosong = [];
  for (var i = 0; i < n; i++) kosong.push('');
  lembar_(tab).getRange(baris, 1, 1, n).setValues([kosong]);
  if (MEMO_[tab]) { MEMO_[tab] = MEMO_[tab].filter(function (r) { return r._baris !== baris; }); lupakanIndeks_(tab); }
}

function catat_(idAkun, aksi, sasaran) {
  tambah_('LOG', { waktu: iso_(sekarang_()), idAkun: idAkun || '', aksi: aksi, sasaran: sasaran || '' });
}

function pengaturan_(kunci) {
  var r = baca_('PENGATURAN').filter(function (x) { return x.kunci === kunci; })[0];
  return r ? String(r.nilai) : '';
}

// ---------- Persiapan ----------

function siapkan() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SKEMA).forEach(function (tab) {
    var l = ss.getSheetByName(tab);
    if (!l) l = ss.insertSheet(tab);
    if (l.getLastRow() === 0) { l.appendRow(SKEMA[tab]); if (l.setFrozenRows) l.setFrozenRows(1); }
  });
  MEMO_ = {};
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('GARAM')) props.setProperty('GARAM', Utilities.getUuid());
  if (baca_('PENGATURAN').length === 0) tambah_('PENGATURAN', { kunci: 'namaAplikasi', nilai: LAYANAN });
  if (baca_('SEKOLAH').length === 0) isiContoh_();
  return 'Siap';
}

// Data contoh rekaan untuk uji coba (bukan sekolah sungguhan).
function isiContoh_() {
  [['G1', 'Gugus Contoh Utara', 'GUGUS', 'SD', 'Kecamatan Utara', ''],
   ['G2', 'Gugus Contoh Selatan', 'GUGUS', 'SD', 'Kecamatan Selatan', ''],
   ['G3', 'Gugus PAUD Contoh', 'GUGUS', 'KB/TK', '', ''],
   ['M1', 'MGMP IPA Contoh', 'MGMP', 'SMP', '', 'IPA'],
   ['M2', 'MGMP Matematika Contoh', 'MGMP', 'SMP', '', 'Matematika']
  ].forEach(function (r) { tambah_('KOMUNITAS', { id: r[0], nama: r[1], jenis: r[2], jenjang: r[3], kecamatan: r[4], mapel: r[5] }); });
  [['10000001', 'SD Negeri Contoh 1', 'SD', 'Kecamatan Utara', 'G1'],
   ['10000002', 'SD Negeri Contoh 2', 'SD', 'Kecamatan Utara', 'G1'],
   ['10000003', 'SD Negeri Contoh 3', 'SD', 'Kecamatan Selatan', 'G2'],
   ['10000004', 'SD Negeri Contoh 4', 'SD', 'Kecamatan Selatan', 'G2'],
   ['10000005', 'TK Contoh 5', 'TK', 'Kecamatan Utara', 'G3'],
   ['10000006', 'KB Contoh 6', 'KB', 'Kecamatan Selatan', 'G3'],
   ['10000007', 'SMP Negeri Contoh 7', 'SMP', 'Kecamatan Utara', ''],
   ['10000008', 'SMP Negeri Contoh 8', 'SMP', 'Kecamatan Selatan', '']
  ].forEach(function (r) { tambah_('SEKOLAH', { npsn: r[0], nama: r[1], jenjang: r[2], kecamatan: r[3], gugus: r[4] }); });
  var now = sekarang_(), hari = 24 * 3600 * 1000;
  var tgl = function (n) { return new Date(now + WIB_MS + n * hari).toISOString().slice(0, 10); };
  tambah_('TEMA', { bulan: bulanDari_(now), judul: 'Contoh tema', tgl1: tgl(0), tgl2: tgl(7), tgl3: tgl(14), tgl4: tgl(21), kodeSesi: '4827', batasKode: '' });
}

// ---------- Akun dan sesi ----------

function sekolah_(npsn) {
  return indeks_('SEKOLAH', 'npsn', function (x) { return String(x.npsn); })[String(npsn)] || null;
}
function komunitas_(id) {
  return indeks_('KOMUNITAS', 'id', function (x) { return String(x.id); })[String(id)] || null;
}
function akunId_(id) {
  return indeks_('AKUN', 'id', function (x) { return x.id; })[id] || null;
}

function idBaru_() {
  var id;
  do { id = 'A' + Utilities.getUuid().replace(/-/g, '').slice(0, 9).toUpperCase(); } while (akunId_(id));
  return id;
}

function objekAkunPublik_(a, s) {
  if (!a) return null;
  var o = {};
  SKEMA.AKUN.forEach(function (k) { if (k !== 'sub') o[k] = a[k]; });
  o.tglLahir = tglIso_(a.tglLahir);
  o.namaLengkap = namaLengkap_(a);
  o.tglLahirTampil = formatTanggal_(a.tglLahir);
  var sk = a.npsn ? sekolah_(a.npsn) : null;
  o.namaSekolah = sk ? sk.nama : '';
  o.jenjang = sk ? sk.jenjang : '';
  o.kecamatan = sk ? sk.kecamatan : '';
  o.super = !!(s && s.super);
  return o;
}

function periksaToken_(idToken) {
  var klien = prop_('GOOGLE_CLIENT_ID');
  if (!klien) galat_('GAGAL', 'Layanan masuk belum disiapkan. Hubungi pengembang aplikasi.');
  var info = null;
  try {
    var r = UrlFetchApp.fetch(TOKENINFO + encodeURIComponent(idToken), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) info = JSON.parse(r.getContentText());
  } catch (e) { info = null; }
  var sah = info && info.aud === klien && (info.email_verified === 'true' || info.email_verified === true) &&
    Number(info.exp) * 1000 > sekarang_() &&
    (info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com') &&
    typeof info.email === 'string' && info.email && typeof info.sub === 'string' && info.sub;
  if (!sah) galat_('DITOLAK', 'Masuk dengan Google gagal. Coba masuk lagi.');
  return { email: normalEmail_(info.email), sub: info.sub, nama: String(info.name || '').slice(0, 120) };
}

// Mencari akun untuk identitas Google; menautkan sub pada masuk pertama setelah email diganti.
function cariAkun_(email, sub) {
  var semua = baca_('AKUN');
  var a = semua.filter(function (x) { return x.sub && x.sub === sub; })[0];
  if (a) return a;
  a = semua.filter(function (x) { return x.email && normalEmail_(x.email) === email; })[0];
  if (!a) return null;
  if (a.sub && a.sub !== sub) galat_('DITOLAK', 'Email ini sudah tertaut ke akun Google lain. Hubungi Kepala Sekolah atau Admin Dinas.');
  return a;
}

function aksiMasuk_(b) {
  if (typeof b.idToken !== 'string' || !b.idToken || b.idToken.length > 8192) galat_('TIDAK_VALID', 'Tanda masuk tidak ada.');
  var g = periksaToken_(b.idToken);
  var superAdmin = !!prop_('SUPER_ADMIN') && normalEmail_(prop_('SUPER_ADMIN')) === g.email;
  return denganKunci_(function () {
    var a = cariAkun_(g.email, g.sub);
    if (a && !a.sub) { ubah_('AKUN', a._baris, { sub: g.sub }); a = akunId_(a.id); }
    if (!a && superAdmin) {
      a = tambah_('AKUN', { id: idBaru_(), email: g.email, sub: g.sub, peran: 'ADMIN', status: 'AKTIF', nama: g.nama || 'Pengembang aplikasi', dibuat: iso_(sekarang_()) });
      a = akunId_(a.id);
    }
    var token = Utilities.getUuid() + Utilities.getUuid();
    var sidik = sidikHex_(token), kedaluwarsa = sekarang_() + MASA_SESI_DETIK * 1000;
    var sesi = { email: g.email, sub: g.sub, kedaluwarsa: kedaluwarsa };
    CacheService.getScriptCache().put('sesi:' + sidik, JSON.stringify(sesi), MASA_SESI_DETIK);
    tambah_('SESI', { sidik: sidik, email: g.email, sub: g.sub, kedaluwarsa: iso_(kedaluwarsa) });
    if (a) catat_(a.id, 'masuk', '');
    return { token: token, akun: objekAkunPublik_(a, { super: superAdmin }), email: g.email };
  }, ['AKUN']);
}

// Sesi pemanggil: { email, sub, super, akun (objek baris AKUN atau null) }.
function sesiOleh_(b) {
  if (typeof b.token !== 'string' || !b.token) galat_('SESI_HABIS', 'Silakan masuk lagi.');
  var sidik = sidikHex_(b.token), cache = CacheService.getScriptCache(), sesi = null, v = cache.get('sesi:' + sidik);
  if (v) { try { sesi = JSON.parse(v); } catch (e) { sesi = null; } }
  if (!sesi) {
    var r = baca_('SESI').filter(function (x) { return x.sidik === sidik; })[0];
    if (r) {
      sesi = { email: r.email, sub: r.sub, kedaluwarsa: Date.parse(r.kedaluwarsa) };
      var sisa = Math.floor((sesi.kedaluwarsa - sekarang_()) / 1000);
      if (sisa > 0) cache.put('sesi:' + sidik, JSON.stringify(sesi), Math.min(sisa, MASA_SESI_DETIK));
    }
  }
  if (!sesi || !(Number(sesi.kedaluwarsa) > sekarang_())) galat_('SESI_HABIS', 'Silakan masuk lagi.');
  var a = cariAkun_(sesi.email, sesi.sub);
  var superAdmin = !!prop_('SUPER_ADMIN') && normalEmail_(prop_('SUPER_ADMIN')) === sesi.email;
  return { email: sesi.email, sub: sesi.sub, super: superAdmin, akun: a };
}

function wajibAkun_(s) {
  if (!s.akun) galat_('DITOLAK', 'Silakan mendaftar dulu.');
  if (s.akun.status === 'NONAKTIF' || s.akun.status === 'DITOLAK') galat_('DITOLAK', 'Akun Bapak/Ibu tidak aktif. Hubungi Kepala Sekolah atau Admin Dinas.');
  return s.akun;
}

function wajibPeran_(s, peranBoleh) {
  var a = wajibAkun_(s);
  if (a.status !== 'AKTIF' || peranBoleh.indexOf(a.peran) < 0) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang untuk tindakan ini.');
  return a;
}

function wajibAdmin_(s) {
  if (s.super) return wajibAkun_(s);
  return wajibPeran_(s, ['ADMIN']);
}

// Kiriman tulis dengan idKiriman yang sama hanya dijalankan sekali; kiriman ulang mendapat jawaban yang sama.
function sekaliSaja_(b, s, fn, segar) {
  var id = typeof b.idKiriman === 'string' ? b.idKiriman : '';
  if (id.length > 64) galat_('TIDAK_VALID', 'Kiriman tidak sah.');
  return denganKunci_(function () {
    var cache = CacheService.getScriptCache(), kunci = id ? 'kirim:' + sidikHex_(s.sub + '|' + id) : '';
    if (kunci) { var lama = cache.get(kunci); if (lama) return JSON.parse(lama); }
    var hasil = fn() || {};
    if (kunci) cache.put(kunci, JSON.stringify(hasil), MASA_KIRIMAN_DETIK);
    return hasil;
  }, segar);
}

// ---------- Pendaftaran dan persetujuan akun ----------

var PERAN_DAFTAR = ['GURU', 'KS', 'PENGAWAS', 'PENILIK', 'DINAS'];

function ksAktif_(npsn) {
  var m = MEMO_['#AKUN:ks'];
  if (!m) {
    m = {};
    baca_('AKUN').forEach(function (a) { if (a.peran === 'KS' && a.status === 'AKTIF') m[String(a.npsn)] = a; });
    MEMO_['#AKUN:ks'] = m;
  }
  return m[String(npsn)] || null;
}

function binaanDari_(a) {
  return String(a.binaan || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
}

function daftarMgmp_() {
  return baca_('KOMUNITAS').filter(function (k) { return k.jenis === 'MGMP'; }).map(function (k) { return { id: k.id, nama: k.nama }; });
}

function aksiCekSekolah_(b) {
  var npsn = teks_(b.npsn, 'NPSN', true, 20);
  var sk = sekolah_(npsn);
  if (!sk) galat_('TIDAK_ADA', 'NPSN tidak ditemukan. Periksa lagi, atau hubungi Admin Dinas.');
  return {
    sekolah: { npsn: String(sk.npsn), nama: sk.nama, jenjang: sk.jenjang, kecamatan: sk.kecamatan },
    adaKs: !!ksAktif_(npsn),
    mgmp: sk.jenjang === 'SMP' ? daftarMgmp_() : []
  };
}

function cocokSerah_(npsn, kode) {
  if (!/^\d{6}$/.test(String(kode || ''))) return null;
  var sidik = sidikHex_(npsn + '|' + kode), now = sekarang_();
  return baca_('SERAH').filter(function (r) {
    return String(r.npsn) === String(npsn) && r.sidik === sidik && Date.parse(r.kedaluwarsa) > now;
  })[0] || null;
}

function aksiDaftar_(b, s) {
  if (s.akun) return { akun: objekAkunPublik_(s.akun, s) };
  var peran = String(b.peran || '');
  if (PERAN_DAFTAR.indexOf(peran) < 0) galat_('TIDAK_VALID', 'Pilih peran.');
  var d = {
    gelarDepan: teks_(b.gelarDepan, 'Gelar depan', false, 40),
    nama: teks_(b.nama, 'Nama lengkap', true, 120),
    gelarBelakang: teks_(b.gelarBelakang, 'Gelar belakang', false, 60),
    kepegawaian: String(b.kepegawaian || ''),
    nip: teks_(b.nip, 'NIP', false, 18),
    tempatLahir: teks_(b.tempatLahir, 'Tempat lahir', true, 80),
    tglLahir: tglIso_(b.tglLahir)
  };
  if (KEPEGAWAIAN.indexOf(d.kepegawaian) < 0) galat_('TIDAK_VALID', 'Pilih status kepegawaian.');
  var salahNip = periksaNip_(d.nip, d.kepegawaian);
  if (salahNip) galat_('TIDAK_VALID', salahNip);
  if (!d.tglLahir || !formatTanggal_(d.tglLahir)) galat_('TIDAK_VALID', 'Tanggal lahir wajib diisi.');
  var npsn = '', mgmp = '';
  if (peran === 'GURU' || peran === 'KS') {
    npsn = teks_(b.npsn, 'NPSN', true, 20);
    var sk = sekolah_(npsn);
    if (!sk) galat_('TIDAK_ADA', 'NPSN tidak ditemukan. Periksa lagi, atau hubungi Admin Dinas.');
    if (sk.jenjang === 'SMP' && peran === 'GURU') {
      mgmp = String(b.mgmp || '');
      var k = komunitas_(mgmp);
      if (!k || k.jenis !== 'MGMP') galat_('TIDAK_VALID', 'Pilih MGMP.');
    }
  }
  return sekaliSaja_(b, s, function () {
    var ada = cariAkun_(s.email, s.sub);
    if (ada) return { akun: objekAkunPublik_(ada, s) };
    var status = 'MENUNGGU', oleh = '';
    if (peran === 'KS') {
      var lama = ksAktif_(npsn);
      if (lama) {
        var serah = cocokSerah_(npsn, b.kodeSerah);
        if (!serah) galat_('DITOLAK', 'Sekolah ini sudah punya Kepala Sekolah di aplikasi. Minta kode serah terima dari beliau, atau hubungi Dinas.');
        ubah_('AKUN', lama._baris, { peran: 'GURU' });
        kosongkan_('SERAH', serah._baris);
        catat_(lama.id, 'serahTerima', npsn);
        oleh = 'serah terima';
      } else oleh = 'otomatis';
      status = 'AKTIF';
    }
    var akun = Object.assign({ id: idBaru_(), email: s.email, sub: s.sub, peran: peran, status: status, npsn: npsn, mgmp: mgmp,
      dibuat: iso_(sekarang_()), disetujuiOleh: oleh }, d);
    tambah_('AKUN', akun);
    catat_(akun.id, 'daftar', peran);
    return { akun: objekAkunPublik_(akunId_(akun.id), s) };
  }, ['AKUN', 'SERAH']);
}

// Bolehkah pemanggil (akun aktif) memutuskan pendaftaran akun target?
function bolehSetujui_(oleh, s, target) {
  if (!target || target.status !== 'MENUNGGU') return false;
  if (s.super) return true;
  if (!oleh || oleh.status !== 'AKTIF') return false;
  if (target.peran === 'GURU') {
    var ks = ksAktif_(target.npsn);
    if (ks) return oleh.id === ks.id;
    if (oleh.peran === 'ADMIN') return true;
    if (oleh.peran === 'PENGAWAS' || oleh.peran === 'PENILIK') return binaanDari_(oleh).indexOf(String(target.npsn)) >= 0;
    return false;
  }
  if (['PENGAWAS', 'PENILIK', 'DINAS'].indexOf(target.peran) >= 0) return oleh.peran === 'ADMIN';
  return false;
}

function aksiDaftarPendaftar_(b, s) {
  var a = wajibAkun_(s);
  if (!s.super && ['KS', 'PENGAWAS', 'PENILIK', 'ADMIN'].indexOf(a.peran) < 0) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang untuk tindakan ini.');
  var hasil = baca_('AKUN').filter(function (t) { return bolehSetujui_(a, s, t); });
  return { akun: hasil.map(function (t) { return objekAkunPublik_(t); }) };
}

function aksiPutuskanAkun_(b, s) {
  var a = wajibAkun_(s);
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!bolehSetujui_(a, s, t)) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang menyetujui akun ini.');
    ubah_('AKUN', t._baris, { status: b.setuju === true ? 'AKTIF' : 'DITOLAK', disetujuiOleh: a.id });
    catat_(a.id, b.setuju === true ? 'setujuiAkun' : 'tolakAkun', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  }, ['AKUN']);
}

// KS boleh mengelola guru sekolahnya; Admin boleh mengelola siapa pun.
function bolehKelola_(oleh, s, target) {
  if (!target) return false;
  if (s.super) return true;
  // Admin Dinas tidak boleh mengubah akun Admin lain (atau akun pengembang): itu wewenang pengembang aplikasi.
  if (oleh.peran === 'ADMIN' && oleh.status === 'AKTIF') return target.peran !== 'ADMIN';
  return oleh.peran === 'KS' && oleh.status === 'AKTIF' && target.peran === 'GURU' && String(target.npsn) === String(oleh.npsn);
}

function aksiGantiEmail_(b, s) {
  var a = wajibAkun_(s);
  var email = normalEmail_(b.emailBaru);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) galat_('TIDAK_VALID', 'Alamat email tidak sah.');
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!bolehKelola_(a, s, t)) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang mengubah akun ini.');
    var dipakai = baca_('AKUN').filter(function (x) { return x.id !== t.id && normalEmail_(x.email) === email; })[0];
    if (dipakai) galat_('DITOLAK', 'Email ini sudah dipakai akun lain.');
    ubah_('AKUN', t._baris, { email: email, sub: '' });
    catat_(a.id, 'gantiEmail', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  }, ['AKUN']);
}

function aksiLepasTautan_(b, s) {
  var a = wajibAkun_(s);
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!bolehKelola_(a, s, t)) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang mengubah akun ini.');
    ubah_('AKUN', t._baris, { email: '', sub: '' });
    catat_(a.id, 'lepasTautan', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  }, ['AKUN']);
}

function aksiGuruSekolah_(b, s) {
  var a = wajibPeran_(s, ['KS']);
  return { akun: baca_('AKUN').filter(function (x) {
    return x.peran === 'GURU' && String(x.npsn) === String(a.npsn) && ['AKTIF', 'MENUNGGU'].indexOf(x.status) >= 0;
  }).map(function (x) { return objekAkunPublik_(x); }).sort(function (p, q) { return p.namaLengkap < q.namaLengkap ? -1 : 1; }) };
}

function aksiBuatKodeSerah_(b, s) {
  var a = wajibPeran_(s, ['KS']);
  return denganKunci_(function () {
    baca_('SERAH').filter(function (r) { return String(r.npsn) === String(a.npsn); })
      .forEach(function (r) { kosongkan_('SERAH', r._baris); });
    var kode = ('000000' + Math.floor(Math.random() * 1000000)).slice(-6);
    var sampai = sekarang_() + 7 * 24 * 3600 * 1000;
    tambah_('SERAH', { npsn: String(a.npsn), sidik: sidikHex_(a.npsn + '|' + kode), kedaluwarsa: iso_(sampai), oleh: a.id });
    catat_(a.id, 'buatKodeSerah', a.npsn);
    return { kode: kode, berlakuSampai: iso_(sampai) };
  }, ['SERAH']);
}

function aksiAngkatAdmin_(b, s) {
  if (!s.super) galat_('DITOLAK', 'Hanya pengembang aplikasi yang dapat mengangkat Admin Dinas.');
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!t || ['DINAS', 'ADMIN'].indexOf(t.peran) < 0) galat_('TIDAK_VALID', 'Hanya akun Dinas yang dapat diangkat menjadi Admin Dinas.');
    if (normalEmail_(t.email) === normalEmail_(prop_('SUPER_ADMIN'))) galat_('DITOLAK', 'Akun pengembang aplikasi tidak dapat diubah.');
    ubah_('AKUN', t._baris, { peran: b.jadikan === true ? 'ADMIN' : 'DINAS', status: 'AKTIF' });
    catat_(s.akun ? s.akun.id : '', b.jadikan === true ? 'angkatAdmin' : 'cabutAdmin', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  }, ['AKUN']);
}

// ---------- Jalur belajar bulanan ----------

function bulanDiminta_(b) {
  var bulan = b.bulan ? String(b.bulan) : bulanDari_(sekarang_());
  if (!/^\d{4}-\d{2}$/.test(bulan)) galat_('TIDAK_VALID', 'Bulan tidak sah.');
  return bulan;
}

function tema_(bulan) {
  var t = baca_('TEMA').filter(function (x) { return String(x.bulan) === bulan; })[0];
  if (!t) return null;
  return { bulan: bulan, judul: t.judul, tgl1: tglIso_(t.tgl1), tgl2: tglIso_(t.tgl2), tgl3: tglIso_(t.tgl3), tgl4: tglIso_(t.tgl4),
    kodeSesi: String(t.kodeSesi), batasKode: t.batasKode ? String(t.batasKode) : '' };
}

function temaPublik_(t) {
  if (!t) return null;
  return { bulan: t.bulan, judul: t.judul, namaBulan: formatBulan_(t.bulan),
    tanggal: [t.tgl1, t.tgl2, t.tgl3, t.tgl4].map(formatTanggal_) };
}

// Komunitas (gugus/MGMP) akun: guru SMP ikut MGMP pilihannya; lainnya ikut gugus sekolahnya.
function komunitasAkun_(a) {
  if (a.mgmp) return String(a.mgmp);
  var sk = a.npsn ? sekolah_(a.npsn) : null;
  return sk && sk.gugus ? String(sk.gugus) : '';
}

function barisJalur_(idAkun, bulan, tahap) {
  return indeks_('JALUR', 'a', function (r) { return r.idAkun + '|' + r.bulan + '|' + Number(r.tahap); })[idAkun + '|' + bulan + '|' + tahap] || null;
}

function hadir_(idAkun, bulan, komunitas) {
  var r = indeks_('HADIR', 'a', function (x) { return x.idAkun + '|' + x.bulan + '|' + x.komunitas; })[idAkun + '|' + bulan + '|' + komunitas];
  return !!(r && (r.hadir === true || r.hadir === 'true' || r.hadir === 'TRUE'));
}

function terima_(idAkun, bulan) {
  return !!indeks_('TERIMA', 'a', function (x) { return x.idAkun + '|' + x.bulan; })[idAkun + '|' + bulan];
}

function urai_(json) { try { return JSON.parse(json); } catch (e) { return {}; } }

// Status keempat tahap seorang akun: BELUM | MENUNGGU | KEMBALI | SELESAI.
function statusJalur_(a, bulan) {
  var hasil = [];
  for (var t = 1; t <= 4; t++) {
    var r = t === 2 ? null : barisJalur_(a.id, bulan, t);
    var o = { tahap: t, status: r ? r.status : 'BELUM', isian: r ? urai_(r.isian) : null, catatan: r ? r.catatan : '' };
    if (t === 2) {
      var kom = komunitasAkun_(a), h = kom ? hadir_(a.id, bulan, kom) : true, tr = terima_(a.id, bulan);
      o.status = h && tr ? 'SELESAI' : (h || tr ? 'MENUNGGU' : 'BELUM');
      o.hadir = !!(kom && h);
      o.terima = tr;
    }
    hasil.push(o);
  }
  return hasil;
}

function selesaiDari_(jalur) {
  return jalur.filter(function (x) { return x.status === 'SELESAI'; }).map(function (x) { return x.tahap; });
}

function tugas_(bulan, komunitas) {
  var r = baca_('TUGAS').filter(function (x) { return String(x.bulan) === bulan && String(x.komunitas) === komunitas; })[0];
  return r ? r.teks : null;
}

function sertifikat_(idAkun, bulan) {
  return indeks_('SERTIFIKAT', 'a', function (x) { return x.idAkun + '|' + x.bulan; })[idAkun + '|' + bulan] || null;
}

function aksiSaya_(b, s) {
  var hasil = { akun: objekAkunPublik_(s.akun, s), email: s.email };
  if (!s.akun) return hasil;
  var a = s.akun, bulan = bulanDiminta_(b), jalur = statusJalur_(a, bulan), kom = komunitasAkun_(a);
  hasil.bulan = bulan;
  hasil.tema = temaPublik_(tema_(bulan));
  hasil.tahap = jalur;
  hasil.capaian = capaian_(selesaiDari_(jalur));
  hasil.komunitas = kom ? (komunitas_(kom) || {}).nama || '' : '';
  hasil.tugas = kom ? tugas_(bulan, kom) : null;
  hasil.terbuka = bulanTerbuka_(bulan, sekarang_());
  var bulanAda = {};
  baca_('JALUR').forEach(function (r) { if (r.idAkun === a.id) bulanAda[String(r.bulan)] = true; });
  hasil.riwayat = Object.keys(bulanAda).sort().reverse().map(function (bl) {
    var t = tema_(bl), sr = sertifikat_(a.id, bl);
    return { bulan: bl, namaBulan: formatBulan_(bl), judul: t ? t.judul : '', capaian: capaian_(selesaiDari_(statusJalur_(a, bl))),
      kodeSertifikat: sr ? sr.kode : null };
  });
  return hasil;
}

function periksaBulanIsi_(bulan) {
  if (bulan > bulanDari_(sekarang_())) galat_('DITOLAK', 'Bulan ini belum dimulai.');
  if (!bulanTerbuka_(bulan, sekarang_())) galat_('DITOLAK', 'Bulan ini sudah ditutup.');
  var t = tema_(bulan);
  if (!t) galat_('TIDAK_ADA', 'Tema bulan ini belum diatur Dinas.');
  return t;
}

function isianTahap_(tahap, isian, tema) {
  var x = isian && typeof isian === 'object' ? isian : {};
  if (tahap === 1) {
    var kode = String(x.kode || '').trim();
    if (kode !== String(tema.kodeSesi)) galat_('DITOLAK', 'Kode sesi tidak cocok.');
    if (!kodeSesiBerlaku_(tema, sekarang_())) galat_('DITOLAK', 'Kode sesi sudah tidak berlaku. Hubungi Admin Dinas.');
    var baru = Array.isArray(x.baru) ? x.baru : [], tanya = Array.isArray(x.tanya) ? x.tanya : [];
    return {
      baru: [0, 1, 2].map(function (i) { return teks_(baru[i], 'Hal baru ke-' + (i + 1), true); }),
      tanya: [0, 1].map(function (i) { return teks_(tanya[i], 'Pertanyaan ke-' + (i + 1), true); }),
      bawa: teks_(x.bawa, 'Hal yang dibawa ke Gugus/MGMP', true)
    };
  }
  if (tahap === 3) return { apa: teks_(x.apa, 'Yang akan dicoba', true), kelas: teks_(x.kelas, 'Kelas', true, 100), kapan: teks_(x.kapan, 'Waktu', true, 100) };
  if (tahap === 4) {
    var tautan = teks_(x.tautan, 'Tautan bukti', true, 500);
    if (!/^https?:\/\/\S+\.\S+/.test(tautan)) galat_('TIDAK_VALID', 'Tautan bukti harus diawali https://');
    if (x.dapatDibuka !== true) galat_('TIDAK_VALID', 'Pastikan tautan dapat dibuka orang lain, lalu centang.');
    return { tautan: tautan, dapatDibuka: true, jembatan: teks_(x.jembatan, 'Dulu saya berpikir... sekarang...', true),
      peristiwa: teks_(x.peristiwa, 'Peristiwa', true), perasaan: teks_(x.perasaan, 'Perasaan', true),
      pembelajaran: teks_(x.pembelajaran, 'Pembelajaran', true), penerapan: teks_(x.penerapan, 'Penerapan', true) };
  }
  galat_('TIDAK_VALID', 'Tahap tidak sah.');
}

function aksiKirimTahap_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b), tahap = Number(b.tahap);
  if ([1, 3, 4].indexOf(tahap) < 0) galat_('TIDAK_VALID', 'Tahap tidak sah.');
  if (['GURU', 'KS'].indexOf(a.peran) < 0) galat_('DITOLAK', 'Jalur belajar hanya untuk guru dan kepala sekolah.');
  return sekaliSaja_(b, s, function () {
    var tema = periksaBulanIsi_(bulan);
    if (tahap > 1 && a.status !== 'AKTIF') galat_('DITOLAK', 'Akun Bapak/Ibu belum disetujui Kepala Sekolah.');
    var jalur = statusJalur_(a, bulan);
    if (tahap > 1 && jalur[tahap - 2].status !== 'SELESAI') galat_('DITOLAK', 'Selesaikan tahap sebelumnya dulu.');
    var lama = barisJalur_(a.id, bulan, tahap);
    if (lama && lama.status !== 'KEMBALI') galat_('DITOLAK', 'Tahap ini sudah dikirim.');
    var isi = isianTahap_(tahap, b.isian, tema);
    var baris = { idAkun: a.id, bulan: bulan, tahap: tahap, isian: JSON.stringify(isi), status: tahap === 1 ? 'SELESAI' : 'MENUNGGU',
      catatan: '', oleh: a.id, waktu: iso_(sekarang_()), idKiriman: String(b.idKiriman || '') };
    if (lama) ubah_('JALUR', lama._baris, baris); else tambah_('JALUR', baris);
    catat_(a.id, 'kirimTahap' + tahap, bulan);
    var akhir = statusJalur_(a, bulan);
    return { tahap: akhir, capaian: capaian_(selesaiDari_(akhir)) };
  }, ['JALUR']);
}

function aksiTerimaTugas_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b);
  return sekaliSaja_(b, s, function () {
    periksaBulanIsi_(bulan);
    if (a.status !== 'AKTIF') galat_('DITOLAK', 'Akun Bapak/Ibu belum disetujui Kepala Sekolah.');
    if (statusJalur_(a, bulan)[0].status !== 'SELESAI') galat_('DITOLAK', 'Selesaikan tahap sebelumnya dulu.');
    if (!terima_(a.id, bulan)) tambah_('TERIMA', { bulan: bulan, idAkun: a.id, waktu: iso_(sekarang_()) });
    catat_(a.id, 'terimaTugas', bulan);
    return { capaian: capaian_(selesaiDari_(statusJalur_(a, bulan))) };
  }, ['TERIMA']);
}

// Siapa yang memutuskan tahap 3 dan 4: KS untuk guru sekolahnya; pengawas/penilik binaan untuk KS
// (dan untuk guru di sekolah tanpa KS); Admin Dinas sebagai cadangan.
function bolehPutuskanTahap_(oleh, s, target) {
  if (!target || target.id === (oleh && oleh.id)) return false;
  if (s.super) return true;
  if (!oleh || oleh.status !== 'AKTIF') return false;
  if (target.peran === 'GURU') {
    var ks = ksAktif_(target.npsn);
    if (ks) return oleh.id === ks.id;
  } else if (target.peran !== 'KS') return false;
  if (oleh.peran === 'ADMIN') return true;
  if (oleh.peran === 'PENGAWAS' || oleh.peran === 'PENILIK') return binaanDari_(oleh).indexOf(String(target.npsn)) >= 0;
  return false;
}

function aksiDaftarTahap_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b), tahap = Number(b.tahap);
  if ([3, 4].indexOf(tahap) < 0) galat_('TIDAK_VALID', 'Tahap tidak sah.');
  var daftar = baca_('JALUR').filter(function (r) {
    return String(r.bulan) === bulan && Number(r.tahap) === tahap && r.status === 'MENUNGGU';
  }).map(function (r) {
    var t = akunId_(r.idAkun);
    if (!bolehPutuskanTahap_(a, s, t)) return null;
    var sk = sekolah_(t.npsn);
    return { idAkun: t.id, namaLengkap: namaLengkap_(t), namaSekolah: sk ? sk.nama : '', isian: urai_(r.isian), waktu: r.waktu };
  }).filter(Boolean);
  return { daftar: daftar };
}

function aksiPutuskanTahap_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b), tahap = Number(b.tahap);
  if ([3, 4].indexOf(tahap) < 0) galat_('TIDAK_VALID', 'Tahap tidak sah.');
  var keputusan = String(b.keputusan || '');
  if (['SETUJU', 'KEMBALI'].indexOf(keputusan) < 0) galat_('TIDAK_VALID', 'Keputusan tidak sah.');
  var catatan = teks_(b.catatan, 'Catatan', keputusan === 'KEMBALI', 500);
  return sekaliSaja_(b, s, function () {
    if (!bulanTerbuka_(bulan, sekarang_())) galat_('DITOLAK', 'Bulan ini sudah ditutup.');
    var sasaran;
    if (b.semua === true) {
      sasaran = baca_('JALUR').filter(function (r) {
        return String(r.bulan) === bulan && Number(r.tahap) === tahap && r.status === 'MENUNGGU' && bolehPutuskanTahap_(a, s, akunId_(r.idAkun));
      });
    } else {
      var r = barisJalur_(String(b.idAkun || ''), bulan, tahap);
      if (!r || !bolehPutuskanTahap_(a, s, akunId_(r.idAkun))) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang memutuskan kiriman ini.');
      if (r.status !== 'MENUNGGU') galat_('DITOLAK', 'Kiriman ini sudah diputuskan.');
      sasaran = [r];
    }
    var garam = prop_('GARAM'), now = iso_(sekarang_()), oleh = a ? a.id : '', serti = [], log = [];
    sasaran.forEach(function (r) {
      ubah_('JALUR', r._baris, { status: keputusan === 'SETUJU' ? 'SELESAI' : 'KEMBALI', catatan: catatan, oleh: oleh, waktu: now });
      if (tahap === 4 && keputusan === 'SETUJU' && !sertifikat_(r.idAkun, bulan)) {
        serti.push({ kode: kodeSertifikat_(r.idAkun, bulan, garam), idAkun: r.idAkun, bulan: bulan, waktu: now });
      }
      log.push({ waktu: now, idAkun: oleh, aksi: 'putuskanTahap' + tahap + ':' + keputusan, sasaran: r.idAkun });
    });
    tambahBanyak_('SERTIFIKAT', serti);
    tambahBanyak_('LOG', log);
    return { jumlah: sasaran.length };
  });
}

// Anggota komunitas: akun guru/KS (aktif atau menunggu) yang komunitasnya sama.
function anggota_(komunitas) {
  return baca_('AKUN').filter(function (a) {
    return ['GURU', 'KS'].indexOf(a.peran) >= 0 && ['AKTIF', 'MENUNGGU'].indexOf(a.status) >= 0 && komunitasAkun_(a) === komunitas;
  });
}

function wajibPic_(s) {
  var a = wajibAkun_(s);
  if (a.status !== 'AKTIF' || !a.picGugus) galat_('DITOLAK', 'Bapak/Ibu bukan PIC Gugus/MGMP.');
  return a;
}

function aksiAnggotaKomunitas_(b, s) {
  var a = wajibPic_(s), bulan = bulanDiminta_(b), kom = String(a.picGugus);
  var daftar = anggota_(kom).map(function (x) {
    var sk = sekolah_(x.npsn), t1 = barisJalur_(x.id, bulan, 1);
    return { idAkun: x.id, namaLengkap: namaLengkap_(x), namaSekolah: sk ? sk.nama : '', hadir: hadir_(x.id, bulan, kom),
      tahap1Selesai: !!(t1 && t1.status === 'SELESAI') };
  }).sort(function (p, q) { return p.namaLengkap < q.namaLengkap ? -1 : 1; });
  return { komunitas: { id: kom, nama: (komunitas_(kom) || {}).nama || '' }, anggota: daftar, tugas: tugas_(bulan, kom),
    terbuka: bulanTerbuka_(bulan, sekarang_()) };
}

function aksiSimpanHadir_(b, s) {
  var a = wajibPic_(s), bulan = bulanDiminta_(b), kom = String(a.picGugus);
  var hadir = Array.isArray(b.hadir) ? b.hadir.map(String) : [];
  return sekaliSaja_(b, s, function () {
    if (!bulanTerbuka_(bulan, sekarang_())) galat_('DITOLAK', 'Bulan ini sudah ditutup.');
    var lama = {};
    baca_('HADIR').forEach(function (r) { if (String(r.bulan) === bulan && String(r.komunitas) === kom) lama[r.idAkun] = r; });
    var now = iso_(sekarang_()), n = 0, baru = [];
    anggota_(kom).forEach(function (x) {
      var h = hadir.indexOf(x.id) >= 0;
      if (h) n++;
      var r = lama[x.id];
      if (r) {
        // Hanya tulis baris yang benar-benar berubah, supaya simpan ulang tidak membebani server.
        if ((r.hadir === true || String(r.hadir).toUpperCase() === 'TRUE') !== h) ubah_('HADIR', r._baris, { hadir: h, oleh: a.id, waktu: now });
      } else baru.push({ bulan: bulan, komunitas: kom, idAkun: x.id, hadir: h, oleh: a.id, waktu: now });
    });
    tambahBanyak_('HADIR', baru);
    catat_(a.id, 'simpanHadir', kom + ' ' + bulan);
    return { jumlahHadir: n };
  });
}

function aksiSimpanTugas_(b, s) {
  var a = wajibPic_(s), bulan = bulanDiminta_(b), kom = String(a.picGugus), teks = teks_(b.teks, 'Tugas', true, 2000);
  return sekaliSaja_(b, s, function () {
    if (!bulanTerbuka_(bulan, sekarang_())) galat_('DITOLAK', 'Bulan ini sudah ditutup.');
    var r = baca_('TUGAS').filter(function (x) { return String(x.bulan) === bulan && String(x.komunitas) === kom; })[0];
    var isi = { bulan: bulan, komunitas: kom, teks: teks, oleh: a.id, waktu: iso_(sekarang_()) };
    if (r) ubah_('TUGAS', r._baris, isi); else tambah_('TUGAS', isi);
    catat_(a.id, 'simpanTugas', kom + ' ' + bulan);
    return {};
  });
}

function aksiVerifikasi_(b) {
  var kode = String(b.kode || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(kode)) return { sah: false };
  var r = baca_('SERTIFIKAT').filter(function (x) { return x.kode === kode; })[0];
  if (!r) return { sah: false };
  var a = akunId_(r.idAkun), t = tema_(String(r.bulan)), sk = a ? sekolah_(a.npsn) : null;
  if (!a) return { sah: false };
  return { sah: true, kode: kode, nama: namaLengkap_(a), sekolah: sk ? sk.nama : '', bulan: formatBulan_(String(r.bulan)), judul: t ? t.judul : '' };
}

function aksiAturTema_(b, s) {
  var a = wajibAdmin_(s), bulan = String(b.bulan || '');
  if (!/^\d{4}-\d{2}$/.test(bulan)) galat_('TIDAK_VALID', 'Bulan tidak sah.');
  var judul = teks_(b.judul, 'Tema', true, 200);
  var tgl = ['tgl1', 'tgl2', 'tgl3', 'tgl4'].map(function (k, i) {
    var v = tglIso_(b[k]);
    if (!v || !formatTanggal_(v)) galat_('TIDAK_VALID', 'Tanggal minggu ke-' + (i + 1) + ' wajib diisi.');
    return v;
  });
  if (!/^\d{4}$/.test(String(b.kodeSesi || ''))) galat_('TIDAK_VALID', 'Kode sesi harus 4 angka.');
  return sekaliSaja_(b, s, function () {
    var r = baca_('TEMA').filter(function (x) { return String(x.bulan) === bulan; })[0];
    var isi = { bulan: bulan, judul: judul, tgl1: tgl[0], tgl2: tgl[1], tgl3: tgl[2], tgl4: tgl[3], kodeSesi: String(b.kodeSesi), batasKode: '' };
    if (r) ubah_('TEMA', r._baris, isi); else tambah_('TEMA', isi);
    catat_(a.id, 'aturTema', bulan);
    return { tema: temaPublik_(tema_(bulan)) };
  });
}

function aksiPerpanjangKode_(b, s) {
  var a = wajibAdmin_(s), bulan = String(b.bulan || ''), sampai = Date.parse(String(b.sampai || ''));
  if (!(sampai > 0)) galat_('TIDAK_VALID', 'Batas waktu tidak sah.');
  return sekaliSaja_(b, s, function () {
    var r = baca_('TEMA').filter(function (x) { return String(x.bulan) === bulan; })[0];
    if (!r) galat_('TIDAK_ADA', 'Tema bulan ini belum diatur.');
    ubah_('TEMA', r._baris, { batasKode: iso_(sampai) });
    catat_(a.id, 'perpanjangKode', bulan);
    return {};
  });
}

function aksiDaftarTema_(b, s) {
  wajibAkun_(s);
  return { tema: baca_('TEMA').map(function (r) {
    var t = tema_(String(r.bulan)), o = temaPublik_(t);
    if (s.akun.peran === 'ADMIN') { o.kodeSesi = t.kodeSesi; o.batasKode = t.batasKode; o.tglIso = [t.tgl1, t.tgl2, t.tgl3, t.tgl4]; }
    return o;
  }).sort(function (p, q) { return p.bulan < q.bulan ? 1 : -1; }) };
}

// ---------- Rekap dan unduhan ----------

var NAMA_STATUS = { SELESAI: 'Selesai', MENUNGGU: 'Menunggu', KEMBALI: 'Dikembalikan', BELUM: 'Belum' };

// Lingkup rekap yang boleh dilihat akun, dari yang paling luas.
function lingkupBoleh_(a, s) {
  var hasil = [];
  if (s.super || (a.status === 'AKTIF' && (a.peran === 'DINAS' || a.peran === 'ADMIN'))) hasil.push({ jenis: 'kota', nama: 'Kota Pekalongan' });
  if (a.status === 'AKTIF' && a.picKecamatan) hasil.push({ jenis: 'kecamatan', nama: String(a.picKecamatan) });
  if (a.status === 'AKTIF' && (a.peran === 'PENGAWAS' || a.peran === 'PENILIK')) hasil.push({ jenis: 'binaan', nama: 'Sekolah binaan' });
  if (a.status === 'AKTIF' && a.peran === 'KS') { var sk = sekolah_(a.npsn); hasil.push({ jenis: 'sekolah', nama: sk ? sk.nama : '' }); }
  return hasil;
}

function pilihLingkup_(a, s, jenis) {
  var boleh = lingkupBoleh_(a, s);
  if (!boleh.length) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang melihat rekap.');
  var l = jenis ? boleh.filter(function (x) { return x.jenis === jenis; })[0] : boleh[0];
  if (!l) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang melihat rekap ini.');
  return { lingkup: l, pilihan: boleh };
}

function sekolahLingkup_(a, l) {
  if (l.jenis === 'kota') return null;
  return baca_('SEKOLAH').filter(function (sk) {
    if (l.jenis === 'kecamatan') return String(sk.kecamatan) === l.nama;
    if (l.jenis === 'binaan') return binaanDari_(a).indexOf(String(sk.npsn)) >= 0;
    return String(sk.npsn) === String(a.npsn);
  }).map(function (sk) { return String(sk.npsn); });
}

// Data per anggota (guru dan KS aktif) dalam lingkup; tanpa NIP, tanggal lahir, email.
function dataAnggota_(a, l, bulan) {
  var npsn = sekolahLingkup_(a, l);
  return baca_('AKUN').filter(function (x) {
    return ['GURU', 'KS'].indexOf(x.peran) >= 0 && x.status === 'AKTIF' && (!npsn || npsn.indexOf(String(x.npsn)) >= 0);
  }).map(function (x) {
    var sk = sekolah_(x.npsn) || {}, kom = komunitasAkun_(x), jalur = statusJalur_(x, bulan);
    return { idAkun: x.id, namaLengkap: namaLengkap_(x), peran: x.peran, namaSekolah: sk.nama || '', jenjang: sk.jenjang || '',
      kecamatan: sk.kecamatan || '', komunitas: kom ? (komunitas_(kom) || {}).nama || '' : '',
      tahap: jalur.map(function (t) { return t.status; }), capaian: capaian_(selesaiDari_(jalur)) };
  }).sort(function (p, q) { return p.namaSekolah === q.namaSekolah ? (p.namaLengkap < q.namaLengkap ? -1 : 1) : (p.namaSekolah < q.namaSekolah ? -1 : 1); });
}

function kelompokkan_(judul, data, kunciFn) {
  var m = {};
  data.forEach(function (d) {
    var k = kunciFn(d) || '(belum ada)';
    if (!m[k]) m[k] = { nama: k, jumlah: 0, t1: 0, t2: 0, t3: 0, t4: 0, tuntas: 0 };
    var r = m[k];
    r.jumlah++;
    d.tahap.forEach(function (st, i) { if (st === 'SELESAI') r['t' + (i + 1)]++; });
    if (d.capaian === 100) r.tuntas++;
  });
  return { judul: judul, baris: Object.keys(m).sort().map(function (k) { return m[k]; }) };
}

function aksiRekap_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b), p = pilihLingkup_(a, s, b.lingkup ? String(b.lingkup) : ''), l = p.lingkup;
  var kunci = 'rekap:' + sidikHex_(l.jenis + '|' + l.nama + '|' + (l.jenis === 'binaan' || l.jenis === 'sekolah' ? a.id : '') + '|' + bulan);
  // Rekap satu sekolah kecil dan harus segera tampak setelah KS menyetujui: tidak disimpan.
  var simpan = l.jenis !== 'sekolah', cache = CacheService.getScriptCache(), lama = simpan ? cache.get(kunci) : null;
  if (lama) { var o = JSON.parse(lama); o.pilihan = p.pilihan; return o; }
  var data = dataAnggota_(a, l, bulan), kelompok = [];
  if (l.jenis === 'kota') {
    kelompok.push(kelompokkan_('Jenjang', data, function (d) { return d.jenjang; }));
    kelompok.push(kelompokkan_('Kecamatan', data, function (d) { return d.kecamatan; }));
    kelompok.push(kelompokkan_('Gugus/MGMP', data, function (d) { return d.komunitas; }));
  } else {
    kelompok.push(kelompokkan_('Sekolah', data, function (d) { return d.namaSekolah; }));
    if (l.jenis === 'kecamatan') kelompok.push(kelompokkan_('Gugus/MGMP', data, function (d) { return d.komunitas; }));
  }
  var hasil = { bulan: bulan, namaBulan: formatBulan_(bulan), lingkup: l, kelompok: kelompok,
    guru: l.jenis === 'binaan' || l.jenis === 'sekolah' ? data : null };
  if (simpan) { try { cache.put(kunci, JSON.stringify(hasil), MASA_REKAP_DETIK); } catch (e) { /* terlalu besar untuk simpanan: abaikan */ } }
  hasil.pilihan = p.pilihan;
  return hasil;
}

function aksiUnduhCsv_(b, s) {
  var a = wajibAkun_(s), bulan = bulanDiminta_(b);
  if (!s.super && ['DINAS', 'ADMIN', 'PENGAWAS', 'PENILIK'].indexOf(a.peran) < 0) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang mengunduh rekap.');
  var p = pilihLingkup_(a, s, b.lingkup ? String(b.lingkup) : '');
  var baris = [['Nama', 'Sekolah', 'Kecamatan', 'Gugus/MGMP', 'Tahap 1', 'Tahap 2', 'Tahap 3', 'Tahap 4', 'Capaian']];
  dataAnggota_(a, p.lingkup, bulan).forEach(function (d) {
    baris.push([d.namaLengkap, d.namaSekolah, d.kecamatan, d.komunitas].concat(d.tahap.map(function (t) { return NAMA_STATUS[t]; }), [d.capaian + '%']));
  });
  catat_(a.id, 'unduhCsv', bulan);
  return { namaBerkas: 'rekap-hbg-' + bulan + '.csv', isi: keCsv_(baris) };
}

// ---------- Aksi Admin Dinas ----------

function daftarKecamatan_() {
  var m = {};
  baca_('SEKOLAH').forEach(function (sk) { if (sk.kecamatan) m[sk.kecamatan] = true; });
  return Object.keys(m).sort();
}

function aksiDataInduk_(b, s) {
  var a = wajibAkun_(s);
  if (!s.super && ['DINAS', 'ADMIN', 'PENGAWAS', 'PENILIK'].indexOf(a.peran) < 0) galat_('DITOLAK', 'Bapak/Ibu tidak berwenang untuk tindakan ini.');
  return {
    sekolah: baca_('SEKOLAH').map(function (x) { return { npsn: String(x.npsn), nama: x.nama, jenjang: x.jenjang, kecamatan: x.kecamatan, gugus: x.gugus, ks: !!ksAktif_(x.npsn) }; }),
    komunitas: baca_('KOMUNITAS').map(function (x) { return { id: String(x.id), nama: x.nama, jenis: x.jenis, jenjang: x.jenjang, kecamatan: x.kecamatan, mapel: x.mapel }; }),
    kecamatan: daftarKecamatan_()
  };
}

function aksiTunjukPic_(b, s) {
  var a = wajibAdmin_(s);
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!t || t.status !== 'AKTIF') galat_('TIDAK_VALID', 'Akun tidak ditemukan atau belum aktif.');
    var ubah = {};
    if (b.picGugus !== undefined) {
      var g = String(b.picGugus || '');
      if (g && !komunitas_(g)) galat_('TIDAK_VALID', 'Gugus/MGMP tidak ditemukan.');
      ubah.picGugus = g;
    }
    if (b.picKecamatan !== undefined) {
      var k = String(b.picKecamatan || '');
      if (k && daftarKecamatan_().indexOf(k) < 0) galat_('TIDAK_VALID', 'Kecamatan tidak ditemukan.');
      ubah.picKecamatan = k;
    }
    ubah_('AKUN', t._baris, ubah);
    catat_(a.id, 'tunjukPic', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  });
}

function aksiAturBinaan_(b, s) {
  var a = wajibAdmin_(s), daftar = Array.isArray(b.binaan) ? b.binaan.map(String) : [];
  daftar.forEach(function (n) { if (!sekolah_(n)) galat_('TIDAK_VALID', 'NPSN ' + n + ' tidak ditemukan.'); });
  return sekaliSaja_(b, s, function () {
    var t = akunId_(String(b.idAkun || ''));
    if (!t || ['PENGAWAS', 'PENILIK'].indexOf(t.peran) < 0) galat_('TIDAK_VALID', 'Sekolah binaan hanya untuk pengawas atau penilik.');
    ubah_('AKUN', t._baris, { binaan: daftar.join(',') });
    catat_(a.id, 'aturBinaan', t.id);
    return { akun: objekAkunPublik_(akunId_(t.id)) };
  });
}

function aksiLepasKs_(b, s) {
  var a = wajibAdmin_(s), npsn = String(b.npsn || '');
  return sekaliSaja_(b, s, function () {
    var ks = ksAktif_(npsn);
    if (!ks) galat_('TIDAK_ADA', 'Sekolah ini belum punya Kepala Sekolah aktif.');
    ubah_('AKUN', ks._baris, { status: 'NONAKTIF' });
    catat_(a.id, 'lepasKs', ks.id);
    return {};
  });
}

function aksiKelolaSekolah_(b, s) {
  var a = wajibAdmin_(s), x = b.sekolah || {};
  var d = { npsn: String(x.npsn || '').trim(), nama: teks_(x.nama, 'Nama sekolah', true, 150), jenjang: String(x.jenjang || ''),
    kecamatan: teks_(x.kecamatan, 'Kecamatan', true, 80), gugus: String(x.gugus || '') };
  if (!/^\d{8}$/.test(d.npsn)) galat_('TIDAK_VALID', 'NPSN harus 8 angka.');
  if (['KB', 'TK', 'SD', 'SMP'].indexOf(d.jenjang) < 0) galat_('TIDAK_VALID', 'Pilih jenjang.');
  if (d.gugus && !komunitas_(d.gugus)) galat_('TIDAK_VALID', 'Gugus tidak ditemukan.');
  return sekaliSaja_(b, s, function () {
    var r = sekolah_(d.npsn);
    if (r) ubah_('SEKOLAH', r._baris, d); else tambah_('SEKOLAH', d);
    catat_(a.id, 'kelolaSekolah', d.npsn);
    return { sekolah: d };
  });
}

function aksiKelolaKomunitas_(b, s) {
  var a = wajibAdmin_(s), x = b.komunitas || {};
  var d = { id: String(x.id || ''), nama: teks_(x.nama, 'Nama', true, 150), jenis: String(x.jenis || ''), jenjang: teks_(x.jenjang, 'Jenjang', false, 20),
    kecamatan: teks_(x.kecamatan, 'Kecamatan', false, 80), mapel: teks_(x.mapel, 'Mata pelajaran', false, 80) };
  if (['GUGUS', 'MGMP'].indexOf(d.jenis) < 0) galat_('TIDAK_VALID', 'Pilih jenis: Gugus atau MGMP.');
  return sekaliSaja_(b, s, function () {
    var r = d.id ? komunitas_(d.id) : null;
    if (d.id && !r) galat_('TIDAK_ADA', 'Gugus/MGMP tidak ditemukan.');
    if (!d.id) { var n = baca_('KOMUNITAS').length + 1; do { d.id = 'K' + n++; } while (komunitas_(d.id)); }
    if (r) ubah_('KOMUNITAS', r._baris, d); else tambah_('KOMUNITAS', d);
    catat_(a.id, 'kelolaKomunitas', d.id);
    return { komunitas: d };
  });
}

function aksiDaftarAkun_(b, s) {
  wajibAdmin_(s);
  var cari = String(b.cari || '').trim().toLowerCase(), peran = String(b.peran || '');
  var hasil = baca_('AKUN').filter(function (x) {
    if (peran && x.peran !== peran) return false;
    if (!cari) return true;
    var sk = sekolah_(x.npsn);
    return (namaLengkap_(x) + ' ' + x.email + ' ' + x.npsn + ' ' + (sk ? sk.nama : '')).toLowerCase().indexOf(cari) >= 0;
  }).slice(0, 50);
  var emailSuper = normalEmail_(prop_('SUPER_ADMIN'));
  return { akun: hasil.map(function (x) { return objekAkunPublik_(x, { super: !!emailSuper && normalEmail_(x.email) === emailSuper }); }) };
}

// ---------- Daftar aksi ----------

var AKSI = {
  masuk: aksiMasuk_,
  saya: aksiSaya_,
  cekSekolah: aksiCekSekolah_,
  daftar: aksiDaftar_,
  daftarPendaftar: aksiDaftarPendaftar_,
  putuskanAkun: aksiPutuskanAkun_,
  gantiEmail: aksiGantiEmail_,
  lepasTautan: aksiLepasTautan_,
  buatKodeSerah: aksiBuatKodeSerah_,
  guruSekolah: aksiGuruSekolah_,
  angkatAdmin: aksiAngkatAdmin_,
  kirimTahap: aksiKirimTahap_,
  terimaTugas: aksiTerimaTugas_,
  daftarTahap: aksiDaftarTahap_,
  putuskanTahap: aksiPutuskanTahap_,
  anggotaKomunitas: aksiAnggotaKomunitas_,
  simpanHadir: aksiSimpanHadir_,
  simpanTugas: aksiSimpanTugas_,
  verifikasi: aksiVerifikasi_,
  aturTema: aksiAturTema_,
  perpanjangKode: aksiPerpanjangKode_,
  daftarTema: aksiDaftarTema_,
  rekap: aksiRekap_,
  unduhCsv: aksiUnduhCsv_,
  dataInduk: aksiDataInduk_,
  tunjukPic: aksiTunjukPic_,
  aturBinaan: aksiAturBinaan_,
  lepasKs: aksiLepasKs_,
  kelolaSekolah: aksiKelolaSekolah_,
  kelolaKomunitas: aksiKelolaKomunitas_,
  daftarAkun: aksiDaftarAkun_
};
var AKSI_TANPA_SESI = { masuk: true, verifikasi: true };

function doGet() { return json_({ ok: true, layanan: LAYANAN }); }

function doPost(e) {
  MEMO_ = {};
  try {
    var b;
    try { b = JSON.parse(e && e.postData && e.postData.contents); } catch (x) { b = null; }
    if (!b || typeof b !== 'object' || Array.isArray(b)) galat_('TIDAK_VALID', 'Permintaan tidak sah.');
    var nama = b.aksi;
    if (typeof nama !== 'string' || !Object.prototype.hasOwnProperty.call(AKSI, nama)) galat_('TIDAK_VALID', 'Aksi tidak dikenal.');
    lembar_('AKUN');
    var s = AKSI_TANPA_SESI[nama] === true ? null : sesiOleh_(b);
    var hasil = AKSI[nama](b, s) || {};
    return json_(Object.assign({ ok: true }, hasil));
  } catch (err) {
    if (err && err.hbg) return json_(err.balasan);
    try { console.error(String(err && err.stack || err)); } catch (x) { /* abaikan */ }
    return json_({ ok: false, kode: 'GAGAL', pesan: 'Terjadi gangguan di server. Coba lagi sebentar lagi.' });
  }
}
