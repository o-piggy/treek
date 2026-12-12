import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, editableFields, getResource } from "@/lib/resources";
import { loadRefOptions } from "@/lib/data";
import { RecordForm } from "@/components/RecordForm";
import { saveRecord } from "../actions";

export default async function NewPage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource: slug } = await params;
  const resource = getResource(slug);
  if (!resource || resource.readOnly || resource.noCreate) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) notFound();

  const fields = editableFields(resource, user?.role ?? null);
  const refOptions = await loadRefOptions(fields);

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Tambah {resource.title}</h1>
      {resource.note && <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      <div className="rounded-lg border border-slate-200 bg-surface p-6">
        <RecordForm
          action={saveRecord.bind(null, slug, null)}
          fields={fields}
          refOptions={refOptions}
          cancelHref={`/${slug}`}
        />
      </div>
    </div>
  );
}
