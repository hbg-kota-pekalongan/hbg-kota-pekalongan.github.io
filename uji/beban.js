// Uji beban sederhana: mengirim N permintaan bersamaan ke server yang sudah dipasang.
// Hanya membaca (aksi verifikasi dengan kode rekaan), tidak menulis data.
// Pakai: node uji/beban.js <ALAMAT_SERVER> [jumlah=100]
const alamat = process.argv[2];
const jumlah = Number(process.argv[3] || 100);

if (!alamat || !/^https?:\/\//.test(alamat) || !(jumlah > 0)) {
  console.log('Cara pakai: node uji/beban.js <ALAMAT_SERVER /exec> [jumlah=100]');
  process.exit(1);
}

async function satu() {
  const mulai = Date.now();
  try {
    const r = await fetch(alamat, { method: 'POST', body: JSON.stringify({ aksi: 'verifikasi', kode: 'UJIBEBAN' }), redirect: 'follow' });
    const j = await r.json();
    return { ms: Date.now() - mulai, hasil: j.ok ? 'OK' : (j.kode === 'SIBUK' ? 'SIBUK' : 'GALAT') };
  } catch (e) {
    return { ms: Date.now() - mulai, hasil: 'GALAT' };
  }
}

(async () => {
  console.log(`Mengirim ${jumlah} permintaan bersamaan ke ${alamat} ...`);
  const semua = await Promise.all(Array.from({ length: jumlah }, satu));
  const hitung = (h) => semua.filter((x) => x.hasil === h).length;
  const ms = semua.map((x) => x.ms).sort((a, b) => a - b);
  console.log(`OK    : ${hitung('OK')}`);
  console.log(`SIBUK : ${hitung('SIBUK')}`);
  console.log(`GALAT : ${hitung('GALAT')}`);
  console.log(`Waktu tengah: ${ms[Math.floor(ms.length / 2)]} ms · terlama: ${ms[ms.length - 1]} ms`);
  process.exit(hitung('GALAT') ? 1 : 0);
})();
