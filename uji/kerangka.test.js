const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { muatGas } = require('./muat-gas');
const { buatPalsu } = require('./palsu-gas');

test('lembar tiruan menyimpan baris', () => {
  const p = buatPalsu();
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gas-')), 'x.gs');
  fs.writeFileSync(f, "function halo_(){ var l = SpreadsheetApp.getActive().insertSheet('X'); l.appendRow(['a',1]); return l.getDataRange().getValues(); }");
  const g = muatGas([f], p.globals);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(g.halo_())), [['a', 1]]);
});

test('cache tiruan kedaluwarsa mengikuti jam tiruan', () => {
  const p = buatPalsu();
  p.cache.put('k', 'v', 1);
  assert.strictEqual(p.cache.get('k'), 'v');
  p.waktu.maju(1500);
  assert.strictEqual(p.cache.get('k'), null);
});

test('kunci tiruan bisa dibuat sibuk', () => {
  const p = buatPalsu();
  p.kunci.sibuk = true;
  assert.throws(() => p.kunci.waitLock(10));
});
