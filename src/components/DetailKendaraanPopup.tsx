"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { detailKendaraan, type DetailKendaraan, type DokumenKendaraan } from "@/app/(app)/stok/actions";
import { StatusBadge } from "@/components/StatusBadge";

/**
 * Kartu yang bisa diklik untuk membuka popup detail kendaraan (foto, spesifikasi, harga, dokumen STNK & BPKB).
 * Data diambil saat popup dibuka, jadi halaman Stok tetap ringan.
 */
export function DetailKendaraanPopup({
  id,
  label,
  className,
  children,
}: {
  id: number;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<DetailKendaraan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aktif, setAktif] = useState(0);
  const [memuat, startTransition] = useTransition();

  function buka() {
    dialogRef.current?.showModal();
    setError(null);
    setAktif(0);
    startTransition(async () => {
      const hasil = await detailKendaraan(id);
      if ("error" in hasil) {
        setError(hasil.error);
        setData(null);
      } else {
        setData(hasil);
      }
    });
  }

  const tutup = () => dialogRef.current?.close();

  return (
    <>
      <button type="button" onClick={buka} aria-label={`Lihat detail ${label}`} className={className}>
        {children}
      </button>

      <dialog
        ref={dialogRef}
        aria-label={`Detail ${label}`}
        onClick={(e) => {
          if (e.target === dialogRef.current) tutup(); // klik di luar kotak = tutup
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-4xl rounded-xl border border-slate-200 bg-surface p-0 text-slate-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex max-h-[90dvh] flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold sm:text-xl">{data?.judul ?? label}</h2>
              {data && (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-wider">
                    {data.tnkb}
                  </span>
                  <StatusBadge value={data.status} />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={tutup}
              aria-label="Tutup"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {memuat && !data && <p className="py-16 text-center text-sm text-slate-500">Memuat detail kendaraan…</p>}
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
            {data && (
              <div className="space-y-6">
                <Galeri foto={data.foto} aktif={aktif} setAktif={setAktif} judul={data.judul} />

                <div className="grid gap-6 md:grid-cols-2">
                  <Bagian judul="Spesifikasi" baris={data.spesifikasi} />
                  <Bagian judul="Harga & asal" baris={data.harga} />
                </div>

                <section>
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Dokumen</h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.dokumen.map((d) => (
                      <KartuDokumen key={d.jenis} dok={d} />
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>

          <footer className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={tutup}
              className="rounded-lg border border-slate-300 bg-surface px-4 py-2 text-sm shadow-sm transition hover:bg-slate-50"
            >
              Tutup
            </button>
            <Link
              href={`/inventory/${id}`}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
            >
              Edit data
            </Link>
          </footer>
        </div>
      </dialog>
    </>
  );
}

function Galeri({
  foto,
  aktif,
  setAktif,
  judul,
}: {
  foto: string[];
  aktif: number;
  setAktif: (i: number) => void;
  judul: string;
}) {
  if (foto.length === 0) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-400">
        Belum ada foto
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <a href={foto[aktif]} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg bg-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto dari storage privat (signed URL) */}
        <img src={foto[aktif]} alt={`${judul} foto ${aktif + 1}`} className="aspect-[16/9] w-full object-contain" />
      </a>
      {foto.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {foto.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setAktif(i)}
              aria-label={`Foto ${i + 1}`}
              aria-current={i === aktif}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 transition ${
                i === aktif ? "border-blue-500" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Bagian({ judul, baris }: { judul: string; baris: { label: string; nilai: string }[] }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{judul}</h3>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {baris.map((b) => (
          <div key={b.label} className="flex justify-between gap-4 px-3 py-2 text-sm">
            <dt className="text-slate-500">{b.label}</dt>
            <dd className="text-right font-medium">{b.nilai}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function KartuDokumen({ dok }: { dok: DokumenKendaraan }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="font-semibold">{dok.jenis}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{dok.status}</span>
      </div>
      <dl className="border-t border-slate-100 px-3 py-2 text-sm">
        {dok.info.map((b) => (
          <div key={b.label} className="flex justify-between gap-4">
            <dt className="text-slate-500">{b.label}</dt>
            <dd className="text-right font-medium">{b.nilai}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-slate-100 bg-slate-50 p-3">
        {!dok.src ? (
          <p className="py-6 text-center text-sm text-slate-400">File {dok.jenis} belum diunggah</p>
        ) : dok.bentuk === "gambar" ? (
          <a href={dok.src} target="_blank" rel="noreferrer" title={`Buka file ${dok.jenis}`} className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={dok.src} alt={`File ${dok.jenis}`} className="max-h-56 w-full rounded object-contain" />
          </a>
        ) : (
          <a
            href={dok.src}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-surface py-6 text-sm font-medium text-link hover:bg-slate-100"
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 2h7l3 3v13H5z M12 2v3h3" strokeLinejoin="round" />
            </svg>
            Buka file {dok.jenis} {dok.bentuk === "pdf" ? "(PDF)" : ""}
          </a>
        )}
      </div>
    </div>
  );
}
