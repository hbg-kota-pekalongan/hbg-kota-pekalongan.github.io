// Memuat berkas .gs (Apps Script V8) ke satu konteks vm dengan global tiruan.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const AKAR = path.resolve(__dirname, '..');

function muatGas(files, globals) {
  const konteks = vm.createContext(Object.assign({}, globals));
  for (const f of files) {
    const p = path.isAbsolute(f) ? f : path.resolve(AKAR, f);
    vm.runInContext(fs.readFileSync(p, 'utf8'), konteks, { filename: p });
  }
  return konteks;
}

module.exports = { muatGas, AKAR };
