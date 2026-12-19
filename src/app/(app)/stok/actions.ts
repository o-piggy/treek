"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, getResource, kolomSelect } from "@/lib/resources";
import { ambilRahasia, formatMoney } from "@/lib/data";
import { srcFoto } from "@/lib/foto";
import { simpanFoto } from "@/lib/foto-server";

async function bolehUbahStok() {
  const user = await getCurrentUser();
  const resource = getResource("inventory");
  return Boolean(user && resource && canAccess(resource, user.role));
}

function segarkan(inventoryId: number) {
  revalidatePath(`/inventory/${inventoryId}`);
  revalidatePath("/stok");
}

/** Tambah foto (dipanggil per foto dari halaman edit, supaya tidak melewati batas ukuran kiriman). */
export async function uploadFoto(inventoryId: number, formData: FormData): Promise<{ error?: string }> {
  if (!(await bolehUbahStok())) return { error: "Tidak diizinkan." };
  const files = formData.getAll("foto").filter((f): f is File => f instanceof File);
  const supabase = await createClient();
  const error = await simpanFoto(supabase, inventoryId, files);
  segarkan(inventoryId);
  return error ? { error } : {};
}

/** Jadikan satu foto sebagai foto utama (tampil di kartu Stok Kendaraan). */
export async function jadikanFotoUtama(inventoryId: number, fotoId: number): Promise<{ error?: string }> {
  if (!(await bolehUbahStok())) return { error: "Tidak diizinkan." };
  const supabase = await createClient();
  // Satu kendaraan hanya boleh punya satu foto utama (unique index), jadi lepas yang lama dulu.
  const lepas = await supabase
    .from("foto_kendaraan")
    .update({ is_utama: false })
    .eq("inventory_id", inventoryId)
    .eq("is_utama", true);
  if (lepas.error) return { error: lepas.error.message };
  const pasang = await supabase
    .from("foto_kendaraan")
    .update({ is_utama: true })
    .eq("id", fotoId)
    .eq("inventory_id", inventoryId);
  segarkan(inventoryId);
  return pasang.error ? { error: pasang.error.message } : {};
}

/** Hapus foto. Jika yang dihapus foto utama, foto berikutnya otomatis jadi utama. */
export async function hapusFoto(inventoryId: number, fotoId: number): Promise<{ error?: string }> {
  if (!(await bolehUbahStok())) return { error: "Tidak diizinkan." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("foto_kendaraan")
    .delete()
    .eq("id", fotoId)
    .eq("inventory_id", inventoryId)
    .select("url, is_utama")
    .maybeSingle();
  if (error) return { error: error.message };

  if (data) {
    // Coba hapus file-nya juga. Bucket belum memberi izin hapus ke staf; jika ditolak, file dibiarkan.
    await supabase.storage.from("dokumen").remove([data.url]);

    if (data.is_utama) {
      const { data: berikut } = await supabase
        .from("foto_kendaraan")
        .select("id")
        .eq("inventory_id", inventoryId)
        .order("urutan")
        .limit(1)
        .maybeSingle();
      if (berikut) await supabase.from("foto_kendaraan").update({ is_utama: true }).eq("id", berikut.id);
    }
  }
  segarkan(inventoryId);
  return {};
}

/** Satu baris info di popup detail kendaraan (nilai sudah diformat di server). */
export type InfoBaris = { label: string; nilai: string };
export type DokumenKendaraan = {
  jenis: "STNK" | "BPKB";
  status: string;
  info: InfoBaris[];
  /** URL file (lewat /api/file) atau null bila belum diunggah. */
  src: string | null;
  bentuk: "gambar" | "pdf" | null;
};
export type DetailKendaraan = {
  id: number;
  judul: string;
  tnkb: string;
  status: string;
  foto: string[];
  spesifikasi: InfoBaris[];
  harga: InfoBaris[];
  dokumen: DokumenKendaraan[];
};

const teks = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replaceAll("_", " "));
const tanggal = (v: unknown) =>
  v ? new Date(`${String(v)}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" }) : "—";
const fileSrc = (p: unknown) => (p ? `/api/file?path=${encodeURIComponent(String(p))}` : null);
const bentukFile = (p: unknown) =>
  !p ? null : /\.pdf$/i.test(String(p)) ? ("pdf" as const) : /\.(jpe?g|png|webp|gif)$/i.test(String(p)) ? ("gambar" as const) : null;

/** Data lengkap satu kendaraan untuk popup di halaman Stok Kendaraan. Modal hanya untuk owner/admin. */
export async function detailKendaraan(id: number): Promise<DetailKendaraan | { error: string }> {
  const user = await getCurrentUser();
  const resource = getResource("inventory")!;
  if (!user || !canAccess(resource, user.role)) return { error: "Tidak diizinkan." };

  const supabase = await createClient();
  const [{ data: m, error }, { data: foto }] = await Promise.all([
    supabase.from("inventory").select(kolomSelect(resource)).eq("id", id).maybeSingle(),
    supabase
      .from("foto_kendaraan")
      .select("url")
      .eq("inventory_id", id)
      .order("is_utama", { ascending: false })
      .order("urutan"),
  ]);
  if (error) return { error: error.message };
  if (!m) return { error: "Kendaraan tidak ditemukan." };
  const r = m as unknown as Record<string, unknown>;

  const harga: InfoBaris[] = [
    { label: "Harga jual", nilai: r.harga_jual == null ? "Belum diisi" : formatMoney(r.harga_jual) },
    { label: "Sumber", nilai: teks(r.sumber) },
    { label: "Tanggal masuk", nilai: tanggal(r.tanggal_masuk) },
  ];
  if (user.role === "owner" || user.role === "admin") {
    const rahasia = (await ambilRahasia(supabase, "inventory", [id])).get(String(id));
    harga.splice(1, 0, { label: "Modal", nilai: formatMoney(rahasia?.modal) });
  }

  return {
    id,
    judul: `${r.merek} ${r.model}`,
    tnkb: String(r.tnkb ?? ""),
    status: String(r.status ?? ""),
    foto: ((foto ?? []) as { url: string }[]).map((f) => srcFoto(f.url)),
    spesifikasi: [
      { label: "Tahun", nilai: teks(r.tahun) },
      { label: "Warna", nilai: teks(r.warna) },
      { label: "Kilometer", nilai: r.kilometer == null ? "—" : `${Number(r.kilometer).toLocaleString("id-ID")} km` },
      { label: "Transmisi", nilai: teks(r.transmisi) },
      { label: "No. rangka", nilai: teks(r.no_rangka) },
      { label: "No. mesin", nilai: teks(r.no_mesin) },
    ],
    harga,
    dokumen: [
      {
        jenis: "STNK",
        status: teks(r.status_stnk),
        info: [{ label: "Masa berlaku", nilai: tanggal(r.masa_berlaku_stnk) }],
        src: fileSrc(r.file_stnk),
        bentuk: bentukFile(r.file_stnk),
      },
      {
        jenis: "BPKB",
        status: teks(r.status_bpkb),
        info: [{ label: "No. BPKB", nilai: teks(r.no_bpkb) }],
        src: fileSrc(r.file_bpkb),
        bentuk: bentukFile(r.file_bpkb),
      },
    ],
  };
}
