"use client";

import { useEffect } from "react";

const PESAN = "Isian form belum disimpan. Yakin ingin pindah halaman? Isian yang sudah diketik akan hilang.";

/** Form yang dijaga: beri atribut `data-jaga` pada <form>. */
const formBelumDisimpan = () => document.querySelector("form[data-jaga][data-berubah]") !== null;

/**
 * Penjaga isian form yang belum disimpan, dipasang sekali di layout.
 * - Form ber-`data-jaga` ditandai berubah saat user mengetik/memilih/mengunggah.
 * - Klik link ke halaman lain (menu, breadcrumb, tombol Batal) minta konfirmasi dulu.
 * - Refresh / tutup tab memunculkan peringatan bawaan browser.
 * - Tanda berubah dihapus saat form dikirim atau di-reset.
 */
export function JagaPerubahan() {
  useEffect(() => {
    const tandai = (e: Event) => {
      const form = (e.target as HTMLElement | null)?.closest?.("form[data-jaga]");
      if (form instanceof HTMLFormElement) form.dataset.berubah = "1";
    };
    const bersihkan = (e: Event) => {
      if (e.target instanceof HTMLFormElement) delete e.target.dataset.berubah;
    };

    // Fase capture di document: jalan sebelum handler <Link> milik React, jadi navigasi bisa dibatalkan.
    const klik = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const tujuan = new URL(a.href, location.href);
      if (tujuan.origin !== location.origin) return;
      if (tujuan.pathname === location.pathname && tujuan.search === location.search) return; // tetap di halaman ini
      if (!formBelumDisimpan()) return;

      if (window.confirm(PESAN)) {
        document.querySelectorAll<HTMLFormElement>("form[data-berubah]").forEach((f) => delete f.dataset.berubah);
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const sebelumTutup = (e: BeforeUnloadEvent) => {
      if (!formBelumDisimpan()) return;
      e.preventDefault();
      e.returnValue = ""; // browser lama butuh ini
    };

    document.addEventListener("input", tandai, true);
    document.addEventListener("change", tandai, true);
    document.addEventListener("submit", bersihkan, true);
    document.addEventListener("reset", bersihkan, true);
    document.addEventListener("click", klik, true);
    window.addEventListener("beforeunload", sebelumTutup);
    return () => {
      document.removeEventListener("input", tandai, true);
      document.removeEventListener("change", tandai, true);
      document.removeEventListener("submit", bersihkan, true);
      document.removeEventListener("reset", bersihkan, true);
      document.removeEventListener("click", klik, true);
      window.removeEventListener("beforeunload", sebelumTutup);
    };
  }, []);

  return null;
}
