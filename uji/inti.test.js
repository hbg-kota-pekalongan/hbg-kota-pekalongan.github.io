const test = require('node:test');
const assert = require('node:assert');
const { muatGas } = require('./muat-gas');
const { buatPalsu } = require('./palsu-gas');

const g = muatGas(['server/Inti.gs'], buatPalsu().globals);
const T = (s) => Date.parse(s);

test('formatTanggal_', () => {
  assert.strictEqual(g.formatTanggal_('1975-01-05'), '5 Januari 1975');
  assert.strictEqual(g.formatTanggal_('1980-03-07'), '7 Maret 1980');
  assert.strictEqual(g.formatTanggal_('1975-02-30'), '');
  assert.strictEqual(g.formatTanggal_(''), '');
});

test('periksaNip_', () => {
  assert.notStrictEqual(g.periksaNip_('', 'PNS'), null);
  assert.notStrictEqual(g.periksaNip_('12345', 'PPPK'), null);
  assert.strictEqual(g.periksaNip_('197501052000031001', 'PNS'), null);
  assert.strictEqual(g.periksaNip_('', 'GTY'), null);
  assert.notStrictEqual(g.periksaNip_('', 'PPPK Paruh Waktu'), null);
  assert.notStrictEqual(g.periksaNip_('12ab', 'GTT'), null);
});

test('tglDariNip_', () => {
  assert.strictEqual(g.tglDariNip_('197501052000031001'), '1975-01-05');
  assert.strictEqual(g.tglDariNip_('197513052000031001'), '');
  assert.strictEqual(g.tglDariNip_(''), '');
});

test('capaian_', () => {
  assert.strictEqual(g.capaian_([]), 0);
  assert.strictEqual(g.capaian_([1, 2]), 50);
  assert.strictEqual(g.capaian_([1, 2, 3, 4]), 100);
});

test('bulanTerbuka_ sampai 7 bulan berikutnya WIB', () => {
  assert.strictEqual(g.bulanTerbuka_('2026-12', T('2027-01-07T16:59:00Z')), true);
  assert.strictEqual(g.bulanTerbuka_('2026-12', T('2027-01-07T17:00:00Z')), false);
  assert.strictEqual(g.bulanTerbuka_('2026-12', T('2026-12-01T00:00:00Z')), true);
});

test('kodeSesiBerlaku_', () => {
  assert.strictEqual(g.kodeSesiBerlaku_({ tgl1: '2026-12-03', batasKode: '' }, T('2026-12-03T16:59:00Z')), true);
  assert.strictEqual(g.kodeSesiBerlaku_({ tgl1: '2026-12-03', batasKode: '' }, T('2026-12-03T17:00:00Z')), false);
  assert.strictEqual(g.kodeSesiBerlaku_({ tgl1: '2026-12-03', batasKode: '2026-12-05T17:00:00Z' }, T('2026-12-04T10:00:00Z')), true);
});

test('bulanDari_ memakai WIB', () => {
  assert.strictEqual(g.bulanDari_(T('2026-12-31T17:30:00Z')), '2027-01');
  assert.strictEqual(g.bulanDari_(T('2026-12-31T16:30:00Z')), '2026-12');
});

test('namaLengkap_', () => {
  assert.strictEqual(g.namaLengkap_({ gelarDepan: 'Drs.', nama: 'Budi', gelarBelakang: 'M.Pd.' }), 'Drs. Budi, M.Pd.');
  assert.strictEqual(g.namaLengkap_({ gelarDepan: '', nama: 'Budi', gelarBelakang: '' }), 'Budi');
});

test('kodeSertifikat_', () => {
  const a = g.kodeSertifikat_('A1', '2026-12', 'g');
  assert.strictEqual(a, g.kodeSertifikat_('A1', '2026-12', 'g'));
  assert.match(a, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.notStrictEqual(a, g.kodeSertifikat_('A2', '2026-12', 'g'));
});

test('keCsv_', () => {
  assert.strictEqual(g.keCsv_([['a;b', '=1']]), '"a;b";\'=1');
  assert.strictEqual(g.keCsv_([['x', 'say "hai"'], ['y', '']]), 'x;"say ""hai"""\r\ny;');
});
