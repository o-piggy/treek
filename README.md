# Treek – Dealership Management System

Aplikasi web untuk mengelola showroom mobil bekas: stok kendaraan, penjualan, pembayaran, servis, dan laporan laba.

▶️ **[Tonton video demo](https://drive.google.com/file/d/14A8ekPgbGVQyd4pG7dQ1uZvPkTzQOsfJ/view?usp=drive_link)**

## Menjalankan Project di Local

Semuanya berjalan di komputer sendiri, termasuk database berisi data contoh. Tidak perlu akun Supabase atau Docker.

**Yang dibutuhkan:** [Node.js](https://nodejs.org) 22 atau lebih baru, dan [Git](https://git-scm.com).

### 1. Clone dan install

```bash
git clone https://github.com/o-piggy/treek.git
cd treek
npm install
```

### 2. Siapkan database lokal

```bash
cd lokal
npm install
npm run siapkan
```

Perintah terakhir menjalankan semua file SQL di `lokal/migrations/`, mengisi data contoh, lalu menampilkan **email dan password untuk login**. Akun yang sama tersimpan di `lokal/akun-uji.json`.

### 3. Jalankan database

Masih di folder `lokal`:

```bash
npm start
```

Tunggu sampai muncul `Backend lokal siap`, lalu biarkan terminal ini tetap terbuka.

### 4. Buat file `.env.local`

Buka terminal baru di folder utama `treek`, lalu salin pengaturan lokal:

```bash
# Windows (PowerShell)
Copy-Item lokal/env.contoh .env.local

# macOS / Linux
cp lokal/env.contoh .env.local
```

> Kalau sudah punya `.env.local` untuk Supabase, simpan dulu salinannya karena perintah ini menimpanya.

### 5. Jalankan aplikasi

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) dan login dengan akun dari langkah 2. Mulai dari akun **owner** untuk melihat semua menu.

### Menjalankan lagi lain waktu

Cukup ulangi langkah 3 dan langkah 5.

### Kalau ada kendala

| Masalah | Solusi |
| --- | --- |
| Tidak bisa login | Pastikan terminal database (langkah 3) masih berjalan dan `.env.local` sudah dibuat, lalu jalankan ulang `npm run dev` |
| Lupa password akun contoh | Lihat `lokal/akun-uji.json` |
| Ingin kembali ke data awal | Hentikan database, hapus folder `lokal/data`, lalu ulangi langkah 2 mulai dari `npm run siapkan` |
| Port 3000 sudah dipakai | Jalankan `npm run dev -- -p 3001`, lalu buka `http://localhost:3001` |
