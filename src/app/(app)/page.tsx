import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";

export default async function Dashboard() {
  const supabase = await createClient();
  const user = await getCurrentUser();

  const awalBulan = new Date();
  awalBulan.setDate(1);
  const awalBulanStr = awalBulan.toISOString().slice(0, 10);

  const count = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });

  const [tersedia, booking, menunggu, penjualan] = await Promise.all([
    count("inventory").eq("status", "tersedia"),
    count("inventory").eq("status", "booking"),
    count("maintenance").eq("status", "menunggu"),
    supabase
      .from("transaksi")
      .select("harga_jual")
      .neq("status", "batal")
      .gte("tanggal", awalBulanStr),
  ]);

  const omzetBulanIni = (penjualan.data ?? []).reduce((sum, r) => sum + Number(r.harga_jual), 0);

  const cards = [
    { label: "Stok tersedia", value: String(tersedia.count ?? 0), href: "/inventory" },
    { label: "Sedang booking", value: String(booking.count ?? 0), href: "/inventory" },
    { label: "Tagihan menunggu owner", value: String(menunggu.count ?? 0), href: "/maintenance", highlight: user?.role === "owner" && (menunggu.count ?? 0) > 0 },
    { label: "Penjualan bulan ini", value: `${penjualan.data?.length ?? 0} unit`, sub: formatMoney(omzetBulanIni), href: "/transaksi" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className={`rounded-lg border bg-white p-5 hover:shadow-sm ${c.highlight ? "border-amber-400" : "border-slate-200"}`}
          >
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold">{c.value}</p>
            {c.sub && <p className="text-sm text-slate-600">{c.sub}</p>}
          </Link>
        ))}
      </div>
      <p className="text-sm text-slate-500">
        Prototype CRUD — pilih menu di samping untuk mengelola data.
      </p>
    </div>
  );
}
