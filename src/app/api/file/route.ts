import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Membuka file privat di bucket `dokumen` lewat signed URL berumur pendek.
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  if (!path) return new NextResponse("Path tidak ada", { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 60);
  if (error || !data) return new NextResponse("File tidak ditemukan atau tidak diizinkan", { status: 404 });

  return NextResponse.redirect(data.signedUrl);
}
