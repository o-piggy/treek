"use client";

import { useActionState } from "react";
import { MoneyInput } from "@/components/MoneyInput";
import { useFieldErrors } from "@/components/useFieldErrors";
import { buatPengguna } from "./actions";

const input =
  "w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm transition-colors hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-100";

export function BuatPenggunaForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(buatPengguna, undefined);
  // Setelah gagal simpan React mengosongkan form; isi ulang dari isian terakhir (password tidak ikut).
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;

  const { errors, formProps, banner, cls } = useFieldErrors(state, [
    { name: "email", label: "Email" },
    { name: "password", label: "Password" },
    { name: "role", label: "Role" },
    { name: "nama", label: "Nama" },
  ]);
  const c = (name: string) => cls(name, input);

  return (
    <form action={action} className="space-y-4" {...formProps}>
      {banner && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</p>}
      {state?.ok && <p className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{state.ok}</p>}

      <fieldset disabled={disabled || pending} className="grid gap-4 sm:grid-cols-2">
        <p className="text-xs font-semibold uppercase text-slate-400 sm:col-span-2">Akun login (uid)</p>
        <Field label="Email *" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="off" defaultValue={v("email")} className={c("email")} />
        </Field>
        <Field label="Password awal * (min. 8 karakter)" error={errors.password}>
          <input id="password" name="password" type="password" autoComplete="new-password" className={c("password")} />
        </Field>
        <Field label="Role *" error={errors.role}>
          <select id="role" name="role" defaultValue={v("role", "karyawan")} className={c("role")}>
            <option value="karyawan">karyawan</option>
            <option value="sales">sales</option>
            <option value="admin">admin</option>
            <option value="owner">owner</option>
          </select>
        </Field>

        <p className="mt-2 text-xs font-semibold uppercase text-slate-400 sm:col-span-2">Data karyawan</p>
        <Field label="Nama *" error={errors.nama}>
          <input id="nama" name="nama" defaultValue={v("nama")} className={c("nama")} />
        </Field>
        <Field label="No. HP / WhatsApp (wajib untuk sales)" error={errors.no_hp}>
          <input id="no_hp" name="no_hp" inputMode="tel" defaultValue={v("no_hp")} className={c("no_hp")} />
        </Field>
        <Field label="NIK">
          <input id="nik" name="nik" maxLength={16} inputMode="numeric" defaultValue={v("nik")} className={input} />
        </Field>
        <Field label="Tanggal masuk">
          <input id="tanggal_masuk" name="tanggal_masuk" type="date" defaultValue={v("tanggal_masuk")} className={input} />
        </Field>
        <Field label="Gaji pokok">
          <MoneyInput name="gaji_pokok" className={input} />
        </Field>
        <Field label="Alamat" wide>
          <textarea id="alamat" name="alamat" rows={2} defaultValue={v("alamat")} className={input} />
        </Field>
      </fieldset>

      <button
        type="submit"
        disabled={disabled || pending}
        className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-50 disabled:active:scale-100"
      >
        {pending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
        {pending ? "Menyimpan…" : "Tambah karyawan"}
      </button>
    </form>
  );
}

function Field({
  label, children, wide, error,
}: { label: string; children: React.ReactNode; wide?: boolean; error?: string }) {
  return (
    <label className={`block text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
    </label>
  );
}
