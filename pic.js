/* PIC Gugus/MGMP: daftar hadir minggu 2 dan tugas untuk anggota. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { esc } = HBG;
  let bulanPic = null;

  HBG.layar.pic = async function (akun, el) {
    HBG.memuat(el);
    const bulan = bulanPic || HBG.bulanIni();
    const j = await HBG.api('anggotaKomunitas', { bulan });
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    const perSekolah = {};
    j.anggota.forEach((x) => { (perSekolah[x.namaSekolah] = perSekolah[x.namaSekolah] || []).push(x); });
    const pilihan = [HBG.bulanIni(), HBG.geserBulan(HBG.bulanIni(), -1)];
    el.innerHTML = `<div class="kartu"><div class="ab">PIC</div><h2 style="margin:0">${esc(j.komunitas.nama)}</h2>
        <div class="ab">${Object.keys(perSekolah).length} sekolah · ${j.anggota.length} anggota</div></div>
      <div class="kartu"><div class="deret" style="justify-content:space-between"><h2 style="margin:0">Minggu 2: Daftar hadir</h2>
        <select id="bulanPic" class="isi" style="width:auto" aria-label="Pilih bulan">${pilihan.map((b) => `<option value="${b}" ${b === bulan ? 'selected' : ''}>${HBG.formatBulan(b)}</option>`).join('')}</select></div>
        ${!j.terbuka ? '<div class="kotak">Bulan ini sudah ditutup. Daftar hadir hanya dapat dilihat.</div>' : ''}
        <div class="deret" style="margin:8px 0"><button class="tombol kecil" id="hadirSemua" ${j.terbuka ? '' : 'disabled'}>Hadir semua</button><span class="ab">lalu hapus centang yang tidak hadir</span></div>
        ${Object.keys(perSekolah).sort().map((n) => `<h3>${esc(n)}</h3>` + perSekolah[n].map((x) => `<label class="cek"><input type="checkbox" class="hadir" value="${esc(x.idAkun)}" ${x.hadir ? 'checked' : ''} ${j.terbuka ? '' : 'disabled'}>
          <span>${esc(x.namaLengkap)}${x.tahap1Selesai ? '' : ' <span class="lencana l-ab">belum isi minggu 1</span>'}</span></label>`).join('')).join('') || '<div class="ab">Belum ada anggota terdaftar.</div>'}
        <label for="tugas">Tugas untuk anggota</label>
        <textarea id="tugas" maxlength="2000" placeholder="Contoh: Setiap guru mencoba satu video pendek untuk apersepsi, lalu mencatat tanggapan murid." ${j.terbuka ? '' : 'disabled'}>${esc(j.tugas || '')}</textarea>
        <button class="tombol lebar" id="simpanHadir" style="margin-top:10px" ${j.terbuka ? '' : 'disabled'}>Simpan daftar hadir dan tugas</button>
      </div>`;
    el.querySelector('#bulanPic').onchange = (e) => { bulanPic = e.target.value; HBG.layar.pic(akun, el); };
    el.querySelector('#hadirSemua').onclick = () => el.querySelectorAll('.hadir').forEach((c) => { c.checked = true; });
    el.querySelector('#simpanHadir').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const hadir = Array.from(el.querySelectorAll('.hadir')).filter((c) => c.checked).map((c) => c.value);
      const r = await HBG.panggil('simpanHadir', { bulan, hadir });
      if (!r) return;
      const teks = el.querySelector('#tugas').value.trim();
      if (teks && !(await HBG.panggil('simpanTugas', { bulan, teks }))) return;
      HBG.pesan(`Tersimpan: ${r.jumlahHadir} anggota hadir.${teks ? ' Tugas tampil di halaman anggota.' : ''}`);
      HBG.layar.pic(akun, el);
    });
  };
})();
