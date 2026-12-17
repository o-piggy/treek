"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, editableFields, getResource } from "@/lib/resources";

/** `values`: isian terakhir user (selain file), dikembalikan saat gagal supaya form tidak kosong lagi. */
export type FormState = { error?: string; field?: string; values?: Record<string, unknown> } | undefined;

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

export async function saveRecord(
  slug: string,
  id: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const resource = getResource(slug);
  const user = await getCurrentUser();
  if (!resource || resource.readOnly || !user || !canAccess(resource, user.role)) {
    return { error: "Tidak diizinkan." };
  }

  if (id === null && resource.noCreate) return { error: "Data ini dibuat dari menu lain (lihat catatan di halaman)." };

  const supabase = await createClient();
  const isNew = id === null;
  const payload: Record<string, unknown> = {};

  const fields = editableFields(resource, user.role);
  const submitted: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.type === "file") continue;
    submitted[f.name] = f.type === "boolean" ? formData.get(f.name) === "on" : String(formData.get(f.name) ?? "");
  }
  const fail = (error: string, field?: string): FormState => ({ error, field, values: submitted });

  for (const field of fields) {
    // Field bersyarat (mis. File BPKB hanya jika status BPKB 'ada') dilewati bila syaratnya tidak terpenuhi.
    if (field.showWhen && String(formData.get(field.showWhen.field) ?? "") !== field.showWhen.equals) continue;

    if (field.type === "file") {
      const file = formData.get(field.name);
      if (file instanceof File && file.size > 0) {
        const path = `${slug}/${crypto.randomUUID()}/${field.name}-${safeFileName(file.name)}`;
        const { error } = await supabase.storage.from("dokumen").upload(path, file, {
          contentType: file.type,
          upsert: false,
        });
        if (error) return fail(`Upload ${field.label} gagal: ${error.message}`);
        payload[field.name] = path;
      } else if (isNew && field.required) {
        return fail(`${field.label} wajib dilampirkan.`, field.name);
      }
      continue;
    }

    if (field.type === "boolean") {
      payload[field.name] = formData.get(field.name) === "on";
      continue;
    }

    const raw = String(formData.get(field.name) ?? "").trim();
    if (raw === "") {
      if (field.required) return fail(`${field.label} wajib diisi.`, field.name);
      // Saat tambah data: kosong = pakai default database. Saat edit: kosongkan.
      if (!isNew) payload[field.name] = null;
      continue;
    }

    payload[field.name] =
      field.type === "number" || field.type === "money" ? Number(raw) : raw;
  }

  const query = isNew
    ? supabase.from(slug).insert(payload).select("id")
    : supabase.from(slug).update(payload).eq("id", id).select("id");

  const { data, error } = await query;
  if (error) return fail(error.message);
  if (!data || data.length === 0) {
    return fail("Data tidak tersimpan — tidak ditemukan atau Anda tidak punya akses.");
  }

  revalidatePath(`/${slug}`);
  if (["transaksi", "pembayaran", "tukar_tambah"].includes(slug)) {
    // status transaksi & mobil ikut berubah lewat trigger database
    revalidatePath("/", "layout");
  }
  if (slug === "pembayaran" && payload.transaksi_id !== undefined) {
    redirect(`/penjualan/${payload.transaksi_id}`);
  }
  redirect(`/${slug}`);
}

export async function deleteRecord(slug: string, id: string) {
  const resource = getResource(slug);
  const user = await getCurrentUser();
  if (!resource || resource.readOnly || !user || !canAccess(resource, user.role)) {
    redirect(`/${slug}?error=${encodeURIComponent("Tidak diizinkan.")}`);
  }

  if (resource.noDelete) redirect(`/${slug}?error=${encodeURIComponent("Data ini tidak bisa dihapus dari menu ini.")}`);

  const supabase = await createClient();
  const { data, error } = await supabase.from(slug).delete().eq("id", id).select("id");

  let message: string | null = null;
  if (error) {
    message =
      error.code === "23503"
        ? "Data masih dipakai di tabel lain, jadi tidak bisa dihapus."
        : error.message;
  } else if (!data || data.length === 0) {
    message = "Data tidak terhapus — tidak ditemukan atau Anda tidak punya akses.";
  }

  revalidatePath(`/${slug}`);
  if (["transaksi", "pembayaran", "tukar_tambah"].includes(slug)) revalidatePath("/", "layout");
  redirect(message ? `/${slug}?error=${encodeURIComponent(message)}` : `/${slug}`);
}
