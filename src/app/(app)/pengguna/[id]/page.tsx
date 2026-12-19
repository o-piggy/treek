import Link from "next/link";
import { notFound } from "next/navigation";
import { denganMemuat } from "@/components/denganMemuat";
import { Breadcrumb } from "@/components/Breadcrumb";
import { btnOutline, btnPrimary, inputClass, labelClass } from "@/components/FormWizard";
import { getCurrentUser } from "@/lib/auth";
import { adminKeyTersedia, createAdminClient } from "@/lib/supabase/admin";
import { KtpInput } from "@/components/KtpInput";
import { srcFoto } from "@/lib/foto";
import { setAktif, ubahDataDiri, ubahPengguna } from "../actions";
import { KunciBelumAda } from "../KunciBelumAda";

async function EditPenggunaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== "owner") return <p className="text-slate-600">Halaman ini hanya untuk owner.</p>;

  const { id } = await params;
  const { error } = await searchParams;
  const keyAda = adminKeyTersedia();
  if (!keyAda) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <KunciBelumAda />
      </div>
    );
  }

  const admin = createAdminClient();
  const [{ data: profil }, { data: auth }] = await Promise.all([
    admin.from("profiles").select("id, nama, role, karyawan:karyawan_id(nik, alamat, foto_ktp)").eq("id", id).maybeSingle(),
    admin.auth.admin.getUserById(id),
  ]);
  if (!profil) notFound();

  const karyawan = Array.isArray(profil.karyawan) ? profil.karyawan[0] : profil.karyawan;
  const au = auth?.user;
  const banned = Boolean(au?.banned_until && new Date(au.banned_until) > new Date());
  const diriSendiri = id === user.id;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Breadcrumb items={[{ label: "Treek", href: "/" }, { label: "Staf & Akun", href: "/pengguna" }, { label: "Edit" }]} />
      <h1 className="text-2xl font-semibold sm:text-3xl">Edit {profil.nama}</h1>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <form
        action={ubahPengguna.bind(null, id)}
        data-jaga
        className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8"
      >
        <h2 className="text-lg font-semibold">Nama &amp; role</h2>
        <p className="mt-1 text-sm text-slate-500">
          Email: {au?.email ?? "—"}
        </p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nama" className={labelClass}>
              Nama <span className="text-red-500">*</span>
            </label>
            <input
              id="nama"
              name="nama"
              required
              defaultValue={profil.nama}
              autoCapitalize="characters"
              className={`${inputClass} uppercase`}
            />
          </div>
          <div>
            <label htmlFor="role" className={labelClass}>
              Role <span className="text-red-500">*</span>
            </label>
            <select id="role" name="role" defaultValue={profil.role} disabled={diriSendiri} className={inputClass}>
              <option value="staf">staf</option>
              <option value="sales">sales</option>
              <option value="admin">admin</option>
              <option value="owner">owner</option>
            </select>
            {diriSendiri && (
              <>
                <input type="hidden" name="role" value={profil.role} />
                <p className="mt-1.5 text-xs text-slate-500">Role akun sendiri tidak bisa diubah.</p>
              </>
            )}
          </div>
        </div>
        <div className="mt-8 flex justify-end gap-3">
          <Link href="/pengguna" className={btnOutline}>
            Batal
          </Link>
          <button type="submit" className={btnPrimary}>
            Simpan
          </button>
        </div>
      </form>

      <form
        action={ubahDataDiri.bind(null, id)}
        data-jaga
        className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8"
      >
        <h2 className="text-lg font-semibold">Data diri</h2>
        <p className="mt-1 text-sm text-slate-500">NIK, alamat, dan foto KTP bersifat opsional.</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nik" className={labelClass}>
              NIK
            </label>
            <input
              id="nik"
              name="nik"
              inputMode="numeric"
              maxLength={16}
              pattern="\d{16}"
              title="16 digit angka"
              defaultValue={karyawan?.nik ?? ""}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="alamat" className={labelClass}>
              Alamat
            </label>
            <textarea
              id="alamat"
              name="alamat"
              rows={3}
              defaultValue={karyawan?.alamat ?? ""}
              className={`${inputClass} uppercase`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="foto_ktp" className={labelClass}>
              Foto KTP
            </label>
            {karyawan?.foto_ktp && (
              <div className="mb-3 flex flex-wrap items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={srcFoto(karyawan.foto_ktp)}
                  alt="Foto KTP"
                  className="h-32 rounded-lg border border-slate-200 object-contain"
                />
                <div className="space-y-1 text-sm">
                  <a href={srcFoto(karyawan.foto_ktp)} target="_blank" rel="noreferrer" className="text-link underline">
                    Buka ukuran penuh
                  </a>
                  <label className="flex items-center gap-2 text-slate-600">
                    <input type="checkbox" name="hapus_foto" /> Hapus foto KTP
                  </label>
                </div>
              </div>
            )}
            <KtpInput id="foto_ktp" name="foto_ktp" />
            <p className="mt-1.5 text-xs text-slate-500">
              {karyawan?.foto_ktp ? "Pilih file baru untuk mengganti foto. " : ""}JPG, PNG, atau WebP, maks 5 MB.
            </p>
          </div>
        </div>
        <div className="mt-8 flex justify-end">
          <button type="submit" className={btnPrimary}>
            Simpan data diri
          </button>
        </div>
      </form>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
        <div>
          <h2 className="text-lg font-semibold">Status akun</h2>
          <p className="mt-1 text-sm text-slate-500">
            {banned
              ? "Nonaktif: staf ini tidak bisa login."
              : "Aktif: staf ini bisa login ke aplikasi."}
          </p>
        </div>
        {diriSendiri ? (
          <span className="text-sm text-slate-500">Akun Anda sendiri</span>
        ) : (
          <form action={setAktif.bind(null, id, banned)}>
            <button
              type="submit"
              className={
                banned
                  ? btnPrimary
                  : `${btnOutline} border-red-300 text-red-700 hover:bg-red-50`
              }
            >
              {banned ? "Aktifkan akun" : "Nonaktifkan akun"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

export default denganMemuat(EditPenggunaPage);
