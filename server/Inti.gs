// Logika murni HBG: tanpa layanan Google kecuali Utilities.computeDigest. Diuji di Node (uji/inti.test.js).

var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var KEPEGAWAIAN = ['PNS', 'PPPK', 'PPPK Paruh Waktu', 'GTY', 'GTT', 'Honorer Daerah'];
var WAJIB_NIP = { 'PNS': true, 'PPPK': true, 'PPPK Paruh Waktu': true };
var WIB_MS = 7 * 3600 * 1000;   // Indonesia tanpa musim panas: selisih tetap +7 jam

// Nilai sel tanggal (teks yyyy-mm-dd atau Date bila diubah manual di Sheet) -> 'yyyy-mm-dd' atau ''.
function tglIso_(v) {
  if (v && typeof v.getTime === 'function') {
    var d = new Date(v.getTime() + WIB_MS);
    return d.toISOString().slice(0, 10);
  }
  var s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function tanggalSah_(y, m, d) {
  if (!(y >= 1900 && m >= 1 && m <= 12 && d >= 1)) return false;
  var t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function formatTanggal_(iso) {
  var s = tglIso_(iso);
  if (!s) return '';
  var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
  if (!tanggalSah_(y, m, d)) return '';
  return d + ' ' + BULAN_ID[m - 1] + ' ' + y;
}

function formatBulan_(bulan) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(bulan || ''));
  return m ? BULAN_ID[Number(m[2]) - 1] + ' ' + m[1] : '';
}

function periksaNip_(nip, kepegawaian) {
  var s = String(nip || '').trim();
  if (WAJIB_NIP[kepegawaian]) {
    if (!/^\d{18}$/.test(s)) return 'NIP harus 18 angka.';
    return null;
  }
  if (s && !/^\d{18}$/.test(s)) return 'NIP harus 18 angka, atau dikosongkan.';
  return null;
}

function tglDariNip_(nip) {
  var s = String(nip || '');
  if (!/^\d{8}/.test(s)) return '';
  var y = Number(s.slice(0, 4)), m = Number(s.slice(4, 6)), d = Number(s.slice(6, 8));
  return tanggalSah_(y, m, d) ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : '';
}

function capaian_(tahapSelesai) {
  var n = 0;
  for (var i = 1; i <= 4; i++) if (tahapSelesai.indexOf(i) >= 0) n++;
  return n * 25;
}

function bulanDari_(nowMs) {
  return new Date(nowMs + WIB_MS).toISOString().slice(0, 7);
}

// Bulan B terbuka sampai 23.59 WIB tanggal 7 bulan B+1.
function bulanTerbuka_(bulan, nowMs) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(bulan || ''));
  if (!m) return false;
  var tutup = Date.UTC(Number(m[1]), Number(m[2]), 8) - WIB_MS;
  return nowMs < tutup;
}

// Kode sesi berlaku sampai 23.59 WIB tanggal Zoom, atau sampai batasKode bila diperpanjang.
function kodeSesiBerlaku_(tema, nowMs) {
  var batas;
  if (tema.batasKode) batas = Date.parse(tema.batasKode);
  else {
    var t = tglIso_(tema.tgl1);
    if (!t) return false;
    batas = Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)) + 1) - WIB_MS;
  }
  return nowMs < batas;
}

function namaLengkap_(a) {
  var s = String(a.nama || '').trim();
  var depan = String(a.gelarDepan || '').trim(), belakang = String(a.gelarBelakang || '').trim();
  if (depan) s = depan + ' ' + s;
  if (belakang) s = s + ', ' + belakang;
  return s;
}

function sidikHex_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

var ABJAD_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // tanpa O, 0, I, 1
function kodeSertifikat_(idAkun, bulan, garam) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idAkun + '|' + bulan + '|' + garam);
  var s = '';
  for (var i = 0; i < 8; i++) s += ABJAD_KODE.charAt((b[i] & 255) % ABJAD_KODE.length);
  return s;
}

function keCsv_(baris) {
  return baris.map(function (b) {
    return b.map(function (v) {
      var s = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      if (/[;"\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }).join(';');
  }).join('\r\n');
}
