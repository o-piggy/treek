import Link from "next/link";
import { denganMemuat } from "@/components/denganMemuat";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { adminKeyTersedia, createAdminClient } from "@/lib/supabase/admin";
import { btnPrimary } from "@/components/FormWizard";
import { KunciBelumAda } from "./KunciBelumAda";

const roleColors: Record<string, string> = {
  owner: "bg-purple-100 text-purple-800",
  admin: "bg-blue-100 text-blue-800",
  sales: "bg-amber-100 text-amber-800",
  karyawan: "bg-slate-100 text-slate-700",
};

async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== "owner") return <p className="text-slate-600">Halaman ini hanya untuk owner.</p>;

  const { error: actionError, ok } = await searchParams;
  const keyAda = adminKeyTersedia();

  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, nama, role, karyawan:karyawan_id(jabatan, no_hp)")
    .order("created_at");

  // email & status akun ada di auth.users, hanya terbaca lewat admin API
  const authUsers = new Map<string, { email?: string; banned: boolean }>();
  if (keyAda) {
    const { data } = await createAdminClient().auth.admin.listUsers({ perPage: 200 });
    for (const u of data?.users ?? []) {
      authUsers.set(u.id, {
        email: u.email,
        banned: Boolean(u.banned_until && new Date(u.banned_until) > new Date()),
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Staf &amp; Akun</h1>
        {keyAda && (
          <Link href="/pengguna/new" className={btnPrimary}>
            + Tambah Staf
          </Link>
        )}
      </div>
      <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Setiap orang adalah staf dan wajib punya akun login (uid) beserta role. Staf baru hanya bisa
        ditambahkan dari halaman ini, supaya data staf, akun, dan role selalu terhubung.
      </p>

      {!keyAda && <KunciBelumAda />}
      {ok && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {ok}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-surface">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Email (uid)</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Jabatan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(profiles ?? []).map((p) => {
              const info = authUsers.get(p.id);
              const karyawan = Array.isArray(p.karyawan) ? p.karyawan[0] : p.karyawan;
              return (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">
                    {p.nama}
                    {p.id === user.id && <span className="ml-2 text-xs font-normal text-slate-500">(Anda)</span>}
                  </td>
                  <td className="px-4 py-3">{info?.email ?? <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${roleColors[p.role] ?? roleColors.karyawan}`}>
                      {p.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">{karyawan?.jabatan ?? "—"}</td>
                  <td className="px-4 py-3">
                    {info?.banned ? (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">nonaktif</span>
                    ) : (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">aktif</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {keyAda && (
                      <Link href={`/pengguna/${p.id}`} className="text-link hover:underline">
                        Edit
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export default denganMemuat(PenggunaPage);
