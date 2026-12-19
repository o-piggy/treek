import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, getResource } from "@/lib/resources";
import { formatMoney } from "@/lib/data";
import { normalizePlat } from "@/lib/plat";
import { srcFoto } from "@/lib/foto";
import { StatusBadge } from "@/components/StatusBadge";
import { DetailKendaraanPopup } from "@/components/DetailKendaraanPopup";

type Mobil = {
  id: number;
  tnkb: string;
  merek: string;
  model: string;
  tahun: number;
  warna: string | null;
  kilometer: number | null;
  transmisi: string | null;
  status: string;
  harga_jual: number | null;
  tanggal_masuk: string | null;
};

type Foto = { inventory_id: number; url: string };

// "semua" = semua yang masih ada di showroom (belum terjual).
const TAB = [
  { key: "semua", label: "Semua" },
  { key: "tersedia", label: "Tersedia" },
  { key: "booking", label: "Booking" },
  { key: "maintenance", label: "Maintenance" },
  { key: "terjual", label: "Terjual" },
] as const;
type TabKey = (typeof TAB)[number]["key"];

const cocokTab = (m: Mobil, tab: TabKey) => (tab === "semua" ? m.status !== "terjual" : m.status === tab);

/** Foto bisa berupa URL lengkap atau path di bucket `dokumen`. */

/** Lama mobil di stok (hari), dihitung dari tanggal masuk menurut kalender Jakarta. */
function umurHari(tanggal: string | null, hariIni: string) {
  if (!tanggal) return null;
  const selisih = Date.parse(`${hariIni}T00:00:00Z`) - Date.parse(`${tanggal}T00:00:00Z`);
  return Math.max(0, Math.round(selisih / 86_400_000));
}

