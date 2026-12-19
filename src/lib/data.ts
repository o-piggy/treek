import { createClient } from "@/lib/supabase/server";
import { refLabels, type Field, type Row } from "@/lib/resources";

export type Option = { value: string; label: string };

/** Ambil opsi dropdown untuk semua field relasi (ref). */
export async function loadRefOptions(fields: Field[]) {
  const supabase = await createClient();
  const tables = [...new Set(fields.filter((f) => f.type === "ref").map((f) => f.ref!))];

  const entries = await Promise.all(
    tables.map(async (table) => {
      const cfg = refLabels[table];
      const { data } = await supabase
        .from(table)
        .select(cfg.select)
        .order("id", { ascending: false })
        .limit(500);
      const rows = (data ?? []) as unknown as Row[];
      const options: Option[] = rows.map((r) => ({ value: String(r.id), label: cfg.format(r) }));
      return [table, options] as const;
    }),
  );

  return Object.fromEntries(entries) as Record<string, Option[]>;
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatMoney(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  return rupiah.format(Number(value));
}

export function formatDateTime(value: unknown) {
  if (!value) return "—";
  return new Date(String(value)).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * Nilai field rahasia (saat ini hanya modal kendaraan) untuk owner/admin, lewat RPC security definer
 * karena kolomnya tidak bisa dibaca langsung. Mengembalikan Map id -> { kolom: nilai }.
 */
export async function ambilRahasia(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  slug: string,
  ids: (string | number)[],
): Promise<Map<string, Record<string, unknown>>> {
  const hasil = new Map<string, Record<string, unknown>>();
  if (slug !== "inventory" || ids.length === 0) return hasil;
  const { data } = await supabase.rpc("modal_kendaraan", { p_ids: ids.map(Number) });
  for (const r of (data ?? []) as { id: number; modal: number }[]) hasil.set(String(r.id), { modal: r.modal });
  return hasil;
}
