import type { Role } from "@/lib/auth";

// ---------- Tipe ----------
export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "money"
  | "date"
  | "datetime"
  | "select"
  | "ref"
  | "boolean"
  | "file"
  | "images" // beberapa foto; bukan kolom tabel, disimpan ke foto_kendaraan
  | "json";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[]; // untuk select (nilai enum)
  ref?: string; // nama tabel tujuan untuk type "ref"
  list?: boolean; // tampil di tabel daftar
  listLabel?: string; // judul kolom di tabel daftar (default: label)
  ownerOnly?: boolean; // hanya owner yang bisa mengisi
  rahasia?: boolean; // hanya owner/admin yang bisa melihat (daftar & form edit). Role lain masih bisa mengisi saat tambah data baru
  readOnly?: boolean; // hanya ditampilkan, tidak ada di form
  help?: string;
  showWhen?: { field: string; equals: string }; // tampil di form hanya jika field lain bernilai tertentu
  createValue?: string | (() => string); // nilai otomatis saat tambah data baru; field disembunyikan dari form tambah (form edit tetap tampil)
  hideOnCreate?: boolean; // disembunyikan dari form tambah dan dibiarkan kosong; baru bisa diisi lewat form edit
  createOnly?: boolean; // hanya ada di form tambah (mis. foto awal; di halaman edit dikelola terpisah)
};

/** Satu langkah di form bertahap (stepper). `fields` = nama field; field yang tidak tampil dilewati. */
export type Step = { title: string; desc?: string; fields: string[] };

export type Resource = {
  slug: string; // = nama tabel
  title: string;
  group: "Stok" | "Penjualan" | "Biaya" | "Master" | "Pengawasan";
  fields: Field[];
  steps?: Step[]; // tanpa steps = form satu halaman
  orderBy?: string;
  roles?: Role[]; // kosong = semua staf
  readOnly?: boolean; // tidak bisa tambah/edit/hapus
  noCreate?: boolean; // tidak bisa tambah dari menu ini (dibuat dari tempat lain)
  noDelete?: boolean; // tidak bisa dihapus dari menu ini
  sembunyikanNonaktif?: boolean; // daftar hanya menampilkan baris aktif = true
  hideFromMenu?: boolean; // disembunyikan dari sidebar (halaman tetap ada, diakses dari tempat lain)
  menuLabel?: string; // nama di sidebar, judul halaman daftar & breadcrumb (default: title)
  lockReason?: (row: Row) => string | null;
  ownerBebasKunci?: boolean; // baris terkunci (lockReason) tetap bisa diedit owner, tapi tidak bisa dihapus
  note?: string;
};

export type Row = Record<string, unknown> & { id: number | string };

/** Tanggal hari ini (YYYY-MM-DD) menurut waktu Jakarta, bukan UTC. */
const hariIniJakarta = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

// ---------- Enum (sama dengan database) ----------
// Catatan: fitur leasing disembunyikan dari aplikasi (tabel `leasing`, kolom
// `transaksi.leasing_id`, dan nilai enum 'pencairan_leasing' tetap ada di database).
const transmisi = ["manual", "matic"];
const sumberKendaraan = ["beli", "trade_in", "titipan"];
const statusKendaraan = ["tersedia", "booking", "terjual", "maintenance"];
const statusBpkb = ["ada", "di_leasing", "proses"];
const statusStnk = ["ada", "proses", "tidak_ada"];
const metodeBayar = ["transfer"]; // hanya transfer; enum database tetap cash|transfer|kredit
const statusTransaksi = ["booking", "lunas", "batal"];
const jenisPembayaran = ["dp", "cicilan", "pelunasan"];
const statusApproval = ["menunggu", "disetujui", "ditolak"];
const jabatan = ["owner", "admin", "sales", "mekanik", "lainnya"];
const kategoriPengeluaran = ["gaji", "sewa", "listrik_air", "iklan", "operasional", "lainnya"];

