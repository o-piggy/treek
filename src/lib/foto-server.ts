import type { createClient } from "@/lib/supabase/server";
import { FOTO_MAKS, FOTO_MAKS_BYTE, FOTO_TIPE } from "@/lib/foto";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Upload foto ke bucket `dokumen` dan catat di tabel `foto_kendaraan`.
 * Foto pertama otomatis jadi foto utama jika kendaraan belum punya foto utama.
 * Mengembalikan pesan error, atau null jika berhasil.
 */
export async function simpanFoto(supabase: Supabase, inventoryId: number, files: File[]): Promise<string | null> {
  const valid = files.filter((f) => f.size > 0);
  if (valid.length === 0) return null;

  for (const f of valid) {
    if (!FOTO_TIPE.includes(f.type)) return `${f.name}: format harus JPG, PNG, atau WebP.`;
    if (f.size > FOTO_MAKS_BYTE) return `${f.name}: ukuran maksimal 5 MB.`;
  }

  const { data: ada, error } = await supabase
    .from("foto_kendaraan")
    .select("urutan, is_utama")
    .eq("inventory_id", inventoryId);
  if (error) return `Gagal membaca foto: ${error.message}`;

  const lama = ada ?? [];
  if (lama.length + valid.length > FOTO_MAKS) {
    return `Maksimal ${FOTO_MAKS} foto per kendaraan (sudah ada ${lama.length}).`;
  }
  let perluUtama = !lama.some((a) => a.is_utama);
  let urutan = lama.reduce((max, a) => Math.max(max, Number(a.urutan)), -1) + 1;

  for (const f of valid) {
    const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const path = `inventory/foto/${inventoryId}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("dokumen").upload(path, f, { contentType: f.type, upsert: false });
    if (upErr) return `Upload ${f.name} gagal: ${upErr.message}`;

    const { error: insErr } = await supabase
      .from("foto_kendaraan")
      .insert({ inventory_id: inventoryId, url: path, is_utama: perluUtama, urutan: urutan++ });
    if (insErr) return `Foto ${f.name} gagal dicatat: ${insErr.message}`;
    perluUtama = false;
  }
  return null;
}
