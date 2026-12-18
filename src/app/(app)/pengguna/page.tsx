import { denganMemuat } from "@/components/denganMemuat";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { adminKeyTersedia, createAdminClient } from "@/lib/supabase/admin";
import { BuatPenggunaForm } from "./BuatPenggunaForm";
import { setAktif, ubahPengguna } from "./actions";

const input = "rounded-md border border-slate-300 bg-surface px-2 py-1 text-sm";

async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== "owner") return <p className="text-slate-600">Halaman ini hanya untuk owner.</p>;

  const { error: actionError } = await searchParams;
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
      <h1 className="text-2xl font-semibold">Karyawan &amp; Akun</h1>
      <p className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Setiap orang adalah karyawan dan wajib punya akun login (uid) beserta role. Karyawan baru hanya bisa
        ditambahkan dari halaman ini, supaya data karyawan, akun, dan role selalu terhubung.
      </p>

      {!keyAda && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">Kunci server belum diisi, fitur di halaman ini belum aktif.</p>
          <p>Isi <code>SUPABASE_SERVICE_ROLE_KEY</code> di <code>web/.env.local</code>, lalu restart dev server.</p>
        </div>
      )}
      {actionError && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>
      )}

      <section className="rounded-lg border border-slate-200 bg-surface p-6">
        <h2 className="mb-4 text-lg font-medium">Tambah karyawan</h2>
        <BuatPenggunaForm disabled={!keyAda} />
      </section>

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-surface">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Email (uid)</th>
              <th className="px-3 py-2">Nama &amp; role</th>
              <th className="px-3 py-2">Jabatan</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(profiles ?? []).map((p) => {
              const info = authUsers.get(p.id);
              const diriSendiri = p.id === user.id;
              const karyawan = Array.isArray(p.karyawan) ? p.karyawan[0] : p.karyawan;
              return (
                <tr key={p.id} className="align-top">
                  <td className="px-3 py-2">{info?.email ?? <span className="text-slate-400">—</span>}</td>
                  <td className="px-3 py-2">
                    <form action={ubahPengguna.bind(null, p.id)} className="flex flex-wrap items-center gap-2">
                      <input name="nama" defaultValue={p.nama} required className={`${input} w-40`} />
                      <select name="role" defaultValue={p.role} disabled={diriSendiri || !keyAda} className={input}>
                        <option value="karyawan">karyawan</option>
                        <option value="sales">sales</option>
                        <option value="admin">admin</option>
                        <option value="owner">owner</option>
                      </select>
                      {diriSendiri && <input type="hidden" name="role" value={p.role} />}
                      <button disabled={!keyAda} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100 disabled:opacity-50">
                        Simpan
                      </button>
                    </form>
                  </td>
                  <td className="px-3 py-2">{karyawan?.jabatan ?? "—"}</td>
                  <td className="px-3 py-2">
                    {info?.banned ? (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">nonaktif</span>
                    ) : (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">aktif</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {diriSendiri ? (
                      <span className="text-xs text-slate-500">akun Anda</span>
                    ) : (
                      <form action={setAktif.bind(null, p.id, Boolean(info?.banned))}>
                        <button disabled={!keyAda} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100 disabled:opacity-50">
                          {info?.banned ? "Aktifkan" : "Nonaktifkan"}
                        </button>
                      </form>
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
