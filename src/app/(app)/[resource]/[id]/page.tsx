import { denganMemuat } from "@/components/denganMemuat";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { bolehLihat, canAccess, editableFields, getResource, kolomSelect, statusKunci, type Row } from "@/lib/resources";
import { ambilRahasia, loadRefOptions } from "@/lib/data";
import { RecordForm } from "@/components/RecordForm";
import { Breadcrumb } from "@/components/Breadcrumb";
import { FotoManager, type Foto } from "@/components/FotoManager";
import { saveRecord } from "../actions";

async function EditPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string; id: string }>;
  searchParams: Promise<{ foto_error?: string }>;
}) {
  const { resource: slug, id } = await params;
  const { foto_error } = await searchParams;
  const resource = getResource(slug);
  if (!resource || resource.readOnly) notFound();

  const user = await getCurrentUser();
  if (!canAccess(resource, user?.role ?? null)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from(slug).select(kolomSelect(resource)).eq("id", id).maybeSingle();
  if (!data) notFound();
  let row = data as unknown as Row;

  // Field khusus form tambah (mis. foto stok) tidak ikut di form edit; foto dikelola di kartu terpisah.
  // `createValue` bisa berupa fungsi (tidak bisa dikirim ke komponen browser) dan hanya dipakai saat tambah data.
  const fields = editableFields(resource, user?.role ?? null)
    .filter((f) => !f.createOnly && bolehLihat(f, user?.role ?? null))
    .map((f) => ({ ...f, createValue: undefined }));
  if (fields.some((f) => f.rahasia)) {
    row = { ...row, ...(await ambilRahasia(supabase, slug, [id])).get(String(id)) };
  }
  const refOptions = await loadRefOptions(fields);
  const { kunci: locked, alasan } = statusKunci(resource, row, user?.role ?? null);

  let foto: Foto[] | null = null;
  if (slug === "inventory") {
    const { data: rows } = await supabase
      .from("foto_kendaraan")
      .select("id, url, is_utama")
      .eq("inventory_id", id)
      .order("is_utama", { ascending: false })
      .order("urutan");
    foto = (rows ?? []) as Foto[];
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Breadcrumb items={[{ label: "Treek", href: "/" }, { label: resource.menuLabel ?? resource.title, href: `/${slug}` }, { label: `Edit #${id}` }]} />
      <h1 className="text-2xl font-semibold sm:text-3xl">
        Edit {resource.title} <span className="text-slate-400">#{id}</span>
      </h1>
      {!locked && alasan && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Data ini sudah disetujui dan terkunci untuk role lain. Sebagai owner Anda tetap bisa mengubahnya; setiap
          perubahan tercatat di Audit Log.
        </p>
      )}
      {locked && (
        <p className="rounded-lg border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700">🔒 {locked}</p>
      )}
      {resource.note && <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">{resource.note}</p>}
      <RecordForm
        action={saveRecord.bind(null, slug, id)}
        fields={fields}
        steps={resource.steps}
        values={row}
        refOptions={refOptions}
        cancelHref={`/${slug}`}
        disabled={Boolean(locked)}
      />
      {foto && (
        <FotoManager
          inventoryId={Number(id)}
          foto={foto}
          initialError={foto_error ? `Data stok tersimpan, tetapi foto gagal diupload: ${foto_error}` : undefined}
          disabled={Boolean(locked)}
        />
      )}
    </div>
  );
}

export default denganMemuat(EditPage);
