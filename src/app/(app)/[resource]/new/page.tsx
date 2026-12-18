import { denganMemuat } from "@/components/denganMemuat";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, editableFields, getResource } from "@/lib/resources";
import { loadRefOptions } from "@/lib/data";
import { RecordForm } from "@/components/RecordForm";
import { Breadcrumb } from "@/components/Breadcrumb";
import { saveRecord } from "../actions";

async function NewPage({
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

  // Field bernilai tetap saat tambah (mis. status stok baru) tidak ditampilkan; server yang mengisinya.
  const fields = editableFields(resource, user?.role ?? null).filter((f) => f.createValue === undefined && !f.hideOnCreate);
  const refOptions = await loadRefOptions(fields);

  // Isi awal form dari query string (mis. tombol "+ Catat Pembayaran"); hanya untuk field yang ada di form.
  const initial: Record<string, unknown> = {};
  for (const f of fields) {
    const v = query[f.name];
    if (typeof v === "string" && v !== "") initial[f.name] = v;
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Breadcrumb items={[{ label: "Treek", href: "/" }, { label: resource.menuLabel ?? resource.title, href: `/${slug}` }, { label: "Tambah" }]} />
      <h1 className="text-2xl font-semibold sm:text-3xl">Tambah {resource.title}</h1>
      {resource.note && <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      <RecordForm
        action={saveRecord.bind(null, slug, null)}
        fields={fields}
        steps={resource.steps}
        values={initial}
        refOptions={refOptions}
        cancelHref={`/${slug}`}
      />
    </div>
  );
}

export default denganMemuat(NewPage);
