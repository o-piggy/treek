// Foto kendaraan: aturan bersama (server & browser) + pengecil foto di browser.
import { perkecilFoto } from "@/lib/compressImage";

export const FOTO_MAKS = 10; // per kendaraan
export const FOTO_TIPE = ["image/jpeg", "image/png", "image/webp"];
export const FOTO_MAKS_BYTE = 5 * 1024 * 1024; // batas bucket `dokumen`
/** Total foto dalam satu kali simpan form (batas Server Action 6 MB, sisakan untuk isian lain). */
export const FOTO_TOTAL_MAKS_BYTE = 5.5 * 1024 * 1024;

/** Foto bisa berupa URL lengkap atau path di bucket `dokumen` (dibuka lewat signed URL). */
export const srcFoto = (url: string) =>
  /^https?:\/\//.test(url) ? url : `/api/file?path=${encodeURIComponent(url)}`;

export const ukuranMB = (byte: number) => `${(byte / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

/**
 * Kecilkan foto kendaraan di browser: sisi terpanjang maks 1600 px, WebP. Lebih kecil dari
 * dokumen supaya 10 foto muat dalam satu kali simpan form (foto HP 4–8 MB → ±200–500 KB).
 */
export const kompresFoto = (file: File) =>
  perkecilFoto(file, { sisiMaks: 1600, kualitas: 0.82, lewatiDiBawah: 0 });
