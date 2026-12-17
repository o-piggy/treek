import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, editableFields, getResource } from "@/lib/resources";
import { loadRefOptions } from "@/lib/data";
import { RecordForm } from "@/components/RecordForm";
import { saveRecord } from "../actions";

export default async function NewPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { resource: slug } = await params;
  const query = await searchParams;
  const resource = getResource(slug);
  if (!resource || resource.readOnly || resource.noCreate) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) notFound();

  const fields = editableFields(resource, user?.role ?? null);
  const refOptions = await loadRefOptions(fields);

  // Isi awal form dari query string (mis. tombol "+ Catat Pembayaran"); hanya untuk field yang ada di form.
  const initial: Record<string, unknown> = {};
  for (const f of fields) {
    const v = query[f.name];
    if (typeof v === "string" && v !== "") initial[f.name] = v;
  }

  return (
    <div className="max-w-3xl space-y-4 lg:max-w-5xl xl:max-w-7xl">
      <h1 className="text-2xl font-semibold">Tambah {resource.title}</h1>
      {resource.note && <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      <div className="rounded-lg border border-slate-200 bg-surface p-6">
        <RecordForm
          action={saveRecord.bind(null, slug, null)}
          fields={fields}
          values={initial}
          refOptions={refOptions}
          cancelHref={`/${slug}`}
        />
      </div>
    </div>
  );
}
