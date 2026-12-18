import { Suspense, type ReactNode } from "react";

/**
 * Bungkus isi halaman (yang mengambil data Supabase saat request) dengan <Suspense>, supaya
 * pindah halaman langsung tampil dengan placeholder lalu datanya menyusul (instant navigation).
 */
export function denganMemuat<P extends object>(Isi: (props: P) => Promise<ReactNode>) {
  function Halaman(props: P) {
    return (
      <Suspense fallback={<p className="text-sm text-slate-500">Memuat data…</p>}>
        <Isi {...props} />
      </Suspense>
    );
  }
  Halaman.displayName = `denganMemuat(${Isi.name})`;
  return Halaman;
}
