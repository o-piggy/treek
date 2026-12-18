const badgeColors: Record<string, string> = {
  tersedia: "bg-green-100 text-green-800",
  booking: "bg-amber-100 text-amber-800",
  terjual: "bg-slate-200 text-slate-700",
  maintenance: "bg-orange-100 text-orange-800",
  menunggu: "bg-amber-100 text-amber-800",
  disetujui: "bg-green-100 text-green-800",
  ditolak: "bg-red-100 text-red-800",
  lunas: "bg-green-100 text-green-800",
  batal: "bg-red-100 text-red-800",
};

/** Label status berwarna (tersedia, booking, terjual, ...). Nilai tanpa warna ditampilkan polos. */
export function StatusBadge({ value, className = "" }: { value: string; className?: string }) {
  const color = badgeColors[value];
  if (!color) return <>{value}</>;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color} ${className}`}>{value}</span>;
}
