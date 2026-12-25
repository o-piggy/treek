// Pengganti Supabase untuk demo lokal: REST (subset PostgREST), Auth, dan Storage. HANYA mendengar di 127.0.0.1.
import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { SignJWT, jwtVerify, generateKeyPair, exportJWK, importJWK } from "jose";
import { buka, DATA, FILES } from "./db.mjs";

const PORT = Number(process.env.PORT_DB ?? 54321), URL_ = `http://127.0.0.1:${PORT}`;
const db = await buka();
if (!(await db.query("select count(*)::int n from auth.users")).rows[0].n) { console.log("Database masih kosong. Jalankan dulu: npm run siapkan"); await db.close(); process.exit(1); }
const env = Object.fromEntries(fs.readFileSync(new URL("./env.contoh", import.meta.url), "utf8")
  .split(/\r?\n/).filter((l) => /^[A-Z]/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;

// ---- kunci JWT (ES256) ----
const kf = path.join(DATA, "jwk.json");
if (!fs.existsSync(kf)) {
  const k = await generateKeyPair("ES256", { extractable: true });
  fs.writeFileSync(kf, JSON.stringify({ ...(await exportJWK(k.privateKey)), kid: crypto.randomUUID(), alg: "ES256", use: "sig" }));
}
const jwk = JSON.parse(fs.readFileSync(kf, "utf8"));
const { d: _d, ...pub } = jwk;
const priv = await importJWK(jwk, "ES256"), pubKey = await importJWK(pub, "ES256");

class Err extends Error { constructor(status, body) { super(body.message ?? body.msg); this.status = status; this.body = body; } }
const q = (s) => { if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Err(400, { code: "PGRST100", message: `Nama tidak valid: ${s}` }); return `"${s}"`; };

async function peran(req) {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /i, "") || req.headers.apikey;
  if (t && t === SERVICE) return { role: "service_role", claims: { role: "service_role" } };
  try { const { payload } = await jwtVerify(t, pubKey); return { role: "authenticated", claims: payload }; }
  catch { return { role: "anon", claims: { role: "anon" } }; }
}
const sebagai = (p, fn) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(p.claims)]);
  await tx.exec(`set local role ${p.role}`);
  return fn(tx);
});

// ---- REST ----
const pecah = (s) => { const o = []; let d = 0, c = ""; for (const ch of s) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) { o.push(c); c = ""; } else c += ch; } if (c) o.push(c); return o; };
const { rows: fks } = await db.query(`select c.conrelid::regclass::text t, a.attname col, c.confrelid::regclass::text ref from pg_constraint c
  join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and array_length(c.conkey,1)=1`);
const bersih = (t) => t.replace(/^public\./, "").replace(/"/g, "");
function kolom(sel, tabel, al) {
  return pecah(sel).map((s) => {
    const m = s.match(/^(?:([\w]+):)?([\w]+)\((.*)\)$/);
    if (m) {
      const [, alias, target, dalam] = m;
      const fk = fks.find((f) => bersih(f.t) === tabel && (f.col === target || bersih(f.ref) === target));
      if (!fk) throw new Err(400, { code: "PGRST200", message: `Relasi ${tabel} → ${target} tidak ditemukan` });
      const r = bersih(fk.ref);
      return `(select row_to_json(z) from (select ${kolom(dalam, r, "e")} from public.${q(r)} e where e.id = ${al}.${q(fk.col)}) z) as ${q(alias ?? target)}`;
    }
    return s === "*" ? `${al}.*` : `${al}.${q(s)}`;
  }).join(", ");
}
const OP = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
function saring(sp, par) {
  const w = [];
  for (const [k, v] of sp) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    const [, op, isi] = v.match(/^(\w+)\.([\s\S]*)$/) ?? [];
    if (op === "in") {
      const a = isi.slice(1, -1).split(",").filter(Boolean).map((x) => x.replace(/^"|"$/g, ""));
      w.push(a.length ? `t.${q(k)} in (${a.map((x) => `$${par.push(x)}`).join(",")})` : "false");
    } else if (op === "is") w.push(`t.${q(k)} is ${isi === "null" ? "null" : isi === "true" ? "true" : "false"}`);
    else if (OP[op]) w.push(`t.${q(k)} ${OP[op]} $${par.push(isi)}`);
    else throw new Err(400, { code: "PGRST100", message: `Filter tidak didukung: ${k}=${v}` });
  }
  return w.length ? ` where ${w.join(" and ")}` : "";
}
const urut = (o) => o ? " order by " + o.split(",").map((x) => { const [c, a] = x.split("."); return `t.${q(c)} ${a === "desc" ? "desc nulls first" : "asc"}`; }).join(", ") : "";
const { rows: fungsi } = await db.query(`select p.proname nama, p.proretset set, p.prorettype::regtype::text ret, p.proargnames args, p.proargmodes::text[] modes,
  array(select format_type(x, null) from unnest(p.proargtypes) x) tipe from pg_proc p where p.pronamespace='public'::regnamespace`);

