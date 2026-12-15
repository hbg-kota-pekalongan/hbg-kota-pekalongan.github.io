// Tiruan layanan Apps Script di memori, untuk menguji server/*.gs di Node.
const crypto = require('crypto');

function buatPalsu() {
  const waktu = {
    geser: 0,
    sekarang() { return Date.now() + waktu.geser; },
    maju(ms) { waktu.geser += ms; },
    atur(ms) { waktu.geser = ms - Date.now(); },
  };
  const hitung = { getValues: 0, baca: {}, tulis: {} };
  const catatTulis = (n) => { hitung.tulis[n] = (hitung.tulis[n] || 0) + 1; };

  function buatLembar(nama) {
    const baris = [];
    const lembar = {
      nama, baris,
      getName: () => nama,
      getLastRow: () => baris.length,
      getLastColumn: () => baris.reduce((m, b) => Math.max(m, b.length), 0),
      appendRow(b) { catatTulis(nama); baris.push(Array.from(b)); return lembar; },
      deleteRow(n) { baris.splice(n - 1, 1); return lembar; },
      setFrozenRows() { return lembar; },
      getDataRange() { return lembar.getRange(1, 1, Math.max(baris.length, 1), Math.max(lembar.getLastColumn(), 1)); },
      getRange(r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        return {
          getValues() {
            hitung.getValues++;
            hitung.baca[nama] = (hitung.baca[nama] || 0) + 1;
            const hasil = [];
            for (let i = 0; i < nr; i++) {
              const b = baris[r - 1 + i] || [], x = [];
              for (let j = 0; j < nc; j++) x.push(b[c - 1 + j] === undefined ? '' : b[c - 1 + j]);
              hasil.push(x);
            }
            return hasil;
          },
          setValues(m) {
            catatTulis(nama);
            m.forEach((b, i) => {
              while (baris.length < r + i) baris.push([]);
              b.forEach((v, j) => { baris[r - 1 + i][c - 1 + j] = v; });
            });
            return this;
          },
          setValue(v) { return this.setValues([[v]]); },
          getValue() { return this.getValues()[0][0]; },
          setNumberFormat() { return this; },
          setFontWeight() { return this; },
        };
      },
    };
    return lembar;
  }
  const lembarLembar = {};
  const ss = {
    getSheetByName: (n) => lembarLembar[n] || null,
    insertSheet(n) { lembarLembar[n] = buatLembar(n); return lembarLembar[n]; },
  };
  const SpreadsheetApp = { getActive: () => ss, getActiveSpreadsheet: () => ss };

  const UrlFetchApp = {
    penangan: () => ({ code: 404, body: '{}' }),
    permintaan: [],
    fetch(url, opsi) {
      UrlFetchApp.permintaan.push({ url, opsi });
      const r = UrlFetchApp.penangan(url, opsi);
      return { getResponseCode: () => r.code, getContentText: () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)) };
    },
  };

  const Utilities = {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
    getUuid: () => crypto.randomUUID(),
    computeDigest(alg, s) {
      if (alg !== 'SHA_256') throw new Error('algoritma tidak didukung');
      return Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b));
    },
    base64Encode(x) { return Buffer.from(typeof x === 'string' ? x : Uint8Array.from(x.map((b) => b & 255))).toString('base64'); },
  };

  const isiCache = {};
  const cache = {
    get(k) { const e = isiCache[k]; if (!e) return null; if (e.sampai <= waktu.sekarang()) { delete isiCache[k]; return null; } return e.v; },
    put(k, v, detik) { isiCache[k] = { v: String(v), sampai: waktu.sekarang() + (detik || 600) * 1000 }; },
    remove(k) { delete isiCache[k]; },
    kosongkan() { Object.keys(isiCache).forEach((k) => delete isiCache[k]); },
  };
  const CacheService = { getScriptCache: () => cache };

  const kunci = {
    sibuk: false, dipegang: 0,
    // saatMenunggu: dijalankan sekali saat menunggu kunci, meniru permintaan lain yang selesai lebih dulu.
    saatMenunggu: null,
    waitLock() {
      if (kunci.sibuk) throw new Error('Lock timeout');
      const f = kunci.saatMenunggu; kunci.saatMenunggu = null;
      if (f) f();
      kunci.dipegang++;
    },
    tryLock() { if (kunci.sibuk) return false; kunci.dipegang++; return true; },
    releaseLock() { if (kunci.dipegang > 0) kunci.dipegang--; },
  };
  const LockService = { getScriptLock: () => kunci };

  const prop = {};
  const props = {
    getProperty: (k) => (k in prop ? prop[k] : null),
    setProperty(k, v) { prop[k] = String(v); return props; },
    deleteProperty(k) { delete prop[k]; return props; },
  };
  const PropertiesService = { getScriptProperties: () => props };

  const ContentService = {
    MimeType: { JSON: 'JSON', TEXT: 'TEXT' },
    createTextOutput(s) { const o = { isi: s, getContent: () => s, setMimeType() { return o; } }; return o; },
  };
  const Session = { getScriptTimeZone: () => 'Asia/Jakarta' };
  const konsol = { error() {}, log() {}, warn() {} };

  return {
    globals: { SpreadsheetApp, UrlFetchApp, Utilities, CacheService, LockService, PropertiesService, ContentService, Session, console: konsol },
    waktu, hitung, ss, lembar: lembarLembar, props, kunci, cache, UrlFetchApp,
  };
}

module.exports = { buatPalsu };
