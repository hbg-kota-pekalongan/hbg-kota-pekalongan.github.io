# Panduan pemasangan aplikasi HBG

Panduan ini untuk pengelola. Ikuti langkahnya berurutan dan kerjakan satu langkah dalam satu waktu.
Seluruh pemasangan memakai **satu akun Google pengelola** (untuk uji coba: akun pengembang; setelah disetujui: akun Dinas).
Waktu yang dibutuhkan sekitar 30–45 menit.

Hasil akhirnya ada tiga:
- **Halaman aplikasi** di GitHub Pages, misalnya `https://hbg-kota-pekalongan.github.io/`
- **Server** (Apps Script) yang menyimpan data ke Google Sheet
- **Kunci masuk Google** (Client ID), supaya guru bisa menekan "Masuk dengan Google"

---

## A. Halaman aplikasi (GitHub Pages)

1. Buka repo `hbg-kota-pekalongan.github.io` di organisasi GitHub `hbg-kota-pekalongan`.
2. Klik **Settings**, lalu **Pages** di menu kiri.
3. Pada **Source**, pilih **Deploy from a branch**.
4. Pada **Branch**, pilih **main** dan folder **/ (root)**, lalu klik **Save**.
5. Tunggu 1–2 menit. Alamat halaman akan tampil di bagian atas, misalnya `https://hbg-kota-pekalongan.github.io/`.
   Catat alamat ini.

## B. Google Sheet dan server

1. Masuk ke Google dengan akun pengelola, lalu buka https://sheets.google.com
2. Buat spreadsheet kosong baru. Beri nama **Server HBG**. Jangan bagikan Sheet ini kepada siapa pun.
3. Di menu Sheet, klik **Ekstensi** (Extensions), lalu **Apps Script**. Tab baru terbuka.
4. Di kiri ada berkas `Kode.gs` atau `Code.gs`. Hapus seluruh isinya, lalu tempel isi berkas **`server/Code.gs`** dari repo. Ubah nama berkas menjadi `Code`.
5. Klik tanda **+** di samping "Berkas" (Files), pilih **Skrip** (Script), beri nama `Inti`, lalu tempel isi berkas **`server/Inti.gs`**.
6. Klik ikon roda gigi **Setelan proyek** (Project Settings) di kiri.
   Centang **Tampilkan file manifes "appsscript.json" di editor**.
7. Kembali ke editor (ikon `< >`). Buka `appsscript.json`, hapus isinya, lalu tempel isi berkas **`server/appsscript.json`**.
8. Klik ikon simpan (atau Ctrl+S).

## C. Kunci masuk Google (Client ID)

1. Buka https://console.cloud.google.com dengan akun pengelola yang sama.
2. Di bagian atas, klik pemilih proyek, lalu **Proyek baru** (New project). Beri nama `HBG Kota Pekalongan`, lalu **Buat**. Pastikan proyek ini yang terpilih.
3. Buka menu **Google Auth Platform** (di beberapa tampilan bernama **APIs & Services → OAuth consent screen**).
   - **Branding**: nama aplikasi `Hari Belajar Guru Kota Pekalongan`, email dukungan = email pengelola. Simpan.
   - **Audience**: pilih **External**, lalu tekan **Publish app** agar statusnya **In production**.
     (Aplikasi hanya meminta nama dan email, jadi tidak perlu pemeriksaan Google.)
4. Buka **Clients** (atau **Credentials → Create credentials → OAuth client ID**).
   - Jenis: **Web application**. Nama: `Halaman HBG`.
   - **Authorized JavaScript origins**: klik **Add URI**, isi `https://hbg-kota-pekalongan.github.io` (tanpa garis miring di belakangnya).
   - Klik **Create**.
5. Salin **Client ID** yang tampil (berakhiran `.apps.googleusercontent.com`). Ini bukan rahasia, tetapi simpan baik-baik.

## D. Setelan server

1. Kembali ke tab Apps Script. Klik **Setelan proyek** (roda gigi).
2. Gulir ke **Properti skrip** (Script properties), klik **Tambahkan properti skrip**:
   - `GOOGLE_CLIENT_ID` = Client ID dari langkah C.5
   - `SUPER_ADMIN` = email Google pengembang aplikasi (pemegang wewenang tertinggi)
