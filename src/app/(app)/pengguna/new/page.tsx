import { denganMemuat } from "@/components/denganMemuat";
import { Breadcrumb } from "@/components/Breadcrumb";
import { getCurrentUser } from "@/lib/auth";
import { adminKeyTersedia } from "@/lib/supabase/admin";
import { BuatPenggunaForm } from "../BuatPenggunaForm";
import { KunciBelumAda } from "../KunciBelumAda";

async function TambahPenggunaPage() {
  const user = await getCurrentUser();
  if (user?.role !== "owner") return <p className="text-slate-600">Halaman ini hanya untuk owner.</p>;
  const keyAda = adminKeyTersedia();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Breadcrumb items={[{ label: "Treek", href: "/" }, { label: "Staf & Akun", href: "/pengguna" }, { label: "Tambah" }]} />
      <h1 className="text-2xl font-semibold sm:text-3xl">Tambah Staf</h1>
      {!keyAda && <KunciBelumAda />}
      <div className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
        <BuatPenggunaForm disabled={!keyAda} />
      </div>
    </div>
  );
}

export default denganMemuat(TambahPenggunaPage);
