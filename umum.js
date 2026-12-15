/* Bantuan umum halaman HBG: teks aman, tanggal, pesan, dialog, draf, router tampilan. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  HBG.layar = HBG.layar || {};
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  HBG.BULAN = BULAN;
  HBG.KEPEGAWAIAN = ['PNS', 'PPPK', 'PPPK Paruh Waktu', 'GTY', 'GTT', 'Honorer Daerah'];
  HBG.NAMA_KEPEGAWAIAN = { GTY: 'GTY (guru tetap yayasan)', GTT: 'GTT (guru tidak tetap)' };
  HBG.NAMA_PERAN = { GURU: 'Guru', KS: 'Kepala Sekolah', PENGAWAS: 'Pengawas', PENILIK: 'Penilik', DINAS: 'Dinas', ADMIN: 'Admin Dinas' };

  HBG.$ = (s, akar) => (akar || document).querySelector(s);
  HBG.$$ = (s, akar) => Array.from((akar || document).querySelectorAll(s));
  HBG.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 'yyyy-mm-dd' -> '5 Januari 1975'
  HBG.formatTanggal = function (iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return '';
    const y = +m[1], b = +m[2], d = +m[3], t = new Date(Date.UTC(y, b - 1, d));
    if (t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) return '';
    return d + ' ' + BULAN[b - 1] + ' ' + y;
  };
  HBG.formatBulan = function (bulan) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(bulan || ''));
    return m ? BULAN[+m[2] - 1] + ' ' + m[1] : '';
  };
  HBG.bulanIni = function () { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7); };
  HBG.geserBulan = function (bulan, n) {
    const y = +bulan.slice(0, 4), m = +bulan.slice(5, 7) - 1 + n;
    const d = new Date(Date.UTC(y, m, 1));
    return d.toISOString().slice(0, 7);
  };

  HBG.bilah = (p) => `<div class="bilah" role="img" aria-label="Capaian ${p}%"><i style="width:${p}%"></i></div>`;

  HBG.pesan = function (teks, jenis) {
    HBG.$$('.pesan').forEach((x) => x.remove());
    const d = document.createElement('div');
    d.className = 'pesan' + (jenis === 'galat' ? ' galat' : '');
    d.setAttribute('role', 'status');
    d.textContent = teks;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), jenis === 'galat' ? 5000 : 3000);
  };

  // Dialog sendiri (tanpa alert/confirm bawaan). Mengembalikan elemen dialog.
  HBG.buka = function (html, opsi) {
    const l = document.createElement('div');
    l.className = 'layar';
    l.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
    if (!(opsi && opsi.tetap)) l.addEventListener('click', (e) => { if (e.target === l) l.remove(); });
    document.body.appendChild(l);
    l.querySelectorAll('[data-tutup]').forEach((b) => b.addEventListener('click', () => l.remove()));
    return l;
  };
  HBG.tutup = function () { HBG.$$('.layar').forEach((l) => l.remove()); };

  // Pertanyaan ya/tidak; dengan opsi.catatan meminta catatan wajib. Hasil: false | true | teks catatan.
  HBG.tanya = function (judul, teks, opsi) {
    opsi = opsi || {};
    return new Promise((selesai) => {
      const l = HBG.buka(`<h2>${HBG.esc(judul)}</h2>${teks ? `<p>${HBG.esc(teks)}</p>` : ''}
        ${opsi.catatan ? `<label for="tanyaCatatan">${HBG.esc(opsi.catatan)}</label><textarea id="tanyaCatatan" placeholder="${HBG.esc(opsi.contoh || '')}"></textarea>` : ''}
        <div class="deret" style="margin-top:12px"><button class="tombol${opsi.merah ? ' merah' : ''}" id="tanyaYa">${HBG.esc(opsi.ya || 'Ya')}</button>
        <button class="tombol dua" id="tanyaTidak">Batal</button></div>`, { tetap: true });
      l.querySelector('#tanyaTidak').onclick = () => { l.remove(); selesai(false); };
      l.querySelector('#tanyaYa').onclick = () => {
        if (opsi.catatan) {
          const c = l.querySelector('#tanyaCatatan').value.trim();
          if (!c) { HBG.pesan('Catatan wajib diisi.', 'galat'); return; }
          l.remove(); selesai(c); return;
        }
        l.remove(); selesai(true);
      };
    });
  };

  // Draf isian di perangkat, agar tidak hilang bila sesi habis atau halaman tertutup.
  HBG.draf = {
    simpan(k, o) { try { localStorage.setItem('hbg-draf:' + k, JSON.stringify(o)); } catch (e) { /* penuh: abaikan */ } },
    ambil(k) { try { return JSON.parse(localStorage.getItem('hbg-draf:' + k) || 'null'); } catch (e) { return null; } },
    hapus(k) { try { localStorage.removeItem('hbg-draf:' + k); } catch (e) { /* abaikan */ } },
  };

  // Kalender tanggal lahir: tahun -> bulan -> tanggal. panggil(iso) saat dipilih.
  HBG.kalender = function (awal, panggil) {
    let th = awal ? +awal.slice(0, 4) : null, bl = awal ? +awal.slice(5, 7) - 1 : null;
    const l = HBG.buka('<div id="kal"></div><button class="tombol dua kecil" data-tutup style="margin-top:10px">Batal</button>');
    const k = l.querySelector('#kal'), kini = new Date().getFullYear();
    const gambar = () => {
      if (th === null) {
        const ts = []; for (let t = kini - 17; t >= kini - 70; t--) ts.push(t);
        k.innerHTML = `<h2>Pilih tahun lahir</h2><div class="kisi">${ts.map((t) => `<button data-t="${t}">${t}</button>`).join('')}</div>`;
        k.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { th = +b.dataset.t; bl = null; gambar(); }; });
      } else if (bl === null) {
        k.innerHTML = `<h2>${th}: pilih bulan</h2><div class="kisi">${BULAN.map((b, i) => `<button data-b="${i}">${b.slice(0, 3)}</button>`).join('')}</div>
          <button class="tombol dua kecil" style="margin-top:10px" id="gantiTahun">Ganti tahun</button>`;
        k.querySelectorAll('[data-b]').forEach((b) => { b.onclick = () => { bl = +b.dataset.b; gambar(); }; });
        k.querySelector('#gantiTahun').onclick = () => { th = null; gambar(); };
      } else {
        const n = new Date(th, bl + 1, 0).getDate(), mulai = (new Date(th, bl, 1).getDay() + 6) % 7;
        k.innerHTML = `<h2>${BULAN[bl]} ${th}: pilih tanggal</h2><div class="kisi h7">${['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'].map((x) => `<div class="ab" style="text-align:center">${x}</div>`).join('')}${'<div></div>'.repeat(mulai)}${Array.from({ length: n }, (_, i) => `<button data-h="${i + 1}">${i + 1}</button>`).join('')}</div>
          <button class="tombol dua kecil" style="margin-top:10px" id="gantiBulan">Ganti bulan</button>`;
        k.querySelectorAll('[data-h]').forEach((b) => {
          b.onclick = () => { l.remove(); panggil(`${th}-${String(bl + 1).padStart(2, '0')}-${String(+b.dataset.h).padStart(2, '0')}`); };
        });
        k.querySelector('#gantiBulan').onclick = () => { bl = null; gambar(); };
      }
    };
    gambar();
  };

  // Tab sederhana: daftar [kunci, label, angka]; aktif; panggil(kunci).
  HBG.tab = function (daftar, aktif) {
    return `<div class="tab" role="tablist">${daftar.map((t) => `<button role="tab" class="${t[0] === aktif ? 'aktif' : ''}" data-tab="${t[0]}">${HBG.esc(t[1])}${t[2] ? `<span class="angka">${t[2]}</span>` : ''}</button>`).join('')}</div>`;
  };
  HBG.memuat = (el) => { el.innerHTML = '<div class="memuat">Memuat...</div>'; };
})();
