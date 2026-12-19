"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/** `values`: isian terakhir (tanpa password) agar form tidak kosong lagi saat gagal. */
export type PenggunaState = { error?: string; field?: string; values?: Record<string, string> } | undefined;

const ROLES = ["owner", "admin", "sales", "staf"];
const JABATAN: Record<string, string> = { owner: "owner", admin: "admin", sales: "sales", staf: "lainnya" };
const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

async function ownerSaja() {
  const user = await getCurrentUser();
  return user?.role === "owner" ? user : null;
}

/**
 * Setiap orang = karyawan + akun login (uid) + profil (role).
 * Urutan: akun login -> karyawan -> profil -> (jika sales) baris sales.
 * Gagal di tahap mana pun membatalkan tahap sebelumnya.
 */
export async function buatPengguna(_prev: PenggunaState, formData: FormData): Promise<PenggunaState> {
  if (!(await ownerSaja())) return { error: "Hanya owner yang bisa menambah staf." };

  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && k !== "password") values[k] = v;
  const gagal = (error: string, field?: string): PenggunaState => ({ error, field, values });

  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nama = text(formData, "nama").toUpperCase(); // nama & alamat selalu kapital
  const role = text(formData, "role");
  const noHp = text(formData, "no_hp");

  if (!email) return gagal("Email wajib diisi.", "email");
  if (!nama) return gagal("Nama wajib diisi.", "nama");
  if (!ROLES.includes(role)) return gagal("Role tidak valid.", "role");
  if (password.length < 8) return gagal("Password minimal 8 karakter.", "password");
  if (role === "sales" && !noHp) return gagal("No. HP/WhatsApp wajib diisi untuk sales.", "no_hp");

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return gagal((e as Error).message);
  }

  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authError || !created.user) {
    const msg = authError?.message ?? "Gagal membuat akun login.";
    return gagal(msg, /email|registered|already/i.test(msg) ? "email" : undefined);
  }
  const uid = created.user.id;

  const batal = async (pesan: string, karyawanDibuat?: number) => {
    if (karyawanDibuat) await admin.from("karyawan").delete().eq("id", karyawanDibuat);
    await admin.auth.admin.deleteUser(uid);
    return gagal(`${pesan} Semua perubahan dibatalkan.`);
  };

  const { data: k, error: kError } = await admin
    .from("karyawan")
    .insert({
      nama,
      jabatan: JABATAN[role],
      user_id: uid,
      no_hp: orNull(noHp),
      nik: orNull(text(formData, "nik")),
      alamat: orNull(text(formData, "alamat").toUpperCase()),
      tanggal_masuk: orNull(text(formData, "tanggal_masuk")) ?? undefined,
      gaji_pokok: orNull(text(formData, "gaji_pokok")),
    })
    .select("id")
    .single();
  if (kError || !k) return batal(`Data staf gagal dibuat: ${kError?.message}.`);

  const { error: pError } = await admin.from("profiles").insert({ id: uid, nama, role, karyawan_id: k.id });
  if (pError) return batal(`Profil gagal dibuat: ${pError.message}.`, k.id);

  if (role === "sales") {
    const { error: sError } = await admin
      .from("sales")
      .insert({ nama, whatsapp: noHp, karyawan_id: k.id });
    if (sError) {
      await admin.from("profiles").delete().eq("id", uid);
      return batal(`Data sales gagal dibuat: ${sError.message}.`, k.id);
    }
  }

  revalidatePath("/pengguna");
  revalidatePath("/karyawan");
  redirect(`/pengguna?ok=${encodeURIComponent(`${nama} (${email}) berhasil ditambahkan sebagai ${role}.`)}`);
}

/** Kembali ke halaman edit pengguna dengan pesan error. */
const keEdit = (id: string, pesan: string): never =>
  redirect(`/pengguna/${id}?error=${encodeURIComponent(pesan)}`);