async function StokPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status, q = "" } = await searchParams;
  const tab: TabKey = TAB.some((t) => t.key === status) ? (status as TabKey) : "semua";

  const user = await getCurrentUser();
  const resource = getResource("inventory")!;
  if (!canAccess(resource, user?.role ?? null)) {
    return <p className="text-slate-600">Halaman ini tidak tersedia untuk akun Anda.</p>;
  }

  const supabase = await createClient();
  const [{ data, error }, { data: fotoData }] = await Promise.all([
    supabase
      .from("inventory")
      .select("id, tnkb, merek, model, tahun, warna, kilometer, transmisi, status, harga_jual, tanggal_masuk")
      .order("tanggal_masuk", { ascending: false })
      .order("id", { ascending: false })
      .limit(500),
    supabase
      .from("foto_kendaraan")
      .select("inventory_id, url")
      .order("is_utama", { ascending: false })
      .order("urutan"),
  ]);

  const semua = (data ?? []) as Mobil[];
  const fotoUtama = new Map<number, string>();
  for (const f of (fotoData ?? []) as Foto[]) if (!fotoUtama.has(f.inventory_id)) fotoUtama.set(f.inventory_id, f.url);

  // Pencarian: merek, model, atau plat (plat dicocokkan tanpa spasi).
  const kata = q.trim().toUpperCase();
  const cocokCari = (m: Mobil) =>
    !kata ||
    `${m.merek} ${m.model}`.toUpperCase().includes(kata) ||
    normalizePlat(m.tnkb ?? "").includes(normalizePlat(kata));

  const hasilCari = semua.filter(cocokCari);
  const tampil = hasilCari.filter((m) => cocokTab(m, tab));
  const jumlah = (key: TabKey) => hasilCari.filter((m) => cocokTab(m, key)).length;
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const hrefTab = (key: TabKey) => {
    const p = new URLSearchParams();
    if (key !== "semua") p.set("status", key);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/stok?${s}` : "/stok";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Stok Kendaraan</h1>
          <p className="mt-1 text-sm text-slate-500">{jumlah("semua")} unit di showroom</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/inventory"
            className="rounded-lg border border-slate-300 bg-surface px-4 py-2 text-sm shadow-sm transition hover:bg-slate-50"
          >
            Tabel lengkap
          </Link>
          <Link
            href="/inventory/new"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
          >
            + Tambah
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="-mx-1 flex gap-1 overflow-x-auto px-1" aria-label="Filter status">
          {TAB.map((t) => {
            const aktif = t.key === tab;
            return (
              <Link
                key={t.key}
                href={hrefTab(t.key)}
                aria-current={aktif ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  aktif ? "bg-blue-600 font-medium text-white" : "text-slate-600 hover:bg-slate-200/60"
                }`}
              >
                {t.label}
                <span className={`rounded-full px-1.5 text-xs ${aktif ? "bg-white/20" : "bg-slate-200 text-slate-600"}`}>
                  {jumlah(t.key)}
                </span>
              </Link>
            );
          })}
        </nav>

        <form action="/stok" className="flex gap-2 lg:w-80">
          {tab !== "semua" && <input type="hidden" name="status" value={tab} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Cari merek, model, atau plat…"
            className="w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15"
          />
          <button className="rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm transition hover:bg-slate-50">
            Cari
          </button>
        </form>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error.message}</p>
      )}

      {tampil.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 px-6 py-16 text-center text-sm text-slate-500">
          {kata ? `Tidak ada kendaraan yang cocok dengan "${q}".` : "Belum ada kendaraan di kategori ini."}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {tampil.map((m) => (
            <li key={m.id}>
              <KartuMobil mobil={m} foto={fotoUtama.get(m.id)} umur={umurHari(m.tanggal_masuk, hariIni)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function KartuMobil({ mobil: m, foto, umur }: { mobil: Mobil; foto?: string; umur: number | null }) {
  const spek = [
    m.tahun,
    m.transmisi?.toUpperCase(),
    m.kilometer != null ? `${Number(m.kilometer).toLocaleString("id-ID")} km` : null,
    m.warna,
  ].filter(Boolean);

  return (
    <DetailKendaraanPopup
      id={m.id}
      label={`${m.merek} ${m.model} (${m.tnkb})`}
      className="group block w-full cursor-pointer overflow-hidden text-left rounded-xl border border-slate-200 bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto dari storage privat (signed URL), bukan aset statis
          <img
            src={srcFoto(foto)}
            alt={`${m.merek} ${m.model}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-slate-300">
            <svg viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-14 w-20" aria-hidden>
              <path d="M6 28h52v-6l-6-3-8-9H22l-9 9-7 3v6Z" strokeLinejoin="round" />
              <circle cx="18" cy="30" r="5" fill="currentColor" stroke="none" />
              <circle cx="46" cy="30" r="5" fill="currentColor" stroke="none" />
            </svg>
            <span className="text-xs">Belum ada foto</span>
          </div>
        )}
        <StatusBadge value={m.status} className="absolute left-3 top-3 shadow-sm" />
        {umur !== null && m.status !== "terjual" && (
          <span
            title="Lama di stok"
            className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-xs font-medium shadow-sm ${
              umur > 90 ? "bg-red-100 text-red-800" : "bg-surface/90 text-slate-700"
            }`}
          >
            {umur} hari
          </span>
        )}
      </div>

      <div className="space-y-3 p-4">
        <div>
          <h2 className="truncate font-semibold" title={`${m.merek} ${m.model}`}>
            {m.merek} {m.model}
          </h2>
          <p className="mt-0.5 truncate text-sm text-slate-500">{spek.join(" · ")}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-wider">
            {m.tnkb}
          </span>
          {m.harga_jual != null ? (
            <span className="font-semibold text-link">{formatMoney(m.harga_jual)}</span>
          ) : (
            <span className="text-xs italic text-slate-400">Harga belum diisi</span>
          )}
        </div>
      </div>
    </DetailKendaraanPopup>
  );
}

export default denganMemuat(StokPage);
