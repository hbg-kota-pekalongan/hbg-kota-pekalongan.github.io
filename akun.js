/* Masuk dengan Google, pendaftaran akun, dan pembagian tampilan menurut peran. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { $, esc } = HBG;
  const GSI_URL = 'https://accounts.google.com/gsi/client';
  let penungguMasuk = null;   // dipakai saat sesi habis: { selesai, layar } yang menunggu masuk lagi
  let gsiSiap = null;

  const isi = () => $('#isi');

  function muatGsi() {
    if (gsiSiap) return gsiSiap;
    gsiSiap = new Promise((selesai, gagal) => {
      if (window.google && window.google.accounts && window.google.accounts.id) { selesai(); return; }
      const s = document.createElement('script');
      s.src = GSI_URL; s.async = true;
      s.onload = () => selesai();
      s.onerror = () => { gsiSiap = null; gagal(new Error('gsi')); };
      document.head.appendChild(s);
    }).then(() => {
      window.google.accounts.id.initialize({ client_id: window.HBG_KONFIG.CLIENT_ID, callback: terimaGoogle, auto_select: false, cancel_on_tap_outside: true });
    });
    return gsiSiap;
  }

  async function gambarTombol(el) {
    try {
      await muatGsi();
      window.google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'pill', locale: 'id' });
    } catch (e) {
      el.innerHTML = '<div class="kotak kuning">Tombol Google gagal dimuat. Periksa internet lalu muat ulang halaman.</div>';
    }
  }

  async function terimaGoogle(resp) {
    const j = await HBG.api('masuk', { idToken: resp && resp.credential });
    if (!j.ok) { HBG.pesan(j.pesan || 'Masuk gagal. Coba lagi.', 'galat'); return; }
    HBG.token.simpan(j.token);
    if (penungguMasuk) {
      const p = penungguMasuk; penungguMasuk = null;
      p.layar.remove();                       // tutup jendela "Masuk lagi" saja; jendela isian tetap terbuka
      const sama = !!(j.akun && HBG.akun && j.akun.id === HBG.akun.id);
      p.selesai(sama ? 'sama' : 'lain');
      if (sama) return;
      // Masuk dengan akun Google lain: jangan kirim isian atas nama akun itu. Ganti tampilan ke akun baru.
      HBG.tutup();
    }
    HBG.email = j.email;
    if (!j.akun) mulaiDaftar();
    else HBG.tampil(j.akun);
  }

  // Dipanggil api.js saat sesi habis. Halaman yang sedang diisi tetap di tempatnya.
  HBG.mintaMasuk = function (teks) {
    return new Promise((selesai) => {
      const l = HBG.buka(`<h2>Masuk lagi</h2><p>${esc(teks)}</p><div id="tombolGoogleLagi" style="display:flex;justify-content:center;min-height:44px"></div>
        <button class="tombol dua kecil" id="batalMasuk" style="margin-top:12px">Batal</button>`, { tetap: true });
      penungguMasuk = { selesai, layar: l };
      l.querySelector('#batalMasuk').onclick = () => { penungguMasuk = null; l.remove(); selesai('batal'); };
      gambarTombol(l.querySelector('#tombolGoogleLagi'));
    });
  };

  function layarMasuk(teks) {
    $('#namaAtas').textContent = '';
    $('#keluar').hidden = true;
    $('#menu').innerHTML = '';
    isi().innerHTML = `<div class="kartu" style="text-align:center"><h2>Masuk</h2>
      <p>Gunakan akun Google milik Bapak/Ibu sendiri.</p>${teks ? `<div class="kotak kuning">${esc(teks)}</div>` : ''}
      <div id="tombolGoogle"></div>
      <div class="petunjuk" style="margin-top:10px">Satu akun Google untuk satu orang. Lupa sandi? Gunakan "Lupa sandi" di jendela Google.</div></div>`;
    gambarTombol($('#tombolGoogle'));
  }

  HBG.keluar = function () {
    HBG.token.hapus();
    HBG.akun = null;
    try { window.google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    layarMasuk();
  };

  /* ---------- Pendaftaran ---------- */
  let daf = {};

  function mulaiDaftar() {
    daf = { langkah: 'peran' };
    $('#keluar').hidden = false;
    $('#namaAtas').textContent = HBG.email || '';
    $('#menu').innerHTML = '';
    gambarDaftar();
  }

  function gambarDaftar() {
    const el = isi();
    if (daf.langkah === 'peran') {
      el.innerHTML = `<div class="kartu"><div class="ab">Masuk sebagai ${esc(HBG.email || '')}</div><h2>Daftar akun baru: saya adalah</h2>
        ${['GURU', 'KS', 'PENGAWAS', 'PENILIK', 'DINAS'].map((p) => `<button class="gakun" data-peran="${p}"><span class="bulat">${HBG.NAMA_PERAN[p][0]}</span><b>${HBG.NAMA_PERAN[p]}</b></button>`).join('')}
        <div class="petunjuk">Salah akun Google? Tekan "Keluar" di atas, lalu masuk dengan akun yang benar.</div></div>`;
      el.querySelectorAll('[data-peran]').forEach((b) => {
        b.onclick = () => { daf.peran = b.dataset.peran; daf.langkah = ['GURU', 'KS'].includes(daf.peran) ? 'npsn' : 'diri'; gambarDaftar(); };
      });
      return;
    }
    if (daf.langkah === 'npsn') {
      el.innerHTML = `<div class="kartu"><div class="ab">${HBG.NAMA_PERAN[daf.peran]}</div><h2>NPSN sekolah</h2>
        <label for="npsn">NPSN</label><input id="npsn" type="text" inputmode="numeric" maxlength="8" placeholder="8 angka" value="${esc(daf.npsn || '')}">
        <div id="hasilNpsn"></div>
        <div class="deret" style="margin-top:12px"><button class="tombol" id="cekNpsn">Lanjut</button><button class="tombol dua" id="mundur">Kembali</button></div></div>`;
      $('#mundur').onclick = () => { daf.langkah = 'peran'; gambarDaftar(); };
      $('#cekNpsn').onclick = (e) => HBG.denganTombol(e.currentTarget, cekNpsn);
      return;
    }
    if (daf.langkah === 'diri') return gambarIdentitas();
  }

  async function cekNpsn() {
    const n = $('#npsn').value.trim(), hasil = $('#hasilNpsn');
    if (!/^\d{8}$/.test(n)) { hasil.innerHTML = '<div class="kotak kuning">NPSN harus 8 angka.</div>'; return; }
    if (daf.sekolah && daf.npsn === n) { lanjutDariNpsn(); return; }
    const j = await HBG.api('cekSekolah', { npsn: n });
    if (!j.ok) { hasil.innerHTML = `<div class="kotak kuning">${esc(j.pesan)}</div>`; return; }
    daf.npsn = n; daf.sekolah = j.sekolah; daf.mgmpPilihan = j.mgmp; daf.adaKs = j.adaKs;
    let tambahan = `<div class="kotak"><b>${esc(j.sekolah.nama)}</b><div class="ab">${esc(j.sekolah.jenjang)} · ${esc(j.sekolah.kecamatan)}</div></div>`;
    if (daf.peran === 'GURU' && j.mgmp.length) {
      tambahan += `<label for="mgmp">MGMP yang saya ikuti</label><select id="mgmp" class="isi"><option value="">Pilih MGMP</option>${j.mgmp.map((m) => `<option value="${esc(m.id)}">${esc(m.nama)}</option>`).join('')}</select>`;
    }
    if (daf.peran === 'KS' && j.adaKs) {
      tambahan += `<div class="kotak merah">Sekolah ini sudah punya Kepala Sekolah di aplikasi. Bila Bapak/Ibu Kepala Sekolah yang baru, isi kode serah terima dari Kepala Sekolah sebelumnya, atau hubungi Admin Dinas.</div>
        <label for="kodeSerah">Kode serah terima</label><input id="kodeSerah" type="text" inputmode="numeric" maxlength="6" placeholder="6 angka">`;
    }
    hasil.innerHTML = tambahan + '<div class="petunjuk">Benar sekolahnya? Tekan Lanjut.</div>';
  }

  function lanjutDariNpsn() {
    if (daf.peran === 'GURU' && daf.mgmpPilihan.length) {
      daf.mgmp = ($('#mgmp') || {}).value || '';
      if (!daf.mgmp) { HBG.pesan('Pilih MGMP.', 'galat'); return; }
    }
    if (daf.peran === 'KS' && daf.adaKs) {
      daf.kodeSerah = (($('#kodeSerah') || {}).value || '').trim();
      if (!/^\d{6}$/.test(daf.kodeSerah)) { HBG.pesan('Isi kode serah terima 6 angka.', 'galat'); return; }
    }
    daf.langkah = 'diri';
    gambarDaftar();
  }

  function gambarIdentitas() {
    const el = isi(), sk = daf.sekolah;
    el.innerHTML = `<div class="kartu"><div class="ab">${HBG.NAMA_PERAN[daf.peran]}${sk && ['GURU', 'KS'].includes(daf.peran) ? ' · ' + esc(sk.nama) : ''}</div><h2>Data diri</h2>
      <label for="gd">Gelar depan <span class="ab" style="font-weight:normal">(bila ada)</span></label><input id="gd" type="text" maxlength="40" placeholder="Contoh: Drs.">
      <label for="nm">Nama lengkap</label><input id="nm" type="text" maxlength="120" placeholder="Tanpa gelar">
      <label for="gb">Gelar belakang <span class="ab" style="font-weight:normal">(bila ada)</span></label><input id="gb" type="text" maxlength="60" placeholder="Contoh: S.Pd., M.Pd.">
      <div class="petunjuk">Nama dan gelar dicetak persis seperti ini di sertifikat.</div>
      <label for="stt">Status kepegawaian</label><select id="stt" class="isi"><option value="">Pilih status</option>${HBG.KEPEGAWAIAN.map((x) => `<option value="${x}">${HBG.NAMA_KEPEGAWAIAN[x] || x}</option>`).join('')}</select>
      <label for="nip">NIP</label><input id="nip" type="text" inputmode="numeric" maxlength="18" placeholder="18 angka">
      <div class="petunjuk">Wajib untuk PNS dan PPPK. Tanggal lahir terisi otomatis dari NIP.</div>
      <label for="tmp">Tempat lahir</label><input id="tmp" type="text" maxlength="80" placeholder="Contoh: Pekalongan">
      <label id="labelTgl">Tanggal lahir</label><button class="gakun" id="tglBtn" type="button" aria-labelledby="labelTgl tglTeks"><span aria-hidden="true">📅</span><span id="tglTeks">${daf.tgl ? HBG.formatTanggal(daf.tgl) : 'Pilih tanggal'}</span></button>
      <div class="deret" style="margin-top:14px"><button class="tombol" id="kirimDaftar">Daftar</button><button class="tombol dua" id="mundur">Kembali</button></div></div>`;
    const nip = $('#nip'), stt = $('#stt');
    const setTgl = (iso) => { daf.tgl = iso; $('#tglTeks').textContent = HBG.formatTanggal(iso); };
    const dariNip = () => {
      nip.value = nip.value.replace(/\D/g, '');
      if (nip.value.length >= 8 && /^(PNS|PPPK)/.test(stt.value)) {
        const iso = nip.value.slice(0, 4) + '-' + nip.value.slice(4, 6) + '-' + nip.value.slice(6, 8);
        if (HBG.formatTanggal(iso)) setTgl(iso);
      }
    };
    nip.addEventListener('input', dariNip);
    stt.addEventListener('change', dariNip);
    $('#tglBtn').onclick = () => HBG.kalender(daf.tgl, setTgl);
    $('#mundur').onclick = () => { daf.langkah = ['GURU', 'KS'].includes(daf.peran) ? 'npsn' : 'peran'; gambarDaftar(); };
    $('#kirimDaftar').onclick = (e) => HBG.denganTombol(e.currentTarget, kirimDaftar);
  }

  async function kirimDaftar() {
    const d = {
      peran: daf.peran, npsn: daf.npsn || '', mgmp: daf.mgmp || '', kodeSerah: daf.kodeSerah || '',
      gelarDepan: $('#gd').value.trim(), nama: $('#nm').value.trim(), gelarBelakang: $('#gb').value.trim(),
      kepegawaian: $('#stt').value, nip: $('#nip').value.trim(), tempatLahir: $('#tmp').value.trim(), tglLahir: daf.tgl || '',
    };
    if (!d.nama) return HBG.pesan('Isi nama lengkap.', 'galat');
    if (!d.kepegawaian) return HBG.pesan('Pilih status kepegawaian.', 'galat');
    if (/^(PNS|PPPK)/.test(d.kepegawaian) && !/^\d{18}$/.test(d.nip)) return HBG.pesan('NIP PNS/PPPK harus 18 angka.', 'galat');
    if (d.nip && !/^\d{18}$/.test(d.nip)) return HBG.pesan('NIP harus 18 angka, atau dikosongkan.', 'galat');
    if (!d.tempatLahir) return HBG.pesan('Isi tempat lahir.', 'galat');
    if (!d.tglLahir) return HBG.pesan('Pilih tanggal lahir.', 'galat');
    const j = await HBG.api('daftar', d);
    if (!j.ok) {
      if (daf.peran === 'KS' && j.kode === 'DITOLAK') { daf.langkah = 'npsn'; daf.sekolah = null; gambarDaftar(); }
      HBG.pesan(j.pesan, 'galat');
      return;
    }
    HBG.pesan('Pendaftaran tersimpan.');
    HBG.tampil(j.akun);
  }

  /* ---------- Tampilan menurut peran ---------- */
  function daftarTampilan(a) {
    const v = [];
    if (a.status === 'NONAKTIF' || a.status === 'DITOLAK') return v;
    if (a.peran === 'GURU') v.push(['jalur', 'Jalur saya']);
    if (a.peran === 'KS') { v.push(['ks', 'Sekolah saya']); v.push(['jalur', 'Jalur saya']); }
    if (a.status !== 'AKTIF') return v;
    if (a.peran === 'PENGAWAS' || a.peran === 'PENILIK') v.push(['pantau', 'Sekolah binaan']);
    if (a.peran === 'ADMIN') v.push(['admin', 'Admin']);
    if (a.peran === 'DINAS' || a.peran === 'ADMIN' || a.picKecamatan) v.push(['rekap', a.peran === 'DINAS' || a.peran === 'ADMIN' ? 'Rekap' : 'Rekap kecamatan']);
    if (a.picGugus) v.push(['pic', 'PIC Gugus/MGMP']);
    return v;
  }

  HBG.tampil = function (akun, pilihan) {
    HBG.akun = akun;
    $('#keluar').hidden = false;
    $('#namaAtas').textContent = akun.namaLengkap || akun.email || '';
    const v = daftarTampilan(akun);
    if (!v.length) {
      $('#menu').innerHTML = '';
      const menunggu = akun.status === 'MENUNGGU';
      isi().innerHTML = `<div class="kartu" style="text-align:center"><h2>${menunggu ? 'Menunggu persetujuan' : 'Akun tidak aktif'}</h2>
        <p>${menunggu ? `Akun ${esc(HBG.NAMA_PERAN[akun.peran])} Bapak/Ibu menunggu persetujuan Admin Dinas.` : 'Akun ini tidak aktif. Hubungi Kepala Sekolah atau Admin Dinas.'}</p>
        <button class="tombol dua" id="muatLagi">Periksa lagi</button></div>`;
      $('#muatLagi').onclick = () => HBG.muatUlang();
      return;
    }
    const aktif = v.some((x) => x[0] === pilihan) ? pilihan : (v.some((x) => x[0] === HBG.tampilanAktif) ? HBG.tampilanAktif : v[0][0]);
    HBG.tampilanAktif = aktif;
    $('#menu').innerHTML = v.length > 1 ? HBG.tab(v, aktif) : '';
    $('#menu').querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => HBG.tampil(HBG.akun, b.dataset.tab); });
    const fn = HBG.layar[aktif];
    if (fn) fn(akun, isi()); else isi().innerHTML = '';
    window.scrollTo(0, 0);
  };

  // Memuat ulang data akun lalu menggambar ulang tampilan yang sedang dibuka.
  HBG.muatUlang = async function () {
    const j = await HBG.api('saya', {});
    if (!j.ok) { layarMasuk(j.kode === 'SESI_HABIS' ? '' : j.pesan); return; }
    if (!j.akun) { HBG.email = j.email; mulaiDaftar(); return; }
    HBG.tampil(j.akun, HBG.tampilanAktif);
  };

  async function mulai() {
    $('#keluar').onclick = () => HBG.keluar();
    if (!window.HBG_KONFIG || !window.HBG_KONFIG.SERVER_URL || !window.HBG_KONFIG.CLIENT_ID) {
      isi().innerHTML = '<div class="kartu" style="text-align:center"><h2>Aplikasi belum dipasang</h2><p>Hubungi Admin Dinas.</p></div>';
      return;
    }
    if (!HBG.token.ambil()) { layarMasuk(); return; }
    HBG.memuat(isi());
    const simpan = HBG.mintaMasuk;
    HBG.mintaMasuk = null;            // saat membuka halaman, sesi habis cukup menampilkan layar masuk
    const j = await HBG.api('saya', {});
    HBG.mintaMasuk = simpan;
    if (!j.ok && j.kode === 'SESI_HABIS') { HBG.token.hapus(); layarMasuk(); return; }
    if (!j.ok) {
      // Gangguan sementara (internet/server): tanda masuk tetap disimpan, cukup coba lagi.
      isi().innerHTML = `<div class="kartu" style="text-align:center"><h2>Belum tersambung</h2>
        <div class="kotak kuning">${esc(j.pesan || 'Terjadi gangguan. Coba lagi.')}</div>
        <button class="tombol" id="cobaLagi" style="margin-top:12px">Coba lagi</button></div>`;
      $('#cobaLagi').onclick = () => mulai();
      return;
    }
    if (!j.akun) { HBG.email = j.email; mulaiDaftar(); return; }
    HBG.tampil(j.akun);
  }

  document.addEventListener('DOMContentLoaded', mulai);
})();
