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

function denganKunci_(fn) {
  var kunci = LockService.getScriptLock();
  try { kunci.waitLock(TUNGGU_KUNCI_MS); } catch (e) { galat_('SIBUK', 'Server sedang ramai. Mencoba lagi...'); }
  try { return fn(); } finally { kunci.releaseLock(); }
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

function keBaris_(tab, obj) {
  return SKEMA[tab].map(function (k) { return tulis_(obj[k] === undefined || obj[k] === null ? '' : obj[k]); });
}

function tambah_(tab, obj) {
  lembar_(tab).appendRow(keBaris_(tab, obj));
  delete MEMO_[tab];
  return obj;
}

function ubah_(tab, baris, perubahan) {
  var kolom = SKEMA[tab], l = lembar_(tab);
  var lama = l.getRange(baris, 1, 1, kolom.length).getValues()[0].map(bersih_);
  var baru = kolom.map(function (k, j) { return Object.prototype.hasOwnProperty.call(perubahan, k) ? perubahan[k] : lama[j]; });
  l.getRange(baris, 1, 1, kolom.length).setValues([baru.map(tulis_)]);
  delete MEMO_[tab];
}

// Mengosongkan baris (tanpa menggeser baris lain, agar nomor _baris yang sudah dibaca tetap benar).
function kosongkan_(tab, baris) {
  var n = SKEMA[tab].length, kosong = [];
  for (var i = 0; i < n; i++) kosong.push('');
  lembar_(tab).getRange(baris, 1, 1, n).setValues([kosong]);
  delete MEMO_[tab];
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
  return baca_('SEKOLAH').filter(function (s) { return String(s.npsn) === String(npsn); })[0] || null;
}
function komunitas_(id) {
  return baca_('KOMUNITAS').filter(function (k) { return String(k.id) === String(id); })[0] || null;
}
function akunId_(id) {
  return baca_('AKUN').filter(function (a) { return a.id === id; })[0] || null;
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
  });
}

// Sesi pemanggil: { email, sub, super, akun (objek baris AKUN atau null) }.
function sesiOleh_(b) {
  if (typeof b.token !== 'string' || !b.token) galat_('SESI_HABIS', 'Silakan masuk lagi.');
  var sidik = sidikHex_(b.token), cache = CacheService.getScriptCache(), sesi = null, v = cache.get('sesi:' + sidik);
  if (v) { try { sesi = JSON.parse(v); } catch (e) { sesi = null; } }
  if (!sesi) {
    var r = baca_('SESI').filter(function (x) { return x.sidik === sidik; })[0];
    if (r) sesi = { email: r.email, sub: r.sub, kedaluwarsa: Date.parse(r.kedaluwarsa) };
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

function wajibAdmin_(s) { return wajibPeran_(s, ['ADMIN']); }

// Kiriman tulis dengan idKiriman yang sama hanya dijalankan sekali; kiriman ulang mendapat jawaban yang sama.
function sekaliSaja_(b, s, fn) {
  var id = typeof b.idKiriman === 'string' ? b.idKiriman : '';
  if (id.length > 64) galat_('TIDAK_VALID', 'Kiriman tidak sah.');
  return denganKunci_(function () {
    var cache = CacheService.getScriptCache(), kunci = id ? 'kirim:' + sidikHex_(s.sub + '|' + id) : '';
    if (kunci) { var lama = cache.get(kunci); if (lama) return JSON.parse(lama); }
    var hasil = fn() || {};
    if (kunci) cache.put(kunci, JSON.stringify(hasil), MASA_KIRIMAN_DETIK);
    return hasil;
  });
}

// ---------- Daftar aksi ----------

var AKSI = {
  masuk: aksiMasuk_
};
var AKSI_TANPA_SESI = { masuk: true };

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
