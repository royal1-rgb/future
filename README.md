# SakuKu — Catatan Keuangan Pribadi

Aplikasi web pencatat keuangan (Node.js + Express, Neon Postgres, deploy di Vercel).
Fitur: akun pengguna, dashboard (saldo, pemasukan, pengeluaran, rasio tabungan, grafik Cash Flow harian/bulanan/tahunan), CRUD transaksi, target tabungan, export CSV, pengaturan profil.

## Struktur
```
api/index.js      entry serverless Vercel
src/app.js        API Express (auth, transaksi, target, ringkasan)
src/db.js         koneksi Neon (HTTP driver)
db/schema.sql     skema database
public/           frontend (HTML + Tailwind CDN + vanilla JS)
server.js         server lokal
```

## Menjalankan lokal
```bash
npm install
cp .env.example .env      # isi DATABASE_URL dan JWT_SECRET
npm run migrate           # membuat tabel di Neon
npm run dev               # http://localhost:3000
```

## Deploy
1. **Neon**: buat project di neon.tech, salin connection string (pooled). Jalankan `npm run migrate` sekali,
   atau tempel isi `db/schema.sql` di Neon SQL Editor.
2. **GitHub**: `git init && git add . && git commit -m "SakuKu" ` lalu push ke repository baru.
3. **Vercel**: Import repository → Framework Preset: *Other* → tambahkan Environment Variables:
   - `DATABASE_URL` = connection string Neon (atau pakai integrasi Neon di Vercel, variabel terisi otomatis)
   - `JWT_SECRET` = string acak panjang (`openssl rand -hex 32`)
   
   Lalu Deploy. Semua `/api/*` diarahkan ke `api/index.js` lewat `vercel.json`; folder `public/` dilayani sebagai situs statis.

## Catatan
- Kata sandi di-hash (bcrypt); sesi memakai cookie httpOnly (JWT 30 hari).
- Tanggal "hari ini" mengikuti zona waktu Asia/Jakarta.
- Tailwind dimuat via CDN agar sama persis dengan desain; untuk produksi skala besar, pertimbangkan build Tailwind sendiri.