// ---------- Label untuk dropdown relasi ----------
export const refLabels: Record<string, { select: string; format: (r: Row) => string }> = {
  inventory: {
    select: "id, merek, model, tnkb",
    format: (r) => `${r.merek} ${r.model} (${r.tnkb})`,
  },
  customer: { select: "id, nama", format: (r) => String(r.nama) },
  sales: { select: "id, nama", format: (r) => String(r.nama) },
  mekanik: { select: "id, nama", format: (r) => String(r.nama) },
  karyawan: { select: "id, nama, jabatan", format: (r) => `${r.nama} (${r.jabatan})` },
  transaksi: { select: "id, tanggal", format: (r) => `#${r.id} · ${r.tanggal}` },
};

// ---------- Resource ----------
export const resources: Resource[] = [
  {
    slug: "inventory",
    title: "Stok Kendaraan",
    // Tabel lengkap ada di Master; tampilan grid untuk sehari-hari ada di /stok (menu Stok).
    group: "Master",
    menuLabel: "Master Stok",
    steps: [
      { title: "Identitas", desc: "Data dasar kendaraan", fields: ["tnkb", "merek", "model", "tahun", "warna"] },
      { title: "Spesifikasi", desc: "Kondisi dan nomor mesin", fields: ["kilometer", "transmisi", "no_rangka", "no_mesin"] },
      { title: "Harga", desc: "Asal kendaraan, status, dan harga", fields: ["sumber", "status", "modal", "harga_jual", "tanggal_masuk"] },
      {
        title: "Dokumen",
        desc: "BPKB dan STNK",
        fields: ["no_bpkb", "status_bpkb", "file_bpkb", "status_stnk", "file_stnk", "masa_berlaku_stnk"],
      },
      { title: "Foto", desc: "Foto pertama jadi foto utama di halaman Stok Kendaraan", fields: ["foto"] },
    ],
    fields: [
      { name: "tnkb", label: "Plat (TNKB)", type: "text", required: true, list: true },
      { name: "merek", label: "Merek", type: "text", required: true, list: true },
      { name: "model", label: "Model", type: "text", required: true, list: true },
      { name: "tahun", label: "Tahun", type: "number", required: true, list: true },
      { name: "warna", label: "Warna", type: "text", required: true },
      { name: "kilometer", label: "Kilometer", type: "number", required: true },
      { name: "transmisi", label: "Transmisi", type: "select", options: transmisi, required: true },
      { name: "no_rangka", label: "No. Rangka", type: "text", required: true },
      { name: "no_mesin", label: "No. Mesin", type: "text", required: true },
      { name: "sumber", label: "Sumber", type: "select", options: sumberKendaraan, required: true, list: true },
      { name: "status", label: "Status", type: "select", options: statusKendaraan, required: true, list: true, createValue: "tersedia" },
      { name: "modal", label: "Modal", type: "money", required: true, list: true, rahasia: true },
      { name: "harga_jual", label: "Harga Jual", type: "money", list: true, hideOnCreate: true },
      { name: "no_bpkb", label: "No. BPKB", type: "text" },
      // Urutan kolom daftar: STNK lalu BPKB. Urutan di form diatur oleh `steps`.
      { name: "status_stnk", label: "Status STNK", listLabel: "STNK", type: "select", options: statusStnk, list: true },
      { name: "status_bpkb", label: "Status BPKB", listLabel: "BPKB", type: "select", options: statusBpkb, required: true, list: true },
      {
        name: "file_bpkb",
        label: "File BPKB",
        type: "file",
        showWhen: { field: "status_bpkb", equals: "ada" },
        help: "Foto/PDF BPKB (maks 5 MB). Hanya muncul jika status BPKB 'ada'.",
      },
      {
        name: "file_stnk",
        label: "File STNK",
        type: "file",
        showWhen: { field: "status_stnk", equals: "ada" },
        help: "Foto/PDF STNK (maks 5 MB). Hanya muncul jika status STNK 'ada'.",
      },
      { name: "masa_berlaku_stnk", label: "Masa Berlaku STNK", type: "date" },
      { name: "tanggal_masuk", label: "Tanggal Masuk", type: "date", list: true, createValue: hariIniJakarta },
      {
        name: "foto",
        label: "Foto Kendaraan",
        type: "images",
        createOnly: true,
        help: "Opsional, maks 10 foto. Foto otomatis dikecilkan sebelum diupload.",
      },
    ],
  },
  {
    slug: "maintenance",
    title: "Maintenance",
    group: "Biaya",
    steps: [
      { title: "Tagihan", desc: "Kendaraan, mekanik, dan jumlah", fields: ["tanggal", "inventory_id", "mekanik_id", "nota", "jumlah"] },
      { title: "Lampiran", desc: "Keterangan dan nota dari bengkel", fields: ["notes", "file_nota"] },
      {
        title: "Persetujuan",
        desc: "Diisi owner saat membayar",
        fields: ["status", "metode_bayar", "bukti_bayar", "catatan_owner"],
      },
    ],
    note: "Tagihan baru selalu berstatus 'menunggu'. Owner menyetujui setelah membayar dan wajib melampirkan bukti bayar. Tagihan yang sudah disetujui terkunci.",
    fields: [
      { name: "tanggal", label: "Tanggal", type: "date", list: true },
      { name: "inventory_id", label: "Kendaraan", type: "ref", ref: "inventory", required: true, list: true },
      { name: "mekanik_id", label: "Mekanik", type: "ref", ref: "mekanik", required: true, list: true },
      { name: "nota", label: "No. Nota", type: "text" },
      { name: "jumlah", label: "Jumlah", type: "money", required: true, list: true },
      { name: "notes", label: "Keterangan", type: "textarea" },
      { name: "file_nota", label: "File Nota", type: "file", required: true, list: true, help: "Foto/PDF nota dari bengkel (maks 5 MB)" },
      { name: "status", label: "Status", type: "select", options: statusApproval, ownerOnly: true, required: true, list: true },
      { name: "metode_bayar", label: "Metode Bayar", type: "select", options: metodeBayar, ownerOnly: true },
      { name: "bukti_bayar", label: "Bukti Bayar", type: "file", ownerOnly: true, list: true, help: "Wajib saat menyetujui" },
      { name: "catatan_owner", label: "Catatan Owner", type: "textarea", ownerOnly: true },
      { name: "disetujui_pada", label: "Disetujui Pada", type: "datetime", readOnly: true, list: true },
    ],
    lockReason: (r) => (r.status === "disetujui" ? "Sudah dibayar owner — terkunci" : null),
    ownerBebasKunci: true,
  },
  {
    slug: "transaksi",
    title: "Transaksi",
    group: "Penjualan",
    steps: [
      { title: "Penjualan", desc: "Kendaraan, customer, dan sales", fields: ["tanggal", "inventory_id", "customer_id", "sales_id"] },
      { title: "Harga", desc: "Harga, komisi, dan status", fields: ["harga_jual", "komisi", "metode", "status", "bukti_transaksi"] },
    ],
    fields: [
      { name: "tanggal", label: "Tanggal", type: "date", list: true },
      { name: "inventory_id", label: "Kendaraan", type: "ref", ref: "inventory", required: true, list: true },
      { name: "customer_id", label: "Customer", type: "ref", ref: "customer", required: true, list: true },
      { name: "sales_id", label: "Sales", type: "ref", ref: "sales", required: true, list: true },
      { name: "harga_jual", label: "Harga Jual", type: "money", required: true, list: true },
      { name: "komisi", label: "Komisi", type: "money" },
      { name: "metode", label: "Metode", type: "select", options: metodeBayar, required: true, list: true },
      { name: "status", label: "Status", type: "select", options: statusTransaksi, required: true, list: true },
      { name: "bukti_transaksi", label: "Bukti Transaksi", type: "file" },
    ],
  },
  {
    slug: "tukar_tambah",
    title: "Tukar Tambah",
    group: "Penjualan",
    hideFromMenu: true, // tukar tambah dicatat lewat "+ Penjualan Baru"
    note: "Masukkan dulu mobil customer ke Stok Kendaraan (sumber = trade_in), lalu hubungkan di sini.",
    fields: [
      { name: "transaksi_id", label: "Transaksi", type: "ref", ref: "transaksi", required: true, list: true },
      { name: "inventory_id", label: "Mobil Tukar Tambah", type: "ref", ref: "inventory", required: true, list: true },
      { name: "appraisal", label: "Nilai Appraisal", type: "money", required: true, list: true },
      { name: "notes", label: "Catatan", type: "textarea" },
    ],
  },
  {
    slug: "pembayaran",
    title: "Pembayaran",
    group: "Penjualan",
    fields: [
      { name: "tanggal", label: "Tanggal", type: "date", list: true },
      { name: "transaksi_id", label: "Transaksi", type: "ref", ref: "transaksi", required: true, list: true },
      { name: "jenis", label: "Jenis", type: "select", options: jenisPembayaran, required: true, list: true },
      { name: "jumlah", label: "Jumlah", type: "money", required: true, list: true },
      { name: "metode", label: "Metode", type: "select", options: metodeBayar, required: true, list: true },
      { name: "bukti", label: "Bukti", type: "file", list: true },
      { name: "notes", label: "Catatan", type: "textarea" },
    ],
  },
  {
    slug: "pengeluaran",
    title: "Pengeluaran",
    group: "Biaya",
    roles: ["owner", "admin"],
    fields: [
      { name: "tanggal", label: "Tanggal", type: "date", list: true },
      { name: "kategori", label: "Kategori", type: "select", options: kategoriPengeluaran, required: true, list: true },
      { name: "deskripsi", label: "Deskripsi", type: "text", required: true, list: true },
      { name: "jumlah", label: "Jumlah", type: "money", required: true, list: true },
      { name: "karyawan_id", label: "Staf", type: "ref", ref: "karyawan", list: true, help: "Isi jika pengeluaran ini gaji / biaya untuk staf tertentu" },
      { name: "metode", label: "Metode", type: "select", options: metodeBayar, required: true, list: true },
      { name: "bukti", label: "Bukti", type: "file", list: true },
    ],
  },
  {
    slug: "customer",
    title: "Customer",
    group: "Master",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "no_hp", label: "No. HP", type: "text", required: true, list: true },
      { name: "nik", label: "NIK", type: "text", list: true },
      { name: "alamat", label: "Alamat", type: "textarea" },
    ],
  },
  {
    slug: "sales",
    sembunyikanNonaktif: true,
    title: "Sales",
    group: "Master",
    noCreate: true,
    noDelete: true,
    note: "Sales adalah staf berrole sales. Data sales dibuat otomatis saat staf sales ditambahkan di menu Staf & Akun. Sales nonaktif tidak ditampilkan.",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "whatsapp", label: "WhatsApp", type: "text", required: true, list: true },
      { name: "karyawan_id", label: "Staf", type: "ref", ref: "karyawan", list: true, help: "Hubungkan ke data staf (satu staf hanya untuk satu sales)" },
      { name: "aktif", label: "Aktif", type: "boolean" },
    ],
  },
  {
    slug: "karyawan",
    sembunyikanNonaktif: true,
    title: "Staf",
    group: "Master",
    steps: [
      { title: "Data diri", desc: "Identitas staf", fields: ["nama", "jabatan", "no_hp", "nik", "alamat"] },
      { title: "Kepegawaian", desc: "Masuk kerja, gaji, dan status", fields: ["tanggal_masuk", "gaji_pokok", "aktif"] },
    ],
    roles: ["owner", "admin"],
    noCreate: true,
    noDelete: true,
    note: "Setiap staf wajib punya akun login (uid). Staf baru ditambahkan owner lewat menu Staf & Akun. Data gaji bersifat sensitif: hanya owner dan admin yang bisa melihat. Staf nonaktif tidak ditampilkan; aktifkan lagi lewat menu Pengguna.",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "jabatan", label: "Jabatan", type: "select", options: jabatan, required: true, list: true },
      { name: "no_hp", label: "No. HP", type: "text", list: true },
      { name: "nik", label: "NIK", type: "text" },
      { name: "alamat", label: "Alamat", type: "textarea" },
      { name: "tanggal_masuk", label: "Tanggal Masuk", type: "date", list: true },
      { name: "gaji_pokok", label: "Gaji Pokok", type: "money", list: true },
      { name: "aktif", label: "Aktif", type: "boolean" },
    ],
  },
  {
    slug: "mekanik",
    title: "Mekanik",
    group: "Master",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "kategori", label: "Kategori", type: "text", required: true, list: true, help: "Mis. bengkel luar, mesin, body & cat" },
      { name: "no_hp", label: "No. HP", type: "text", list: true },
      { name: "alamat", label: "Alamat", type: "textarea" },
    ],
  },
  {
    slug: "audit_log",
    title: "Audit Log",
    group: "Pengawasan",
    roles: ["owner"],
    readOnly: true,
    orderBy: "waktu",
    fields: [
      { name: "waktu", label: "Waktu", type: "datetime", list: true },
      { name: "tabel", label: "Tabel", type: "text", list: true },
      { name: "record_id", label: "ID Data", type: "text", list: true },
      { name: "aksi", label: "Aksi", type: "text", list: true },
      { name: "user_id", label: "User", type: "text", list: true },
      { name: "data_lama", label: "Data Lama", type: "json", list: true },
      { name: "data_baru", label: "Data Baru", type: "json", list: true },
    ],
  },
];

