import { denganMemuat } from "@/components/denganMemuat";
import { createClient } from "@/lib/supabase/server";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PenjualanForm } from "./PenjualanForm";

async function PenjualanBaruPage() {
  const supabase = await createClient();
  const [mobil, customers, sales] = await Promise.all([
    supabase.from("inventory").select("id, merek, model, tahun, tnkb, harga_jual").eq("status", "tersedia").order("id", { ascending: false }),
    supabase.from("customer").select("id, nama").order("nama"),
    supabase.from("sales").select("id, nama").eq("aktif", true).order("nama"),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Breadcrumb items={[{ label: "Treek", href: "/" }, { label: "Transaksi", href: "/transaksi" }, { label: "Penjualan Baru" }]} />
      <h1 className="text-2xl font-semibold sm:text-3xl">Penjualan Baru</h1>
      <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Satu form untuk penjualan dan tukar tambah. Jika ada tukar tambah, mobil lama otomatis masuk stok,
        transaksi dibuat, dan statusnya terhubung dalam sekali simpan.
      </p>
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
  );
}

export default denganMemuat(PenjualanBaruPage);
