import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, resources } from "@/lib/resources";
import { signOut } from "@/app/login/actions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SidebarGroup } from "@/components/SidebarGroup";
import { SidebarShell } from "@/components/SidebarShell";
import { JagaPerubahan } from "@/components/JagaPerubahan";

const groups = ["Stok", "Penjualan", "Biaya", "Master", "Pengawasan"] as const;


// Kerangka layout statis; bagian yang membaca sesi login di-stream lewat <Suspense>.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // Desktop: kerangka setinggi layar, hanya <main> yang di-scroll (halaman tidak bisa ditarik ke atas/bawah).
    <div className="flex min-h-screen bg-slate-100 lg:h-dvh lg:overflow-hidden">
      <JagaPerubahan />
      <SidebarShell>
        <Link href="/" className="mb-6 block">
          <span className="text-xl font-bold">Treek</span>
          <span className="block text-xs text-slate-500">Manajemen Showroom</span>
        </Link>
        <Suspense fallback={<p className="px-2 text-sm text-slate-400">Memuat menu…</p>}>
          <Sidebar />
        </Suspense>
      </SidebarShell>

      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <header className="flex min-h-[52px] items-center justify-end gap-3 border-b border-slate-200 bg-surface py-3 pl-14 pr-4 text-sm sm:gap-4 sm:pr-6 lg:pl-6">
          <ThemeToggle />
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </header>
        <Suspense fallback={null}>
          <ProfileWarning />
        </Suspense>
        <main className="flex-1 p-4 sm:p-6 lg:overflow-y-auto lg:overscroll-none">
          <Suspense fallback={<p className="text-sm text-slate-500">Memuat data…</p>}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}

async function Sidebar() {
  const user = await getCurrentUser();
  // Jangan redirect dari sini: proxy.ts sudah menjaga login. Redirect dari dalam <Suspense> bisa
  // bentrok dengan proxy (proxy: sudah login → "/", layout: belum → "/login") dan membuat reload tanpa henti.
  if (!user) {
    return (
      <div className="space-y-2 px-2 text-sm text-slate-500">
        <p>Sesi login tidak terbaca.</p>
        <form action={signOut}>
          <button className="text-link underline">Login ulang</button>
        </form>
      </div>
    );
  }

  return (
    <nav className="space-y-5 text-sm">
      <Link href="/" className="block rounded px-2 py-1.5 hover:bg-slate-100">Dashboard</Link>
      {(user.role === "owner" || user.role === "admin") && (
        <SidebarGroup id="Laporan" title="Laporan" hrefs={["/laporan", "/piutang"]}>
          <Link href="/laporan/laba" className="block rounded px-2 py-1.5 hover:bg-slate-100">
            Laba per Unit
          </Link>
          <Link href="/piutang" className="block rounded px-2 py-1.5 hover:bg-slate-100">
            Piutang
          </Link>
        </SidebarGroup>
      )}
      {groups.map((group) => {
        const items = resources.filter((r) => r.group === group && !r.hideFromMenu && canAccess(r, user.role));
        if (items.length === 0 && group !== "Stok") return null;
        return (
          <SidebarGroup
            key={group}
            id={group}
            title={group}
            hrefs={[
              ...items.map((r) => `/${r.slug}`),
              ...(group === "Stok" ? ["/stok"] : []),
              ...(group === "Penjualan" ? ["/penjualan"] : []),
              ...(group === "Pengawasan" ? ["/pengguna"] : []),
            ]}
          >
            {group === "Stok" && (
              <Link href="/stok" className="block rounded px-2 py-1.5 hover:bg-slate-100">
                Stok Kendaraan
              </Link>
            )}
            {group === "Penjualan" && (
              <Link href="/penjualan/new" className="block rounded px-2 py-1.5 font-medium text-link hover:bg-blue-50">
                + Penjualan Baru
              </Link>
            )}
            {group === "Pengawasan" && user.role === "owner" && (
              <Link href="/pengguna" className="block rounded px-2 py-1.5 hover:bg-slate-100">
                Pengguna
              </Link>
            )}
            {items.map((r) => (
              <Link key={r.slug} href={`/${r.slug}`} className="block rounded px-2 py-1.5 hover:bg-slate-100">
                {r.menuLabel ?? r.title}
              </Link>
            ))}
          </SidebarGroup>
        );
      })}
    </nav>
  );
}

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <>
      <span className="min-w-0 truncate">
        <span className="hidden sm:inline">{user.nama ?? user.email}</span>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase text-slate-600 sm:ml-2">
          {user.role ?? "tanpa role"}
        </span>
      </span>
      <form action={signOut}>
        <button className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-50">Keluar</button>
      </form>
    </>
  );
}

async function ProfileWarning() {
  const user = await getCurrentUser();
  if (!user || user.role) return null;
  return (
    <p className="mx-6 mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      Akun ini belum punya profil staf. Minta owner menambahkan profil dan role untuk akun Anda.
    </p>
  );
}
