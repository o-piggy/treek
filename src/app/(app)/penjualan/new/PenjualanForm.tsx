"use client";

import { useActionState, useRef, useState } from "react";
import { MoneyInput } from "@/components/MoneyInput";
import { enterGoesNext, inputClass, labelClass, Stepper, StepPanel, WizardNav } from "@/components/FormWizard";
import { useFieldErrors } from "@/components/useFieldErrors";
import { rapikanPlatSaatKetik } from "@/lib/plat";
import { buatPenjualan } from "./actions";

type Mobil = { id: number; label: string; harga_jual: number | null };
type Opsi = { id: number; nama: string };

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

const LANGKAH = [
  { title: "Penjualan", desc: "Pilih mobil, customer, dan sales" },
  { title: "Harga", desc: "Harga jual, komisi, dan status penjualan" },
  { title: "Tukar tambah", desc: "Opsional — jika customer menyerahkan mobil lamanya" },
];
const WAJIB_LANGKAH: string[][] = [["inventory_id", "customer_id", "sales_id"], ["harga_jual", "status"], []];

const TUKAR_TAMBAH_WAJIB = [
  ["tt_tnkb", "Plat"], ["tt_merek", "Merek"], ["tt_model", "Model"], ["tt_tahun", "Tahun"],
  ["tt_warna", "Warna"], ["tt_kilometer", "Kilometer"], ["tt_no_rangka", "No. rangka"],
  ["tt_no_mesin", "No. mesin"], ["tt_appraisal", "Nilai appraisal"],
] as const;

/** Field milik langkah mana (untuk lompat ke langkah yang bermasalah). */
function langkahDari(name: string) {
  if (["inventory_id", "customer_id", "sales_id"].includes(name)) return 0;
  if (name.startsWith("tt_") || name === "ada_tukar_tambah") return 2;
  return 1;
}

