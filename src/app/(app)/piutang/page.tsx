import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";
import { StatusBayar } from "@/components/StatusBayar";

const LAMA_HARI = 30;

type Piutang = {
  transaksi_id: number;
  tanggal: string;
  harga_jual: number;
  tagihan: number;
  terbayar: number;
  sisa: number;
  pembayaran_terakhir: string | null;
  status_bayar: string;
  umur_hari: number;
  customer_nama: string;
  customer_hp: string | null;
  sales_nama: string | null;
  merek: string;
  model: string;
  tahun: number;
  tnkb: string;
};

const tgl = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "medium" });

async function PiutangPage() {
  const user = await getCurrentUser();
  if (user?.role !== "owner" && user?.role !== "admin") {
    return <p className="text-slate-600">Halaman ini hanya untuk owner / admin.</p>;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ringkasan_transaksi")
    .select("*")
    .neq("status", "batal")
    .gt("sisa", 0)
    .order("tanggal", { ascending: true })
    .order("transaksi_id", { ascending: true })
    .limit(500);
  const rows = (data ?? []) as Piutang[];

  const total = rows.reduce((s, r) => s + Number(r.sisa), 0);
  const lama = rows.filter((r) => r.umur_hari > LAMA_HARI);
  const totalLama = lama.reduce((s, r) => s + Number(r.sisa), 0);
  const tertua = rows.reduce((m, r) => Math.max(m, r.umur_hari), 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Piutang</h1>
        <p className="text-sm text-slate-500">
          Transaksi yang belum lunas (tidak termasuk yang dibatalkan), diurutkan dari yang paling lama.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Data gagal dimuat: {error.message}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total piutang" value={formatMoney(total)} hero />
        <Stat label="Transaksi belum lunas" value={`${rows.length} transaksi`} />
        <Stat
          label={`Lebih dari ${LAMA_HARI} hari`}
          value={`${lama.length} transaksi`}
          sub={lama.length ? formatMoney(totalLama) : "Tidak ada yang menunggak lama"}
        />
        <Stat label="Tertua" value={rows.length ? `${tertua} hari` : "—"} />
      </section>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-surface">
        <table className="min-w-full text-sm" style={{ fontVariantNumeric: "tabular-nums" }}>
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Transaksi</th>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Kendaraan</th>
              <th className="px-3 py-2">Sales</th>
              <th className="px-3 py-2 text-right">Tagihan</th>
              <th className="px-3 py-2 text-right">Terbayar</th>
              <th className="px-3 py-2 text-right">Sisa</th>
              <th className="px-3 py-2">Pembayaran terakhir</th>
              <th className="px-3 py-2 text-right">Umur</th>
              <th className="px-3 py-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-slate-500">
                  Tidak ada piutang. Semua transaksi sudah lunas.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.transaksi_id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-3 py-2">
                  <Link href={`/penjualan/${r.transaksi_id}`} className="font-medium text-link hover:underline">
                    #{r.transaksi_id}
                  </Link>
                  <span className="block text-xs text-slate-500">{tgl(r.tanggal)}</span>
                </td>
                <td className="px-3 py-2">
                  {r.customer_nama}
                  <span className="block text-xs text-slate-500">{r.customer_hp ?? "—"}</span>
                </td>
                <td className="px-3 py-2">
                  {r.merek} {r.model} {r.tahun}
                  <span className="block text-xs text-slate-500">{r.tnkb}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2">{r.sales_nama ?? "—"}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(r.tagihan)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatMoney(r.terbayar)}
                  <span className="mt-0.5 block">
                    <StatusBayar value={r.status_bayar} />
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{formatMoney(r.sisa)}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.pembayaran_terakhir ? tgl(r.pembayaran_terakhir) : "—"}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {r.umur_hari} hari
                  {r.umur_hari > LAMA_HARI && <span className="block text-xs font-medium text-amber-800">▲ Lama</span>}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <Link
                    href={`/pembayaran/new?transaksi_id=${r.transaksi_id}&jumlah=${r.sisa}`}
                    className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100"
                  >
                    + Bayar
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              <tr>
                <td className="px-3 py-2" colSpan={6}>Total {rows.length} transaksi</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(total)}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, hero }: { label: string; value: string; sub?: string; hero?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-surface p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 font-semibold ${hero ? "text-3xl" : "text-2xl"}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default denganMemuat(PiutangPage);
