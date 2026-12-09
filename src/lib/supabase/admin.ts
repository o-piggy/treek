import "server-only";
import { createClient } from "@supabase/supabase-js";

export const adminKeyTersedia = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Klien dengan service role key: MELEWATI RLS. Hanya boleh dipakai di server
 * (Server Action / Route Handler) setelah memastikan pemanggilnya owner.
 * Kunci ini rahasia: jangan beri awalan NEXT_PUBLIC_ dan jangan di-commit.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi di web/.env.local");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
