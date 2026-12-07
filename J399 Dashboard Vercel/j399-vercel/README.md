# Monitoring Kinerja Toko J399 Informa Kendari — versi Vercel

Dashboard enam KPI (Achievement store, Furniture Protection, Commercial service, Kesejahteraan team, Produktivitas space, Deadstock) untuk tiga level (Toko, Dept, Team), plus halaman **Input Data** (formulir dan impor/ekspor CSV). Tidak memakai Google Apps Script.

- `public/` halaman statis: `index.html`, `app.js`, `input.js`, `runtime.js`, `app.css`, `theme.css`, `d3.min.js`
- `api/` tiga fungsi Vercel: `data.js` (baca), `write.js` (simpan), `session.js` (cek kata sandi), dan `_seed.json` (isi awal)
- `vercel.json`, `package.json` konfigurasi minimal. Tidak ada langkah build dan tidak ada paket npm.
- `dev-server.js` dan `tests/mock-redis.js` hanya untuk mencoba di komputer sendiri.

Data disimpan di **Redis (Upstash)** yang dipasang dari Vercel Marketplace. Isi awalnya (12 bulan toko, 197 baris Dept, 31 sales) dimasukkan otomatis saat halaman pertama kali dibuka.

---

## 1. Deploy (±10 menit)

### Cara A — lewat GitHub (paling mudah, tanpa terminal)

