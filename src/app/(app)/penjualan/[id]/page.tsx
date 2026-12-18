import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";
import { StatusBayar } from "@/components/StatusBayar";
import { hapusPembayaran } from "./actions";

type Ringkasan = {
  transaksi_id: number;
  tanggal: string;
  status: "booking" | "lunas" | "batal";
  inventory_id: number;
  harga_jual: number;
  nilai_tukar_tambah: number;
  tagihan: number;
  terbayar: number;
  sisa: number;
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
type Bayar = { id: number; tanggal: string; jenis: string; jumlah: number; metode: string; bukti: string | null; notes: string | null };
type TukarTambah = { id: number; appraisal: number; inventory: { id: number; merek: string; model: string; tahun: number; tnkb: string } | { id: number; merek: string; model: string; tahun: number; tnkb: string }[] | null };

const tgl = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "medium" });

async function PenjualanDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error: actionError } = await searchParams;
  if (!/^\d+$/.test(id)) notFound();

  const user = await getCurrentUser();
  if (!user?.role) notFound();
  const isManager = user.role === "owner" || user.role === "admin";

  const supabase = await createClient();
  const [ringRes, trxRes, bayarRes, ttRes] = await Promise.all([
    supabase.from("ringkasan_transaksi").select("*").eq("transaksi_id", id).maybeSingle(),
    supabase.from("transaksi").select("komisi, metode, bukti_transaksi").eq("id", id).maybeSingle(),
    supabase
      .from("pembayaran")
      .select("id, tanggal, jenis, jumlah, metode, bukti, notes")
      .eq("transaksi_id", id)
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false }),
    supabase.from("tukar_tambah").select("id, appraisal, inventory(id, merek, model, tahun, tnkb)").eq("transaksi_id", id),
  ]);

  const r = ringRes.data as Ringkasan | null;
  if (!r) notFound();
  const trx = trxRes.data as { komisi: number; metode: string; bukti_transaksi: string | null } | null;
  const bayar = (bayarRes.data ?? []) as Bayar[];
  const tukar = (ttRes.data ?? []) as unknown as TukarTambah[];
  const errors = [ringRes.error, trxRes.error, bayarRes.error, ttRes.error].filter(Boolean);

  const tagihan = Number(r.tagihan);
  const terbayar = Number(r.terbayar);
  const sisa = Number(r.sisa);
  const persen = tagihan > 0 ? Math.min(100, Math.round((terbayar / tagihan) * 100)) : 100;
  const bisaBayar = r.status !== "batal" && sisa > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/transaksi" className="text-sm text-link hover:underline">
            ← Transaksi
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-semibold">
            Penjualan #{r.transaksi_id}
            <StatusBayar value={r.status_bayar} />
          </h1>
          <p className="text-sm text-slate-500">
            {tgl(r.tanggal)} · sales {r.sales_nama ?? "—"} · metode {trx?.metode ?? "—"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/transaksi/${r.transaksi_id}`} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Edit transaksi
          </Link>
          {bisaBayar && (
            <Link
              href={`/pembayaran/new?transaksi_id=${r.transaksi_id}&jumlah=${sisa}`}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Catat Pembayaran
            </Link>
          )}
        </div>
      </div>

      {(actionError || errors.length > 0) && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError ?? errors.map((e) => e!.message).join("; ")}
        </p>
      )}
      {r.status === "batal" && (
        <p className="rounded-md border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700">
          ✕ Transaksi ini dibatalkan, jadi tidak menerima pembayaran dan tidak dihitung sebagai piutang.
        </p>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-surface p-5 lg:col-span-2">
          <p className="text-sm text-slate-500">Sisa tagihan</p>
          <p className={`mt-1 text-5xl font-semibold tracking-tight ${sisa <= 0 ? "text-slate-400" : ""}`}>{formatMoney(Math.max(sisa, 0))}</p>
          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={persen}
            aria-label={`Terbayar ${persen}% dari tagihan`}
          >
            <div className="h-full rounded-full" style={{ width: `${persen}%`, background: "var(--viz-series-3)" }} />
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Terbayar {formatMoney(terbayar)} dari {formatMoney(tagihan)} ({persen}%)
            {r.status !== "batal" && sisa > 0 && r.umur_hari > 0 && <span className="text-slate-500"> · sudah {r.umur_hari} hari sejak transaksi</span>}
          </p>
        </div>

        <dl className="space-y-2 rounded-lg border border-slate-200 bg-surface p-5 text-sm" style={{ fontVariantNumeric: "tabular-nums" }}>
          <Row label="Harga jual" value={formatMoney(r.harga_jual)} />
          <Row label="Tukar tambah" value={Number(r.nilai_tukar_tambah) > 0 ? `− ${formatMoney(r.nilai_tukar_tambah)}` : "—"} />
          <Row label="Tagihan" value={formatMoney(tagihan)} bold />
          <Row label="Terbayar" value={formatMoney(terbayar)} />
          <Row label="Sisa" value={formatMoney(sisa)} bold />
          {isManager && trx && <Row label="Komisi sales" value={formatMoney(trx.komisi)} muted />}
        </dl>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-surface p-5">
          <h2 className="font-semibold">Customer</h2>
          <p className="mt-2">{r.customer_nama}</p>
          <p className="text-sm text-slate-500">{r.customer_hp ?? "No. HP belum diisi"}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-surface p-5">
          <h2 className="font-semibold">Kendaraan</h2>
          <Link href={`/inventory/${r.inventory_id}`} className="mt-2 block font-medium hover:underline">
            {r.merek} {r.model} {r.tahun}
          </Link>
          <p className="text-sm text-slate-500">{r.tnkb}</p>
          {tukar.map((t) => {
            const m = Array.isArray(t.inventory) ? t.inventory[0] : t.inventory;
            return (
              <p key={t.id} className="mt-3 border-t border-slate-100 pt-3 text-sm">
                <span className="text-slate-500">Tukar tambah: </span>
                {m ? `${m.merek} ${m.model} ${m.tahun} (${m.tnkb})` : "—"} · {formatMoney(t.appraisal)}
              </p>
            );
          })}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-surface">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="font-semibold">Riwayat pembayaran</h2>
          <span className="text-xs text-slate-500">{bayar.length} pembayaran</span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-sm" style={{ fontVariantNumeric: "tabular-nums" }}>
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Tanggal</th>
                <th className="px-3 py-2">Jenis</th>
                <th className="px-3 py-2 text-right">Jumlah</th>
                <th className="px-3 py-2">Metode</th>
                <th className="px-3 py-2">Bukti</th>
                <th className="px-3 py-2">Catatan</th>
                <th className="px-5 py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bayar.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    Belum ada pembayaran.
                  </td>
                </tr>
              )}
              {bayar.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-2">{tgl(p.tanggal)}</td>
                  <td className="px-3 py-2">{p.jenis}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{formatMoney(p.jumlah)}</td>
                  <td className="px-3 py-2">{p.metode}</td>
                  <td className="px-3 py-2">
                    {p.bukti ? (
                      <a href={`/api/file?path=${encodeURIComponent(p.bukti)}`} target="_blank" className="text-link underline">
                        Lihat
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{p.notes ?? "—"}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">
                    <div className="flex justify-end gap-2">
                      <Link href={`/pembayaran/${p.id}`} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                        Edit
                      </Link>
                      <form action={hapusPembayaran.bind(null, String(r.transaksi_id), String(p.id))}>
                        <button className="rounded border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50">Hapus</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-slate-500">
        Status lunas terjadi otomatis saat total pembayaran menutup tagihan. Menghapus pembayaran mengembalikan status ke booking.
      </p>
    </div>
  );
}

function Row({ label, value, bold, muted }: { label: string; value: string; bold?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${bold ? "border-t border-slate-100 pt-2 font-semibold" : ""} ${muted ? "text-slate-500" : ""}`}>
      <dt className={bold ? "" : "text-slate-500"}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default denganMemuat(PenjualanDetail);
