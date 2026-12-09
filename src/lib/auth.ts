import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "admin" | "sales" | "karyawan";

export type CurrentUser = {
  id: string;
  email: string;
  nama: string | null;
  role: Role | null; // null = akun belum punya profil staf
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("nama, role")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    id: data.user.id,
    email: data.user.email ?? "",
    nama: profile?.nama ?? null,
    role: (profile?.role as Role | undefined) ?? null,
  };
});
