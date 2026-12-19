"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { bolehLihat, canAccess, editableFields, getResource } from "@/lib/resources";
import { normalizePlat } from "@/lib/plat";
import { simpanFoto } from "@/lib/foto-server";
import { adminKeyTersedia, createAdminClient } from "@/lib/supabase/admin";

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

  // Saat edit, field rahasia (mis. modal) yang tidak terlihat oleh role ini tidak boleh ikut diubah/dikosongkan.
  const fields = editableFields(resource, user.role).filter((f) => isNew || bolehLihat(f, user.role));
  const submitted: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.type === "file" || f.type === "images") continue;
    submitted[f.name] = f.type === "boolean" ? formData.get(f.name) === "on" : String(formData.get(f.name) ?? "");
  }
  const fail = (error: string, field?: string): FormState => ({ error, field, values: submitted });

  for (const field of fields) {
    // Foto bukan kolom tabel; disimpan ke foto_kendaraan setelah data utama tersimpan (lihat bawah).
    if (field.type === "images") continue;

    // Data baru: field yang disembunyikan dari form tambah dibiarkan kosong (pakai default database).
    if (isNew && field.hideOnCreate) continue;

    // Data baru: field bernilai tetap (mis. status stok baru = tersedia) diisi server, bukan dari form.
    if (isNew && field.createValue !== undefined) {
      payload[field.name] = typeof field.createValue === "function" ? field.createValue() : field.createValue;
      continue;
    }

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

    let raw = String(formData.get(field.name) ?? "").trim();
    if (field.type === "text" || field.type === "textarea") raw = raw.toUpperCase(); // teks bebas selalu kapital
    if (field.name === "tnkb") raw = normalizePlat(raw); // plat juga tanpa spasi
    if (raw === "") {
      if (field.required) return fail(`${field.label} wajib diisi.`, field.name);
      // Saat tambah data: kosong = pakai default database. Saat edit: kosongkan.
      if (!isNew) payload[field.name] = null;
      continue;
    }

    payload[field.name] =
      field.type === "number" || field.type === "money" ? Number(raw) : raw;
  }

  // Edit: field rahasia (modal) tidak bisa di-update langsung (hak kolom dicabut di database),
  // jadi dipisah dan disimpan lewat RPC khusus owner/admin setelah update biasa.
  const rahasia: Record<string, unknown> = {};
  if (!isNew) {
    for (const f of fields) {
      if (f.rahasia && f.name in payload) {
        rahasia[f.name] = payload[f.name];
        delete payload[f.name];
      }
    }
  }

  const query = isNew
    ? supabase.from(slug).insert(payload).select("id")
    : supabase.from(slug).update(payload).eq("id", id).select("id");

  const { data, error } = await query;
  if (error) return fail(error.message);
  if (!data || data.length === 0) {
    return fail("Data tidak tersimpan — tidak ditemukan atau Anda tidak punya akses.");
  }
  if (slug === "inventory" && "modal" in rahasia) {
    const { error: mErr } = await supabase.rpc("set_modal_kendaraan", { p_id: Number(id), p_modal: rahasia.modal });
    if (mErr) return fail(`Modal gagal disimpan: ${mErr.message}`, "modal");
  }

  // Stok baru: simpan foto yang dipilih di langkah Foto.
  const fotoField = fields.find((f) => f.type === "images");
  if (isNew && slug === "inventory" && fotoField) {
    const files = formData.getAll(fotoField.name).filter((f): f is File => f instanceof File && f.size > 0);
    const newId = Number(data[0].id);
    const fotoError = await simpanFoto(supabase, newId, files);
    if (fotoError) {
      // Data stok sudah tersimpan; arahkan ke halaman edit supaya foto bisa diupload ulang di sana.
      revalidatePath("/inventory");
      revalidatePath("/stok");
      redirect(`/inventory/${newId}?foto_error=${encodeURIComponent(fotoError)}`);
    }
    revalidatePath("/stok");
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

const BUKTI_TIPE = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const BUKTI_MAKS_BYTE = 5 * 1024 * 1024;

/**
 * Owner mengganti file bukti bayar tagihan maintenance yang sudah disetujui (mis. salah upload).
 * Database hanya mengizinkan kolom bukti_bayar yang berubah; perubahan tercatat di Audit Log.
 */
export async function gantiBuktiBayar(id: string, formData: FormData) {
  const balik = (pesan: string): never =>
    redirect(`/maintenance/${id}/bukti?error=${encodeURIComponent(pesan)}`);

  const user = await getCurrentUser();
  if (user?.role !== "owner") balik("Hanya owner yang bisa mengganti bukti bayar.");

  const file = formData.get("bukti_bayar");
  if (!(file instanceof File) || file.size === 0) balik("Pilih file bukti bayar yang baru.");
  const f = file as File;
  if (!BUKTI_TIPE.includes(f.type)) balik("File harus JPG, PNG, WebP, atau PDF.");
  if (f.size > BUKTI_MAKS_BYTE) balik("Ukuran file maksimal 5 MB.");

  const supabase = await createClient();
  const { data: lama } = await supabase.from("maintenance").select("status, bukti_bayar").eq("id", id).maybeSingle();
  if (!lama) balik("Tagihan tidak ditemukan.");
  if (lama!.status !== "disetujui") balik("Bukti bayar hanya bisa diganti di sini untuk tagihan yang sudah disetujui. Untuk tagihan lain, pakai tombol Edit.");

  const path = `maintenance/${crypto.randomUUID()}/bukti_bayar-${safeFileName(f.name)}`;
  const { error: upErr } = await supabase.storage.from("dokumen").upload(path, f, { contentType: f.type, upsert: false });
  if (upErr) balik(`Upload gagal: ${upErr.message}`);

  const { error } = await supabase.from("maintenance").update({ bukti_bayar: path }).eq("id", id);
  if (error) {
    if (adminKeyTersedia()) await createAdminClient().storage.from("dokumen").remove([path]);
    balik(error.message);
  }

  // File lama dihapus dari storage (butuh kunci server; staf tidak punya hak hapus di bucket).
  if (lama!.bukti_bayar && adminKeyTersedia()) {
    await createAdminClient().storage.from("dokumen").remove([String(lama!.bukti_bayar)]);
  }

  revalidatePath("/maintenance");
  redirect(`/maintenance?ok=${encodeURIComponent(`Bukti bayar tagihan #${id} sudah diganti.`)}`);
}
