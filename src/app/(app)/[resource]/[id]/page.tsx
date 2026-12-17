import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, editableFields, getResource, type Row } from "@/lib/resources";
import { loadRefOptions } from "@/lib/data";
import { RecordForm } from "@/components/RecordForm";
import { saveRecord } from "../actions";

export default async function EditPage({
  params,
}: {
  params: Promise<{ resource: string; id: string }>;
}) {
  const { resource: slug, id } = await params;
  const resource = getResource(slug);
  if (!resource || resource.readOnly) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from(slug).select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as Row;

  const fields = editableFields(resource, user?.role ?? null);
  const refOptions = await loadRefOptions(fields);
  const locked = resource.lockReason?.(row) ?? null;

  return (
    <div className="max-w-3xl space-y-4 lg:max-w-5xl xl:max-w-7xl">
      <h1 className="text-2xl font-semibold">
        Edit {resource.title} <span className="text-slate-400">#{id}</span>
      </h1>
      {locked && (
        <p className="rounded-md border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700">🔒 {locked}</p>
      )}
      {resource.note && <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      <div className="rounded-lg border border-slate-200 bg-surface p-6">
        <RecordForm
          action={saveRecord.bind(null, slug, id)}
          fields={fields}
          values={row}
          refOptions={refOptions}
          cancelHref={`/${slug}`}
          disabled={Boolean(locked)}
        />
      </div>
    </div>
  );
}
