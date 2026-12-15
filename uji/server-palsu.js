// Server HBG tiruan: menjalankan server/Inti.gs + server/Code.gs di palsu-gas.
// ID token tiruan berbentuk `palsu:<email>`; email berawalan `tolak` ditolak seperti token rusak.
const { muatGas } = require('./muat-gas');
const { buatPalsu } = require('./palsu-gas');

const KLIEN = 'uji.apps.googleusercontent.com';
const SUPER = 'super@contoh.id';
const JAM = 3600 * 1000;
const HARI = 24 * JAM;
const AWAL = Date.parse('2026-12-03T03:00:00Z');   // 10.00 WIB, hari Zoom bulan contoh

function buatServerPalsu(opsi) {
  opsi = opsi || {};
  const palsu = buatPalsu();
  palsu.waktu.atur(opsi.waktu || AWAL);
  palsu.props.setProperty('GOOGLE_CLIENT_ID', KLIEN);
  palsu.props.setProperty('SUPER_ADMIN', SUPER);
  const g = muatGas(['server/Inti.gs', 'server/Code.gs'], palsu.globals);
  g.sekarang_ = palsu.waktu.sekarang;
  g.siapkan();
  palsu.UrlFetchApp.penangan = (url) => {
    const m = /[?&]id_token=([^&]*)/.exec(url);
    const tok = m ? decodeURIComponent(m[1]) : '';
    if (!/^palsu:/.test(tok) || /^palsu:tolak/.test(tok)) return { code: 400, body: { error: 'invalid_token' } };
    const email = tok.slice(6), detik = Math.floor(palsu.waktu.sekarang() / 1000);
    return { code: 200, body: { aud: s.aud || KLIEN, email, sub: 'sub-' + email.toLowerCase(), email_verified: 'true', name: 'Nama Uji', iss: 'accounts.google.com', exp: String(detik + 3600) } };
  };
  const token = {};
  const s = {
    palsu, g, KLIEN, SUPER, JAM, HARI, aud: null,
    layani(badan) {
      const teks = typeof badan === 'string' ? badan : JSON.stringify(badan);
      return JSON.parse(g.doPost({ postData: { contents: teks } }).getContent());
    },
    balas(teks) {
      return { status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(s.layani(teks)) };
    },
    masuk(email) {
      const j = s.layani({ aksi: 'masuk', idToken: 'palsu:' + email });
      if (!j.ok) throw new Error('masuk gagal: ' + j.pesan);
      token[email] = j.token;
      return j;
    },
    // Memanggil aksi atas nama email (masuk otomatis bila belum).
    panggil(email, aksi, data) {
      if (!token[email]) s.masuk(email);
      return s.layani(Object.assign({ aksi, token: token[email] }, data || {}));
    },
    maju(ms) { palsu.waktu.maju(ms); },
    atur(ms) { palsu.waktu.atur(ms); },
    baris(tab) { return palsu.lembar[tab].baris; },
  };
  return s;
}

module.exports = { buatServerPalsu, KLIEN, SUPER, JAM, HARI, AWAL };
