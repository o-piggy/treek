import Link from "next/link";
import { notFound } from "next/navigation";
import { denganMemuat } from "@/components/denganMemuat";
import { Breadcrumb } from "@/components/Breadcrumb";
import { btnOutline, btnPrimary, inputClass, labelClass } from "@/components/FormWizard";
import { getCurrentUser } from "@/lib/auth";
import { adminKeyTersedia, createAdminClient } from "@/lib/supabase/admin";
import { setAktif, ubahPengguna } from "../actions";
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
    admin.from("profiles").select("id, nama, role, karyawan:karyawan_id(jabatan)").eq("id", id).maybeSingle(),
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
        className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8"
      >
        <h2 className="text-lg font-semibold">Nama &amp; role</h2>
        <p className="mt-1 text-sm text-slate-500">
          Email: {au?.email ?? "—"} · Jabatan: {karyawan?.jabatan ?? "—"}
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
              <option value="karyawan">staf</option>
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
