import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, resources } from "@/lib/resources";
import { signOut } from "@/app/login/actions";
import { ThemeToggle } from "@/components/ThemeToggle";

const groups = ["Stok", "Penjualan", "Biaya", "Master", "Pengawasan"] as const;

// Kerangka layout statis; bagian yang membaca sesi login di-stream lewat <Suspense>.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="w-60 shrink-0 border-r border-slate-200 bg-surface p-4">
        <Link href="/" className="mb-6 block">
          <span className="text-xl font-bold">Treek</span>
          <span className="block text-xs text-slate-500">Manajemen Showroom</span>
        </Link>
        <Suspense fallback={<p className="px-2 text-sm text-slate-400">Memuat menu…</p>}>
          <Sidebar />
        </Suspense>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex min-h-[52px] items-center justify-end gap-4 border-b border-slate-200 bg-surface px-6 py-3 text-sm">
          <ThemeToggle />
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </header>
        <Suspense fallback={null}>
          <ProfileWarning />
        </Suspense>
        <main className="flex-1 p-6">
          <Suspense fallback={<p className="text-sm text-slate-500">Memuat data…</p>}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}

async function Sidebar() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <nav className="space-y-5 text-sm">
      <Link href="/" className="block rounded px-2 py-1.5 hover:bg-slate-100">Dashboard</Link>
      {(user.role === "owner" || user.role === "admin") && (
        <div>
          <p className="mb-1 px-2 text-xs font-semibold uppercase text-slate-400">Laporan</p>
          <Link href="/laporan/laba" className="block rounded px-2 py-1.5 hover:bg-slate-100">
            Laba per Unit
          </Link>
          <Link href="/piutang" className="block rounded px-2 py-1.5 hover:bg-slate-100">
            Piutang
          </Link>
        </div>
      )}
      {groups.map((group) => {
        const items = resources.filter((r) => r.group === group && canAccess(r, user.role));
        if (items.length === 0) return null;
        return (
          <div key={group}>
            <p className="mb-1 px-2 text-xs font-semibold uppercase text-slate-400">{group}</p>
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
                {r.title}
              </Link>
            ))}
          </div>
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
      <span>
        {user.nama ?? user.email}
        <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs uppercase text-slate-600">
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
