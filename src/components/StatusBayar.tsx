/** Status pembayaran transaksi: selalu ikon + teks, tidak hanya warna. */
const BAYAR: Record<string, { icon: string; text: string; cls: string }> = {
  lunas: { icon: "✓", text: "Lunas", cls: "bg-green-100 text-green-800" },
  sebagian: { icon: "◐", text: "Sebagian", cls: "bg-amber-100 text-amber-800" },
  belum: { icon: "○", text: "Belum bayar", cls: "bg-slate-200 text-slate-700" },
  batal: { icon: "✕", text: "Batal", cls: "bg-red-100 text-red-800" },
};

export function StatusBayar({ value }: { value: string }) {
  const s = BAYAR[value] ?? { icon: "", text: value, cls: "bg-slate-200 text-slate-700" };
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      {s.text}
    </span>
  );
}
