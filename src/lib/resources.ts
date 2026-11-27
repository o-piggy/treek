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
  | "json";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[]; // untuk select (nilai enum)
  ref?: string; // nama tabel tujuan untuk type "ref"
  list?: boolean; // tampil di tabel daftar
  ownerOnly?: boolean; // hanya owner yang bisa mengisi
  readOnly?: boolean; // hanya ditampilkan, tidak ada di form
  help?: string;
};

export type Resource = {
  slug: string; // = nama tabel
  title: string;
  group: "Stok" | "Penjualan" | "Biaya" | "Master" | "Pengawasan";
  fields: Field[];
  orderBy?: string;
  roles?: Role[]; // kosong = semua staf
  readOnly?: boolean; // tidak bisa tambah/edit/hapus
  lockReason?: (row: Row) => string | null;
  note?: string;
};

export type Row = Record<string, unknown> & { id: number | string };

// ---------- Enum (sama dengan database) ----------
const transmisi = ["manual", "matic"];
const sumberKendaraan = ["beli", "trade_in", "titipan"];
const statusKendaraan = ["tersedia", "booking", "terjual", "maintenance"];
const statusBpkb = ["ada", "di_leasing", "proses"];
const metodeBayar = ["cash", "transfer", "kredit"];
const statusTransaksi = ["booking", "lunas", "batal"];
const jenisPembayaran = ["dp", "cicilan", "pelunasan", "pencairan_leasing"];
const statusApproval = ["menunggu", "disetujui", "ditolak"];
const jenisSupplier = ["perorangan", "dealer", "lelang", "lainnya"];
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
  supplier: { select: "id, nama", format: (r) => String(r.nama) },
  leasing: { select: "id, nama", format: (r) => String(r.nama) },
  transaksi: { select: "id, tanggal", format: (r) => `#${r.id} · ${r.tanggal}` },
};

// ---------- Resource ----------
export const resources: Resource[] = [
  {
    slug: "inventory",
    title: "Stok Kendaraan",
    group: "Stok",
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
      { name: "supplier_id", label: "Supplier", type: "ref", ref: "supplier", help: "Kosongkan untuk mobil trade-in / titipan" },
      { name: "status", label: "Status", type: "select", options: statusKendaraan, required: true, list: true },
      { name: "modal", label: "Modal", type: "money", required: true, list: true },
      { name: "harga_jual", label: "Harga Jual", type: "money", list: true },
      { name: "no_bpkb", label: "No. BPKB", type: "text" },
      { name: "status_bpkb", label: "Status BPKB", type: "select", options: statusBpkb, required: true },
      { name: "masa_berlaku_stnk", label: "Masa Berlaku STNK", type: "date" },
      { name: "tanggal_masuk", label: "Tanggal Masuk", type: "date", list: true },
    ],
  },
  {
    slug: "maintenance",
    title: "Maintenance",
    group: "Biaya",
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
  },
  {
    slug: "transaksi",
    title: "Transaksi",
    group: "Penjualan",
    fields: [
      { name: "tanggal", label: "Tanggal", type: "date", list: true },
      { name: "inventory_id", label: "Kendaraan", type: "ref", ref: "inventory", required: true, list: true },
      { name: "customer_id", label: "Customer", type: "ref", ref: "customer", required: true, list: true },
      { name: "sales_id", label: "Sales", type: "ref", ref: "sales", required: true, list: true },
      { name: "harga_jual", label: "Harga Jual", type: "money", required: true, list: true },
      { name: "komisi", label: "Komisi", type: "money" },
      { name: "metode", label: "Metode", type: "select", options: metodeBayar, required: true, list: true },
      { name: "leasing_id", label: "Leasing", type: "ref", ref: "leasing", help: "Isi jika metode kredit" },
      { name: "status", label: "Status", type: "select", options: statusTransaksi, required: true, list: true },
      { name: "bukti_transaksi", label: "Bukti Transaksi", type: "file" },
    ],
  },
  {
    slug: "trade_in",
    title: "Trade-in",
    group: "Penjualan",
    note: "Masukkan dulu mobil customer ke Stok Kendaraan (sumber = trade_in), lalu hubungkan di sini.",
    fields: [
      { name: "transaksi_id", label: "Transaksi", type: "ref", ref: "transaksi", required: true, list: true },
      { name: "inventory_id", label: "Mobil Trade-in", type: "ref", ref: "inventory", required: true, list: true },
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
    title: "Sales",
    group: "Master",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "whatsapp", label: "WhatsApp", type: "text", required: true, list: true },
      { name: "aktif", label: "Aktif", type: "boolean", list: true },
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
    slug: "supplier",
    title: "Supplier",
    group: "Master",
    roles: ["owner", "admin"],
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "jenis", label: "Jenis", type: "select", options: jenisSupplier, required: true, list: true },
      { name: "no_hp", label: "No. HP", type: "text", list: true },
      { name: "alamat", label: "Alamat", type: "textarea" },
      { name: "aktif", label: "Aktif", type: "boolean", list: true },
    ],
  },
  {
    slug: "leasing",
    title: "Leasing",
    group: "Master",
    fields: [
      { name: "nama", label: "Nama", type: "text", required: true, list: true },
      { name: "kontak", label: "Kontak", type: "text", list: true },
      { name: "no_hp", label: "No. HP", type: "text", list: true },
      { name: "aktif", label: "Aktif", type: "boolean", list: true },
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

export function canAccess(resource: Resource, role: Role | null) {
  if (!resource.roles) return true;
  return role !== null && resource.roles.includes(role);
}

/** Field yang boleh diisi user dengan role tertentu. */
export function editableFields(resource: Resource, role: Role | null) {
  return resource.fields.filter(
    (f) => !f.readOnly && f.type !== "json" && (!f.ownerOnly || role === "owner"),
  );
}
