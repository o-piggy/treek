"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { normalizePlat } from "@/lib/plat";

/** `values`: isian terakhir, dikembalikan saat gagal supaya form tidak kosong lagi. */
export type PenjualanState = { error?: string; field?: string; values?: Record<string, string> } | undefined;

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function buatPenjualan(
  _prev: PenjualanState,
  formData: FormData,
): Promise<PenjualanState> {
  const user = await getCurrentUser();
  if (!user?.role) return { error: "Tidak diizinkan." };

  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") values[k] = v;
  const fail = (error: string, field?: string): PenjualanState => ({ error, field, values });

  for (const [key, label] of [
    ["inventory_id", "Mobil yang dijual"],
    ["customer_id", "Customer"],
    ["sales_id", "Sales"],
    ["harga_jual", "Harga jual"],
    ["metode", "Metode"],
    ["status", "Status"],
  ] as const) {
    if (!text(formData, key)) return fail(`${label} wajib diisi.`, key);
  }

  let tukarTambah: Record<string, unknown> | null = null;
  if (formData.get("ada_tukar_tambah") === "on") {
    const required = [
      ["tnkb", "Plat"], ["merek", "Merek"], ["model", "Model"], ["tahun", "Tahun"],
      ["warna", "Warna"], ["kilometer", "Kilometer"], ["transmisi", "Transmisi"],
      ["no_rangka", "No. rangka"], ["no_mesin", "No. mesin"], ["appraisal", "Nilai appraisal"],
    ] as const;
    tukarTambah = {};
    for (const [key, label] of required) {
      let value = text(formData, `tt_${key}`);
      // Teks bebas selalu kapital (transmisi adalah nilai enum, jangan diubah).
      if (["tnkb", "merek", "model", "warna", "no_rangka", "no_mesin"].includes(key)) value = value.toUpperCase();
      if (key === "tnkb") value = normalizePlat(value); // plat juga tanpa spasi
      if (!value) return fail(`${label} mobil tukar tambah wajib diisi.`, `tt_${key}`);
      tukarTambah[key] = ["tahun", "kilometer", "appraisal"].includes(key) ? Number(value) : value;
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("buat_penjualan", {
    p_inventory_id: Number(text(formData, "inventory_id")),
    p_customer_id: Number(text(formData, "customer_id")),
    p_sales_id: Number(text(formData, "sales_id")),
    p_harga_jual: Number(text(formData, "harga_jual")),
    p_komisi: Number(text(formData, "komisi") || 0),
    p_metode: "transfer", // metode bayar hanya transfer
    p_status: text(formData, "status"),
    p_tanggal: text(formData, "tanggal") || undefined,
    p_tukar_tambah: tukarTambah,
  });
  if (error) return fail(error.message);

  revalidatePath("/transaksi");
  revalidatePath("/inventory");
  revalidatePath("/tukar_tambah");
  redirect("/transaksi");
}
