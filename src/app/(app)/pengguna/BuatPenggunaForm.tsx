"use client";

import { useActionState } from "react";
import { MoneyInput } from "@/components/MoneyInput";
import { buatPengguna } from "./actions";

const input =
  "w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export function BuatPenggunaForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(buatPengguna, undefined);

  return (
    <form action={action} className="space-y-4">
      {state?.error && <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{state.ok}</p>}

      <fieldset disabled={disabled || pending} className="grid gap-4 sm:grid-cols-2">
        <p className="text-xs font-semibold uppercase text-slate-400 sm:col-span-2">Akun login (uid)</p>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Email *</span>
          <input name="email" type="email" required autoComplete="off" className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Password awal * (min. 8 karakter)</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Role *</span>
          <select name="role" defaultValue="karyawan" className={input}>
            <option value="karyawan">karyawan</option>
            <option value="sales">sales</option>
            <option value="admin">admin</option>
            <option value="owner">owner</option>
          </select>
        </label>

        <p className="mt-2 text-xs font-semibold uppercase text-slate-400 sm:col-span-2">Data karyawan</p>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Nama *</span>
          <input name="nama" required className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">No. HP / WhatsApp (wajib untuk sales)</span>
          <input name="no_hp" className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">NIK</span>
          <input name="nik" maxLength={16} className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Tanggal masuk</span>
          <input name="tanggal_masuk" type="date" className={input} />
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">Gaji pokok</span>
          <MoneyInput name="gaji_pokok" className={input} />
        </label>
        <label className="block text-sm font-medium sm:col-span-2">
          <span className="mb-1 block">Alamat</span>
          <textarea name="alamat" rows={2} className={input} />
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={disabled || pending}
        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {pending ? "Menyimpan…" : "Tambah karyawan"}
      </button>
    </form>
  );
}
