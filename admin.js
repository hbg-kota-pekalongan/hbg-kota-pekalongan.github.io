/* Admin Dinas (dan pengembang aplikasi): tema bulanan, persetujuan, penunjukan, sekolah, KS, Admin Dinas. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { esc } = HBG;
  let tabAdmin = 'tema';
  let induk = null;

  async function dataInduk(paksa) {
    if (induk && !paksa) return induk;
    const j = await HBG.panggil('dataInduk', {});
    induk = j || { sekolah: [], komunitas: [], kecamatan: [] };
    return induk;
  }

  HBG.layar.admin = function (akun, el) {
    const tabs = [['tema', 'Tema bulan'], ['setuju', 'Persetujuan akun'], ['tunjuk', 'Penunjukan'], ['sekolah', 'Sekolah & gugus'], ['ks', 'Kepala Sekolah']];
    if (akun.super) tabs.push(['admin', 'Admin Dinas']);
    el.innerHTML = `<div class="kartu"><div class="ab">${akun.super ? 'Pengembang aplikasi' : 'Admin Dinas'}</div><h2 style="margin:0">Pengelolaan</h2></div><div id="tabAdmin"></div><div id="isiAdmin"></div>`;
    const gambar = () => {
      const t = el.querySelector('#tabAdmin');
      t.innerHTML = HBG.tab(tabs, tabAdmin);
      t.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tabAdmin = b.dataset.tab; gambar(); }; });
      const box = el.querySelector('#isiAdmin');
      ({ tema, setuju: (x) => HBG.panel.pendaftar(x, gambar), tunjuk, sekolah, ks, admin: adminDinas })[tabAdmin](box);
    };
    gambar();
  };

  /* ---------- Tema bulan ---------- */
  async function tema(el) {
    HBG.memuat(el);
    const j = await HBG.panggil('daftarTema', {});
    if (!j) return;
    const bulanBaru = [0, 1, 2].map((n) => HBG.geserBulan(HBG.bulanIni(), n));
    el.innerHTML = `<div class="kartu"><h2>Atur tema bulan</h2>
      <label for="temaBulan">Bulan</label><select id="temaBulan" class="isi">${bulanBaru.map((b) => `<option value="${b}">${HBG.formatBulan(b)}</option>`).join('')}</select>
      <label for="temaJudul">Tema</label><input id="temaJudul" type="text" maxlength="200" placeholder="Contoh: Penggunaan PID di pembelajaran">
      ${[1, 2, 3, 4].map((i) => `<label for="temaTgl${i}">Tanggal minggu ${i}${['', ' (Zoom kota)', ' (Gugus/MGMP)', ' (di sekolah)', ' (praktik baik)'][i]}</label><input id="temaTgl${i}" type="date">`).join('')}
      <label for="temaKode">Kode sesi Zoom</label><input id="temaKode" type="text" inputmode="numeric" maxlength="4" placeholder="4 angka">
      <div class="petunjuk">Kode ditampilkan di layar pada akhir Zoom. Berlaku sampai pukul 23.59 hari Zoom.</div>
      <button class="tombol" id="simpanTema" style="margin-top:12px">Simpan tema</button></div>
      <div class="kartu"><h2>Tema yang sudah diatur</h2>${j.tema.map((t) => `<div class="kotak" data-bulan="${esc(t.bulan)}"><b>${esc(t.namaBulan)}: ${esc(t.judul)}</b>
        <div class="ab">${t.tanggal.map(esc).join(' · ')}</div><div class="ab">Kode sesi ${esc(t.kodeSesi || '')}${t.batasKode ? ' · diperpanjang sampai ' + esc(new Date(t.batasKode).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })) : ''}</div>
        <div class="deret" style="margin-top:6px"><button class="tombol dua kecil" data-ubah>Ubah</button><button class="tombol dua kecil" data-perpanjang>Perpanjang kode</button></div></div>`).join('') || '<div class="ab">Belum ada.</div>'}</div>`;
    const isiForm = (t) => {
      const sel = el.querySelector('#temaBulan');
      if (![...sel.options].some((o) => o.value === t.bulan)) sel.insertAdjacentHTML('afterbegin', `<option value="${esc(t.bulan)}">${esc(t.namaBulan)}</option>`);
      sel.value = t.bulan; el.querySelector('#temaJudul').value = t.judul; el.querySelector('#temaKode').value = t.kodeSesi || '';
      (t.tglIso || []).forEach((v, i) => { el.querySelector('#temaTgl' + (i + 1)).value = v; });
      window.scrollTo(0, 0);
    };
    el.querySelectorAll('[data-ubah]').forEach((b) => { b.onclick = () => isiForm(j.tema.find((t) => t.bulan === b.closest('[data-bulan]').dataset.bulan)); });
    el.querySelectorAll('[data-perpanjang]').forEach((b) => {
      b.onclick = () => {
        const bulan = b.closest('[data-bulan]').dataset.bulan;
        const l = HBG.buka(`<h2>Perpanjang kode sesi</h2><label for="sampai">Berlaku sampai</label><input id="sampai" type="datetime-local">
          <div class="petunjuk">Waktu Indonesia Barat.</div><div class="deret" style="margin-top:10px"><button class="tombol" id="okPerpanjang">Simpan</button><button class="tombol dua" data-tutup>Batal</button></div>`);
        l.querySelector('#okPerpanjang').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
          const v = l.querySelector('#sampai').value;
          if (!v) { HBG.pesan('Pilih tanggal dan jam.', 'galat'); return; }
          if (await HBG.panggil('perpanjangKode', { bulan, sampai: v + ':00+07:00' })) { l.remove(); HBG.pesan('Kode diperpanjang.'); tema(el); }
        });
      };
    });
    el.querySelector('#simpanTema').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const d = { bulan: el.querySelector('#temaBulan').value, judul: el.querySelector('#temaJudul').value.trim(), kodeSesi: el.querySelector('#temaKode').value.trim() };
      [1, 2, 3, 4].forEach((i) => { d['tgl' + i] = el.querySelector('#temaTgl' + i).value; });
      if (await HBG.panggil('aturTema', d)) { HBG.pesan('Tema tersimpan.'); tema(el); }
    });
  }

  /* ---------- Penunjukan PIC dan binaan ---------- */
  async function tunjuk(el) {
    const d = await dataInduk();
    el.innerHTML = `<div class="kartu"><h2>Cari akun</h2><div class="deret"><input id="cariAkun" type="text" placeholder="Nama, email, NPSN, atau nama sekolah" style="flex:1;min-width:0">
      <button class="tombol" id="cari">Cari</button></div><div id="hasilCari"></div></div>`;
    const cari = async () => {
      const j = await HBG.panggil('daftarAkun', { cari: el.querySelector('#cariAkun').value.trim() });
      if (!j) return;
      const box = el.querySelector('#hasilCari');
      box.innerHTML = j.akun.map((a) => `<div class="kotak" data-id="${esc(a.id)}"><b>${esc(a.namaLengkap)}</b>
        <div class="ab">${esc(HBG.NAMA_PERAN[a.peran])} · ${esc(a.status === 'AKTIF' ? 'aktif' : a.status.toLowerCase())}${a.namaSekolah ? ' · ' + esc(a.namaSekolah) : ''} · ${esc(a.email)}</div>
        ${a.picGugus ? `<div class="ab">PIC ${esc((d.komunitas.find((k) => k.id === a.picGugus) || {}).nama || a.picGugus)}</div>` : ''}${a.picKecamatan ? `<div class="ab">PIC ${esc(a.picKecamatan)}</div>` : ''}
        ${a.binaan ? `<div class="ab">Binaan: ${esc(a.binaan)}</div>` : ''}
        ${a.status === 'AKTIF' ? `<div class="deret" style="margin-top:6px"><button class="tombol dua kecil" data-pic>PIC Gugus/MGMP</button><button class="tombol dua kecil" data-kec>PIC Kecamatan</button>
        ${['PENGAWAS', 'PENILIK'].includes(a.peran) ? '<button class="tombol dua kecil" data-binaan>Sekolah binaan</button>' : ''}</div>` : ''}</div>`).join('') || '<div class="ab">Tidak ditemukan.</div>';
      const akunDari = (b) => j.akun.find((x) => x.id === b.closest('[data-id]').dataset.id);
      box.querySelectorAll('[data-pic]').forEach((b) => { b.onclick = () => pilihSatu(akunDari(b), 'picGugus', 'PIC Gugus/MGMP', d.komunitas.map((k) => [k.id, k.nama]), cari); });
      box.querySelectorAll('[data-kec]').forEach((b) => { b.onclick = () => pilihSatu(akunDari(b), 'picKecamatan', 'PIC Kecamatan', d.kecamatan.map((k) => [k, k]), cari); });
      box.querySelectorAll('[data-binaan]').forEach((b) => { b.onclick = () => pilihBinaan(akunDari(b), d, cari); });
    };
    el.querySelector('#cari').onclick = (e) => HBG.denganTombol(e.currentTarget, cari);
    el.querySelector('#cariAkun').addEventListener('keydown', (e) => { if (e.key === 'Enter') cari(); });
  }

  function pilihSatu(a, kunci, judul, pilihan, ulang) {
    const l = HBG.buka(`<h2>${esc(judul)}</h2><p>${esc(a.namaLengkap)}</p><label for="pilihPic">Pilih</label>
      <select id="pilihPic" class="isi"><option value="">(bukan PIC)</option>${pilihan.map((p) => `<option value="${esc(p[0])}" ${a[kunci] === p[0] ? 'selected' : ''}>${esc(p[1])}</option>`).join('')}</select>
      <div class="deret" style="margin-top:10px"><button class="tombol" id="okPic">Simpan</button><button class="tombol dua" data-tutup>Batal</button></div>`);
    l.querySelector('#okPic').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      if (await HBG.panggil('tunjukPic', { idAkun: a.id, [kunci]: l.querySelector('#pilihPic').value })) { l.remove(); HBG.pesan('Tersimpan.'); ulang(); }
    });
  }

  function pilihBinaan(a, d, ulang) {
    const ada = String(a.binaan || '').split(',');
    const l = HBG.buka(`<h2>Sekolah binaan</h2><p>${esc(a.namaLengkap)}</p>
      <input id="saringBinaan" type="text" placeholder="Saring nama sekolah">
      <div id="daftarBinaan">${d.sekolah.map((s) => `<label class="cek" data-nama="${esc(s.nama.toLowerCase())}"><input type="checkbox" value="${esc(s.npsn)}" ${ada.includes(s.npsn) ? 'checked' : ''}><span>${esc(s.nama)} <span class="ab">${esc(s.npsn)}</span></span></label>`).join('')}</div>
      <div class="deret" style="margin-top:10px"><button class="tombol" id="okBinaan">Simpan</button><button class="tombol dua" data-tutup>Batal</button></div>`);
    l.querySelector('#saringBinaan').oninput = (e) => {
      const q = e.target.value.toLowerCase();
      l.querySelectorAll('#daftarBinaan [data-nama]').forEach((x) => { x.style.display = x.dataset.nama.includes(q) ? '' : 'none'; });
    };
    l.querySelector('#okBinaan').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const binaan = [...l.querySelectorAll('#daftarBinaan input:checked')].map((c) => c.value);
      if (await HBG.panggil('aturBinaan', { idAkun: a.id, binaan })) { l.remove(); HBG.pesan('Sekolah binaan tersimpan.'); ulang(); }
    });
  }

  /* ---------- Sekolah dan gugus/MGMP ---------- */
  async function sekolah(el) {
    const d = await dataInduk(true);
    el.innerHTML = `<div class="kartu"><h2>Tambah atau ubah sekolah</h2>
      <label for="skNpsn">NPSN</label><input id="skNpsn" type="text" inputmode="numeric" maxlength="8">
      <label for="skNama">Nama sekolah</label><input id="skNama" type="text" maxlength="150">
      <label for="skJenjang">Jenjang</label><select id="skJenjang" class="isi">${['KB', 'TK', 'SD', 'SMP'].map((x) => `<option>${x}</option>`).join('')}</select>
      <label for="skKec">Kecamatan</label><input id="skKec" type="text" maxlength="80" list="daftarKec"><datalist id="daftarKec">${d.kecamatan.map((k) => `<option value="${esc(k)}">`).join('')}</datalist>
      <label for="skGugus">Gugus (untuk KB/TK/SD)</label><select id="skGugus" class="isi"><option value="">(tidak ada)</option>${d.komunitas.filter((k) => k.jenis === 'GUGUS').map((k) => `<option value="${esc(k.id)}">${esc(k.nama)}</option>`).join('')}</select>
      <button class="tombol" id="simpanSekolah" style="margin-top:12px">Simpan sekolah</button></div>
      <div class="kartu"><h2>Tambah Gugus/MGMP</h2>
      <label for="kmNama">Nama</label><input id="kmNama" type="text" maxlength="150">
      <label for="kmJenis">Jenis</label><select id="kmJenis" class="isi"><option value="GUGUS">Gugus</option><option value="MGMP">MGMP</option></select>
      <label for="kmJenjang">Jenjang</label><input id="kmJenjang" type="text" maxlength="20" placeholder="Contoh: SD">
      <label for="kmMapel">Mata pelajaran (untuk MGMP)</label><input id="kmMapel" type="text" maxlength="80">
      <button class="tombol" id="simpanKomunitas" style="margin-top:12px">Simpan Gugus/MGMP</button></div>
      <div class="kartu"><h2>Daftar sekolah (${d.sekolah.length})</h2><div class="gulir"><table><tr><th>NPSN</th><th>Nama</th><th>Jenjang</th><th>Kecamatan</th><th>Gugus</th></tr>
      ${d.sekolah.map((s) => `<tr data-npsn="${esc(s.npsn)}"><td>${esc(s.npsn)}</td><td><a href="#" data-ubah>${esc(s.nama)}</a></td><td>${esc(s.jenjang)}</td><td>${esc(s.kecamatan)}</td><td>${esc((d.komunitas.find((k) => k.id === s.gugus) || {}).nama || '')}</td></tr>`).join('')}</table></div></div>
      <div class="kartu"><h2>Gugus/MGMP (${d.komunitas.length})</h2>${d.komunitas.map((k) => `<div>${esc(k.nama)} <span class="ab">${esc(k.jenis)}${k.mapel ? ' · ' + esc(k.mapel) : ''}</span></div>`).join('')}</div>`;
    el.querySelectorAll('[data-ubah]').forEach((a) => {
      a.onclick = (e) => {
        e.preventDefault();
        const s = d.sekolah.find((x) => x.npsn === a.closest('[data-npsn]').dataset.npsn);
        el.querySelector('#skNpsn').value = s.npsn; el.querySelector('#skNama').value = s.nama; el.querySelector('#skJenjang').value = s.jenjang;
        el.querySelector('#skKec').value = s.kecamatan; el.querySelector('#skGugus').value = s.gugus || '';
        window.scrollTo(0, 0);
      };
    });
    el.querySelector('#simpanSekolah').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const s = { npsn: el.querySelector('#skNpsn').value.trim(), nama: el.querySelector('#skNama').value.trim(), jenjang: el.querySelector('#skJenjang').value,
        kecamatan: el.querySelector('#skKec').value.trim(), gugus: el.querySelector('#skGugus').value };
      if (await HBG.panggil('kelolaSekolah', { sekolah: s })) { HBG.pesan('Sekolah tersimpan.'); sekolah(el); }
    });
    el.querySelector('#simpanKomunitas').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const k = { nama: el.querySelector('#kmNama').value.trim(), jenis: el.querySelector('#kmJenis').value, jenjang: el.querySelector('#kmJenjang').value.trim(), mapel: el.querySelector('#kmMapel').value.trim() };
      if (await HBG.panggil('kelolaKomunitas', { komunitas: k })) { HBG.pesan('Gugus/MGMP tersimpan.'); sekolah(el); }
    });
  }

  /* ---------- Kepala Sekolah: lepas akun lama ---------- */
  async function ks(el) {
    const d = await dataInduk(true);
    el.innerHTML = `<div class="kartu"><h2>Kepala Sekolah</h2><div class="ab">Lepaskan akun Kepala Sekolah lama bila tidak sempat serah terima (purna tugas atau mutasi). Kepala Sekolah baru lalu dapat mendaftar.</div>
      ${d.sekolah.filter((s) => s.ks).map((s) => `<div class="kotak" data-npsn="${esc(s.npsn)}"><b>${esc(s.nama)}</b><div class="ab">${esc(s.npsn)}</div>
        <button class="tombol merah kecil" data-lepas style="margin-top:6px">Lepas akun KS</button></div>`).join('') || '<div class="ab">Belum ada sekolah dengan akun KS.</div>'}</div>`;
    el.querySelectorAll('[data-lepas]').forEach((b) => {
      b.onclick = () => HBG.denganTombol(b, async () => {
        const npsn = b.closest('[data-npsn]').dataset.npsn;
        if (!(await HBG.tanya('Lepas akun Kepala Sekolah?', 'Akun KS lama dinonaktifkan. Riwayatnya tetap tersimpan.', { ya: 'Lepas', merah: true }))) return;
        if (await HBG.panggil('lepasKs', { npsn })) { HBG.pesan('Akun KS dilepas.'); ks(el); }
      });
    });
  }

  /* ---------- Admin Dinas (khusus pengembang aplikasi) ---------- */
  async function adminDinas(el) {
    HBG.memuat(el);
    const [a, d] = await Promise.all([HBG.panggil('daftarAkun', { peran: 'ADMIN' }), HBG.panggil('daftarAkun', { peran: 'DINAS' })]);
    if (!a || !d) return;
    const baris = (x, jadikan) => `<div class="kotak" data-id="${esc(x.id)}"><b>${esc(x.namaLengkap)}</b><div class="ab">${esc(x.email)} · ${esc(x.status.toLowerCase())}</div>
      ${x.super ? '' : `<button class="tombol dua kecil" data-jadikan="${jadikan ? 1 : 0}" style="margin-top:6px">${jadikan ? 'Jadikan Admin Dinas' : 'Cabut Admin Dinas'}</button>`}</div>`;
    el.innerHTML = `<div class="kartu"><h2>Admin Dinas</h2>${a.akun.map((x) => baris(x, false)).join('') || '<div class="ab">Belum ada.</div>'}</div>
      <div class="kartu"><h2>Akun Dinas</h2>${d.akun.filter((x) => x.status === 'AKTIF').map((x) => baris(x, true)).join('') || '<div class="ab">Belum ada akun Dinas yang aktif.</div>'}</div>`;
    el.querySelectorAll('[data-jadikan]').forEach((b) => {
      b.onclick = () => HBG.denganTombol(b, async () => {
        if (await HBG.panggil('angkatAdmin', { idAkun: b.closest('[data-id]').dataset.id, jadikan: b.dataset.jadikan === '1' })) { HBG.pesan('Tersimpan.'); adminDinas(el); }
      });
    });
  }
})();
