"use client";

import { useActionState, useRef, useState } from "react";
import { MoneyInput } from "@/components/MoneyInput";
import { enterGoesNext, inputClass, labelClass, Stepper, StepPanel, WizardNav } from "@/components/FormWizard";
import { useFieldErrors } from "@/components/useFieldErrors";
import { buatPengguna } from "./actions";

const LANGKAH = [
  { title: "Akun login", desc: "Dipakai karyawan untuk masuk ke aplikasi" },
  { title: "Data karyawan", desc: "Identitas dan kepegawaian" },
];
const WAJIB_LANGKAH: string[][] = [["email", "password", "role"], ["nama"]];

/** Field milik langkah mana (untuk lompat ke langkah yang bermasalah). */
const langkahDari = (name: string) => (["email", "password", "role"].includes(name) ? 0 : 1);

export function BuatPenggunaForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(buatPengguna, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  // Setelah gagal simpan React mengosongkan form; isi ulang dari isian terakhir (password tidak ikut).
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const last = step === LANGKAH.length - 1;
  const goTo = (i: number) => {
    setStep(i);
    setReached((r) => Math.max(r, i));
  };

  const { errors, formProps, validate, banner, cls } = useFieldErrors(
    state,
    [
      { name: "email", label: "Email" },
      { name: "password", label: "Password" },
      { name: "role", label: "Role" },
      { name: "nama", label: "Nama" },
    ],
    (name) => goTo(langkahDari(name)),
  );
  const c = (name: string) => cls(name, inputClass);

  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.field) goTo(langkahDari(state.field));
    else if (state?.ok) {
      // Berhasil: form dikosongkan, kembali ke langkah pertama untuk karyawan berikutnya.
      setStep(0);
      setReached(0);
    }
  }

  const next = () => {
    if (formRef.current && !validate(formRef.current, WAJIB_LANGKAH[step])) return;
    goTo(step + 1);
  };

  return (
    <form ref={formRef} action={action} {...formProps} onKeyDown={(e) => enterGoesNext(e, last, next)}>
      {banner && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</p>}
      {state?.ok && <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{state.ok}</p>}

      <Stepper steps={LANGKAH.map((l) => l.title)} current={step} reached={reached} onSelect={setStep} />

      <fieldset disabled={disabled || pending} className="min-w-0">
        <StepPanel title={LANGKAH[0].title} desc={LANGKAH[0].desc} active={step === 0}>
          <Field id="email" label="Email *" error={errors.email}>
            <input id="email" name="email" type="email" autoComplete="off" defaultValue={v("email")} className={c("email")} />
          </Field>
          <Field id="password" label="Password awal * (min. 8 karakter)" error={errors.password}>
            <input id="password" name="password" type="password" autoComplete="new-password" className={c("password")} />
          </Field>
          <Field id="role" label="Role *" error={errors.role}>
            <select id="role" name="role" defaultValue={v("role", "karyawan")} className={c("role")}>
              <option value="karyawan">karyawan</option>
              <option value="sales">sales</option>
              <option value="admin">admin</option>
              <option value="owner">owner</option>
            </select>
          </Field>
        </StepPanel>

        <StepPanel title={LANGKAH[1].title} desc={LANGKAH[1].desc} active={step === 1}>
          <Field id="nama" label="Nama *" error={errors.nama}>
            <input id="nama" name="nama" defaultValue={v("nama")} autoCapitalize="characters" className={`${c("nama")} uppercase`} />
          </Field>
          <Field id="no_hp" label="No. HP / WhatsApp (wajib untuk sales)" error={errors.no_hp}>
            <input id="no_hp" name="no_hp" inputMode="tel" defaultValue={v("no_hp")} className={c("no_hp")} />
          </Field>
          <Field id="nik" label="NIK">
            <input id="nik" name="nik" maxLength={16} inputMode="numeric" defaultValue={v("nik")} className={inputClass} />
          </Field>
          <Field id="tanggal_masuk" label="Tanggal masuk">
            <input id="tanggal_masuk" name="tanggal_masuk" type="date" defaultValue={v("tanggal_masuk")} className={inputClass} />
          </Field>
          <Field id="gaji_pokok" label="Gaji pokok">
            <MoneyInput name="gaji_pokok" className={inputClass} />
          </Field>
          <Field id="alamat" label="Alamat" wide>
            <textarea id="alamat" name="alamat" rows={2} defaultValue={v("alamat")} autoCapitalize="characters" className={`${inputClass} uppercase`} />
          </Field>
        </StepPanel>
      </fieldset>

      <WizardNav
        step={step}
        last={last}
        pending={pending}
        disabled={disabled}
        submitLabel="Tambah karyawan"
        onBack={() => setStep(Math.max(step - 1, 0))}
        onNext={next}
      />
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
