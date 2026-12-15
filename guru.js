/* Jalur belajar 4 tahap untuk guru dan kepala sekolah, riwayat, dan sertifikat. */
(function () {
  'use strict';
  const HBG = window.HBG = window.HBG || {};
  const { $, esc } = HBG;
  let bulanDipilih = null;

  HBG.layar.jalur = async function (akun, el) {
    HBG.memuat(el);
    const j = await HBG.api('saya', { bulan: bulanDipilih || HBG.bulanIni() });
    if (!j.ok) { el.innerHTML = `<div class="kartu kotak kuning">${esc(j.pesan)}</div>`; return; }
    if (j.akun) HBG.akun = j.akun;
    gambar(j, el);
  };

  function penyetuju(akun) { return akun.peran === 'KS' ? 'Pengawas' : 'Kepala Sekolah'; }

  function gambar(d, el) {
    const a = d.akun, t = d.tahap, p = d.capaian, tema = d.tema;
    const sel = t.map((x) => x.status === 'SELESAI');
    const bolehIsi = d.terbuka && !!tema;
    const menunggu = a.status === 'MENUNGGU';
    const tgl = (i) => (tema && tema.tanggal[i]) || '';
    const kom = d.komunitas || 'Gugus/MGMP';
    const kembali = (x) => (x.status === 'KEMBALI' ? `<div class="kotak kuning"><b>Dikembalikan dengan catatan:</b> ${esc(x.catatan)}</div>` : '');
    const tombol = (aksi, label) => (bolehIsi ? `<button class="tombol kecil" data-aksi="${aksi}">${label}</button>` : '');
    const lenc = (jenis, teks) => `<span class="lencana ${jenis}">${esc(teks)}</span>`;

    const t2 = t[1];
    let aksi2;
    if (!sel[0]) aksi2 = lenc('l-ab', 'Selesaikan tahap 1 dulu');
    else if (menunggu) aksi2 = lenc('l-ku', 'Menunggu persetujuan akun');
    else if (sel[1]) aksi2 = lenc('l-ok', d.komunitas ? 'Hadir · tugas diterima' : 'Selesai');
    else {
      aksi2 = (d.tugas ? `<div class="kotak"><b>Tugas dari ${esc(kom)}:</b> ${esc(d.tugas)}</div>` : '') +
        (d.komunitas ? (t2.hadir ? lenc('l-ok', 'Tercatat hadir') : lenc('l-ku', 'Menunggu daftar hadir dari PIC')) + ' ' : '') +
        (t2.terima ? lenc('l-ok', 'Tugas diterima') : tombol('terima', d.komunitas ? 'Saya terima tugas ini' : 'Saya sudah mengikuti pertemuan'));
    }
    const aksiAcc = (i, judulAksi, teksMenunggu, teksSelesai) => {
      const x = t[i];
      if (!sel[i - 1]) return lenc('l-ab', `Selesaikan tahap ${i} dulu`);
      if (menunggu) return lenc('l-ku', 'Menunggu persetujuan akun');
      if (x.status === 'SELESAI') return lenc('l-ok', teksSelesai);
      if (x.status === 'MENUNGGU') return lenc('l-ku', teksMenunggu);
      return kembali(x) + tombol('t' + (i + 1), judulAksi);
    };
    const baris = [
      { n: 1, j: 'Zoom tingkat kota', ok: sel[0], tunggu: false,
        aksi: sel[0] ? lenc('l-ok', 'Hadir · refleksi terkirim') : tombol('t1', 'Isi kehadiran dan refleksi') },
      { n: 2, j: 'Pertemuan ' + kom, ok: sel[1], tunggu: t2.status === 'MENUNGGU', aksi: aksi2 },
      { n: 3, j: 'Tindak lanjut di sekolah', ok: sel[2], tunggu: t[2].status === 'MENUNGGU',
        aksi: aksiAcc(2, `Kirim rencana ke ${penyetuju(a)}`, `Menunggu ACC ${penyetuju(a)}`, `Rencana di-ACC ${penyetuju(a)}`) },
      { n: 4, j: 'Praktik baik dan refleksi', ok: sel[3], tunggu: t[3].status === 'MENUNGGU',
        aksi: aksiAcc(3, 'Kirim tautan bukti dan refleksi', `Menunggu diketahui ${penyetuju(a)}`, `Diketahui ${penyetuju(a)}`) },
    ];
    const pilihanBulan = [d.bulan].concat((d.riwayat || []).map((r) => r.bulan)).concat([HBG.bulanIni(), HBG.geserBulan(HBG.bulanIni(), -1)])
      .filter((x, i, arr) => arr.indexOf(x) === i).sort().reverse();
    const riwayat = (d.riwayat || []).filter((r) => r.bulan !== d.bulan);

    el.innerHTML = `
      <div class="kartu"><div class="ab">Selamat datang,</div><h2 style="margin:0">${esc(a.namaLengkap)}</h2>
        <div class="ab">${esc([a.namaSekolah, d.komunitas, a.kecamatan].filter(Boolean).join(' · '))}</div></div>
      ${menunggu ? `<div class="kartu kotak kuning"><b>Menunggu persetujuan Kepala Sekolah.</b> Sambil menunggu, Bapak/Ibu sudah boleh mengisi Minggu 1.</div>` : ''}
      <div class="kartu">
        <div class="deret" style="justify-content:space-between"><span class="ab">${tema ? 'Tema ' + esc(tema.namaBulan) : esc(HBG.formatBulan(d.bulan))}</span>
          <select id="pilihBulan" class="isi" style="width:auto" aria-label="Pilih bulan">${pilihanBulan.map((b) => `<option value="${b}" ${b === d.bulan ? 'selected' : ''}>${HBG.formatBulan(b)}</option>`).join('')}</select></div>
        <h2>${tema ? esc(tema.judul) : 'Tema bulan ini belum diatur Dinas'}</h2>
        ${!d.terbuka ? '<div class="kotak">Bulan ini sudah ditutup. Isian hanya dapat dilihat.</div>' : ''}
        <div class="deret" style="justify-content:space-between"><b>Capaian saya</b><b id="capaian">${p}%</b></div>${HBG.bilah(p)}
        ${p === 100 ? `<div class="kotak" style="margin-top:10px">Selamat! Jalur belajar bulan ini tuntas.<br><button class="tombol kecil" data-aksi="serti" data-bulan="${d.bulan}" style="margin-top:6px">Lihat sertifikat</button></div>` : ''}
      </div>
      <div class="kartu"><h2>Jalur belajar bulan ini</h2>
        ${baris.map((x, i) => `<div class="tahap" data-tahap="${x.n}"><div class="ikon ${x.ok ? 'selesai' : x.tunggu ? 'tunggu' : ''}" aria-hidden="true">${x.ok ? '✓' : x.n}</div>
          <div class="isi"><b>Minggu ${x.n}: ${esc(x.j)}</b>${tgl(i) ? `<div class="ab">${esc(tgl(i))}</div>` : ''}<div style="margin-top:6px">${x.aksi}</div></div></div>`).join('')}
      </div>
      ${riwayat.length ? `<div class="kartu"><h2>Bulan lain</h2><table><tr><th>Bulan</th><th>Capaian</th><th></th></tr>${riwayat.map((r) => `<tr><td>${esc(r.namaBulan)}<div class="ab">${esc(r.judul)}</div></td><td>${r.capaian}%</td>
        <td>${r.kodeSertifikat ? `<button class="tombol dua kecil" data-aksi="serti" data-bulan="${r.bulan}">Sertifikat</button>` : ''}</td></tr>`).join('')}</table></div>` : ''}`;

    $('#pilihBulan').onchange = (e) => { bulanDipilih = e.target.value; HBG.layar.jalur(a, el); };
    el.querySelectorAll('[data-aksi]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.aksi;
        if (k === 't1') formTahap1(d, el);
        if (k === 't3') formTahap3(d, el);
        if (k === 't4') formTahap4(d, el);
        if (k === 'terima') HBG.denganTombol(b, () => terima(d, el));
        if (k === 'serti') sertifikat(d, b.dataset.bulan);
      };
    });
  }

  async function terima(d, el) {
    const j = await HBG.panggil('terimaTugas', { bulan: d.bulan });
    if (j) { HBG.pesan('Tercatat. Terima kasih.'); HBG.layar.jalur(d.akun, el); }
  }

  // Formulir di dialog dengan draf otomatis; kumpulkan() mengembalikan isian atau pesan galat (string).
  function formulir(d, el, tahap, html, kumpulkan, isiDraf) {
    const kunci = `${d.akun.id}:${d.bulan}:${tahap}`, idKiriman = HBG.idKiriman();
    const l = HBG.buka(html + `<div class="deret" style="margin-top:14px"><button class="tombol" id="kirimTahap">Kirim</button><button class="tombol dua" data-tutup>Tutup</button></div>
      <div class="petunjuk">Isian tersimpan sementara di perangkat ini sampai dikirim.</div>`);
    const draf = HBG.draf.ambil(kunci);
    if (draf) isiDraf(l, draf);
    const simpanDraf = () => { const x = kumpulkan(l, true); if (typeof x === 'object') HBG.draf.simpan(kunci, x); };
    l.addEventListener('input', simpanDraf);
    l.addEventListener('change', simpanDraf);
    l.querySelector('#kirimTahap').onclick = (e) => HBG.denganTombol(e.currentTarget, async () => {
      const isian = kumpulkan(l, false);
      if (typeof isian === 'string') { HBG.pesan(isian, 'galat'); return; }
      const j = await HBG.api('kirimTahap', { bulan: d.bulan, tahap, isian, idKiriman });
      if (!j.ok) { HBG.pesan(j.pesan, 'galat'); return; }
      HBG.draf.hapus(kunci);
      l.remove();
      HBG.pesan(tahap === 1 ? 'Terkirim. Capaian bertambah 25%.' : `Terkirim. Menunggu ${tahap === 3 ? 'ACC' : 'diketahui'} ${penyetuju(d.akun)}.`);
      HBG.layar.jalur(d.akun, el);
    });
    return l;
  }

  const nilai = (l, s) => l.querySelector(s).value.trim();

  function formTahap1(d, el) {
    formulir(d, el, 1, `<h2>Minggu 1: Zoom tingkat kota</h2>
      <label for="kode">Kode sesi</label><input id="kode" type="text" inputmode="numeric" maxlength="4" placeholder="4 angka">
      <div class="petunjuk">Kode ditampilkan di layar Zoom pada akhir sesi.</div>
      <h3>Refleksi 3-2-1</h3>
      <label for="baru0">3 hal baru yang saya dapat</label>
      ${[0, 1, 2].map((i) => `<input type="text" id="baru${i}" maxlength="1000" style="margin-bottom:6px" placeholder="${i === 0 ? 'Contoh: PID membuat murid lebih fokus' : 'Hal baru ke-' + (i + 1)}" aria-label="Hal baru ke-${i + 1}">`).join('')}
      <label for="tanya0">2 pertanyaan saya</label>
      ${[0, 1].map((i) => `<input type="text" id="tanya${i}" maxlength="1000" style="margin-bottom:6px" placeholder="${i === 0 ? 'Contoh: Bagaimana bila listrik padam?' : 'Pertanyaan ke-2'}" aria-label="Pertanyaan ke-${i + 1}">`).join('')}
      <label for="bawa">1 hal yang akan saya bawa ke Gugus/MGMP</label><input type="text" id="bawa" maxlength="1000" placeholder="Contoh: Mencoba PID untuk apersepsi di kelas">`,
    (l, draf) => {
      const x = { kode: nilai(l, '#kode'), baru: [0, 1, 2].map((i) => nilai(l, '#baru' + i)), tanya: [0, 1].map((i) => nilai(l, '#tanya' + i)), bawa: nilai(l, '#bawa') };
      if (draf) return x;
      if (!/^\d{4}$/.test(x.kode)) return 'Isi kode sesi 4 angka dari layar Zoom.';
      if (x.baru.some((v) => !v) || x.tanya.some((v) => !v) || !x.bawa) return 'Lengkapi semua isian refleksi.';
      return x;
    },
    (l, x) => {
      l.querySelector('#kode').value = x.kode || '';
      (x.baru || []).forEach((v, i) => { l.querySelector('#baru' + i).value = v; });
      (x.tanya || []).forEach((v, i) => { l.querySelector('#tanya' + i).value = v; });
      l.querySelector('#bawa').value = x.bawa || '';
    });
  }

  function formTahap3(d, el) {
    const t1 = d.tahap[0].isian || {};
    formulir(d, el, 3, `<h2>Minggu 3: Rencana di sekolah</h2>
      <div class="kotak">${d.tugas ? `<b>Tugas dari ${esc(d.komunitas || 'Gugus/MGMP')}:</b> ${esc(d.tugas)}<br>` : ''}<b>Rencana saya dari minggu 1:</b> ${esc(t1.bawa || '-')}</div>
      ${d.tahap[2].status === 'KEMBALI' ? `<div class="kotak kuning"><b>Catatan:</b> ${esc(d.tahap[2].catatan)}</div>` : ''}
      <label for="apa">Apa yang akan saya coba di kelas</label><textarea id="apa" maxlength="1000" placeholder="Contoh: Apersepsi dengan video pendek 3 menit tentang daur air"></textarea>
      <label for="kelas">Di kelas mana</label><input id="kelas" type="text" maxlength="100" placeholder="Contoh: Kelas 4">
      <label for="kapan">Kapan</label><input id="kapan" type="text" maxlength="100" placeholder="Contoh: Selasa, 22 Desember 2026">`,
    (l, draf) => {
      const x = { apa: nilai(l, '#apa'), kelas: nilai(l, '#kelas'), kapan: nilai(l, '#kapan') };
      if (!draf && (!x.apa || !x.kelas || !x.kapan)) return 'Lengkapi rencana.';
      return x;
    },
    (l, x) => { ['apa', 'kelas', 'kapan'].forEach((k) => { l.querySelector('#' + k).value = x[k] || ''; }); });
  }

  function formTahap4(d, el) {
    const t1 = d.tahap[0].isian || {};
    const isian4 = ['tautan', 'jembatan', 'peristiwa', 'perasaan', 'pembelajaran', 'penerapan'];
    formulir(d, el, 4, `<h2>Minggu 4: Praktik baik dan refleksi</h2>
      ${d.tahap[3].status === 'KEMBALI' ? `<div class="kotak kuning"><b>Catatan:</b> ${esc(d.tahap[3].catatan)}</div>` : ''}
      <label for="tautan">Tautan bukti praktik baik</label><input id="tautan" type="url" maxlength="500" placeholder="https://drive.google.com/...">
      <div class="petunjuk">Simpan foto atau video di Google Drive atau media sosial, lalu tempel tautannya. Di Drive: Bagikan, pilih "Siapa saja yang memiliki link".</div>
      <label class="cek"><input type="checkbox" id="dapatDibuka"> Tautan dapat dibuka siapa saja yang memiliki link</label>
      <div class="kotak"><b>Jembatan dari minggu 1</b><br>Dulu saya menulis: "${esc((t1.baru || [])[0] || '-')}" dan bertanya "${esc((t1.tanya || [])[0] || '-')}"</div>
      <label for="jembatan">Dulu saya berpikir... sekarang saya berpikir...</label><textarea id="jembatan" maxlength="1000" placeholder="Contoh: Dulu saya kira PID hanya hiburan, sekarang saya melihat murid lebih cepat paham."></textarea>
      <h3>Refleksi 4P</h3>
      <label for="peristiwa">Peristiwa: apa yang terjadi?</label><textarea id="peristiwa" maxlength="1000"></textarea>
      <label for="perasaan">Perasaan: apa yang saya rasakan?</label><textarea id="perasaan" maxlength="1000"></textarea>
      <label for="pembelajaran">Pembelajaran: apa yang saya pelajari?</label><textarea id="pembelajaran" maxlength="1000"></textarea>
      <label for="penerapan">Penerapan: apa yang akan saya lakukan berikutnya?</label><textarea id="penerapan" maxlength="1000"></textarea>`,
    (l, draf) => {
      const x = {}; isian4.forEach((k) => { x[k] = nilai(l, '#' + k); });
      x.dapatDibuka = l.querySelector('#dapatDibuka').checked;
      if (draf) return x;
      if (!/^https?:\/\/\S+\.\S+/.test(x.tautan)) return 'Isi tautan yang diawali https://';
      if (!x.dapatDibuka) return 'Centang bahwa tautan dapat dibuka.';
      if (isian4.some((k) => !x[k])) return 'Lengkapi semua isian refleksi.';
      return x;
    },
    (l, x) => { isian4.forEach((k) => { l.querySelector('#' + k).value = x[k] || ''; }); l.querySelector('#dapatDibuka').checked = !!x.dapatDibuka; });
  }

  async function sertifikat(d, bulan) {
    let r = (d.riwayat || []).find((x) => x.bulan === bulan);
    if (!r || !r.kodeSertifikat) { HBG.pesan('Sertifikat belum tersedia.', 'galat'); return; }
    const a = d.akun, alamat = new URL('verifikasi.html?kode=' + r.kodeSertifikat, location.href).href;
    const l = HBG.buka(`<div class="serti">
      <div class="ab">DINAS PENDIDIKAN KOTA PEKALONGAN</div>
      <h4>SERTIFIKAT</h4><div class="ab">Hari Belajar Guru · ${esc(r.namaBulan)}</div>
      <div style="margin-top:12px">diberikan kepada</div>
      <div class="nm">${esc(a.namaLengkap)}</div>
      <div>${esc(a.namaSekolah)}</div>
      <p>telah menuntaskan jalur belajar bertema<br><b>"${esc(r.judul)}"</b><br>(Zoom kota, pertemuan Gugus/MGMP, tindak lanjut di sekolah, dan praktik baik)<br>sebanyak <b>… JP</b> <span class="ab">(ditetapkan Dinas)</span></p>
      <p style="margin-top:18px">Pekalongan, ${esc(r.namaBulan)}<br>Pejabat Dinas<br><br><br>( ……………………… )</p>
      <div class="ab">Kode verifikasi: <b id="kodeSerti">${esc(r.kodeSertifikat)}</b><br>Periksa keaslian: ${esc(alamat)}</div>
    </div><div class="deret tidak-cetak" style="margin-top:12px"><button class="tombol" id="cetak">Cetak atau simpan PDF</button><button class="tombol dua" data-tutup>Tutup</button></div>`);
    l.querySelector('#cetak').onclick = () => window.print();
  }
})();
