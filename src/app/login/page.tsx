"use client";

import { useActionState } from "react";
import { signIn } from "./actions";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined);

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <form action={action} className="w-full max-w-sm space-y-4 rounded-xl bg-surface p-8 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold">Treek</h1>
          <p className="text-sm text-slate-500">Sistem Manajemen Showroom</p>
        </div>

        {state?.error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
        )}

        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <button type="submit" disabled={pending}
          className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          {pending ? "Masuk…" : "Masuk"}
        </button>
        <p className="text-center text-xs text-slate-500">Akun dibuat oleh owner. Hubungi owner jika belum punya akun.</p>
      </form>
    </main>
  );
}
