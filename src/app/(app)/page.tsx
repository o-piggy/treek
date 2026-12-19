import { denganMemuat } from "@/components/denganMemuat";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/data";
import { SalesChart, type MonthPoint } from "@/components/dashboard/SalesChart";

const TZ = "Asia/Jakarta";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const STOK_LAMA_HARI = 90;
const STNK_HARI = 30;

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const rp = (v: number) => `Rp ${compact.format(v)}`;

/** Tanggal hari ini (YYYY-MM-DD) menurut waktu Jakarta. */
function todayJakarta() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Kunci "YYYY-MM" untuk n bulan terakhir, yang terakhir = bulan ini. */
function lastMonths(today: string, n: number) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    const mm = d.getUTCMonth();
    return {
      key: `${d.getUTCFullYear()}-${String(mm + 1).padStart(2, "0")}`,
      label: BULAN[mm].slice(0, 3),
      longLabel: `${BULAN[mm]} ${d.getUTCFullYear()}`,
    };
  });
}

type InvRow = {
  id: number;
  tnkb: string;
  merek: string;
  model: string;
  tahun: number;
  status: "tersedia" | "booking" | "terjual" | "maintenance";
  harga_jual: number | null;
  tanggal_masuk: string;
  masa_berlaku_stnk: string | null;
};
type TrxRow = {
  tanggal: string;
  harga_jual: number;
};

