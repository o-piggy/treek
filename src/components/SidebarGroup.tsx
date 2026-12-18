"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const KEY = "treek.sidebar.collapsed";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb); // sinkron antar tab
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

const getSnapshot = () => localStorage.getItem(KEY) ?? "";
const getServerSnapshot = () => "";

function toggle(id: string) {
  const set = new Set(getSnapshot().split(",").filter(Boolean));
  if (set.has(id)) set.delete(id);
  else set.add(id);
  localStorage.setItem(KEY, [...set].join(","));
  listeners.forEach((l) => l());
}

/**
 * Grup menu sidebar yang bisa dilipat; pilihan disimpan di browser.
 * `hrefs`: halaman milik grup ini. Saat Anda membuka salah satunya, grup otomatis terbuka
 * (setelah itu tetap bisa dilipat manual selama masih di halaman yang sama).
 */
export function SidebarGroup({
  id,
  title,
  hrefs,
  children,
}: {
  id: string;
  title: string;
  hrefs: string[];
  children: React.ReactNode;
}) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const open = !stored.split(",").includes(id);

  const pathname = usePathname();
  const active = hrefs.some((h) => pathname === h || pathname.startsWith(`${h}/`));
  useEffect(() => {
    if (active && getSnapshot().split(",").includes(id)) toggle(id);
  }, [active, pathname, id]);

  return (
    <div>
      <button
        type="button"
        onClick={() => toggle(id)}
        aria-expanded={open}
        className="mb-1 flex w-full items-center justify-between rounded px-2 py-1 text-xs font-semibold uppercase text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
      >
        {title}
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden
          className={`h-4 w-4 transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
        >
          <path
            fillRule="evenodd"
            d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden" inert={!open}>
          {children}
        </div>
      </div>
    </div>
  );
}
