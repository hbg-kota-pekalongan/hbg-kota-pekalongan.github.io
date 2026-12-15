/* Panggilan ke server: token sesi, kirim ulang bila server sibuk, masuk lagi bila sesi habis. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const JEDA = [1000, 2000, 4000];

  HBG.token = {
    ambil() { try { return localStorage.getItem('hbg-token') || ''; } catch (e) { return ''; } },
    simpan(t) { try { localStorage.setItem('hbg-token', t); } catch (e) { /* abaikan */ } },
    hapus() { try { localStorage.removeItem('hbg-token'); } catch (e) { /* abaikan */ } },
  };

  HBG.idKiriman = function () {
    const a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
  };

  const tidur = (ms) => new Promise((r) => setTimeout(r, ms * (HBG.skalaJeda == null ? 1 : HBG.skalaJeda)));

  async function kirimSekali(badan) {
    const r = await fetch(window.HBG_KONFIG.SERVER_URL, { method: 'POST', body: JSON.stringify(badan), redirect: 'follow' });
    return r.json();
  }

  // Hasil selalu objek jawaban server ({ok:true,...} atau {ok:false,kode,pesan}).
  HBG.api = async function (aksi, data) {
    if (!window.HBG_KONFIG || !window.HBG_KONFIG.SERVER_URL) return { ok: false, kode: 'GAGAL', pesan: 'Aplikasi belum dipasang.' };
    const isi = Object.assign({ idKiriman: HBG.idKiriman() }, data || {}, { aksi });
    let sudahMasukLagi = false;
    for (let coba = 0; ; coba++) {
      if (aksi !== 'masuk' && aksi !== 'verifikasi') isi.token = HBG.token.ambil();
      let j;
      try { j = await kirimSekali(isi); } catch (e) { j = { ok: false, kode: 'JARINGAN', pesan: 'Tidak tersambung ke server. Periksa internet lalu coba lagi.' }; }
      if (!j.ok && (j.kode === 'SIBUK' || j.kode === 'JARINGAN') && coba < JEDA.length) { await tidur(JEDA[coba]); continue; }
      if (!j.ok && j.kode === 'SESI_HABIS' && !sudahMasukLagi && HBG.mintaMasuk) {
        HBG.token.hapus();
        sudahMasukLagi = true;
        const hasil = await HBG.mintaMasuk('Waktu masuk Bapak/Ibu sudah habis. Silakan masuk lagi; isian tidak hilang.');
        if (hasil === 'sama') { coba = -1; continue; }
        if (hasil === 'lain') return { ok: false, kode: 'AKUN_LAIN', pesan: 'Bapak/Ibu masuk dengan akun Google lain, jadi isian tadi tidak dikirim.' };
      }
      return j;
    }
  };

  // Seperti HBG.api, tetapi menampilkan pesan galat dan mengembalikan null bila gagal.
  HBG.panggil = async function (aksi, data) {
    const j = await HBG.api(aksi, data);
    if (!j.ok) { HBG.pesan(j.pesan || 'Terjadi gangguan. Coba lagi.', 'galat'); return null; }
    return j;
  };

  // Mengunci tombol selama proses agar tidak ditekan dua kali.
  HBG.denganTombol = async function (tombol, fn) {
    if (tombol) { if (tombol.disabled) return; tombol.disabled = true; }
    try { return await fn(); } finally { if (tombol && tombol.isConnected) tombol.disabled = false; }
  };
})();
