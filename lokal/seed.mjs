// Data dummy. Jalankan saat server.mjs TIDAK aktif, pada database kosong (hapus folder data/ untuk mengulang).
import crypto from "crypto"; import fs from "fs"; import path from "path";
import { buka, FILES, DIR } from "./db.mjs";
import { mobil as gbr, dokumen } from "./gambar.mjs";
const db = await buka();
if ((await db.query("select count(*)::int n from auth.users")).rows[0].n) { console.log("Sudah berisi data."); process.exit(1); }
const q = async (s, p) => (await db.query(s, p)).rows;
const masuk = async (t, o) => { const k = Object.keys(o); return (await q(`insert into public.${t}(${k}) values (${k.map((_, i) => "$" + (i + 1))}) returning id`, Object.values(o)))[0].id; };
const aktor = (id) => q("select set_config('request.jwt.claims',$1,false)", [id ? JSON.stringify({ sub: id }) : ""]);
const hariIni = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) + "T00:00:00Z");
const tgl = (lalu) => new Date(hariIni - lalu * 864e5).toISOString().slice(0, 10);
const simpan = async (nama, buf) => { const f = path.join(FILES, "dokumen", nama); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf);
  await q("insert into storage.objects(bucket_id,name,mimetype) values('dokumen',$1,'image/jpeg')", [nama]); return nama; };
const rp = (n) => "Rp " + n.toLocaleString("id-ID");

// ---- akun (kata sandi acak, dicatat di akun-uji.json) ----
const orang = [
  ["owner", "BUDI HARTONO", "owner", "081230001001", 0, 1400], ["admin", "SINTA AYU", "admin", "081230001002", 4500000, 900],
  ["rudi", "RUDI PRASETYO", "sales", "081230001003", 3000000, 700], ["dewi", "DEWI LESTARI", "sales", "081230001004", 3000000, 520],
  ["bayu", "BAYU SAPUTRA", "sales", "081230001005", 3000000, 210], ["agus", "AGUS SALIM", "staf", "081230001006", 2800000, 610],
  ["joko", "JOKO SUSILO", "staf", "081230001007", 2700000, 330]];
const J = { owner: "owner", admin: "admin", sales: "sales", staf: "lainnya" }, uid = {}, kid = {}, sid = {}, akun = {};
for (const [i, [k, nama, role, hp, gaji, hari]] of orang.entries()) {
  const pw = "Demo-" + crypto.randomBytes(5).toString("hex"), s = crypto.randomBytes(16).toString("hex"), email = `${k}@treek.test`;
  uid[k] = (await q("insert into auth.users(email,password_hash,created_at) values($1,$2,now()-make_interval(days=>$3)) returning id", [email, `${s}:${crypto.scryptSync(pw, s, 32).toString("hex")}`, hari]))[0].id;
  akun[k] = { email, password: pw, role };
  const nik = "35730101019" + String(10001 + i * 137).slice(0, 5);
  kid[k] = await masuk("karyawan", { nama, jabatan: J[role], no_hp: hp, nik, alamat: `JL. CONTOH NO. ${i * 7 + 3}, MALANG`, tanggal_masuk: tgl(hari), gaji_pokok: gaji || null, user_id: uid[k],
    foto_ktp: await simpan(`ktp/contoh/${k}.jpg`, await dokumen("KARTU IDENTITAS", [["NIK", nik], ["Nama", nama], ["Alamat", `Jl. Contoh No. ${i * 7 + 3}, Malang`], ["Pekerjaan", "Karyawan"]], "#2b7a78")) });
  await masuk("profiles", { id: uid[k], nama, role, karyawan_id: kid[k] });
  if (role === "sales") sid[k] = await masuk("sales", { nama, whatsapp: hp, karyawan_id: kid[k] });
}
fs.writeFileSync(path.join(DIR, "akun-uji.json"), JSON.stringify(akun, null, 2));

await aktor(uid.admin);
const mek = [];
for (const [nama, kategori, no_hp] of [["BENGKEL JAYA MOTOR", "MESIN", "0341555001"], ["KARYA BODY REPAIR", "BODY & CAT", "0341555002"], ["PAK SLAMET", "KELISTRIKAN", "081555500003"], ["AC DINGIN SEJUK", "AC MOBIL", "0341555004"], ["BAN & VELG MANDIRI", "KAKI-KAKI", "0341555005"]])
  mek.push(await masuk("mekanik", { nama, kategori, no_hp, alamat: "MALANG" }));
