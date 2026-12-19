"use client";

import { useState } from "react";
import { perkecilFoto } from "@/lib/compressImage";
import { ukuranMB } from "@/lib/foto";

/** Input file dokumen (foto KTP, bukti bayar): foto dikecilkan di browser (maks 1800 px, WebP); PDF dikirim apa adanya. */
export function KtpInput({
  name,
  id,
  accept = "image/jpeg,image/png,image/webp",
  required,
}: {
  name: string;
  id: string;
  accept?: string;
  required?: boolean;
}) {
  const [info, setInfo] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return setInfo(null);
    const kecil = await perkecilFoto(file, { sisiMaks: 1800, kualitas: 0.85, lewatiDiBawah: 0 });
    if (kecil !== file) {
      const dt = new DataTransfer();
      dt.items.add(kecil);
      input.files = dt.files;
    }
    setInfo(`${kecil.name} · ${ukuranMB(kecil.size)}`);
  }

  return (
    <div>
      <input
        id={id}
        name={name}
        type="file"
        accept={accept}
        required={required}
        onChange={onChange}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-transparent file:px-3 file:py-2 file:text-sm hover:file:bg-slate-100"
      />
      {info && <p className="mt-1.5 text-xs text-slate-500">{info}</p>}
    </div>
  );
}
