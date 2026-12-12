"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "treek-theme";

/** Dijalankan di <head> sebelum halaman tampil, supaya tidak berkedip. */
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function apply(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {}
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return;
    const t = read();
    if (t === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  {
    value: "light",
    label: "Terang",
    icon: (
      <>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
      </>
    ),
  },
  {
    value: "dark",
    label: "Gelap",
    icon: <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />,
  },
  {
    value: "system",
    label: "Sistem",
    icon: (
      <>
        <rect x="1.5" y="2.5" width="13" height="8.5" rx="1.5" />
        <path d="M5.5 14h5M8 11v3" />
      </>
    ),
  },
];

export function ThemeToggle() {
  // Di server selalu "system"; di browser membaca localStorage.
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);

  // Di mode dev React me-remount <html> dan menghapus atribut dari skrip awal; pasang lagi sebelum paint.
  useLayoutEffect(() => {
    const t = read();
    if (t !== "system") document.documentElement.dataset.theme = t;
  }, []);

  const current = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[2];

  // Satu tombol ikon; pilihan muncul saat kursor di atasnya (hover),
  // saat difokus dengan keyboard (Tab), atau saat diketuk di HP (focus).
  return (
    <div
      className="group relative"
      onKeyDown={(e) => {
        if (e.key === "Escape") (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-label={`Tema tampilan: ${current.label}`}
        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 group-focus-within:bg-slate-50"
      >
        <Icon>{current.icon}</Icon>
      </button>

      {/* pt-2 = jembatan supaya menu tidak tertutup saat kursor turun dari tombol */}
      <div className="invisible absolute right-0 top-full z-20 pt-2 opacity-0 transition duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div role="radiogroup" aria-label="Tema tampilan" className="w-40 rounded-lg border border-slate-200 bg-surface p-1 shadow-lg">
          <p className="px-2 pb-1 pt-0.5 text-xs text-slate-500">Tema</p>
          {OPTIONS.map((o) => {
            const active = theme === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={(e) => {
                  apply(o.value);
                  e.currentTarget.blur(); // tutup menu setelah memilih (kecuali kursor masih di atasnya)
                }}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-slate-50 ${
                  active ? "font-medium text-slate-900" : "text-slate-600"
                }`}
              >
                <Icon>{o.icon}</Icon>
                <span className="flex-1">{o.label}</span>
                {active && (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