async function Dashboard() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  await connection();

  const isManager = user?.role === "owner" || user?.role === "admin";
  const isOwner = user?.role === "owner";
  // Staf hanya melihat status kendaraan: tanpa omzet, nilai stok, tagihan, laba, atau piutang.
  const isStaf = user?.role === "staf";
  const kosong = <T,>() => Promise.resolve({ data: [] as T[], error: null });
  const today = todayJakarta();
  const months = lastMonths(today, 6);
  const bulanIni = months[5].key;
  const bulanLalu = months[4];

  const [invRes, trxRes, tagihanRes, labaRes, piutangRes] = await Promise.all([
    supabase
      .from("inventory")
      .select("id, tnkb, merek, model, tahun, status, harga_jual, tanggal_masuk, masa_berlaku_stnk")
      .neq("status", "terjual")
      .limit(2000),
    isStaf
      ? kosong<TrxRow>()
      : supabase
          .from("transaksi")
          .select("tanggal, harga_jual")
          .neq("status", "batal")
          .gte("tanggal", `${months[0].key}-01`)
          .lte("tanggal", today),
    isStaf ? kosong<{ jumlah: number }>() : supabase.from("maintenance").select("jumlah").eq("status", "menunggu"),
    isManager
      ? supabase.rpc("laba_per_unit", { p_dari: `${bulanIni}-01`, p_sampai: today })
      : Promise.resolve({ data: [] as { laba: number }[], error: null }),
    isManager
      ? supabase.from("ringkasan_transaksi").select("sisa").neq("status", "batal").gt("sisa", 0).limit(2000)
      : Promise.resolve({ data: [] as { sisa: number }[], error: null }),
  ]);

  const errors = [invRes.error, trxRes.error, tagihanRes.error, labaRes.error, piutangRes.error].filter(Boolean);
  const inv = (invRes.data ?? []) as unknown as InvRow[];
  const trx = (trxRes.data ?? []) as unknown as TrxRow[];
  const tagihan = tagihanRes.data ?? [];

  // --- Penjualan per bulan
  const perBulan: MonthPoint[] = months.map((m) => {
    const rows = trx.filter((t) => t.tanggal.startsWith(m.key));
    return { ...m, unit: rows.length, omzet: rows.reduce((s, r) => s + Number(r.harga_jual), 0) };
  });
  const ini = perBulan[5];
  const lalu = perBulan[4];
  const delta = lalu.omzet > 0 ? (ini.omzet - lalu.omzet) / lalu.omzet : null;

  // Laba = harga jual − (modal + rekondisi) − komisi, dihitung di database (owner/admin saja).
  const labaKotor = ((labaRes.data ?? []) as { laba: number }[]).reduce((s, r) => s + Number(r.laba), 0);

  // --- Stok
  const byStatus = {
    tersedia: inv.filter((r) => r.status === "tersedia"),
    booking: inv.filter((r) => r.status === "booking"),
    maintenance: inv.filter((r) => r.status === "maintenance"),
  };
  const nilaiStok = byStatus.tersedia.reduce((s, r) => s + Number(r.harga_jual ?? 0), 0);
  const tanpaHarga = byStatus.tersedia.filter((r) => r.harga_jual === null).length;

  const stokTertua = [...byStatus.tersedia, ...byStatus.booking, ...byStatus.maintenance]
    .map((r) => ({ ...r, hari: daysBetween(r.tanggal_masuk, today) }))
    .sort((a, b) => b.hari - a.hari);
  const stokLama = stokTertua.filter((r) => r.hari > STOK_LAMA_HARI);

  const stnk = inv
    .filter((r) => r.masa_berlaku_stnk)
    .map((r) => ({ ...r, sisa: daysBetween(today, r.masa_berlaku_stnk!) }))
    .filter((r) => r.sisa <= STNK_HARI)
    .sort((a, b) => a.sisa - b.sisa);

  const piutang = (piutangRes.data ?? []) as { sisa: number }[];
  const totalPiutang = piutang.reduce((s, r) => s + Number(r.sisa), 0);

  const totalTagihan = tagihan.reduce((s, r) => s + Number(r.jumlah), 0);

  const [y, m] = today.split("-").map(Number);
  const periode = `${BULAN[m - 1]} ${y}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Judul */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-slate-500">
            {periode} · data per {new Date(`${today}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" })}
          </p>
        </div>
        <Link href="/penjualan/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          + Penjualan Baru
        </Link>
      </div>

      {errors.length > 0 && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Sebagian data gagal dimuat: {errors.map((e) => e!.message).join("; ")}
        </p>
      )}

      {/* Angka utama */}
      {!isStaf && (
      <section className={`grid gap-4 ${isManager ? "lg:grid-cols-3" : ""}`}>
        <Link href="/transaksi" className={`rounded-lg border border-slate-200 bg-surface p-6 hover:border-slate-300 ${isManager ? "lg:col-span-2" : ""}`}>
          <p className="text-sm text-slate-500">Omzet penjualan {BULAN[m - 1]}</p>
          <p className="mt-1 text-5xl font-semibold tracking-tight">{rp(ini.omzet)}</p>
          <p className="mt-2 text-sm text-slate-600">
            {ini.unit} unit terjual
            <span className="mx-2 text-slate-300">·</span>
            <Delta value={delta} prev={lalu.omzet} prevLabel={bulanLalu.label} />
          </p>
        </Link>
        {isManager && (
          <Link href="/laporan/laba" className="rounded-lg border border-slate-200 bg-surface p-6 hover:border-slate-300">
            <p className="text-sm text-slate-500">Laba kotor penjualan {BULAN[m - 1]}</p>
            <p className={`mt-1 text-3xl font-semibold ${labaKotor < 0 ? "text-red-700" : ""}`}>{rp(labaKotor)}</p>
            <p className="mt-2 text-xs text-slate-500">
              Harga jual − (modal + rekondisi) − komisi. Belum termasuk biaya operasional.{" "}
              <span className="font-medium text-link">Rincian per unit →</span>
            </p>
          </Link>
        )}
      </section>
      )}

      <section className={`grid gap-4 sm:grid-cols-2 ${isManager ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <Tile
          href="/stok?status=tersedia"
          label="Stok tersedia"
          value={`${byStatus.tersedia.length} unit`}
          sub={isStaf ? "Siap dijual" : `Nilai jual ${rp(nilaiStok)}${tanpaHarga ? ` · ${tanpaHarga} belum berharga` : ""}`}
        />
        <Tile href="/stok?status=booking" label="Sedang booking" value={`${byStatus.booking.length} unit`} sub="Menunggu pelunasan" />
        {isStaf ? (
          <Tile href="/stok?status=maintenance" label="Sedang maintenance" value={`${byStatus.maintenance.length} unit`} sub="Di bengkel / perbaikan" />
        ) : (
        <Tile
          href="/maintenance"
          label="Tagihan servis menunggu owner"
          value={String(tagihan.length)}
          sub={tagihan.length ? `Total ${formatMoney(totalTagihan)}` : "Semua sudah diproses"}
          status={tagihan.length > 0 && isOwner ? "warning" : undefined}
          statusText="Perlu dibayar"
        />
        )}
        <Tile
          href="/stok"
          label={`Stok lebih dari ${STOK_LAMA_HARI} hari`}
          value={`${stokLama.length} unit`}
          sub={stokLama.length ? "Pertimbangkan turun harga" : "Tidak ada stok lama"}
          status={stokLama.length > 0 ? "warning" : undefined}
          statusText="Lama belum laku"
        />
        {isManager && (
          <Tile
            href="/piutang"
            label="Piutang berjalan"
            value={rp(totalPiutang)}
            sub={piutang.length ? `${piutang.length} transaksi belum lunas` : "Semua transaksi lunas"}
          />
        )}
      </section>

      {/* Grafik */}
      <section className={`grid gap-4 ${isStaf ? "" : "lg:grid-cols-3"}`}>
        {!isStaf && (
        <Card title="Penjualan 6 bulan terakhir" subtitle="Omzet per bulan (transaksi selain batal)" className="lg:col-span-2">
          {perBulan.every((d) => d.unit === 0) ? (
            <Empty text="Belum ada penjualan dalam 6 bulan terakhir." href="/penjualan/new" cta="Catat penjualan" />
          ) : (
            <SalesChart data={perBulan} />
          )}
        </Card>
        )}

        <Card title="Komposisi stok" subtitle={`${inv.length} unit belum terjual`}>
          <StockBar
            parts={[
              { name: "Tersedia", n: byStatus.tersedia.length, color: "var(--viz-series-1)" },
              { name: "Booking", n: byStatus.booking.length, color: "var(--viz-series-2)" },
              { name: "Maintenance", n: byStatus.maintenance.length, color: "var(--viz-series-3)" },
            ]}
          />
        </Card>
      </section>

      {/* Perlu perhatian */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card title="Stok paling lama" subtitle="Dihitung dari tanggal masuk">
          {stokTertua.length === 0 ? (
            <Empty text="Belum ada stok." href="/inventory/new" cta="Tambah kendaraan" />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {stokTertua.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={`/inventory/${r.id}`} className="flex items-center justify-between gap-3 py-2 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {r.merek} {r.model} {r.tahun}
                      </span>
                      <span className="text-xs text-slate-500">
                        {r.tnkb} · {r.harga_jual !== null ? formatMoney(r.harga_jual) : "harga belum diisi"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {r.hari} hari
                      </span>
                      {r.hari > STOK_LAMA_HARI && <StatusBadge kind="warning" text="Lama" />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Pajak STNK" subtitle={`Habis dalam ${STNK_HARI} hari atau sudah lewat`}>
          {stnk.length === 0 ? (
            <Empty text={`Tidak ada STNK yang habis dalam ${STNK_HARI} hari.`} />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {stnk.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={`/inventory/${r.id}`} className="flex items-center justify-between gap-3 py-2 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {r.merek} {r.model} {r.tahun}
                      </span>
                      <span className="text-xs text-slate-500">
                        {r.tnkb} · berlaku s.d.{" "}
                        {new Date(`${r.masa_berlaku_stnk}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                      </span>
                    </span>
                    {r.sisa < 0 ? (
                      <StatusBadge kind="critical" text={`Lewat ${-r.sisa} hari`} />
                    ) : (
                      <StatusBadge kind="warning" text={r.sisa === 0 ? "Hari ini" : `${r.sisa} hari lagi`} />
                    )}
                  </Link>
                </li>
              ))}
              {stnk.length > 5 && <li className="py-2 text-xs text-slate-500">+{stnk.length - 5} lainnya</li>}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}

