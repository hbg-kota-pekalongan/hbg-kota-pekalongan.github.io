# CLAUDE.md: kode aplikasi HBG Kota Pekalongan (repo PUBLIK)

Catatan kerja, rancangan, dan keputusan ada di repo privat `yosputra/hbg-pekalongan` (baca `CATATAN.md` dan `BUKU-HARIAN.md` di sana dulu).

Aturan repo ini:
- Repo ini PUBLIK. Jangan pernah menaruh data pribadi asli, email pemilik, kunci, sandi, atau token. Data contoh harus rekaan (NPSN 10000001–10000008).
- `GOOGLE_CLIENT_ID`, `SUPER_ADMIN`, `GARAM` hanya di Script Properties. `konfigurasi.js` hanya berisi `CLIENT_ID` dan `SERVER_URL`.
- Teks layar: bahasa Indonesia sederhana, tanpa istilah teknis, tanpa menyebut aplikasi lain atau nama orang; Super Admin ditulis "pengembang aplikasi". Tanpa `alert/confirm/prompt`. Tanpa peringkat.
- Ramah ponsel 360 px. Tanggal tampil "5 Januari 1975". Zona waktu Asia/Jakarta.
- Jangan memasang ke Apps Script, mengaktifkan Pages, atau push tanpa izin tertulis pemilik.
- Uji: `npm test` (server, Node) dan `npm run uji:halaman` (Playwright).
