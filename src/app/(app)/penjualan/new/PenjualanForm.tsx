"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { MoneyInput } from "@/components/MoneyInput";
import { buatPenjualan } from "./actions";

type Mobil = { id: number; label: string; harga_jual: number | null };
type Opsi = { id: number; nama: string };

const input =
  "w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export function PenjualanForm({
  mobil, customers, sales, today,
}: { mobil: Mobil[]; customers: Opsi[]; sales: Opsi[]; today: string }) {
  const [state, action, pending] = useActionState(buatPenjualan, undefined);
  const [hargaJual, setHargaJual] = useState("");
  const [adaTT, setAdaTT] = useState(false);
  const [appraisal, setAppraisal] = useState("");

  const sisa = Number(hargaJual || 0) - (adaTT ? Number(appraisal || 0) : 0);

  return (
    <form action={action} className="space-y-6">
      {state?.error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
      )}

      <fieldset disabled={pending} className="grid gap-5 sm:grid-cols-2">
        <Field label="Mobil yang dijual *" wide>
          <select
            name="inventory_id" className={input} defaultValue=""
            onChange={(e) => {
              const m = mobil.find((x) => String(x.id) === e.target.value);
              setHargaJual(m?.harga_jual != null ? String(m.harga_jual) : "");
            }}
          >
            <option value="">— pilih (hanya yang tersedia) —</option>
            {mobil.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Field>
        <Field label="Customer *">
          <select name="customer_id" className={input} defaultValue="">
            <option value="">— pilih —</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
        </Field>
        <Field label="Sales *">
          <select name="sales_id" className={input} defaultValue="">
            <option value="">— pilih —</option>
            {sales.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
          </select>
        </Field>
        <Field label="Harga jual *">
          <MoneyInput name="harga_jual" className={input} value={hargaJual} onValueChange={setHargaJual} />
        </Field>
        <Field label="Komisi">
          <MoneyInput name="komisi" className={input} />
        </Field>
        <Field label="Metode *">
          <select name="metode" className={input} defaultValue="transfer">
            <option value="transfer">transfer</option>
          </select>
        </Field>
        <Field label="Status *">
          <select name="status" className={input} defaultValue="booking">
            <option value="booking">booking</option><option value="lunas">lunas</option><option value="batal">batal</option>
          </select>
        </Field>
        <Field label="Tanggal">
          <input name="tanggal" type="date" className={input} defaultValue={today} />
        </Field>
      </fieldset>

      <div className="rounded-lg border border-slate-200 p-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="ada_tukar_tambah" checked={adaTT} onChange={(e) => setAdaTT(e.target.checked)} className="h-4 w-4" />
          Ada tukar tambah
        </label>

        {adaTT && (
          <fieldset disabled={pending} className="mt-4 grid gap-4 sm:grid-cols-2">
            <p className="text-xs text-slate-500 sm:col-span-2">
              Mobil lama customer otomatis masuk ke Stok Kendaraan (sumber trade_in, modal = nilai appraisal).
            </p>
            <Field label="Plat (TNKB) *"><input name="tt_tnkb" className={input} /></Field>
            <Field label="Merek *"><input name="tt_merek" className={input} /></Field>
            <Field label="Model *"><input name="tt_model" className={input} /></Field>
            <Field label="Tahun *"><input name="tt_tahun" type="number" min="1950" className={input} /></Field>
            <Field label="Warna *"><input name="tt_warna" className={input} /></Field>
            <Field label="Kilometer *"><input name="tt_kilometer" type="number" min="0" className={input} /></Field>
            <Field label="Transmisi *">
              <select name="tt_transmisi" className={input} defaultValue="manual">
                <option value="manual">manual</option><option value="matic">matic</option>
              </select>
            </Field>
            <Field label="No. rangka *"><input name="tt_no_rangka" className={input} /></Field>
            <Field label="No. mesin *"><input name="tt_no_mesin" className={input} /></Field>
            <Field label="Nilai appraisal *">
              <MoneyInput name="tt_appraisal" className={input} value={appraisal} onValueChange={setAppraisal} />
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
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          {pending ? "Menyimpan…" : "Simpan penjualan"}
        </button>
        <Link href="/transaksi" className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Batal</Link>
      </div>
    </form>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
