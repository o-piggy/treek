import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, getResource, type Field, type Row } from "@/lib/resources";
import { formatDateTime, formatMoney, loadRefOptions } from "@/lib/data";
import { deleteRecord } from "./actions";

export default async function ListPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { resource: slug } = await params;
  const { error: actionError } = await searchParams;
  const resource = getResource(slug);
  if (!resource) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) {
    return <p className="text-slate-600">Halaman ini hanya untuk {resource.roles?.join(" / ")}.</p>;
  }

  const supabase = await createClient();
  const columns = resource.fields.filter((f) => f.list);
  const [{ data, error }, refOptions] = await Promise.all([
    supabase
      .from(slug)
      .select("*")
      .order(resource.orderBy ?? "id", { ascending: false })
      .limit(200),
    loadRefOptions(columns),
  ]);
  const rows = (data ?? []) as Row[];

  const refLabel = (field: Field, value: unknown) =>
    refOptions[field.ref!]?.find((o) => o.value === String(value))?.label ?? (value ? `#${value}` : "—");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{resource.title}</h1>
        {!resource.readOnly && !resource.noCreate && (
          <Link href={`/${slug}/new`} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            + Tambah
          </Link>
        )}
      </div>

      {resource.note && <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      {(actionError || error) && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError ?? error?.message}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">ID</th>
              {columns.map((c) => (
                <th key={c.name} className="whitespace-nowrap px-3 py-2">{c.label}</th>
              ))}
              {!resource.readOnly && <th className="px-3 py-2 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 2} className="px-3 py-8 text-center text-slate-500">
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
                  {!resource.readOnly && (
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {locked ? (
                        <span className="text-xs text-slate-500">🔒 {locked}</span>
                      ) : (
                        <div className="flex justify-end gap-2">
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
        <a href={`/api/file?path=${encodeURIComponent(String(value))}`} target="_blank" className="text-blue-600 underline">
          Lihat
        </a>
      );
    case "json":
      return (
        <details>
          <summary className="cursor-pointer text-blue-600">lihat</summary>
          <pre className="max-w-md overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(value, null, 2)}</pre>
        </details>
      );
    case "select":
      return <StatusBadge value={String(value)} />;
    default:
      return <>{String(value)}</>;
  }
}

const badgeColors: Record<string, string> = {
  tersedia: "bg-green-100 text-green-800",
  booking: "bg-amber-100 text-amber-800",
  terjual: "bg-slate-200 text-slate-700",
  maintenance: "bg-orange-100 text-orange-800",
  menunggu: "bg-amber-100 text-amber-800",
  disetujui: "bg-green-100 text-green-800",
  ditolak: "bg-red-100 text-red-800",
  lunas: "bg-green-100 text-green-800",
  batal: "bg-red-100 text-red-800",
};

function StatusBadge({ value }: { value: string }) {
  const color = badgeColors[value];
  if (!color) return <>{value}</>;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{value}</span>;
}
