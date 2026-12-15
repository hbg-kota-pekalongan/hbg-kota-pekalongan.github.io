/* Dasbor Kepala Sekolah; panel persetujuan dipakai juga oleh pengawas/penilik (rekap.js). */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { esc } = HBG;
  let tabKs = 'capaian';

  // Bulan yang masih bisa diputuskan: bulan ini dan bulan lalu (sampai tanggal 7).
  const bulanAktif = () => [HBG.bulanIni(), HBG.geserBulan(HBG.bulanIni(), -1)];

  async function ambilTahap(tahap) {
    const hasil = [];
    for (const bulan of bulanAktif()) {
      const j = await HBG.api('daftarTahap', { bulan, tahap });
      if (j.ok) j.daftar.forEach((x) => hasil.push(Object.assign({ bulan }, x)));
    }
    return hasil;
  }

  HBG.panel = HBG.panel || {};

  // Panel pendaftar akun yang menunggu persetujuan pemanggil.
  HBG.panel.pendaftar = async function (el, ulang) {
    HBG.memuat(el);
    const j = await HBG.api('daftarPendaftar', {});
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    el.innerHTML = `<div class="kartu"><h2>Pendaftar menunggu persetujuan</h2>${j.akun.length ? j.akun.map((a) => `<div class="kotak" data-id="${esc(a.id)}">
      <b>${esc(a.namaLengkap)}</b><div class="ab">${esc(HBG.NAMA_PERAN[a.peran])}${a.namaSekolah ? ' · ' + esc(a.namaSekolah) : ''}</div>
      <div class="ab">${esc(HBG.NAMA_KEPEGAWAIAN[a.kepegawaian] || a.kepegawaian)}${a.nip ? ' · NIP ' + esc(a.nip) : ''} · ${esc(a.email)}</div>
      <div class="ab">${esc(a.tempatLahir)}, ${esc(a.tglLahirTampil)}</div>
      <div class="deret" style="margin-top:8px"><button class="tombol kecil" data-setuju="1">Setujui</button><button class="tombol dua kecil" data-setuju="0">Tolak</button></div></div>`).join('')
      : '<div class="ab">Tidak ada pendaftar baru.</div>'}</div>`;
    el.querySelectorAll('[data-setuju]').forEach((b) => {
      b.onclick = () => HBG.denganTombol(b, async () => {
        const id = b.closest('[data-id]').dataset.id, setuju = b.dataset.setuju === '1';
        if (!setuju && !(await HBG.tanya('Tolak pendaftaran ini?', 'Orang ini tidak dapat memakai aplikasi sampai mendaftar ulang dengan bantuan Admin Dinas.', { ya: 'Tolak', merah: true }))) return;
        const r = await HBG.panggil('putuskanAkun', { idAkun: id, setuju });
        if (r) { HBG.pesan(setuju ? 'Disetujui.' : 'Pendaftaran ditolak.'); ulang(); }
      });
    });
  };

  // Panel keputusan tahap 3 (ACC rencana) atau tahap 4 (praktik baik).
  HBG.panel.tahap = async function (el, tahap, ulang) {
    HBG.memuat(el);
    const daftar = await ambilTahap(tahap);
    const judul = tahap === 3 ? 'Rencana guru (minggu 3)' : 'Praktik baik (minggu 4)';
    const kataSetuju = tahap === 3 ? 'ACC' : 'Diketahui';
    const isi = (x) => tahap === 3
      ? `<div>Mencoba: ${esc(x.isian.apa)}</div><div class="ab">${esc(x.isian.kelas)} · ${esc(x.isian.kapan)}</div>`
      : `<div>Bukti: <a href="${esc(x.isian.tautan)}" target="_blank" rel="noopener">${esc(x.isian.tautan)}</a></div>
         <div class="ab">Dulu... sekarang: ${esc(x.isian.jembatan)}</div><div class="ab">Penerapan: ${esc(x.isian.penerapan)}</div>`;
    el.innerHTML = `<div class="kartu"><h2>${judul}</h2>${daftar.length ? `<button class="tombol kecil" id="semua">${tahap === 3 ? 'ACC semua' : 'Tandai semua diketahui'} (${daftar.length})</button>` +
      daftar.map((x, i) => `<div class="kotak" data-i="${i}"><b>${esc(x.namaLengkap)}</b><div class="ab">${esc(x.namaSekolah)} · ${esc(HBG.formatBulan(x.bulan))}</div>${isi(x)}
        <div class="deret" style="margin-top:8px"><button class="tombol kecil" data-k="SETUJU">${kataSetuju}</button><button class="tombol dua kecil" data-k="KEMBALI">Kembalikan</button></div></div>`).join('')
      : '<div class="ab">Tidak ada yang menunggu.</div>'}</div>`;
    const semua = el.querySelector('#semua');
    if (semua) semua.onclick = () => HBG.denganTombol(semua, async () => {
      if (!(await HBG.tanya(tahap === 3 ? 'ACC semua rencana?' : 'Tandai semua diketahui?', `${daftar.length} kiriman akan disetujui.`))) return;
      let n = 0;
      for (const bulan of bulanAktif()) {
        if (!daftar.some((x) => x.bulan === bulan)) continue;
        const r = await HBG.panggil('putuskanTahap', { bulan, tahap, semua: true, keputusan: 'SETUJU' });
        if (r) n += r.jumlah;
      }
      HBG.pesan(`${n} kiriman disetujui.`);
      ulang();
    });
    el.querySelectorAll('[data-k]').forEach((b) => {
      b.onclick = () => HBG.denganTombol(b, async () => {
        const x = daftar[+b.closest('[data-i]').dataset.i], k = b.dataset.k;
        const data = { bulan: x.bulan, tahap, idAkun: x.idAkun, keputusan: k };
        if (k === 'KEMBALI') {
          const c = await HBG.tanya('Kembalikan kepada ' + x.namaLengkap, '', { catatan: 'Catatan untuk guru', contoh: 'Contoh: Mohon sebutkan kelas dan tanggalnya.', ya: 'Kembalikan' });
          if (!c) return;
          data.catatan = c;
        }
        const r = await HBG.panggil('putuskanTahap', data);
        if (r) { HBG.pesan(k === 'KEMBALI' ? 'Dikembalikan dengan catatan.' : (tahap === 3 ? 'Rencana di-ACC.' : 'Ditandai diketahui.')); ulang(); }
      });
    });
  };

  HBG.layar.ks = async function (akun, el) {
    el.innerHTML = `<div class="kartu"><div class="ab">Kepala Sekolah</div><h2 style="margin:0">${esc(akun.namaSekolah)}</h2><div class="ab">${esc(akun.kecamatan)}</div></div>
      <div id="tabKs"></div><div id="isiKs"></div>`;
    const tabs = [['capaian', 'Capaian guru', 0], ['daftar', 'Pendaftar', 0], ['acc', 'ACC rencana', 0], ['tahu', 'Praktik baik', 0], ['akun', 'Kelola akun', 0], ['serah', 'Serah terima', 0]];
    const gambarTab = () => {
      const t = el.querySelector('#tabKs');
      t.innerHTML = HBG.tab(tabs, tabKs);
      t.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tabKs = b.dataset.tab; gambarTab(); tampilIsi(); }; });
    };
    const ulang = () => { hitung(); tampilIsi(); };
    const hitung = async () => {
      const [p, t3, t4] = await Promise.all([HBG.api('daftarPendaftar', {}), ambilTahap(3), ambilTahap(4)]);
      tabs[1][2] = p.ok ? p.akun.length : 0; tabs[2][2] = t3.length; tabs[3][2] = t4.length;
      if (el.isConnected) gambarTab();
    };
    const tampilIsi = () => {
      const box = el.querySelector('#isiKs');
      if (tabKs === 'capaian') return capaian(box);
      if (tabKs === 'daftar') return HBG.panel.pendaftar(box, ulang);
      if (tabKs === 'acc') return HBG.panel.tahap(box, 3, ulang);
      if (tabKs === 'tahu') return HBG.panel.tahap(box, 4, ulang);
      if (tabKs === 'akun') return kelolaAkun(box);
      if (tabKs === 'serah') return serahTerima(box, akun);
    };
    gambarTab(); hitung(); tampilIsi();
  };

  async function capaian(el) {
    HBG.memuat(el);
    const j = await HBG.api('rekap', { bulan: HBG.bulanIni(), lingkup: 'sekolah' });
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    const g = (j.guru || []).slice().sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));
    const rata = g.length ? Math.round(g.reduce((s, x) => s + x.capaian, 0) / g.length) : 0;
    el.innerHTML = `<div class="kartu"><h2>Capaian guru · ${esc(j.namaBulan)}</h2>
      <div class="deret" style="justify-content:space-between"><span>Rata-rata sekolah</span><b>${rata}%</b></div>${HBG.bilah(rata)}
      <table style="margin-top:10px"><tr><th>Guru</th><th style="width:40%">Capaian</th></tr>
      ${g.map((x) => `<tr><td>${esc(x.namaLengkap)}${x.peran === 'KS' ? ' <span class="ab">(KS)</span>' : ''}</td><td>${HBG.bilah(x.capaian)}<div class="ab">${x.capaian}%</div></td></tr>`).join('')}</table>
      <div class="petunjuk">Diurutkan menurut nama, bukan peringkat.</div></div>`;
  }

  async function kelolaAkun(el) {
    HBG.memuat(el);
    const j = await HBG.api('guruSekolah', {});
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    el.innerHTML = `<div class="kartu"><h2>Kelola akun guru</h2><div class="ab">Lupa sandi diurus oleh Google. Gunakan fitur ini bila guru tidak bisa lagi membuka akun Google lamanya.</div>
      ${j.akun.map((a) => `<div class="kotak" data-id="${esc(a.id)}"><b>${esc(a.namaLengkap)}</b><div class="ab">${esc(a.email || '(belum tertaut ke akun Google)')}</div>
        <button class="tombol dua kecil" data-ganti style="margin-top:6px">Ganti email</button></div>`).join('') || '<div class="ab">Belum ada guru.</div>'}</div>`;
    el.querySelectorAll('[data-ganti]').forEach((b) => {
      b.onclick = () => {
        const a = j.akun.find((x) => x.id === b.closest('[data-id]').dataset.id);
        const l = HBG.buka(`<h2>Ganti email Google</h2><p>${esc(a.namaLengkap)}<br><span class="ab">Sekarang: ${esc(a.email || '-')}</span></p>
          <label for="emailBaru">Email Google baru</label><input id="emailBaru" type="email" placeholder="nama@gmail.com">
          <div class="deret" style="margin-top:10px"><button class="tombol" id="simpanEmail">Simpan</button><button class="tombol merah" id="lepas">Lepas tautan</button><button class="tombol dua" data-tutup>Batal</button></div>
          <div class="petunjuk">Capaian dan riwayat guru tetap tersimpan.</div>`);
        l.querySelector('#simpanEmail').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
          const r = await HBG.panggil('gantiEmail', { idAkun: a.id, emailBaru: l.querySelector('#emailBaru').value.trim() });
          if (r) { l.remove(); HBG.pesan('Email diganti. Guru masuk dengan email baru.'); kelolaAkun(el); }
        });
        l.querySelector('#lepas').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
          const r = await HBG.panggil('lepasTautan', { idAkun: a.id });
          if (r) { l.remove(); HBG.pesan('Tautan dilepas. Isi email baru bila sudah ada.'); kelolaAkun(el); }
        });
      };
    });
  }

  function serahTerima(el, akun) {
    el.innerHTML = `<div class="kartu"><h2>Serah terima jabatan Kepala Sekolah</h2>
      <p>Satu sekolah hanya punya satu akun Kepala Sekolah. Bila jabatan berganti, buat kode lalu berikan kepada Kepala Sekolah baru.</p>
      <div id="kodeSerahBox"><button class="tombol" id="buatKode">Buat kode serah terima</button></div>
      <div class="petunjuk" style="margin-top:8px">Bila tidak sempat serah terima (purna tugas atau mutasi), Admin Dinas dapat melepas akun Kepala Sekolah lama.</div></div>`;
    el.querySelector('#buatKode').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const r = await HBG.panggil('buatKodeSerah', {});
      if (!r) return;
      el.querySelector('#kodeSerahBox').innerHTML = `<div class="kotak" style="text-align:center"><div class="ab">Kode serah terima (berlaku 7 hari)</div>
        <div class="besar" id="kodeSerah" style="letter-spacing:4px">${esc(r.kode)}</div></div>
        <div class="petunjuk">Kepala Sekolah baru mendaftar dengan NPSN ${esc(akun.npsn)} lalu mengisi kode ini. Akun Bapak/Ibu kemudian menjadi akun guru; riwayat tetap tersimpan.</div>`;
    });
  }
})();