export function PenjualanForm({
  mobil, customers, sales, today,
}: { mobil: Mobil[]; customers: Opsi[]; sales: Opsi[]; today: string }) {
  const [state, action, pending] = useActionState(buatPenjualan, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [hargaJual, setHargaJual] = useState("");
  const [adaTT, setAdaTT] = useState(false);
  const [appraisal, setAppraisal] = useState("");

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const last = step === LANGKAH.length - 1;
  const goTo = (i: number) => {
    setStep(i);
    setReached((r) => Math.max(r, i));
  };

  const sisa = Number(hargaJual || 0) - (adaTT ? Number(appraisal || 0) : 0);
  // Setelah gagal simpan React mengosongkan form; isi ulang dari isian terakhir yang dikembalikan server.
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;

  const { errors, formProps, validate, banner, cls } = useFieldErrors(
    state,
    [
      { name: "inventory_id", label: "Mobil yang dijual" },
      { name: "customer_id", label: "Customer" },
      { name: "sales_id", label: "Sales" },
      { name: "harga_jual", label: "Harga jual" },
      { name: "status", label: "Status" },
      ...(adaTT ? TUKAR_TAMBAH_WAJIB.map(([name, label]) => ({ name, label: `${label} mobil tukar tambah` })) : []),
    ],
    (name) => goTo(langkahDari(name)),
  );
  const c = (name: string) => cls(name, inputClass);

  // Saat server menolak satu field, pindah ke langkah yang memuatnya.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.field) goTo(langkahDari(state.field));
  }

  const next = () => {
    const names = step === 2 ? [] : WAJIB_LANGKAH[step];
    if (formRef.current && !validate(formRef.current, names)) return;
    goTo(step + 1);
  };

  return (
    <form
      ref={formRef}
      action={action}
      data-jaga
      {...formProps}
      onKeyDown={(e) => enterGoesNext(e, last, next)}
    >
      {banner && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</div>
      )}

      <Stepper steps={LANGKAH.map((l) => l.title)} current={step} reached={reached} onSelect={setStep} />

      <div className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
        <fieldset disabled={pending} className="min-w-0">
          <StepPanel title={LANGKAH[0].title} desc={LANGKAH[0].desc} active={step === 0}>
            <Field id="inventory_id" label="Mobil yang dijual *" wide error={errors.inventory_id}>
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
            <Field id="customer_id" label="Customer *" error={errors.customer_id}>
              <select id="customer_id" name="customer_id" className={c("customer_id")} defaultValue={v("customer_id")}>
                <option value="">— pilih —</option>
                {customers.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
              </select>
            </Field>
            <Field id="sales_id" label="Sales *" error={errors.sales_id}>
              <select id="sales_id" name="sales_id" className={c("sales_id")} defaultValue={v("sales_id")}>
                <option value="">— pilih —</option>
                {sales.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
              </select>
            </Field>
          </StepPanel>

          <StepPanel title={LANGKAH[1].title} desc={LANGKAH[1].desc} active={step === 1}>
            <Field id="harga_jual" label="Harga jual *" error={errors.harga_jual}>
              <MoneyInput name="harga_jual" className={c("harga_jual")} value={hargaJual} onValueChange={setHargaJual} />
            </Field>
            <Field id="komisi" label="Komisi">
              <MoneyInput name="komisi" className={inputClass} />
            </Field>
            <Field id="metode" label="Metode *">
              <select id="metode" name="metode" className={inputClass} defaultValue="transfer">
                <option value="transfer">transfer</option>
              </select>
            </Field>
            <Field id="status" label="Status *" error={errors.status}>
              <select id="status" name="status" className={c("status")} defaultValue={v("status", "booking")}>
                <option value="booking">booking</option><option value="lunas">lunas</option><option value="batal">batal</option>
              </select>
            </Field>
            <Field id="tanggal" label="Tanggal">
              <input id="tanggal" name="tanggal" type="date" className={inputClass} defaultValue={v("tanggal", today)} />
            </Field>
          </StepPanel>

          <StepPanel title={LANGKAH[2].title} desc={LANGKAH[2].desc} active={step === 2}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-50 sm:col-span-2">
              <input
                type="checkbox" name="ada_tukar_tambah" checked={adaTT}
                onChange={(e) => setAdaTT(e.target.checked)}
                className="h-5 w-5 cursor-pointer rounded accent-blue-600"
              />
              Ada tukar tambah
            </label>

            {adaTT && (
              <>
                <p className="text-xs text-slate-500 sm:col-span-2">
                  Mobil lama customer otomatis masuk ke Stok Kendaraan (sumber trade_in, modal = nilai appraisal).
                </p>
                <Field id="tt_tnkb" label="Plat (TNKB) *" error={errors.tt_tnkb}>
                  <input id="tt_tnkb" name="tt_tnkb" defaultValue={v("tt_tnkb")} onInput={rapikanPlatSaatKetik} autoCapitalize="characters" className={`${c("tt_tnkb")} uppercase`} />
                </Field>
                <Field id="tt_merek" label="Merek *" error={errors.tt_merek}>
                  <input id="tt_merek" name="tt_merek" defaultValue={v("tt_merek")} autoCapitalize="characters" className={`${c("tt_merek")} uppercase`} />
                </Field>
                <Field id="tt_model" label="Model *" error={errors.tt_model}>
                  <input id="tt_model" name="tt_model" defaultValue={v("tt_model")} autoCapitalize="characters" className={`${c("tt_model")} uppercase`} />
                </Field>
                <Field id="tt_tahun" label="Tahun *" error={errors.tt_tahun}>
                  <input id="tt_tahun" name="tt_tahun" type="number" min="1950" defaultValue={v("tt_tahun")} className={c("tt_tahun")} />
                </Field>
                <Field id="tt_warna" label="Warna *" error={errors.tt_warna}>
                  <input id="tt_warna" name="tt_warna" defaultValue={v("tt_warna")} autoCapitalize="characters" className={`${c("tt_warna")} uppercase`} />
                </Field>
                <Field id="tt_kilometer" label="Kilometer *" error={errors.tt_kilometer}>
                  <input id="tt_kilometer" name="tt_kilometer" type="number" min="0" defaultValue={v("tt_kilometer")} className={c("tt_kilometer")} />
                </Field>
                <Field id="tt_transmisi" label="Transmisi *">
                  <select id="tt_transmisi" name="tt_transmisi" className={inputClass} defaultValue={v("tt_transmisi", "manual")}>
                    <option value="manual">manual</option><option value="matic">matic</option>
                  </select>
                </Field>
                <Field id="tt_no_rangka" label="No. rangka *" error={errors.tt_no_rangka}>
                  <input id="tt_no_rangka" name="tt_no_rangka" defaultValue={v("tt_no_rangka")} autoCapitalize="characters" className={`${c("tt_no_rangka")} uppercase`} />
                </Field>
                <Field id="tt_no_mesin" label="No. mesin *" error={errors.tt_no_mesin}>
                  <input id="tt_no_mesin" name="tt_no_mesin" defaultValue={v("tt_no_mesin")} autoCapitalize="characters" className={`${c("tt_no_mesin")} uppercase`} />
                </Field>
                <Field id="tt_appraisal" label="Nilai appraisal *" error={errors.tt_appraisal}>
                  <MoneyInput name="tt_appraisal" className={c("tt_appraisal")} value={appraisal} onValueChange={setAppraisal} />
                </Field>
              </>
            )}

            <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm sm:col-span-2">
              <div className="flex justify-between"><span>Harga jual</span><span>{rupiah.format(Number(hargaJual || 0))}</span></div>
              {adaTT && (
                <div className="flex justify-between text-slate-600"><span>Nilai tukar tambah</span><span>− {rupiah.format(Number(appraisal || 0))}</span></div>
              )}
              <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 font-semibold">
                <span>Sisa bayar customer</span><span>{rupiah.format(sisa)}</span>
              </div>
            </div>
          </StepPanel>
        </fieldset>

        <WizardNav
          step={step}
          last={last}
          pending={pending}
          cancelHref="/transaksi"
          submitLabel="Simpan penjualan"
          onBack={() => setStep(Math.max(step - 1, 0))}
          onNext={next}
        />
      </div>
    </form>
  );
}

function Field({
  id, label, children, wide, error,
}: { id: string; label: string; children: React.ReactNode; wide?: boolean; error?: string }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
