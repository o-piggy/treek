# Riwayat Versi Treek

## v0.9.1 — 2026-12-21
- **Master Stok**: tabel daftar kini menampilkan kolom **STNK** dan **BPKB** (status dokumen). Judul kolom diatur lewat opsi baru `listLabel` di `resources.ts`; label di form tetap "Status STNK" / "Status BPKB".
- **Lebih sedikit request ke Supabase**:
  - `getCurrentUser()` memakai `getClaims()` (JWT diverifikasi lokal) sebagai ganti `getUser()`, sehingga tidak ada lagi request ke Supabase Auth di setiap navigasi.
  - `/api/file` membuat signed URL berumur 1 jam dan redirect-nya di-cache browser 50 menit, jadi foto yang sama tidak diminta ulang setiap halaman dibuka. Foto KTP tetap 60 detik dan tidak di-cache.

## v0.9.0 — 2026-12-19
- **Popup detail kendaraan** di halaman Stok Kendaraan: klik kartu untuk melihat galeri foto, spesifikasi, harga & asal (modal hanya untuk owner/admin), serta dokumen **STNK** dan **BPKB** lengkap dengan status, masa berlaku / no. BPKB, dan pratinjau file (foto tampil langsung, PDF lewat tombol buka). Tombol **Edit data** menuju halaman edit. Data diambil saat popup dibuka (server action `detailKendaraan`).

## v0.8.0 — 2026-12-19
- **Konfirmasi sebelum pindah halaman**: form tambah/edit yang sudah diisi tapi belum disimpan meminta konfirmasi saat menu, breadcrumb, atau tombol Batal diklik; refresh/tutup tab memunculkan peringatan browser. Dipasang lewat `JagaPerubahan` di layout dan atribut `data-jaga` pada form.
- **Dashboard role staf** hanya menampilkan status kendaraan (tersedia, booking, maintenance, stok lama, komposisi, STNK). Omzet, grafik penjualan, nilai stok, dan tagihan servis disembunyikan, dan datanya tidak diambil.
- **Maintenance**: owner tetap bisa mengedit tagihan yang sudah disetujui (dengan catatan di halaman edit, tercatat di Audit Log); hapus tetap diblokir. Role lain hanya melihat ikon 🔒. Fitur "Ganti bukti" dari v0.7.0 dihapus karena sudah tercakup Edit (migrasi `maintenance_owner_bebas_edit_disetujui`).
- **Staf & sales nonaktif tidak ditampilkan** di menu Staf dan Sales (aktifkan lagi lewat menu Pengguna). Status aktif sales kini otomatis mengikuti status staf (trigger `sinkron_aktif_sales`, migrasi `sales_aktif_ikut_karyawan`).

## v0.7.0 — 2026-12-19
- **Data diri staf**: di halaman edit staf, owner bisa mengubah **NIK** (16 digit), **alamat**, dan menambah **foto KTP** (opsional). Foto dikecilkan di browser; file lama dihapus saat diganti. Foto KTP hanya bisa dibuka owner (`/api/file` menolak path `ktp/` untuk role lain). Database: kolom `karyawan.foto_ktp` (migrasi `karyawan_add_foto_ktp`).
- **Role `karyawan` diganti `staf`** (enum `role_enum` di-rename, migrasi `role_enum_rename_karyawan_ke_staf`). Kolom Jabatan dihapus dari daftar Pengguna; jabatan tetap otomatis mengikuti role.
- **Modal kendaraan hanya untuk owner/admin**, dikunci sampai database: hak baca/ubah kolom `inventory.modal` dicabut dari akun login, owner/admin membaca dan mengubahnya lewat RPC `modal_kendaraan` dan `set_modal_kendaraan`. Semua role tetap bisa mengisi modal saat menambah stok. Kolom baru di `inventory` perlu di-GRANT select/update ke `authenticated` secara manual (migrasi `inventory_modal_hanya_owner_admin`).
- **Ganti bukti bayar Maintenance**: owner bisa mengganti file bukti bayar pada tagihan yang sudah disetujui (salah upload) lewat tombol **Ganti bukti**. Hanya kolom bukti bayar yang boleh berubah, tercatat di Audit Log, file lama dihapus (migrasi `maintenance_owner_ganti_bukti_bayar`).
- Tampilan: badge role di halaman Pengguna kontras di mode gelap.

## v0.6.1 — 2026-12-18
- **Menu Pengguna** dipecah jadi halaman sendiri: daftar read-only, tombol **+ Tambah Staf** membuka `/pengguna/new`, dan tombol Edit membuka `/pengguna/[id]` (ubah nama & role, aktifkan/nonaktifkan akun). Peringatan muncul bila `SUPABASE_SERVICE_ROLE_KEY` belum diisi.
- Istilah "karyawan" di tampilan diganti **"Staf"** (judul, tombol, label, catatan). Nama tabel, kolom, role, dan URL `/karyawan` tidak berubah.
- Perbaikan: halaman tidak lagi reload terus-menerus (loop antara proxy dan layout). Cache `use cache: private` untuk data user menu dihapus; sidebar menampilkan "Login ulang" bila sesi tidak terbaca.

