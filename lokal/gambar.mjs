// Gambar dummy (ilustrasi mobil & dokumen berlabel CONTOH) dibuat dari SVG.
import sharp from "sharp";
const W = { SILVER: "#b8c0c8", PUTIH: "#eef1f4", HITAM: "#2b2f36", MERAH: "#b3262b", "ABU-ABU": "#6d747d", BIRU: "#2456a6", COKLAT: "#7a5a3e", KUNING: "#e0a91b", ORANGE: "#d9661f" };
const BODI = {
  mpv: "M60 330 Q62 285 110 272 L215 250 Q290 165 350 158 L610 158 Q680 165 715 250 L738 275 Q748 300 742 345 L60 345Z",
  suv: "M58 330 Q58 272 105 262 L225 244 Q275 150 335 142 L625 142 Q690 148 712 235 L740 262 Q752 300 745 345 L58 345Z",
  hatch: "M85 332 Q85 290 135 278 L240 254 Q315 176 375 168 L575 168 Q660 180 690 262 L712 290 Q718 320 712 345 L85 345Z",
  sedan: "M50 332 Q52 292 110 282 L245 262 Q325 190 385 184 L525 184 Q590 190 650 260 L730 275 Q752 300 748 345 L50 345Z",
  pickup: "M55 330 Q55 275 105 264 L200 246 Q245 160 300 152 L440 152 Q470 158 480 240 L745 245 L748 345 L55 345Z",
};
const KACA = {
  mpv: "M238 250 Q300 180 352 175 L455 175 L455 250Z M470 175 L605 175 Q660 182 692 250 L470 250Z",
  suv: "M248 244 Q292 166 340 160 L460 160 L460 244Z M475 160 L620 160 Q668 166 690 244 L475 244Z",
  hatch: "M265 254 Q325 190 378 184 L465 184 L465 254Z M480 184 L570 184 Q635 196 662 254 L480 254Z",
  sedan: "M272 262 Q338 204 388 199 L455 199 L455 262Z M470 199 L522 199 Q575 206 622 262 L470 262Z",
  pickup: "M222 246 Q258 175 303 169 L432 169 Q455 175 463 246Z",
};
const roda = (x, y = 345) => `<circle cx="${x}" cy="${y}" r="48" fill="#17191d"/><circle cx="${x}" cy="${y}" r="29" fill="#c5cad1"/>${[0, 72, 144, 216, 288].map((a) => `<rect x="${x - 4}" y="${y - 27}" width="8" height="26" fill="#6b727b" transform="rotate(${a} ${x} ${y})"/>`).join("")}<circle cx="${x}" cy="${y}" r="7" fill="#3a3f46"/>`;
const cap = `<text x="786" y="588" font-size="15" text-anchor="end" fill="#ffffff" opacity=".85" font-family="Arial">FOTO CONTOH</text>`;
export async function mobil({ tipe, warna, plat }, v = 0) {
  const c = W[warna] ?? "#8a9099", id = plat.replace(/([A-Z]+)(\d+)([A-Z]+)/, "$1 $2 $3");
  let isi;
  if (v < 2) {
    const [a, b, l] = v ? ["#f3c892", "#e98f5b", "#5d5a57"] : ["#cfe3f3", "#eef4f8", "#868c93"];
    const body = `<path d="${BODI[tipe]}" fill="${c}"/><path d="M60 300 H745 V345 H60Z" fill="#000" opacity=".12"/><path d="${KACA[tipe]}" fill="#26333f"/><path d="${KACA[tipe]}" fill="#fff" opacity=".12"/>
      <path d="M462 ${tipe === "pickup" ? 246 : 252} V338 M250 262 V338" stroke="#000" opacity=".25" stroke-width="2.5" fill="none"/><rect x="400" y="275" width="36" height="7" rx="3" fill="#000" opacity=".35"/>
      <path d="M66 285 Q90 272 118 276 L112 298 L64 304Z" fill="#fff5cf"/><rect x="722" y="272" width="22" height="30" rx="5" fill="#d2302f"/><rect x="52" y="318" width="60" height="14" rx="5" fill="#23262b"/>${roda(190)}${roda(608)}`;
    isi = `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/>
      <rect y="120" width="800" height="300" fill="${v ? "#8d6a55" : "#dfe5ea"}"/>${[0, 1, 2, 3].map((i) => `<rect x="${30 + i * 195}" y="150" width="160" height="235" rx="4" fill="${v ? "#a98468" : "#c3d4e0"}"/>`).join("")}
      <rect y="410" width="800" height="190" fill="${l}"/><g transform="translate(${v ? "800 95) scale(-1 1" : "0 95"})"><ellipse cx="400" cy="394" rx="360" ry="16" opacity=".28"/>${body}</g>
      <rect x="310" y="535" width="180" height="42" rx="5" fill="#17191d" stroke="#fff" stroke-width="2"/><text x="400" y="565" font-size="26" font-weight="bold" text-anchor="middle" fill="#fff" font-family="Arial">${id}</text>`;
  } else isi = `<rect width="800" height="600" fill="#a9c4d6"/><path d="M0 0H800V300H0Z" fill="#c9dfec"/><path d="M0 250 L800 250 V600 H0Z" fill="#2a2d33"/><path d="M0 250 Q400 190 800 250 V330 Q400 285 0 330Z" fill="#3b3f47"/>
      <rect x="350" y="290" width="170" height="105" rx="9" fill="#0d1117"/><rect x="362" y="302" width="146" height="80" rx="4" fill="#28559a"/><circle cx="205" cy="400" r="125" fill="none" stroke="#111318" stroke-width="26"/><circle cx="205" cy="400" r="42" fill="#17191e"/><path d="M92 400H318M205 400V520" stroke="#17191e" stroke-width="22"/>
      <rect x="385" y="430" width="100" height="170" rx="18" fill="#1b1e23"/><rect x="424" y="440" width="22" height="75" rx="9" fill="#7a818b"/><path d="M560 600 Q565 430 640 420 Q740 425 750 600Z" fill="#5a4636"/>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">${isi}${cap}</svg>`)).jpeg({ quality: 84 }).toBuffer();
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
export async function dokumen(judul, baris, warna = "#1f4e8c") {
  const h = Math.max(440, 190 + baris.length * 44);
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${h}" font-family="Arial"><rect width="720" height="${h}" fill="#fbfaf5"/><rect x="14" y="14" width="692" height="${h - 28}" fill="none" stroke="${warna}" stroke-width="3"/>
    <rect x="14" y="14" width="692" height="78" fill="${warna}"/><text x="40" y="63" font-size="28" font-weight="bold" fill="#fff">${esc(judul)}</text>
    <text x="360" y="${h / 2 + 60}" font-size="92" font-weight="bold" text-anchor="middle" fill="${warna}" opacity=".10" transform="rotate(-18 360 ${h / 2 + 30})">CONTOH</text>
    ${baris.map(([a, b], i) => `<text x="42" y="${140 + i * 44}" font-size="19" fill="#667">${esc(a)}</text><text x="270" y="${140 + i * 44}" font-size="20" font-weight="bold" fill="#222">${esc(b)}</text>`).join("")}
    <text x="42" y="${h - 32}" font-size="14" fill="#889">Dokumen dummy untuk demo, bukan dokumen resmi</text></svg>`)).jpeg({ quality: 86 }).toBuffer();
}