async function rest(req, url, badan) {
  const p = await peran(req), sp = url.searchParams, prefer = String(req.headers.prefer ?? "");
  const satu = String(req.headers.accept ?? "").includes("pgrst.object");
  let bagian = url.pathname.replace("/rest/v1/", "");
  if (bagian.startsWith("rpc/")) {
    const f = fungsi.find((x) => x.nama === bagian.slice(4));
    if (!f) throw new Err(404, { code: "PGRST202", message: "Fungsi tidak ditemukan" });
    const a = badan.length ? JSON.parse(badan) : {}, par = [];
    const arg = Object.entries(a).map(([k, v]) => {
      const i = f.args.indexOf(k); const tipe = f.tipe[i]; if (i < 0 || !tipe) throw new Err(404, { code: "PGRST202", message: `Argumen ${k} tidak dikenal` });
      const isi = v === null ? null : tipe === "jsonb" ? JSON.stringify(v) : Array.isArray(v) ? `{${v.join(",")}}` : String(v);
      return `${q(k)} := $${par.push(isi)}::text::${tipe}`;
    }).join(", ");
    return sebagai(p, async (tx) => {
      if (f.set) return { status: 200, teks: (await tx.query(`select coalesce(json_agg(x), '[]')::text j from public.${q(f.nama)}(${arg}) x`, par)).rows[0].j };
      const r = (await tx.query(`select to_json(public.${q(f.nama)}(${arg}))::text j`, par)).rows[0].j;
      return f.ret === "void" ? { status: 204 } : { status: 200, teks: r ?? "null" };
    });
  }
  const T = `public.${q(bagian)}`, par = [], sel = sp.get("select") || "*", kembali = prefer.includes("return=representation");
  return sebagai(p, async (tx) => {
    let sql;
    if (req.method === "GET" || req.method === "HEAD") {
      const w = saring(sp, par);
      sql = `select ${kolom(sel, bagian, "t")} from ${T} t${w}${urut(sp.get("order"))}${sp.get("limit") ? ` limit ${parseInt(sp.get("limit"))}` : ""}`;
      sql = `select coalesce(json_agg(x), '[]')::text j, count(*)::int n from (${sql}) x`;
    } else {
      if (req.method === "POST") {
        const isi = JSON.parse(badan), arr = Array.isArray(isi) ? isi : [isi];
        const k = [...new Set(arr.flatMap(Object.keys))];
        sql = `insert into ${T} as t (${k.map(q)}) select ${k.map(q)} from json_populate_recordset(null::${T}, $${par.push(JSON.stringify(arr))}::text::json)`;
      } else if (req.method === "PATCH") {
        const isi = JSON.parse(badan), k = Object.keys(isi);
        const ref = par.push(JSON.stringify(isi));
        sql = `update ${T} as t set ${k.map((c) => `${q(c)} = j.${q(c)}`)} from json_populate_record(null::${T}, $${ref}::text::json) j${saring(sp, par)}`;
      } else if (req.method === "DELETE") sql = `delete from ${T} as t${saring(sp, par)}`;
      if (!kembali) { await tx.query(sql, par); return { status: req.method === "POST" ? 201 : 204 }; }
      sql = `with x as (${sql} returning ${kolom(sel, bagian, "t")}) select coalesce(json_agg(x), '[]')::text j, count(*)::int n from x`;
    }
    const { j, n } = (await tx.query(sql, par)).rows[0];
    if (satu) {
      if (n !== 1) throw new Err(406, { code: "PGRST116", details: `The result contains ${n} rows`, hint: null, message: "Cannot coerce the result to a single JSON object" });
      return { status: 200, teks: JSON.stringify(JSON.parse(j)[0]) };
    }
    return { status: req.method === "POST" ? 201 : 200, teks: j };
  });
}