/* ---------- Komponen kecil ---------- */

function Delta({ value, prev, prevLabel }: { value: number | null; prev: number; prevLabel: string }) {
  if (value === null) return <span className="text-slate-500">{prevLabel}: {rp(prev)}</span>;
  const pct = `${Math.abs(value * 100).toLocaleString("id-ID", { maximumFractionDigits: 0 })}%`;
  if (value === 0) return <span className="text-slate-500">sama dengan {prevLabel}</span>;
  const up = value > 0;
  return (
    <span className="font-medium" style={{ color: up ? "var(--viz-good-text)" : "var(--viz-critical)" }}>
      {up ? "▲" : "▼"} {up ? "+" : "−"}
      {pct} <span className="font-normal text-slate-500">vs {prevLabel}</span>
    </span>
  );
}

function Tile({
  href,
  label,
  value,
  sub,
  status,
  statusText,
}: {
  href: string;
  label: string;
  value: string;
  sub?: string;
  status?: "warning";
  statusText?: string;
}) {
  return (
    <Link href={href} className="rounded-lg border border-slate-200 bg-surface p-5 hover:border-slate-300">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-slate-500">{label}</p>
        {status && statusText && <StatusBadge kind={status} text={statusText} />}
      </div>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Link>
  );
}

/** Status selalu ikon + teks, tidak hanya warna. */
function StatusBadge({ kind, text }: { kind: "warning" | "critical"; text: string }) {
  const color = kind === "warning" ? "var(--viz-warning)" : "var(--viz-critical)";
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        {kind === "warning" ? (
          <path d="M6 1 11.2 10.5H.8Z" fill={color} />
        ) : (
          <circle cx="6" cy="6" r="5" fill={color} />
        )}
        <path d={kind === "warning" ? "M6 4.3v3M6 8.6v.2" : "M6 3.4v3.4M6 8.4v.2"} stroke={kind === "warning" ? "#0b0b0b" : "#fff"} strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      {text}
    </span>
  );
}

