// PostgreSQL lokal (PGlite) + peran & skema dasar ala Supabase, lalu menjalankan migrasi asli Treek.
import { PGlite, types } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const DATA = path.join(DIR, "data");
export const FILES = path.join(DATA, "files");

const DASAR = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, password_hash text not null,
  banned_until timestamptz, last_sign_in_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table auth.refresh_tokens (token text primary key, user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text,
  mimetype text, created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`;

export async function buka() {
  fs.mkdirSync(FILES, { recursive: true });
  const db = await PGlite.create(path.join(DATA, "pg"));
  const ada = (await db.query("select to_regnamespace('auth') is not null as ada")).rows[0].ada;
  if (!ada) {
    await db.exec(DASAR);
    const dir = path.join(DIR, "migrations");
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
      try { await db.exec(fs.readFileSync(path.join(dir, f), "utf8")); }
      catch (e) { throw new Error(`Migrasi ${f}: ${e.message}`); }
    }
    console.log("Migrasi selesai");
  }
  return db;
}
export { types };
