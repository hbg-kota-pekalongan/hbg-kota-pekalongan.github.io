/* Rekap berjenjang (Dinas, PIC kecamatan) dan halaman pengawas/penilik. Tanpa peringkat. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { esc } = HBG;
  const st = { bulan: null, lingkup: null };
  const NAMA_STATUS = { SELESAI: '✓', MENUNGGU: '…', KEMBALI: '!', BELUM: '·' };

  function tabelKelompok(k) {
    return `<div class="kartu"><h2>Per ${esc(k.judul.toLowerCase())}</h2><div class="ab">Jumlah guru yang sudah menyelesaikan tiap minggu (M1–M4).</div>
      <div class="gulir"><table><tr><th>${esc(k.judul)}</th><th>Guru</th><th>M1</th><th>M2</th><th>M3</th><th>M4</th><th>Tuntas</th></tr>
      ${k.baris.map((b) => `<tr><td>${esc(b.nama)}</td><td>${b.jumlah}</td><td>${b.t1}</td><td>${b.t2}</td><td>${b.t3}</td><td>${b.t4}</td><td>${b.tuntas}</td></tr>`).join('')}</table></div>
      <div class="petunjuk">Diurutkan menurut nama, bukan peringkat.</div></div>`;
  }

  function tabelGuru(guru) {
    return `<div class="kartu"><h2>Guru</h2><div class="gulir"><table><tr><th>Nama</th><th>Sekolah</th><th>M1</th><th>M2</th><th>M3</th><th>M4</th><th>Capaian</th></tr>
      ${guru.map((g) => `<tr><td>${esc(g.namaLengkap)}${g.peran === 'KS' ? ' <span class="ab">(KS)</span>' : ''}</td><td>${esc(g.namaSekolah)}</td>${g.tahap.map((t) => `<td title="${t}">${NAMA_STATUS[t]}</td>`).join('')}<td>${g.capaian}%</td></tr>`).join('')}</table></div>
      <div class="petunjuk">✓ selesai · … menunggu · ! dikembalikan · · belum</div></div>`;
  }

  function pilihBulan(bulan) {
    const daftar = [0, -1, -2, -3, -4, -5].map((n) => HBG.geserBulan(HBG.bulanIni(), n));
    return `<select id="bulanRekap" class="isi" style="width:auto" aria-label="Pilih bulan">${daftar.map((b) => `<option value="${b}" ${b === bulan ? 'selected' : ''}>${HBG.formatBulan(b)}</option>`).join('')}</select>`;
  }

  // Menggambar rekap ke el. lingkupTetap: 'binaan' untuk pengawas; selain itu kota/kecamatan sesuai akun.
  async function gambarRekap(akun, el, lingkupTetap) {
    HBG.memuat(el);
    const bulan = st.bulan || HBG.bulanIni();
    const j = await HBG.api('rekap', { bulan, lingkup: lingkupTetap || st.lingkup || '' });
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    const pilihan = lingkupTetap ? [] : j.pilihan.filter((x) => x.jenis === 'kota' || x.jenis === 'kecamatan');
    const semua = j.kelompok[0] ? j.kelompok[0].baris.reduce((a, b) => ({ jumlah: a.jumlah + b.jumlah, tuntas: a.tuntas + b.tuntas, t1: a.t1 + b.t1 }), { jumlah: 0, tuntas: 0, t1: 0 }) : { jumlah: 0, tuntas: 0, t1: 0 };
    const bolehUnduh = akun.super || ['DINAS', 'ADMIN', 'PENGAWAS', 'PENILIK'].includes(akun.peran);
    el.innerHTML = `<div class="kartu"><div class="ab">Rekap</div><h2 style="margin:0">${esc(j.lingkup.nama)} · ${esc(j.namaBulan)}</h2>
        <div class="deret" style="margin-top:8px">${pilihBulan(bulan)}
        ${pilihan.length > 1 ? `<select id="lingkupRekap" class="isi" style="width:auto" aria-label="Pilih lingkup">${pilihan.map((x) => `<option value="${x.jenis}" ${x.jenis === j.lingkup.jenis ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select>` : ''}</div></div>
      <div class="ring">
        <div class="kartu"><div class="ab">Guru terdaftar</div><div class="besar">${semua.jumlah}</div></div>
        <div class="kartu"><div class="ab">Sudah ikut Zoom</div><div class="besar">${semua.t1}</div></div>
        <div class="kartu"><div class="ab">Tuntas 100%</div><div class="besar">${semua.tuntas}</div></div>
      </div>
      ${j.kelompok.map(tabelKelompok).join('')}
      ${j.guru ? tabelGuru(j.guru) : ''}
      ${bolehUnduh ? '<div class="kartu"><button class="tombol dua" id="unduhCsv">Unduh rekap (CSV untuk Excel)</button><div class="petunjuk">Berisi nama, sekolah, gugus, dan capaian. Tanpa NIP, tanggal lahir, atau email.</div></div>' : ''}`;
    el.querySelector('#bulanRekap').onchange = (e) => { st.bulan = e.target.value; gambarRekap(akun, el, lingkupTetap); };
    const lk = el.querySelector('#lingkupRekap');
    if (lk) lk.onchange = (e) => { st.lingkup = e.target.value; gambarRekap(akun, el, lingkupTetap); };
    const u = el.querySelector('#unduhCsv');
    if (u) u.onclick = () => HBG.denganTombol(u, async () => {
      const r = await HBG.panggil('unduhCsv', { bulan, lingkup: j.lingkup.jenis });
      if (!r) return;
      const blob = new Blob(['﻿' + r.isi], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = r.namaBerkas;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  }

  HBG.layar.rekap = (akun, el) => gambarRekap(akun, el, null);

  let tabPantau = 'rekap';
  HBG.layar.pantau = function (akun, el) {
    el.innerHTML = `<div class="kartu"><div class="ab">${esc(HBG.NAMA_PERAN[akun.peran])}</div><h2 style="margin:0">${esc(akun.namaLengkap)}</h2>
      <div class="ab">${(akun.binaan ? String(akun.binaan).split(',').length : 0)} sekolah binaan</div></div><div id="tabPantau"></div><div id="isiPantau"></div>`;
    const tabs = [['rekap', 'Rekap binaan'], ['daftar', 'Pendaftar'], ['acc', 'ACC rencana KS'], ['tahu', 'Praktik baik KS']];
    const gambar = () => {
      const t = el.querySelector('#tabPantau');
      t.innerHTML = HBG.tab(tabs, tabPantau);
      t.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tabPantau = b.dataset.tab; gambar(); }; });
      const box = el.querySelector('#isiPantau'), ulang = gambar;
      if (tabPantau === 'rekap') gambarRekap(akun, box, 'binaan');
      if (tabPantau === 'daftar') HBG.panel.pendaftar(box, ulang);
      if (tabPantau === 'acc') HBG.panel.tahap(box, 3, ulang);
      if (tabPantau === 'tahu') HBG.panel.tahap(box, 4, ulang);
    };
    if (!akun.binaan) { el.querySelector('#isiPantau').innerHTML = '<div class="kartu kotak kuning">Sekolah binaan belum ditetapkan. Hubungi Admin Dinas.</div>'; return; }
    gambar();
  };
})();