const cus = [];
for (const [i, nama] of ["ANDI WIJAYA", "RATNA SARI", "HENDRA GUNAWAN", "MARIA LIM", "YUSUF HIDAYAT", "FITRI HANDAYANI", "BAMBANG IRAWAN", "LINDA KUSUMA", "TONI SETIAWAN", "NUR AISYAH", "KEVIN TANUWIJAYA", "SRI WAHYUNI"].entries())
  cus.push(await masuk("customer", { nama, no_hp: "08570000" + String(1001 + i), nik: "357302150690" + String(2001 + i), alamat: `JL. MELATI NO. ${i * 4 + 2}, MALANG` }));

// plat, merek, model, tahun, warna, km, transmisi, tipe, modal, jual, masuk(hari lalu), jml foto, sumber
const M = [
  ["N1234AB", "TOYOTA", "AVANZA G 1.3", 2019, "SILVER", 65200, "manual", "mpv", 150e6, 172e6, 190, 3], ["N5678CD", "HONDA", "BRIO RS", 2020, "MERAH", 40100, "matic", "hatch", 142e6, 165e6, 175, 2],
  ["L9012EF", "MITSUBISHI", "XPANDER GLS", 2021, "PUTIH", 38400, "matic", "mpv", 205e6, 232e6, 150, 3], ["W3456GH", "SUZUKI", "ERTIGA GL", 2018, "ABU-ABU", 80300, "manual", "mpv", 128e6, 148e6, 142, 2],
  ["N2468KL", "TOYOTA", "RUSH S TRD", 2020, "HITAM", 55100, "matic", "suv", 190e6, 218e6, 128, 3], ["B1717TRK", "HONDA", "HR-V E", 2019, "PUTIH", 61000, "matic", "suv", 225e6, 255e6, 120, 2],
  ["N8080MM", "DAIHATSU", "SIGRA R", 2021, "ORANGE", 33900, "manual", "mpv", 112e6, 131e6, 104, 2], ["AG4455YA", "TOYOTA", "KIJANG INNOVA G", 2017, "HITAM", 98200, "manual", "mpv", 195e6, 224e6, 96, 3],
  ["N3131PQ", "HONDA", "JAZZ RS", 2018, "KUNING", 57300, "matic", "hatch", 188e6, 212e6, 80, 2], ["L6677RS", "NISSAN", "GRAND LIVINA XV", 2016, "SILVER", 104500, "matic", "mpv", 98e6, 118e6, 112, 2],
  ["N9191TU", "TOYOTA", "YARIS S TRD", 2019, "MERAH", 44800, "matic", "hatch", 182e6, 205e6, 61, 3], ["P2020VW", "MITSUBISHI", "PAJERO SPORT DAKAR", 2018, "HITAM", 88700, "matic", "suv", 372e6, 415e6, 54, 3],
  ["N7373XY", "TOYOTA", "VIOS G", 2017, "BIRU", 71900, "matic", "sedan", 135e6, 156e6, 43, 2], ["S5151ZA", "SUZUKI", "CARRY PICK UP", 2020, "PUTIH", 49000, "manual", "pickup", 104e6, 121e6, 35, 2],
  ["N6262BC", "DAIHATSU", "TERIOS R", 2019, "COKLAT", 63400, "manual", "suv", 178e6, 201e6, 26, 2], ["L4848DE", "HONDA", "CIVIC TURBO", 2018, "BIRU", 52100, "matic", "sedan", 335e6, 372e6, 19, 3],
  ["N1500FG", "SUZUKI", "IGNIS GX", 2020, "ORANGE", 36700, "matic", "hatch", 128e6, 147e6, 9, 1], ["N3636HI", "TOYOTA", "CALYA G", 2021, "PUTIH", 28800, "manual", "mpv", 116e6, null, 3, 0]];