## v0.6.0 — 2026-12-18
- **Halaman baru Stok Kendaraan** (`/stok`): tampilan kartu dengan foto utama, status, umur stok, spesifikasi singkat, plat, dan harga. Ada tab status dan pencarian (merek/model/plat). Tabel lama pindah ke menu Master sebagai **Master Stok**.
- **Foto kendaraan**: tambah stok punya langkah Foto (maks 10 foto, foto pertama jadi utama). Foto dikecilkan di browser sebelum diupload (WebP, sisi terpanjang 1600 px). Di halaman edit stok ada kartu **Foto kendaraan** untuk menambah foto, menjadikan foto utama, dan menghapus foto.
- **Form model wizard**: stepper per langkah dengan tampilan minimalis untuk stok, maintenance, transaksi, karyawan, penjualan baru, dan tambah pengguna. Responsif di desktop dan HP.
- Layout: menu samping bisa dilipat per grup (tersimpan di browser, terbuka otomatis di halaman aktif); di HP menu jadi panel geser dengan tombol hamburger; halaman tidak bisa lagi ditarik/memantul ke atas atau bawah di desktop; breadcrumb di halaman form.
- Isian teks selalu huruf kapital, dan **TNKB disimpan tanpa spasi**.
- Tambah stok: Status otomatis "tersedia", Harga Jual disembunyikan, dan Tanggal Masuk otomatis hari ini (WIB). Ketiganya tetap bisa diubah di halaman edit.
- Menu Tukar Tambah disembunyikan, karena tukar tambah diisi dari Penjualan Baru.
- Perbaikan: halaman Edit Stok tidak crash lagi; error prerender (`Date.now()`, `usePathname()`, uncached data) dibereskan. Isi setiap halaman dibungkus `<Suspense>` supaya pindah halaman langsung tampil, dan data user untuk menu di-cache per sesi (`use cache: private`).

## v0.5.0 — 2026-12-18
- **Isian form tidak hilang lagi** saat simpan gagal (stok, penjualan baru, tambah karyawan). Password dan file upload tetap harus diisi ulang.
- **Validasi inline**: field wajib yang kosong ditandai merah dengan pesan di bawahnya, fokus pindah ke field bermasalah, dan error dari server menunjuk field yang ditolak. Logikanya ada di hook bersama `useFieldErrors`.
- Tombol simpan punya spinner; input punya transisi hover/fokus.
- Form di desktop memakai 3–4 kolom dan halaman lebih lebar, supaya form stok kendaraan tidak perlu di-scroll.
- Stok Kendaraan: **File BPKB** (muncul jika status BPKB "ada") dan **Status STNK** + **File STNK** (muncul jika status STNK "ada"). Semuanya opsional. Field bersyarat memakai `showWhen` di `resources.ts`.
- Database: kolom `inventory.file_bpkb`, `inventory.status_stnk` (enum `status_stnk`: ada/proses/tidak_ada), dan `inventory.file_stnk` (migrasi `inventory_add_file_bpkb` dan `inventory_add_status_stnk_file`; keduanya hanya menambah kolom boleh-kosong).

## v0.4.0 — 2026-12-17
- **Piutang per transaksi**: tagihan = harga jual − nilai tukar tambah, lalu sisa = tagihan − total pembayaran. Halaman baru **Piutang** (menu Laporan, owner & admin) menampilkan transaksi yang belum lunas, urut dari yang paling lama.
- Halaman **Rincian penjualan**: sisa tagihan, progres pembayaran, tukar tambah, dan riwayat pembayaran. Tombol "+ Catat Pembayaran" langsung terisi transaksi dan sisa tagihannya.
- Daftar Transaksi menampilkan Terbayar, Sisa, dan Status bayar, serta tautan Rincian. Dashboard punya kartu **Piutang berjalan**.
- Status **lunas otomatis** saat pembayaran menutup tagihan, dan kembali ke booking jika pembayaran dihapus. Status lunas tidak bisa diisi manual selama masih ada sisa. Pembayaran yang melebihi sisa ditolak, dan transaksi batal tidak menerima pembayaran.
- Transaksi dibatalkan atau dihapus → mobil kembali tersedia. Penjualan yang dicatat lunas otomatis dibuatkan pembayaran pelunasan.
- Database: trigger pembayaran, tukar tambah, dan transaksi, view `ringkasan_transaksi`, dan `buat_penjualan` yang diperbarui (migrasi `piutang`, ada SQL rollback-nya).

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
