# Riwayat Versi Treek

## v0.3.0 — 2026-12-14
- Laporan baru **Laba per Unit** (menu Laporan, khusus owner & admin): laba setiap mobil terjual = harga jual − (modal + biaya rekondisi) − komisi, lengkap dengan margin, umur stok, total, dan pilihan bulan.
- Biaya rekondisi menghitung maintenance yang sudah disetujui dan yang masih menunggu (ditandai "belum dibayar"); maintenance yang ditolak tidak dihitung.
- Daftar Stok Kendaraan menampilkan kolom Rekondisi dan HPP untuk owner & admin.
- Kartu laba kotor di dashboard kini sudah termasuk biaya rekondisi dan terhubung ke rincian per unit.
- Database: fungsi baru `hpp_kendaraan` dan `laba_per_unit` (migrasi `laba_per_unit`, ada SQL rollback-nya).

## v0.2.1 — 2026-12-12
- Tombol tema sekarang satu ikon (matahari / bulan / monitor sesuai tema aktif). Pilihan Terang, Gelap, dan Sistem muncul saat kursor diarahkan ke tombol, juga lewat keyboard (Tab) atau ketukan di HP.

## v0.2.0 — 2026-12-12
- Dashboard baru: omzet bulan ini dengan perbandingan bulan lalu, laba kotor (owner/admin), kartu stok, booking, tagihan servis menunggu owner, dan stok lebih dari 90 hari.
- Grafik penjualan 6 bulan terakhir (dengan tooltip dan tampilan tabel), komposisi stok, daftar stok paling lama, dan pengingat pajak STNK.
- Pilihan tema Terang / Gelap / Ikuti sistem di header dan halaman login; pilihan tersimpan di browser.
- "Bulan ini" di dashboard dihitung dengan waktu Jakarta.

## v0.1.0 — 2026-12-12
- Dev server bisa diakses dari PC lain di jaringan lokal (`allowedDevOrigins` untuk 192.168.x.x dan 10.x.x.x).
- Mulai mencatat riwayat versi di file ini dan sebagai tag di GitHub. Versi sebelumnya: prototype CRUD, Penjualan Baru dengan tukar tambah, Karyawan & Akun, role karyawan.
