import { createClient } from "@/lib/supabase/server";
import { PenjualanForm } from "./PenjualanForm";

export default async function PenjualanBaruPage() {
  const supabase = await createClient();
  const [mobil, customers, sales] = await Promise.all([
    supabase.from("inventory").select("id, merek, model, tahun, tnkb, harga_jual").eq("status", "tersedia").order("id", { ascending: false }),
    supabase.from("customer").select("id, nama").order("nama"),
    supabase.from("sales").select("id, nama").eq("aktif", true).order("nama"),
  ]);

  return (
    <div className="max-w-3xl space-y-4 lg:max-w-5xl">
      <h1 className="text-2xl font-semibold">Penjualan Baru</h1>
      <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Satu form untuk penjualan dan tukar tambah. Jika ada tukar tambah, mobil lama otomatis masuk stok,
        transaksi dibuat, dan statusnya terhubung dalam sekali simpan.
      </p>
      <div className="rounded-lg border border-slate-200 bg-surface p-6">
        <PenjualanForm
          mobil={(mobil.data ?? []).map((m) => ({
            id: m.id,
            label: `${m.merek} ${m.model} ${m.tahun} (${m.tnkb})`,
            harga_jual: m.harga_jual === null ? null : Number(m.harga_jual),
          }))}
          customers={customers.data ?? []}
          sales={sales.data ?? []}
          today={new Date().toISOString().slice(0, 10)}
        />
      </div>
    </div>
  );
}
