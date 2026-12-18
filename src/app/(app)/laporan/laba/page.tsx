import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";

const TZ = "Asia/Jakarta";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

type LabaRow = {
  transaksi_id: number;
  tanggal: string;
  status: "booking" | "lunas" | "batal";
  inventory_id: number;
  tnkb: string;
  merek: string;
  model: string;
  tahun: number;
  sales: string | null;
  harga_jual: number;
  modal: number;
  rekondisi: number;
  rekondisi_estimasi: number;
  komisi: number;
  hpp: number;
  laba: number;
  margin: number | null;
  umur_stok: number;
};

/** "YYYY-MM" → tanggal awal & akhir bulan. */
function rentangBulan(bulan: string) {
  const [y, m] = bulan.split("-").map(Number);
  const akhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { dari: `${bulan}-01`, sampai: `${bulan}-${String(akhir).padStart(2, "0")}`, label: `${BULAN[m - 1]} ${y}` };
}

function geserBulan(bulan: string, n: number) {
  const [y, m] = bulan.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const persen = (v: number | null) =>
  v === null ? "—" : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

async function LaporanLabaPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const { bulan: bulanParam } = await searchParams;
  const user = await getCurrentUser();
  if (user?.role !== "owner" && user?.role !== "admin") {
    return <p className="text-slate-600">Halaman ini hanya untuk owner / admin.</p>;
  }

  await connection();
  const bulanIni = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()).slice(0, 7);
  const bulan = bulanParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(bulanParam) ? bulanParam : bulanIni;
  const { dari, sampai, label } = rentangBulan(bulan);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("laba_per_unit", { p_dari: dari, p_sampai: sampai });
  const rows = (data ?? []) as LabaRow[];

  const total = rows.reduce(
    (s, r) => ({
      harga_jual: s.harga_jual + Number(r.harga_jual),
      modal: s.modal + Number(r.modal),
      rekondisi: s.rekondisi + Number(r.rekondisi) + Number(r.rekondisi_estimasi),
      estimasi: s.estimasi + Number(r.rekondisi_estimasi),
      komisi: s.komisi + Number(r.komisi),
      laba: s.laba + Number(r.laba),
    }),
    { harga_jual: 0, modal: 0, rekondisi: 0, estimasi: 0, komisi: 0, laba: 0 },
  );
  const marginTotal = total.harga_jual > 0 ? total.laba / total.harga_jual : null;
  const rugi = rows.filter((r) => Number(r.laba) < 0).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Laba per Unit</h1>
          <p className="text-sm text-slate-500">
            {label} · transaksi selain batal · laba = harga jual − (modal + rekondisi) − komisi
          </p>
        </div>
        <form className="flex items-center gap-2 text-sm">
          <Link href={`/laporan/laba?bulan=${geserBulan(bulan, -1)}`} aria-label="Bulan sebelumnya" className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">
            ←
          </Link>
          <label className="sr-only" htmlFor="bulan">Bulan</label>
          <input id="bulan" type="month" name="bulan" defaultValue={bulan} className="rounded border border-slate-300 bg-surface px-2 py-1" />
          <button className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-50">Tampilkan</button>
          <Link href={`/laporan/laba?bulan=${geserBulan(bulan, 1)}`} aria-label="Bulan berikutnya" className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">
            →
          </Link>
        </form>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Data gagal dimuat: {error.message}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total laba" value={formatMoney(total.laba)} negative={total.laba < 0} hero />
        <Stat label="Unit terjual" value={`${rows.length} unit`} sub={rugi ? `${rugi} unit rugi` : undefined} />
        <Stat label="Omzet" value={formatMoney(total.harga_jual)} />
        <Stat label="Margin rata-rata" value={persen(marginTotal)} sub={`Rekondisi ${formatMoney(total.rekondisi)}`} />
      </section>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-surface">
        <table className="min-w-full text-sm" style={{ fontVariantNumeric: "tabular-nums" }}>
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Tanggal</th>
              <th className="px-3 py-2">Kendaraan</th>
              <th className="px-3 py-2">Sales</th>
              <th className="px-3 py-2 text-right">Harga jual</th>
              <th className="px-3 py-2 text-right">Modal</th>
              <th className="px-3 py-2 text-right">Rekondisi</th>
              <th className="px-3 py-2 text-right">Komisi</th>
              <th className="px-3 py-2 text-right">Laba</th>
              <th className="px-3 py-2 text-right">Margin</th>
              <th className="px-3 py-2 text-right">Umur stok</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-slate-500">
                  Belum ada penjualan di {label}.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const laba = Number(r.laba);
              return (
                <tr key={r.transaksi_id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-2">
                    {new Date(`${r.tanggal}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    {r.status === "booking" && <span className="ml-2 text-xs text-slate-500">(booking)</span>}
                  </td>
                  <td className="px-3 py-2">
                    <Link href={`/inventory/${r.inventory_id}`} className="font-medium hover:underline">
                      {r.merek} {r.model} {r.tahun}
                    </Link>
                    <span className="block text-xs text-slate-500">{r.tnkb}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{r.sales ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(r.harga_jual)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(r.modal)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {formatMoney(Number(r.rekondisi) + Number(r.rekondisi_estimasi))}
                    {Number(r.rekondisi_estimasi) > 0 && (
                      <span className="block text-xs text-slate-500">termasuk {formatMoney(r.rekondisi_estimasi)} belum dibayar</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(r.komisi)}</td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-semibold ${laba < 0 ? "text-red-700" : ""}`}>
                    {laba < 0 && <span className="mr-1 text-xs font-medium">▼ Rugi</span>}
                    {formatMoney(laba)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{persen(r.margin === null ? null : Number(r.margin))}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{r.umur_stok} hari</td>
                </tr>
              );
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              <tr>
                <td className="px-3 py-2" colSpan={3}>Total {rows.length} unit</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(total.harga_jual)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(total.modal)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(total.rekondisi)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(total.komisi)}</td>
                <td className={`whitespace-nowrap px-3 py-2 text-right ${total.laba < 0 ? "text-red-700" : ""}`}>{formatMoney(total.laba)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{persen(marginTotal)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <p className="text-xs text-slate-500">
        Rekondisi = biaya maintenance yang disetujui + yang masih menunggu persetujuan (estimasi). Maintenance yang ditolak tidak
        dihitung. Biaya operasional (gaji, sewa, dll.) belum termasuk.
      </p>
    </div>
  );
}

function Stat({ label, value, sub, negative, hero }: { label: string; value: string; sub?: string; negative?: boolean; hero?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-surface p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 font-semibold ${hero ? "text-3xl" : "text-2xl"} ${negative ? "text-red-700" : ""}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default denganMemuat(LaporanLabaPage);