// ---- Auth ----
const hash = (pw, s = crypto.randomBytes(16).toString("hex")) => `${s}:${crypto.scryptSync(pw, s, 32).toString("hex")}`;
const cocok = (pw, h) => crypto.timingSafeEqual(Buffer.from(hash(pw, h.split(":")[0])), Buffer.from(h));
const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.created_at, last_sign_in_at: u.last_sign_in_at,
  banned_until: u.banned_until ?? undefined, created_at: u.created_at, updated_at: u.updated_at, app_metadata: { provider: "email" }, user_metadata: {}, identities: [] });
const cari = async (k, v) => (await db.query(`select * from auth.users where ${k}=$1`, [v])).rows[0];
async function sesi(u) {
  const now = Math.floor(Date.now() / 1000), rt = crypto.randomBytes(12).toString("hex");
  const at = await new SignJWT({ email: u.email, role: "authenticated", aal: "aal1", session_id: crypto.randomUUID() }).setProtectedHeader({ alg: "ES256", kid: jwk.kid, typ: "JWT" })
    .setSubject(u.id).setAudience("authenticated").setIssuer(`${URL_}/auth/v1`).setIssuedAt(now).setExpirationTime(now + 86400).sign(priv);
  await db.query("insert into auth.refresh_tokens(token,user_id) values ($1,$2)", [rt, u.id]);
  return { access_token: at, token_type: "bearer", expires_in: 86400, expires_at: now + 86400, refresh_token: rt, user: userJson(u) };
}
const J = (o, status = 200) => ({ status, teks: JSON.stringify(o) });
async function auth(req, url, badan) {
  const r = url.pathname.replace("/auth/v1", ""), b = badan.length ? JSON.parse(badan) : {};
  if (r === "/.well-known/jwks.json") return J({ keys: [pub] });
  if (r === "/token") {
    if (url.searchParams.get("grant_type") === "password") {
      const u = await cari("email", String(b.email).toLowerCase());
      if (!u || !cocok(b.password, u.password_hash)) throw new Err(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      if (u.banned_until && new Date(u.banned_until) > new Date()) throw new Err(400, { code: 400, error_code: "user_banned", msg: "User is banned" });
      await db.query("update auth.users set last_sign_in_at=now() where id=$1", [u.id]);
      return J(await sesi(u));
    }
    const t = (await db.query("delete from auth.refresh_tokens where token=$1 returning user_id", [b.refresh_token])).rows[0];
    if (!t) throw new Err(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
    return J(await sesi(await cari("id", t.user_id)));
  }
  const p = await peran(req);
  if (r === "/user") { if (!p.claims.sub) throw new Err(401, { msg: "no user" }); return J(userJson(await cari("id", p.claims.sub))); }
  if (r === "/logout") { if (p.claims.sub) await db.query("delete from auth.refresh_tokens where user_id=$1", [p.claims.sub]); return { status: 204 }; }
  if (r.startsWith("/admin/users")) {
    if (p.role !== "service_role") throw new Err(403, { code: 403, error_code: "not_admin", msg: "User not allowed" });
    const id = r.split("/")[3];
    if (!id && req.method === "GET") return J({ users: (await db.query("select * from auth.users order by created_at")).rows.map(userJson), aud: "authenticated" });
    if (!id) {
      if (await cari("email", b.email)) throw new Err(422, { code: 422, error_code: "email_exists", msg: "A user with this email address has already been registered" });
      return J(userJson((await db.query("insert into auth.users(email,password_hash) values ($1,$2) returning *", [b.email, hash(b.password)])).rows[0]));
    }
    if (req.method === "DELETE") { await db.query("delete from auth.users where id=$1", [id]); return J({}); }
    if (req.method === "PUT" && b.ban_duration) await db.query("update auth.users set banned_until=$2 where id=$1", [id, b.ban_duration === "none" ? null : new Date(Date.now() + parseInt(b.ban_duration) * 3.6e6)]);
    const u = await cari("id", id);
    if (!u) throw new Err(404, { code: 404, error_code: "user_not_found", msg: "User not found" });
    return J(userJson(u));
  }
  throw new Err(404, { msg: "not found" });
}

// ---- Storage ----
const berkas = (nama) => { const f = path.resolve(FILES, nama); if (!f.startsWith(path.resolve(FILES) + path.sep)) throw new Err(400, { message: "path tidak valid" }); return f; };
const tanda = (s) => crypto.createHmac("sha256", jwk.d).update(s).digest("hex");
async function storage(req, url, badan) {
  const r = decodeURIComponent(url.pathname.replace("/storage/v1/object/", ""));
  if (req.method === "GET" && r.startsWith("sign/")) {
    const nama = r.slice(5), exp = url.searchParams.get("exp");
    if (tanda(nama + exp) !== url.searchParams.get("token") || Date.now() > +exp) throw new Err(400, { message: "Tanda tangan tidak valid" });
    const [bucket, ...n] = nama.split("/");
    const o = (await db.query("select mimetype from storage.objects where bucket_id=$1 and name=$2", [bucket, n.join("/")])).rows[0];
    if (!o) throw new Err(404, { message: "Object not found" });
    return { status: 200, tipe: o.mimetype, buf: fs.readFileSync(berkas(nama)) };
  }
  const p = await peran(req);
  if (r.startsWith("sign/")) {
    const nama = r.slice(5), [bucket, ...n] = nama.split("/"), { expiresIn } = JSON.parse(badan);
    const ada = await sebagai(p, (tx) => tx.query("select 1 from storage.objects where bucket_id=$1 and name=$2", [bucket, n.join("/")]));
    if (!ada.rows.length) throw new Err(400, { statusCode: "404", error: "not_found", message: "Object not found" });
    const exp = Date.now() + expiresIn * 1000;
    return J({ signedURL: `/object/sign/${nama.split("/").map(encodeURIComponent).join("/")}?exp=${exp}&token=${tanda(nama + exp)}` });
  }
  if (req.method === "DELETE") {
    const { prefixes } = JSON.parse(badan);
    const h = await sebagai(p, (tx) => tx.query("delete from storage.objects where bucket_id=$1 and name = any($2) returning name", [r, prefixes]));
    for (const { name } of h.rows) fs.rmSync(berkas(`${r}/${name}`), { force: true });
    return J(h.rows);
  }
  const [bucket, ...n] = r.split("/"); let isi = badan, tipe = req.headers["content-type"];
  if (tipe?.startsWith("multipart/")) {
    const fd = await new Response(badan, { headers: { "content-type": tipe } }).formData();
    const f = [...fd.values()].find((v) => typeof v !== "string"); isi = Buffer.from(await f.arrayBuffer()); tipe = f.type;
  }
  const bk = (await db.query("select * from storage.buckets where id=$1", [bucket])).rows[0];
  if (!bk) throw new Err(404, { message: "Bucket not found" });
  if (isi.length > Number(bk.file_size_limit)) throw new Err(413, { message: "The object exceeded the maximum allowed size" });
  if (!bk.allowed_mime_types.includes(tipe)) throw new Err(415, { message: `mime type ${tipe} is not supported` });
  await sebagai(p, (tx) => tx.query("insert into storage.objects(bucket_id,name,mimetype) values ($1,$2,$3)", [bucket, n.join("/"), tipe]));
  const f = berkas(r); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, isi);
  return J({ Id: crypto.randomUUID(), Key: r });
}

http.createServer(async (req, res) => {
  const potong = []; for await (const c of req) potong.push(c);
  const badan = Buffer.concat(potong), url = new URL(req.url, URL_);
  let h;
  try {
    const fn = url.pathname.startsWith("/rest/v1/") ? rest : url.pathname.startsWith("/auth/v1/") ? auth : url.pathname.startsWith("/storage/v1/object/") ? storage : null;
    if (!fn) throw new Err(404, { message: "not found" });
    h = await fn(req, url, badan);
  } catch (e) {
    if (e instanceof Err) h = J(e.body, e.status);
    else h = J({ code: e.code ?? "XX000", message: e.message, details: e.detail ?? null, hint: e.hint ?? null }, e.code === "42501" ? 403 : e.code === "23505" || e.code === "23503" ? 409 : 400);
    console.log(req.method, url.pathname, h.status, e.message);
  }
  res.writeHead(h.status, { "content-type": h.tipe ?? "application/json; charset=utf-8" });
  res.end(h.buf ?? h.teks);
}).listen(PORT, "127.0.0.1", () => console.log("Backend lokal siap di " + URL_));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, async () => { await db.close(); process.exit(0); });
