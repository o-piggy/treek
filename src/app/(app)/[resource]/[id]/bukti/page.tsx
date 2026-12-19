import Link from "next/link";
import { notFound } from "next/navigation";
import { denganMemuat } from "@/components/denganMemuat";
import { Breadcrumb } from "@/components/Breadcrumb";
import { btnOutline, btnPrimary, labelClass } from "@/components/FormWizard";
import { KtpInput } from "@/components/KtpInput";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { gantiBuktiBayar } from "../../actions";

/** Owner mengganti bukti bayar tagihan maintenance yang sudah disetujui (salah upload). */
async function GantiBuktiPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { resource: slug, id } = await params;
  if (slug !== "maintenance") notFound();
  const { error } = await searchParams;

  const user = await getCurrentUser();
  if (user?.role !== "owner") return <p className="text-slate-600">Halaman ini hanya untuk owner.</p>;

  const supabase = await createClient();
  const { data: m } = await supabase
    .from("maintenance")
    .select("id, tanggal, jumlah, status, bukti_bayar, inventory(merek, model, tnkb), mekanik(nama)")
    .eq("id", id)
    .maybeSingle();
  if (!m) notFound();

  const satu = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
  const mobil = satu(m.inventory as unknown as { merek: string; model: string; tnkb: string } | null);
  const mekanik = satu(m.mekanik as unknown as { nama: string } | null);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <Breadcrumb
        items={[{ label: "Treek", href: "/" }, { label: "Maintenance", href: "/maintenance" }, { label: `Ganti bukti #${id}` }]}
      />
      <h1 className="text-2xl font-semibold sm:text-3xl">Ganti bukti bayar</h1>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <form action={gantiBuktiBayar.bind(null, id)} className="space-y-6 rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Tagihan</dt>
            <dd>#{m.id} · {m.tanggal}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Jumlah</dt>
            <dd>{formatMoney(m.jumlah)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Kendaraan</dt>
            <dd>{mobil ? `${mobil.merek} ${mobil.model} (${mobil.tnkb})` : "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Mekanik</dt>
            <dd>{mekanik?.nama ?? "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500">Bukti bayar sekarang</dt>
            <dd>
              {m.bukti_bayar ? (
                <a href={`/api/file?path=${encodeURIComponent(m.bukti_bayar)}`} target="_blank" rel="noreferrer" className="text-link underline">
                  Lihat file
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>

        {m.status !== "disetujui" ? (
          <p className="text-sm text-slate-600">
            Tagihan ini belum disetujui, jadi bukti bayar bisa diubah lewat tombol Edit biasa.
          </p>
        ) : (
          <div>
            <label htmlFor="bukti_bayar" className={labelClass}>
              File bukti bayar baru <span className="text-red-500">*</span>
            </label>
            <KtpInput id="bukti_bayar" name="bukti_bayar" accept="image/jpeg,image/png,image/webp,application/pdf" required />
            <p className="mt-1.5 text-xs text-slate-500">
              JPG, PNG, WebP, atau PDF, maks 5 MB. Hanya file bukti yang berubah; jumlah, status, dan isian lain tetap
              terkunci. Penggantian tercatat di Audit Log dan file lama dihapus.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Link href="/maintenance" className={btnOutline}>
            Batal
          </Link>
          {m.status === "disetujui" && (
            <button type="submit" className={btnPrimary}>
              Ganti bukti bayar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default denganMemuat(GantiBuktiPage);