function Card({ title, subtitle, className = "", children }: { title: string; subtitle?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-lg border border-slate-200 bg-surface p-5 ${className}`}>
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
      <p>{text}</p>
      {href && cta && (
        <Link href={href} className="font-medium text-link hover:underline">
          {cta} →
        </Link>
      )}
    </div>
  );
}

/** Tall segmented bar: satu keseluruhan dibagi ≤ 6 bagian. */
function StockBar({ parts }: { parts: { name: string; n: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  if (total === 0) return <Empty text="Belum ada stok." href="/inventory/new" cta="Tambah kendaraan" />;
  const shown = parts.filter((p) => p.n > 0);
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;
  return (
    <div>
      <div
        className="flex h-7 gap-0.5"
        role="img"
        aria-label={`Komposisi stok: ${parts.map((p) => `${p.name} ${p.n} unit (${pct(p.n)})`).join(", ")}`}
      >
        {shown.map((p) => (
          <div
            key={p.name}
            title={`${p.name}: ${p.n} unit (${pct(p.n)})`}
            className="flex min-w-1 items-center rounded px-2 text-xs font-semibold text-white"
            style={{ flexGrow: p.n, flexBasis: 0, background: p.color }}
          >
            {p.n / total >= 0.15 ? pct(p.n) : null}
          </div>
        ))}
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
              {p.name}
            </span>
            <span className="font-medium" style={{ fontVariantNumeric: "tabular-nums" }}>
              {p.n} unit
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default denganMemuat(Dashboard);