1. Buat repositori baru di GitHub (pilih **Private**).
2. Unggah **seluruh isi folder ini** (folder `public` dan `api` harus ikut): *Add file → Upload files*, seret semua berkas dan folder.
3. Di [vercel.com](https://vercel.com) masuk dengan akun GitHub, lalu **Add New… → Project → Import** repositori tadi.
4. Biarkan **Framework Preset: Other**, **Root Directory: `./`**, kolom Build Command dan Install Command kosong. Klik **Deploy**. Halaman sudah tampil, tetapi masih hanya bisa dilihat.

### Cara B — lewat terminal (Vercel CLI)

```bash
npm i -g vercel
cd folder-ini
vercel login
vercel          # deploy percobaan
vercel --prod   # deploy produksi
```

---

## 2. Pasang Redis (wajib agar data bisa disimpan)

1. Di dashboard Vercel buka proyek → tab **Storage** (atau **Marketplace**) → pilih **Upstash → Redis** → **Create** → hubungkan ke proyek ini untuk semua environment.
2. Vercel menambahkan variabel lingkungan berisi alamat dan token REST Redis. Kode ini mengenali nama `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, `KV_REST_API_URL` / `KV_REST_API_TOKEN`, atau `REDIS_REST_URL` / `REDIS_REST_TOKEN`.
   Cek di **Settings → Environment Variables**. Bila namanya lain, tambahkan sendiri `REDIS_REST_URL` dan `REDIS_REST_TOKEN` dengan nilai dari bagian *REST API* di konsol Upstash.

## 3. Isi kata sandi

Di **Settings → Environment Variables** tambahkan:

| Nama | Wajib? | Fungsi |
|---|---|---|
| `EDIT_PASSWORD` | Ya, bila ingin menyimpan data | Kata sandi editor. Tanpa ini halaman Input Data hanya bisa melihat dan mengunduh. |
| `VIEW_PASSWORD` | Disarankan | Kata sandi untuk **melihat** dashboard. Tanpa ini, siapa pun yang tahu alamatnya bisa melihat semua angka. |
| `J399_PREFIX` | Tidak | Awalan nama kunci Redis (bawaan `j399`). Ganti bila Redis yang sama dipakai aplikasi lain. |

Variabel baru **hanya berlaku untuk deployment berikutnya**: buka tab **Deployments → ⋯ → Redeploy**.

Sesudah itu: buka alamat dashboard → tab **Input Data** → isi kata sandi editor → **Masuk sebagai editor**.

---

## 4. Domain

- Setiap proyek otomatis mendapat alamat gratis berbentuk `nama-proyek.vercel.app`.
- Domain sendiri (misalnya `kinerja-j399.com`) **bukan gratis**: dibeli di registrar (Vercel menjual domain, atau beli di tempat lain), lalu dihubungkan lewat **Settings → Domains → Add**. Menghubungkan domain yang sudah dimiliki tidak ada biaya tambahan di Vercel.
- Paket Pro Vercel punya promo satu domain gratis tahun pertama untuk TLD tertentu; itu hanya untuk tim berbayar.

## 5. Paket gratis (Hobby): yang perlu Anda tahu

- Hobby gratis, tetapi **syarat layanan Vercel membatasi Hobby untuk "personal or non-commercial use"**. Dashboard kinerja toko adalah alat bisnis, jadi pakai Hobby berisiko dianggap melanggar. Untuk pemakaian resmi perusahaan, pertimbangkan paket Pro, atau tanyakan dulu ke Vercel.
- Hobby tidak punya *Password Protection* bawaan (itu fitur berbayar), karena itu kata sandi di sini dibuat di dalam aplikasi.
- Batas pemakaian Hobby (lalu lintas, jumlah pemanggilan fungsi, dst.) jauh di atas kebutuhan dashboard ini. Bila batas terlampaui, tim Hobby bisa dijeda.
- Upstash punya paket gratis dengan batas perintah sendiri; periksa di konsol Upstash. Pemakaian dashboard ini kecil: tiap halaman dibuka = 1 permintaan berisi 4 perintah Redis, dan tiap baris yang disimpan = 1 perintah tulis.

---

## 6. Beda dengan versi di claude.ai

| Hal | Di sini |
|---|---|
| Siapa boleh menyimpan | Siapa pun yang tahu `EDIT_PASSWORD` (satu kata sandi bersama, tanpa akun per orang) |
| Riwayat / undo | Tidak ada. Data yang ditimpa atau dihapus tidak bisa dikembalikan. **Unduh CSV secara berkala** (tombol *Unduh data saat ini* di tiap jenis data) sebagai cadangan. |
| Daftar master Dept dan SMT | **Salinan** tab Dept dan SMT dari Google Sheet "Project Claude" per 7 Desember 2026, tidak lagi terbaca langsung. Untuk memperbarui: ubah `master_dept` / `master_smt` di `api/_seed.json`, lalu deploy ulang. Google Sheet tidak pernah diubah. |
| Data baru dari orang lain | Dimuat saat halaman dibuka dan saat Anda kembali ke tab setelah lebih dari 1 menit. Tidak real-time. |
| Dua orang menyimpan baris yang sama | Yang terakhir menyimpan yang berlaku (per baris). |
| Tahun | Tetap 2026, seperti versi sebelumnya. |

### Mengubah atau mengulang isi awal

`_seed.json` hanya dipakai **sekali**, ketika Redis masih kosong. Mengubahnya tidak mengubah data yang sudah ada di Redis. Untuk mengulang dari awal, hapus kunci `j399:*` di *Data Browser* konsol Upstash (atau ganti `J399_PREFIX`), lalu buka halaman lagi.

---

## 7. Keamanan, singkat

- Tanpa `VIEW_PASSWORD`, data (omzet, target, nama dan NIK sales) terbuka untuk siapa pun yang punya alamat. Isi `VIEW_PASSWORD`, dan jangan bagikan alamat di tempat umum.
- Kata sandi disimpan di peramban (localStorage) agar tidak diminta tiap kali. Di komputer bersama, tekan **Keluar** di halaman Input Data.
- Tidak ada pembatasan jumlah percobaan masuk selain jeda 0,6 detik per percobaan salah. Pakai kata sandi panjang (12 karakter atau lebih).
- Server memeriksa semua yang disimpan: hanya tiga jenis data, nama kolom tetap, nilai berupa angka/teks pendek/ya-tidak, maksimal 200 baris per permintaan.
- Berkas `public/` bersifat umum (kode dan teks catatan, termasuk beberapa angka di bagian *Catatan data dan asumsi*). Angka KPI sendiri hanya dikirim oleh `/api/data` setelah kata sandi benar.

## 8. Mencoba di komputer sendiri

Butuh Node.js 18 atau lebih baru:

```bash
node dev-server.js
```

Buka http://localhost:3000. Kata sandi editor uji: `edit123` (ubah dengan `EDIT_PASSWORD=...`). Redis-nya tiruan di memori, jadi perubahan hilang saat server dimatikan.

## 9. Kalau ada masalah

| Gejala | Penyebab dan jalan keluar |
|---|---|
| Halaman kosong atau 404 | Pastikan folder `public` ikut terunggah dan **Output Directory** = `public` (sudah diatur `vercel.json`). |
| `/api/data` 404 | Folder `api` belum terunggah. |
| Muncul "Penyimpanan (Redis) belum terhubung…" | Langkah 2 belum selesai atau belum redeploy. Cek nama variabel di Settings → Environment Variables. |
| Muncul "EDIT_PASSWORD belum diisi" | Langkah 3, lalu redeploy. |
| "Data tidak bisa dimuat dari server" | Lihat tab **Logs** proyek di Vercel; biasanya token Redis salah atau Redis belum dibuat. |
| Kata sandi benar tetapi tetap ditolak | Redeploy dulu; variabel baru belum berlaku pada deployment lama. |

## Sumber (dokumentasi Vercel)

- Paket Hobby: https://vercel.com/docs/plans/hobby
- Syarat layanan (Hobby untuk pemakaian pribadi atau non-komersial): https://vercel.com/terms
- Menambah domain: https://vercel.com/docs/domains/working-with-domains/add-a-domain
- Domain gratis dengan Pro: https://vercel.com/docs/domains/free-domain-with-pro
- Redis lewat Marketplace: https://vercel.com/docs/redis
