"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, getResource } from "@/lib/resources";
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
