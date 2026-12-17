"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { MoneyInput } from "@/components/MoneyInput";
import { useFieldErrors } from "@/components/useFieldErrors";
import { buatPenjualan } from "./actions";

type Mobil = { id: number; label: string; harga_jual: number | null };
type Opsi = { id: number; nama: string };

const input =
  "w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm transition-colors hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-100";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

const TUKAR_TAMBAH_WAJIB = [
  ["tt_tnkb", "Plat"], ["tt_merek", "Merek"], ["tt_model", "Model"], ["tt_tahun", "Tahun"],
  ["tt_warna", "Warna"], ["tt_kilometer", "Kilometer"], ["tt_no_rangka", "No. rangka"],
  ["tt_no_mesin", "No. mesin"], ["tt_appraisal", "Nilai appraisal"],
] as const;

export function PenjualanForm({
  mobil, customers, sales, today,
}: { mobil: Mobil[]; customers: Opsi[]; sales: Opsi[]; today: string }) {
  const [state, action, pending] = useActionState(buatPenjualan, undefined);
  const [hargaJual, setHargaJual] = useState("");
  const [adaTT, setAdaTT] = useState(false);
  const [appraisal, setAppraisal] = useState("");

  const sisa = Number(hargaJual || 0) - (adaTT ? Number(appraisal || 0) : 0);
  // Setelah gagal simpan React mengosongkan form; isi ulang dari isian terakhir yang dikembalikan server.
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;

  const { errors, formProps, banner, cls } = useFieldErrors(state, [
    { name: "inventory_id", label: "Mobil yang dijual" },
    { name: "customer_id", label: "Customer" },
    { name: "sales_id", label: "Sales" },
    { name: "harga_jual", label: "Harga jual" },
    { name: "status", label: "Status" },
    ...(adaTT ? TUKAR_TAMBAH_WAJIB.map(([name, label]) => ({ name, label: `${label} mobil tukar tambah` })) : []),
  ]);
  const c = (name: string) => cls(name, input);

  return (
    <form action={action} className="space-y-6" {...formProps}>
      {banner && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</div>
      )}

      <fieldset disabled={pending} className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Mobil yang dijual *" wide error={errors.inventory_id}>
          <select
            id="inventory_id" name="inventory_id" className={c("inventory_id")} defaultValue={v("inventory_id")}
            onChange={(e) => {
              const m = mobil.find((x) => String(x.id) === e.target.value);
              setHargaJual(m?.harga_jual != null ? String(m.harga_jual) : "");
            }}
          >
            <option value="">— pilih (hanya yang tersedia) —</option>
            {mobil.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Field>
        <Field label="Customer *" error={errors.customer_id}>
          <select id="customer_id" name="customer_id" className={c("customer_id")} defaultValue={v("customer_id")}>
            <option value="">— pilih —</option>
            {customers.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
          </select>
        </Field>
        <Field label="Sales *" error={errors.sales_id}>
          <select id="sales_id" name="sales_id" className={c("sales_id")} defaultValue={v("sales_id")}>
            <option value="">— pilih —</option>
            {sales.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
          </select>
        </Field>
        <Field label="Harga jual *" error={errors.harga_jual}>
          <MoneyInput name="harga_jual" className={c("harga_jual")} value={hargaJual} onValueChange={setHargaJual} />
        </Field>
        <Field label="Komisi">
          <MoneyInput name="komisi" className={input} />
        </Field>
        <Field label="Metode *">
          <select id="metode" name="metode" className={input} defaultValue="transfer">
            <option value="transfer">transfer</option>
          </select>
        </Field>
        <Field label="Status *" error={errors.status}>
          <select id="status" name="status" className={c("status")} defaultValue={v("status", "booking")}>
            <option value="booking">booking</option><option value="lunas">lunas</option><option value="batal">batal</option>
          </select>
        </Field>
        <Field label="Tanggal">
          <input id="tanggal" name="tanggal" type="date" className={input} defaultValue={v("tanggal", today)} />
        </Field>
      </fieldset>

      <div className="rounded-lg border border-slate-200 p-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="ada_tukar_tambah" checked={adaTT} onChange={(e) => setAdaTT(e.target.checked)} className="h-4 w-4 cursor-pointer" />
          Ada tukar tambah
        </label>

        {adaTT && (
          <fieldset disabled={pending} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <p className="text-xs text-slate-500 sm:col-span-2">
              Mobil lama customer otomatis masuk ke Stok Kendaraan (sumber trade_in, modal = nilai appraisal).
            </p>
            <Field label="Plat (TNKB) *" error={errors.tt_tnkb}>
              <input id="tt_tnkb" name="tt_tnkb" defaultValue={v("tt_tnkb")} className={c("tt_tnkb")} />
            </Field>
            <Field label="Merek *" error={errors.tt_merek}>
              <input id="tt_merek" name="tt_merek" defaultValue={v("tt_merek")} className={c("tt_merek")} />
            </Field>
            <Field label="Model *" error={errors.tt_model}>
              <input id="tt_model" name="tt_model" defaultValue={v("tt_model")} className={c("tt_model")} />
            </Field>
            <Field label="Tahun *" error={errors.tt_tahun}>
              <input id="tt_tahun" name="tt_tahun" type="number" min="1950" defaultValue={v("tt_tahun")} className={c("tt_tahun")} />
            </Field>
            <Field label="Warna *" error={errors.tt_warna}>
              <input id="tt_warna" name="tt_warna" defaultValue={v("tt_warna")} className={c("tt_warna")} />
            </Field>
            <Field label="Kilometer *" error={errors.tt_kilometer}>
              <input id="tt_kilometer" name="tt_kilometer" type="number" min="0" defaultValue={v("tt_kilometer")} className={c("tt_kilometer")} />
            </Field>
            <Field label="Transmisi *">
              <select id="tt_transmisi" name="tt_transmisi" className={input} defaultValue={v("tt_transmisi", "manual")}>
                <option value="manual">manual</option><option value="matic">matic</option>
              </select>
            </Field>
            <Field label="No. rangka *" error={errors.tt_no_rangka}>
              <input id="tt_no_rangka" name="tt_no_rangka" defaultValue={v("tt_no_rangka")} className={c("tt_no_rangka")} />
            </Field>
            <Field label="No. mesin *" error={errors.tt_no_mesin}>
              <input id="tt_no_mesin" name="tt_no_mesin" defaultValue={v("tt_no_mesin")} className={c("tt_no_mesin")} />
            </Field>
            <Field label="Nilai appraisal *" error={errors.tt_appraisal}>
              <MoneyInput name="tt_appraisal" className={c("tt_appraisal")} value={appraisal} onValueChange={setAppraisal} />
            </Field>
          </fieldset>
        )}
      </div>

      <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
        <div className="flex justify-between"><span>Harga jual</span><span>{rupiah.format(Number(hargaJual || 0))}</span></div>
        {adaTT && (
          <div className="flex justify-between text-slate-600"><span>Nilai tukar tambah</span><span>− {rupiah.format(Number(appraisal || 0))}</span></div>
        )}
        <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 font-semibold">
          <span>Sisa bayar customer</span><span>{rupiah.format(sisa)}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={pending}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-50 disabled:active:scale-100">
          {pending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          {pending ? "Menyimpan…" : "Simpan penjualan"}
        </button>
        <Link href="/transaksi" className="rounded-md border border-slate-300 px-4 py-2 text-sm transition hover:bg-slate-50 active:scale-95">Batal</Link>
      </div>
    </form>
  );
}

function Field({
  label, children, wide, error,
}: { label: string; children: React.ReactNode; wide?: boolean; error?: string }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
    </label>
  );
}