export function getResource(slug: string) {
  return resources.find((r) => r.slug === slug);
}

/**
 * Status kunci sebuah baris untuk role tertentu.
 * - kunci: alasan terkunci (tidak bisa diedit), atau null
 * - tanpaHapus: baris bisa diedit tapi tidak bisa dihapus (owner pada baris terkunci)
 */
export function statusKunci(resource: Resource, row: Row, role: Role | null) {
  const alasan = resource.lockReason?.(row) ?? null;
  if (alasan && resource.ownerBebasKunci && role === "owner") return { kunci: null, tanpaHapus: true, alasan };
  return { kunci: alasan, tanpaHapus: Boolean(alasan), alasan };
}

export function canAccess(resource: Resource, role: Role | null) {
  if (!resource.roles) return true;
  return role !== null && resource.roles.includes(role);
}

/** Field `rahasia` hanya terlihat oleh owner/admin. */
export const bolehLihat = (f: Field, role: Role | null) => !f.rahasia || role === "owner" || role === "admin";

/**
 * Kolom yang di-select untuk tabel daftar/edit. Tabel dengan field rahasia (inventory) tidak boleh
 * memakai "*": kolom rahasia dicabut haknya di database dan hanya bisa dibaca lewat RPC
 * (lihat ambilRahasia di lib/data.ts).
 */
export function kolomSelect(resource: Resource) {
  if (!resource.fields.some((f) => f.rahasia)) return "*";
  const kolom = resource.fields.filter((f) => !f.rahasia && f.type !== "images").map((f) => f.name);
  return ["id", ...kolom].join(", ");
}

/** Field yang boleh diisi user dengan role tertentu. */
export function editableFields(resource: Resource, role: Role | null) {
  return resource.fields.filter(
    (f) => !f.readOnly && f.type !== "json" && (!f.ownerOnly || role === "owner"),
  );
}
