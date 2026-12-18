const MAX_SISI = 2200; // px sisi terpanjang; cukup tajam untuk foto kendaraan & teks dokumen
const KUALITAS = 0.88; // WebP 0.88 hampir tak terbedakan dari aslinya
const LEWATI_DI_BAWAH = 250 * 1024; // file sekecil ini tidak perlu diutak-atik

/**
 * Perkecil foto di browser sebelum diunggah: ubah ke WebP dan batasi sisi terpanjang.
 * PDF / file kecil dikembalikan apa adanya; jika hasilnya tidak lebih kecil, pakai file asli.
 */
export async function perkecilFoto(
  file: File,
  { sisiMaks = MAX_SISI, kualitas = KUALITAS, lewatiDiBawah = LEWATI_DI_BAWAH } = {},
): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < lewatiDiBawah) return file;

  try {
    // "from-image": hormati orientasi EXIF supaya foto HP tidak berputar.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const skala = Math.min(1, sisiMaks / Math.max(bitmap.width, bitmap.height));
    const lebar = Math.round(bitmap.width * skala);
    const tinggi = Math.round(bitmap.height * skala);

    const canvas = document.createElement("canvas");
    canvas.width = lebar;
    canvas.height = tinggi;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, lebar, tinggi);
    bitmap.close();

    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", kualitas));
    if (!blob || blob.size >= file.size) return file;

    const nama = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], nama, { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file; // browser tidak mendukung / gambar rusak: biarkan server yang menolak
  }
}
