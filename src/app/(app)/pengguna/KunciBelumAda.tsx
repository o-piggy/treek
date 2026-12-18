/** Peringatan saat SUPABASE_SERVICE_ROLE_KEY belum diisi (fitur akun belum aktif). */
export function KunciBelumAda() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="font-medium">Kunci server belum diisi, fitur di halaman ini belum aktif.</p>
      <p>
        Isi <code>SUPABASE_SERVICE_ROLE_KEY</code> di <code>.env.local</code>, lalu restart dev server.
      </p>
    </div>
  );
}
