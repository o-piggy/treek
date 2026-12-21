import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Signed URL berlaku 1 jam; redirect-nya di-cache browser 50 menit (selalu lebih pendek
// dari umur URL), jadi foto yang sama tidak meminta signed URL baru di setiap buka halaman.
// Nama file selalu unik (UUID), sehingga isi file di path yang sama tidak pernah berubah.
const UMUR_URL = 60 * 60;
const UMUR_CACHE = 50 * 60;

// Membuka file privat di bucket `dokumen` lewat signed URL.
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  if (!path) return new NextResponse("Path tidak ada", { status: 400 });

  // Foto KTP hanya boleh dibuka owner, dan tidak di-cache supaya akses langsung dicek ulang.
  const rahasia = path.startsWith("ktp/");
  if (rahasia && (await getCurrentUser())?.role !== "owner") {
    return new NextResponse("Tidak diizinkan", { status: 403 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("dokumen")
    .createSignedUrl(path, rahasia ? 60 : UMUR_URL);
  if (error || !data) return new NextResponse("File tidak ditemukan atau tidak diizinkan", { status: 404 });

  const res = NextResponse.redirect(data.signedUrl);
  res.headers.set("Cache-Control", rahasia ? "private, no-store" : `private, max-age=${UMUR_CACHE}`);
  return res;
}