3. Klik **Simpan properti skrip**.

## E. Menyiapkan tab data

1. Kembali ke editor. Buka berkas `Code`.
2. Di bilah atas, pilih fungsi **siapkan**, lalu klik **Jalankan** (Run).
3. Google meminta izin. Klik **Tinjau izin**, pilih akun pengelola.
   Bila muncul "Google belum memverifikasi aplikasi ini", klik **Lanjutan** (Advanced), lalu **Buka … (tidak aman)**. Ini wajar karena skrip ini buatan sendiri.
   Klik **Izinkan**.
4. Buka kembali Sheet "Server HBG". Sekarang ada tab PENGATURAN, SEKOLAH, KOMUNITAS, AKUN, dan seterusnya, berisi **data contoh rekaan** untuk uji coba.

## F. Menerbitkan server

1. Di Apps Script, klik **Terapkan** (Deploy) di kanan atas, lalu **Deployment baru** (New deployment).
2. Klik roda gigi di samping "Pilih jenis", pilih **Aplikasi web** (Web app).
3. Isi:
   - Deskripsi: `HBG versi 1`
   - **Jalankan sebagai**: **Saya** (Me)
   - **Yang memiliki akses**: **Siapa saja** (Anyone)
4. Klik **Terapkan**. Salin **URL aplikasi web** (berakhiran `/exec`).

## G. Menghubungkan halaman dengan server

Berkas `konfigurasi.js` di repo diisi dua nilai:

```js
window.HBG_KONFIG = {
  CLIENT_ID: '<Client ID dari langkah C.5>',
  SERVER_URL: '<URL /exec dari langkah F.4>'
};
```

Berikan kedua nilai itu kepada pengembang untuk diisikan, atau ubah sendiri di GitHub (buka berkas, klik ikon pensil, ubah, lalu **Commit changes**).
Keduanya boleh dilihat umum. Yang **tidak** boleh ditaruh di repo: email pengelola, isi Sheet, atau kata sandi apa pun.

## H. Mencoba

1. Buka alamat halaman dari langkah A.5 di ponsel.
2. Tekan **Masuk dengan Google** dengan akun pengembang (yang diisi di `SUPER_ADMIN`). Tampil halaman Admin.
3. Di **Tema bulan**, periksa tema contoh dan kode sesinya (4827), atau buat tema bulan ini.
4. Dengan akun Google lain, coba daftar sebagai Kepala Sekolah NPSN `10000001`, lalu sebagai guru di sekolah yang sama.
5. Periksa keaslian sertifikat di `.../verifikasi.html`.

## I. Memperbarui server setelah kode berubah

1. Tempel ulang `Code.gs` dan `Inti.gs` yang baru.
2. **Terapkan → Kelola deployment** (Manage deployments) → ikon pensil → **Versi: Versi baru** → **Terapkan**.
   URL `/exec` tetap sama, jadi `konfigurasi.js` tidak perlu diubah.

## J. Uji beban (sebelum dipakai seluruh kota)

Dari komputer yang punya Node.js, di folder repo:

```
node uji/beban.js <URL /exec> 100
```

Hasil yang baik: `GALAT : 0`. Bila banyak `SIBUK`, kabari pengembang.

## K. Pindah ke akun Dinas

1. Dengan akun pengelola lama: **File → Buat salinan** Sheet "Server HBG", lalu bagikan salinannya ke akun Dinas, atau unduh lalu unggah di akun Dinas.
2. Di akun Dinas, ulangi langkah **B.3 sampai F** pada Sheet salinan itu (kode, setelan, izin, terbitkan).
   Jangan jalankan ulang tab yang sudah berisi data; `siapkan` aman dijalankan karena tidak menimpa data yang ada.
3. Ulangi langkah **C** di akun Dinas untuk Client ID baru (atau tambahkan origin bila halaman pindah alamat).
4. Ganti isi `konfigurasi.js` dengan Client ID dan URL baru.
5. ID akun, capaian, dan kode sertifikat tetap sama karena tersimpan di Sheet. Semua pengguna cukup masuk ulang sekali.
