import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

export async function createClient() {
  const cookieStore = await cookies();
  // Supabase membaca jam (Date.now) untuk cek sesi. Dengan partialPrefetching, cookie sudah tersedia
  // saat prerender App Shell, jadi tandai di sini bahwa I/O dimulai: prerender berhenti, sisanya saat request.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Dipanggil dari Server Component: cookie di-refresh oleh proxy.ts
          }
        },
      },
    },
  );
}
