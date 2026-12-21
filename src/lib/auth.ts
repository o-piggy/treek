import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "admin" | "sales" | "staf";

export type CurrentUser = {
  id: string;
  email: string;
  nama: string | null;
  role: Role | null; // null = akun belum punya profil staf
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  // getClaims memverifikasi JWT secara lokal (JWKS di-cache), tanpa request ke server Auth
  // di setiap navigasi seperti getUser. Sesi sudah di-refresh oleh proxy.ts.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("nama, role")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    nama: profile?.nama ?? null,
    role: (profile?.role as Role | undefined) ?? null,
  };
});
