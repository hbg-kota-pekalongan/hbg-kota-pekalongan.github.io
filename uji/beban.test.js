const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const path = require('path');
const { spawnSync, spawn } = require('child_process');
const { buatServerPalsu } = require('./server-palsu');

const SKRIP = path.join(__dirname, 'beban.js');

test('tanpa argumen mencetak cara pakai dan keluar 1', () => {
  const r = spawnSync(process.execPath, [SKRIP], { encoding: 'utf8' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout + r.stderr, /Cara pakai/);
});

test('20 permintaan bersamaan ke server tiruan semuanya OK', async () => {
  const s = buatServerPalsu();
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(s.layani(b))); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/exec`;
  const keluaran = await new Promise((selesai) => {
    const c = spawn(process.execPath, [SKRIP, url, '20'], { env: Object.assign({}, process.env, { NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' }) });
    let o = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; });
    c.on('close', (kode) => selesai({ kode, o }));
  });
  srv.close();
  assert.strictEqual(keluaran.kode, 0, keluaran.o);
  assert.match(keluaran.o, /OK\s*:\s*20/);
});
