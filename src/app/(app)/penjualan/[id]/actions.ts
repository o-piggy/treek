"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export async function hapusPembayaran(transaksiId: string, id: string) {
  const user = await getCurrentUser();
  if (!user?.role || !/^\d+$/.test(transaksiId) || !/^\d+$/.test(id)) redirect("/");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pembayaran")
    .delete()
    .eq("id", id)
    .eq("transaksi_id", transaksiId)
    .select("id");

  const message = error
    ? error.message
    : !data || data.length === 0
      ? "Pembayaran tidak terhapus — tidak ditemukan atau Anda tidak punya akses."
      : null;

  revalidatePath("/", "layout");
  redirect(message ? `/penjualan/${transaksiId}?error=${encodeURIComponent(message)}` : `/penjualan/${transaksiId}`);
}