export async function ubahPengguna(id: string, formData: FormData) {
  const owner = await ownerSaja();
  if (!owner) redirect(`/pengguna?error=${encodeURIComponent("Tidak diizinkan.")}`);

  const role = text(formData, "role");
  const nama = text(formData, "nama").toUpperCase();
  if (!nama) keEdit(id, "Nama wajib diisi.");
  if (!ROLES.includes(role)) keEdit(id, "Role tidak valid.");
  if (id === owner.id && role !== "owner") keEdit(id, "Anda tidak bisa menurunkan role akun sendiri.");

  const admin = createAdminClient();
  const { data: profil } = await admin.from("profiles").select("role, karyawan_id").eq("id", id).single();
  if (!profil) redirect(`/pengguna?error=${encodeURIComponent("Profil tidak ditemukan.")}`);

  let error = (await admin.from("profiles").update({ nama, role }).eq("id", id)).error;

  if (!error) {
    const patch: Record<string, string> = { nama };
    if (role !== profil.role) patch.jabatan = JABATAN[role];
    error = (await admin.from("karyawan").update(patch).eq("id", profil.karyawan_id)).error;
  }

  // role berubah jadi sales: pastikan ada baris sales untuk karyawan ini
  if (!error && role === "sales") {
    const { data: ada } = await admin.from("sales").select("id").eq("karyawan_id", profil.karyawan_id).maybeSingle();
    if (!ada) {
      const { data: k } = await admin.from("karyawan").select("no_hp").eq("id", profil.karyawan_id).single();
      error = (
        await admin.from("sales").insert({ nama, whatsapp: k?.no_hp ?? "-", karyawan_id: profil.karyawan_id })
      ).error;
    }
  }

  revalidatePath("/pengguna");
  revalidatePath("/karyawan");
  if (error) keEdit(id, error.message);
  redirect(`/pengguna?ok=${encodeURIComponent(`Data ${nama} disimpan.`)}`);
}

export async function setAktif(id: string, aktif: boolean) {
  const owner = await ownerSaja();
  if (!owner) redirect(`/pengguna?error=${encodeURIComponent("Tidak diizinkan.")}`);
  if (id === owner.id) keEdit(id, "Anda tidak bisa menonaktifkan akun sendiri.");

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, {
    ban_duration: aktif ? "none" : "876000h",
  });
  if (!error) {
    const { data: profil } = await admin.from("profiles").select("karyawan_id").eq("id", id).single();
    if (profil) await admin.from("karyawan").update({ aktif }).eq("id", profil.karyawan_id);
  }

  revalidatePath("/pengguna");
  revalidatePath("/karyawan");
  if (error) keEdit(id, error.message);
  redirect(`/pengguna/${id}`);
}

const KTP_TIPE = ["image/jpeg", "image/png", "image/webp"];
const KTP_MAKS_BYTE = 5 * 1024 * 1024;

/** Owner mengubah NIK, alamat, dan foto KTP (opsional) milik staf. */
export async function ubahDataDiri(id: string, formData: FormData) {
  const owner = await ownerSaja();
  if (!owner) redirect(`/pengguna?error=${encodeURIComponent("Tidak diizinkan.")}`);

  const nik = text(formData, "nik");
  const alamat = text(formData, "alamat").toUpperCase();
  if (nik && !/^\d{16}$/.test(nik)) keEdit(id, "NIK harus 16 digit angka.");

  const berkas = formData.get("foto_ktp");
  const file = berkas instanceof File && berkas.size > 0 ? berkas : null;
  if (file && !KTP_TIPE.includes(file.type)) keEdit(id, "Foto KTP harus JPG, PNG, atau WebP.");
  if (file && file.size > KTP_MAKS_BYTE) keEdit(id, "Foto KTP maksimal 5 MB.");
  const hapusFoto = formData.get("hapus_foto") === "on";

  const admin = createAdminClient();
  const { data: profil } = await admin.from("profiles").select("karyawan_id").eq("id", id).single();
  if (!profil) redirect(`/pengguna?error=${encodeURIComponent("Profil tidak ditemukan.")}`);
  const { data: lama } = await admin.from("karyawan").select("nama, foto_ktp").eq("id", profil.karyawan_id).single();

  const patch: Record<string, string | null> = { nik: orNull(nik), alamat: orNull(alamat) };
  if (file) {
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `ktp/${profil.karyawan_id}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage.from("dokumen").upload(path, file, { contentType: file.type });
    if (upErr) keEdit(id, `Upload foto KTP gagal: ${upErr.message}`);
    patch.foto_ktp = path;
  } else if (hapusFoto) {
    patch.foto_ktp = null;
  }

  const { error } = await admin.from("karyawan").update(patch).eq("id", profil.karyawan_id);
  if (error) {
    if (file && patch.foto_ktp) await admin.storage.from("dokumen").remove([patch.foto_ktp]);
    keEdit(id, error.message.includes("nik") ? "NIK sudah dipakai staf lain." : error.message);
  }
  // File KTP lama dibersihkan (service role boleh hapus, kebijakan bucket tidak menghalangi).
  if (lama?.foto_ktp && (file || hapusFoto)) await admin.storage.from("dokumen").remove([lama.foto_ktp]);

  revalidatePath("/pengguna");
  revalidatePath("/karyawan");
  redirect(`/pengguna?ok=${encodeURIComponent(`Data diri ${lama?.nama ?? "staf"} disimpan.`)}`);
}