const inv = {};
await Promise.all(M.map(async (m) => { m.foto = await Promise.all(Array.from({ length: m[11] }, (_, v) => gbr({ tipe: m[7], warna: m[4], plat: m[0] }, v))); }));
for (const [i, m] of M.entries()) {
  const [tnkb, merek, model, tahun, warna, kilometer, transmisi, , modal, harga_jual, hari] = m, rk = `MHKCONTOH${String(100000 + i * 731)}`, ms = `ENG${String(20000 + i * 517)}`;
  const sb = i % 7 === 4 ? "proses" : "ada", ss = i % 6 === 5 ? "proses" : "ada", n = `inventory/contoh/${tnkb}`, stnk = tgl(-(i * 37 % 400) + 12);
  await aktor(uid[i % 2 ? "agus" : "admin"]);
  inv[tnkb] = await masuk("inventory", { tnkb, merek, model, tahun, warna, kilometer, transmisi, no_rangka: rk, no_mesin: ms, sumber: i % 8 === 6 ? "titipan" : "beli", modal, harga_jual, tanggal_masuk: tgl(hari),
    no_bpkb: `L-0${881200 + i * 13}`, status_bpkb: sb, status_stnk: ss, masa_berlaku_stnk: stnk,
    file_bpkb: sb === "ada" ? await simpan(`${n}/bpkb.jpg`, await dokumen("BPKB", [["No. BPKB", `L-0${881200 + i * 13}`], ["No. Polisi", tnkb], ["Merek / Tipe", `${merek} ${model}`], ["Tahun", tahun], ["No. Rangka", rk], ["No. Mesin", ms]], "#24539b")) : null,
    file_stnk: ss === "ada" ? await simpan(`${n}/stnk.jpg`, await dokumen("STNK", [["No. Polisi", tnkb], ["Merek / Tipe", `${merek} ${model}`], ["Warna", warna], ["Berlaku s/d", stnk]], "#8a5a1c")) : null });
  for (const [u, b] of m.foto.entries()) await masuk("foto_kendaraan", { inventory_id: inv[tnkb], url: await simpan(`inventory/foto/${inv[tnkb]}/contoh-${u}.jpg`, b), is_utama: u === 0, urutan: u });
}

// ---- maintenance: diajukan staf, diputuskan owner ----
let no = 900;
for (const [plat, mk, jumlah, hari, st, ket, cat] of [
  ["N1234AB", 0, 3500000, 186, "disetujui", "TUNE UP DAN GANTI OLI"], ["N1234AB", 1, 2000000, 182, "disetujui", "POLES BODY"], ["L9012EF", 0, 4000000, 145, "disetujui", "SERVIS BESAR"],
  ["W3456GH", 4, 2600000, 138, "disetujui", "GANTI 2 BAN DEPAN"], ["N2468KL", 3, 1450000, 122, "disetujui", "ISI FREON DAN BERSIHKAN AC"], ["AG4455YA", 1, 5200000, 90, "disetujui", "CAT ULANG BUMPER DAN PINTU"],
  ["W3456GH", 2, 1200000, 136, "ditolak", "GANTI KABEL BODY", "Tidak perlu, kabel masih normal"], ["P2020VW", 0, 6800000, 47, "disetujui", "GANTI KAMPAS REM DAN SERVIS"],
  ["N7373XY", 1, 2750000, 6, "menunggu", "PERBAIKAN BARET SISI KIRI"], ["S5151ZA", 4, 1900000, 4, "menunggu", "SPOORING DAN GANTI SHOCK"], ["L6677RS", 0, 3100000, 2, "menunggu", "GANTI TIMING BELT"]]) {
  const nota = `INV-${++no}`, n = `maintenance/contoh/${nota}`;
  await aktor(uid[no % 2 ? "agus" : "joko"]);
  const id = await masuk("maintenance", { inventory_id: inv[plat], mekanik_id: mek[mk], nota, tanggal: tgl(hari), jumlah, notes: ket, file_nota: await simpan(`${n}/nota.jpg`, await dokumen("NOTA BENGKEL", [["No. Nota", nota], ["Tanggal", tgl(hari)], ["Kendaraan", plat], ["Pekerjaan", ket], ["Total", rp(jumlah)]], "#555b66")) });
  if (st !== "menunggu") {
    await aktor(uid.owner);
    const bb = st === "disetujui" ? await simpan(`${n}/bukti.jpg`, await dokumen("BUKTI TRANSFER", [["Tanggal", tgl(hari - 1)], ["Untuk", nota], ["Jumlah", rp(jumlah)], ["Status", "BERHASIL"]], "#1c7c4a")) : null;
    await q("update maintenance set status=$2, bukti_bayar=$3, metode_bayar=$4, catatan_owner=$5 where id=$1", [id, st, bb, bb ? "transfer" : null, cat ?? null]);
    await db.exec(`set session_replication_role=replica; update maintenance set disetujui_pada='${tgl(hari - 1)} 10:15+07' where id=${id}; set session_replication_role=origin;`);
  }
}

