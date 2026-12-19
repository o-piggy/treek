import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { bolehLihat, canAccess, getResource, kolomSelect, type Field, type Row } from "@/lib/resources";
import { ambilRahasia, formatDateTime, formatMoney, loadRefOptions } from "@/lib/data";
import { StatusBayar } from "@/components/StatusBayar";
import { StatusBadge } from "@/components/StatusBadge";
import { deleteRecord } from "./actions";

async function ListPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { resource: slug } = await params;
  const { error: actionError, ok } = await searchParams;
  const resource = getResource(slug);
  if (!resource) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) {
    return <p className="text-slate-600">Halaman ini hanya untuk {resource.roles?.join(" / ")}.</p>;
  }

  const supabase = await createClient();
  const columns = resource.fields.filter((f) => f.list && bolehLihat(f, user?.role ?? null));
  const [{ data, error }, refOptions] = await Promise.all([
    supabase
      .from(slug)
      .select(kolomSelect(resource))
      .order(resource.orderBy ?? "id", { ascending: false })
      .limit(200),
    loadRefOptions(columns),
  ]);
  let rows = (data ?? []) as unknown as Row[];
  // Field rahasia (modal) hanya untuk owner/admin, diambil lewat RPC.
  if (columns.some((c) => c.rahasia)) {
    const rahasia = await ambilRahasia(supabase, slug, rows.map((r) => r.id));
    rows = rows.map((r) => ({ ...r, ...rahasia.get(String(r.id)) }));
  }

  // Stok Kendaraan: owner/admin melihat biaya rekondisi & HPP per mobil.
  const showHpp = slug === "inventory" && (user?.role === "owner" || user?.role === "admin") && rows.length > 0;
  const hppById = new Map<string, HppRow>();
  if (showHpp) {
    const { data: hpp } = await supabase.rpc("hpp_kendaraan", { p_ids: rows.map((r) => Number(r.id)) });
    for (const h of (hpp ?? []) as HppRow[]) hppById.set(String(h.inventory_id), h);
  }

  // Transaksi: ringkasan pembayaran (terbayar, sisa, status bayar) dari view ringkasan_transaksi.
  const showBayar = slug === "transaksi" && rows.length > 0;
  const bayarById = new Map<string, RingkasanRow>();
  if (showBayar) {
    const { data: ring } = await supabase
      .from("ringkasan_transaksi")
      .select("transaksi_id, tagihan, terbayar, sisa, status_bayar")
      .in("transaksi_id", rows.map((r) => Number(r.id)));
    for (const x of (ring ?? []) as RingkasanRow[]) bayarById.set(String(x.transaksi_id), x);
  }

  const refLabel = (field: Field, value: unknown) =>
    refOptions[field.ref!]?.find((o) => o.value === String(value))?.label ?? (value ? `#${value}` : "—");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{resource.menuLabel ?? resource.title}</h1>
        {!resource.readOnly && !resource.noCreate && (
          <Link href={`/${slug}/new`} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            + Tambah
          </Link>
        )}
      </div>

      {resource.note && <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      {ok && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{ok}</p>
      )}
      {(actionError || error) && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError ?? error?.message}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-surface">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">ID</th>
              {columns.map((c) => (
                <th key={c.name} className="whitespace-nowrap px-3 py-2">{c.label}</th>
              ))}
              {showBayar && (
                <>
                  <th className="whitespace-nowrap px-3 py-2">Terbayar</th>
                  <th className="whitespace-nowrap px-3 py-2">Sisa</th>
                  <th className="whitespace-nowrap px-3 py-2">Status bayar</th>
                </>
              )}
              {showHpp && (
                <>
                  <th className="whitespace-nowrap px-3 py-2">Rekondisi</th>
                  <th className="whitespace-nowrap px-3 py-2" title="Modal + rekondisi">HPP</th>
                </>
              )}
              {!resource.readOnly && <th className="px-3 py-2 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 2 + (showHpp ? 2 : 0) + (showBayar ? 3 : 0)} className="px-3 py-8 text-center text-slate-500">
                  Belum ada data.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const locked = resource.lockReason?.(row) ?? null;
              return (
                <tr key={String(row.id)} className="hover:bg-slate-50">
                  <td className="px-3 py-2 text-slate-500">{String(row.id)}</td>
                  {columns.map((c) => (
                    <td key={c.name} className="whitespace-nowrap px-3 py-2 align-top">
                      <Cell field={c} value={row[c.name]} refLabel={refLabel} />
                    </td>
                  ))}
                  {showBayar && <BayarCells r={bayarById.get(String(row.id))} />}
                  {showHpp && <HppCells hpp={hppById.get(String(row.id))} />}
                  {!resource.readOnly && (
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {locked ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xs text-slate-500">🔒 {locked}</span>
                          {slug === "maintenance" && user?.role === "owner" && (
                            <Link href={`/maintenance/${row.id}/bukti`} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                              Ganti bukti
                            </Link>
                          )}
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2">
                          {slug === "transaksi" && (
                            <Link href={`/penjualan/${row.id}`} className="rounded border border-blue-300 px-2 py-1 text-xs text-link hover:bg-blue-50">
                              Rincian
                            </Link>
                          )}
                          <Link href={`/${slug}/${row.id}`} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                            Edit
                          </Link>
                          {!resource.noDelete && (<form action={deleteRecord.bind(null, slug, String(row.id))}>
                            <button className="rounded border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50">
                              Hapus
                            </button>
                          </form>)}
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type RingkasanRow = {
  transaksi_id: number;
  tagihan: number;
  terbayar: number;
  sisa: number;
  status_bayar: string;
};

function BayarCells({ r }: { r?: RingkasanRow }) {
  if (!r) {
    return (
      <>
        <td className="px-3 py-2 text-slate-400">—</td>
        <td className="px-3 py-2 text-slate-400">—</td>
        <td className="px-3 py-2 text-slate-400">—</td>
      </>
    );
  }
  return (
    <>
      <td className="whitespace-nowrap px-3 py-2 align-top">{formatMoney(r.terbayar)}</td>
      <td className="whitespace-nowrap px-3 py-2 align-top font-medium">{r.status_bayar === "batal" ? "—" : formatMoney(r.sisa)}</td>
      <td className="whitespace-nowrap px-3 py-2 align-top">
        <StatusBayar value={r.status_bayar} />
      </td>
    </>
  );
}

type HppRow = {
  inventory_id: number;
  modal: number;
  rekondisi: number;
  rekondisi_estimasi: number;
  hpp: number;
};

function HppCells({ hpp }: { hpp?: HppRow }) {
  if (!hpp) {
    return (
      <>
        <td className="px-3 py-2 text-slate-400">—</td>
        <td className="px-3 py-2 text-slate-400">—</td>
      </>
    );
  }
  const estimasi = Number(hpp.rekondisi_estimasi);
  return (
    <>
      <td className="whitespace-nowrap px-3 py-2 align-top">
        {formatMoney(Number(hpp.rekondisi) + estimasi)}
        {estimasi > 0 && <span className="block text-xs text-slate-500">{formatMoney(estimasi)} belum dibayar</span>}
      </td>
      <td className="whitespace-nowrap px-3 py-2 align-top font-medium">{formatMoney(hpp.hpp)}</td>
    </>
  );
}

function Cell({
  field,
  value,
  refLabel,
}: {
  field: Field;
  value: unknown;
  refLabel: (f: Field, v: unknown) => string;
}) {
  if (value === null || value === undefined || value === "") return <span className="text-slate-400">—</span>;

  switch (field.type) {
    case "money":
      return <>{formatMoney(value)}</>;
    case "datetime":
      return <>{formatDateTime(value)}</>;
    case "boolean":
      return <>{value ? "Ya" : "Tidak"}</>;
    case "ref":
      return <>{refLabel(field, value)}</>;
    case "file":
      return (
        <a href={`/api/file?path=${encodeURIComponent(String(value))}`} target="_blank" className="text-link underline">
          Lihat
        </a>
      );
    case "json":
      return (
        <details>
          <summary className="cursor-pointer text-link">lihat</summary>
          <pre className="max-w-md overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(value, null, 2)}</pre>
        </details>
      );
    case "select":
      return <StatusBadge value={String(value)} />;
    default:
      return <>{String(value)}</>;
  }
}

export default denganMemuat(ListPage);