// ---- penjualan & pembayaran (status mobil/transaksi diatur trigger asli) ----
const jual = async (s, plat, c, harga, komisi, hari, bayar, tt) => {
  await aktor(uid[s]);
  const id = (await q("select buat_penjualan($1,$2,$3,$4,$5,'transfer','booking',$6,$7) id", [inv[plat], cus[c], sid[s], harga, komisi, tgl(hari), tt ? JSON.stringify(tt) : null]))[0].id;
  for (const [jenis, jumlah, h] of bayar) await masuk("pembayaran", { transaksi_id: id, tanggal: tgl(h), jenis, jumlah, metode: "transfer",
    bukti: await simpan(`pembayaran/contoh/${id}-${h}.jpg`, await dokumen("BUKTI TRANSFER", [["Tanggal", tgl(h)], ["Transaksi", "#" + id], ["Jenis", jenis.toUpperCase()], ["Jumlah", rp(jumlah)], ["Status", "BERHASIL"]], "#1c7c4a")) });
  return id;
};
await jual("rudi", "N1234AB", 0, 170e6, 1500000, 155, [["dp", 20e6, 155], ["pelunasan", 150e6, 148]]);
await jual("dewi", "N5678CD", 1, 163e6, 1200000, 126, [["dp", 30e6, 126], ["pelunasan", 133e6, 118]]);
await jual("rudi", "L9012EF", 2, 230e6, 2000000, 98, [["dp", 45e6, 98], ["pelunasan", 100e6, 90]], { tnkb: "N7788IJ", merek: "DAIHATSU", model: "AYLA X", tahun: 2017, warna: "PUTIH", kilometer: 72000, transmisi: "manual", no_rangka: "MHKCONTOH900505", no_mesin: "ENG90505", appraisal: 85e6 });
await jual("bayu", "W3456GH", 3, 147e6, 1300000, 73, [["pelunasan", 147e6, 73]]);
await jual("dewi", "N2468KL", 4, 216e6, 1800000, 66, [["dp", 50e6, 66], ["cicilan", 80e6, 50], ["pelunasan", 86e6, 38]]);
await jual("rudi", "B1717TRK", 5, 252e6, 2200000, 41, [["dp", 60e6, 41], ["cicilan", 90e6, 20]]);
await jual("dewi", "N8080MM", 6, 130e6, 1000000, 16, [["pelunasan", 130e6, 15]]);
await jual("bayu", "AG4455YA", 7, 222e6, 1900000, 11, [["dp", 40e6, 11]]);
await jual("rudi", "N3131PQ", 8, 210e6, 1700000, 5, [["dp", 25e6, 5]]);
const btl = await jual("bayu", "N9191TU", 9, 203e6, 1500000, 30, []);
await q("update transaksi set status='batal' where id=$1", [btl]);
await aktor(uid.agus);
const ayla = (await q("select id from inventory where tnkb='N7788IJ'"))[0].id;
await q("update inventory set harga_jual=99000000, status_stnk='ada', masa_berlaku_stnk=$2 where id=$1", [ayla, tgl(-200)]);
for (const v of [0, 1]) await masuk("foto_kendaraan", { inventory_id: ayla, url: await simpan(`inventory/foto/${ayla}/contoh-${v}.jpg`, await gbr({ tipe: "hatch", warna: "PUTIH", plat: "N7788IJ" }, v)), is_utama: v === 0, urutan: v });
await q("update inventory set status='maintenance' where tnkb in ('N7373XY','L6677RS')");

// ---- pengeluaran ----
await aktor(uid.admin);
for (let b = 2; b >= 0; b--) {
  const h = b * 30 + 1;
  for (const k of ["admin", "rudi", "dewi", "bayu", "agus", "joko"]) { const o = orang.find((x) => x[0] === k); await masuk("pengeluaran", { tanggal: tgl(h), kategori: "gaji", deskripsi: `GAJI ${o[1]}`, jumlah: o[4], metode: "transfer", karyawan_id: kid[k] }); }
  for (const [kategori, deskripsi, jumlah, x] of [["sewa", "SEWA LAHAN SHOWROOM", 5e6, 22], ["listrik_air", "LISTRIK DAN AIR", 850000 + b * 45000, 16], ["iklan", "IKLAN MARKETPLACE", 600000, 9], ["operasional", "BENSIN DAN CUCI MOBIL", 430000 + b * 20000, 4]])
    await masuk("pengeluaran", { tanggal: tgl(h + x), kategori, deskripsi, jumlah, metode: "transfer", bukti: await simpan(`pengeluaran/contoh/${b}-${kategori}.jpg`, await dokumen("BUKTI PEMBAYARAN", [["Untuk", deskripsi], ["Jumlah", rp(jumlah)]], "#6a4a8c")) });
}
// waktu audit disebar mundur supaya riwayat terlihat wajar
await q("update audit_log set waktu = now() - make_interval(mins => ((select max(id) from audit_log) - id)::int * 47 + 35)");
await aktor(null);
console.log("\nAkun login (tersimpan di lokal/akun-uji.json):");
console.table(Object.values(akun));
await db.close();
