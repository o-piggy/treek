create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role::text from public.profiles where id = (select auth.uid());
$$;

revoke all on function private.get_my_role() from public, anon;
grant execute on function private.get_my_role() to authenticated;

create policy "owner admin lihat semua profil" on public.profiles
  for select to authenticated
  using ((select private.get_my_role()) in ('owner', 'admin'));

create type public.jenis_supplier_enum as enum ('perorangan', 'dealer', 'lelang', 'lainnya');

create table public.supplier (
  id         bigint generated always as identity primary key,
  nama       text not null,
  jenis      public.jenis_supplier_enum not null default 'perorangan',
  no_hp      text,
  alamat     text,
  aktif      boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.inventory
  add column supplier_id bigint references public.supplier (id) on delete restrict;

create index inventory_supplier_id_idx on public.inventory (supplier_id);

create type public.kategori_pengeluaran_enum as enum
  ('gaji', 'sewa', 'listrik_air', 'iklan', 'operasional', 'lainnya');

create table public.pengeluaran (
  id           bigint generated always as identity primary key,
  tanggal      date not null default current_date,
  kategori     public.kategori_pengeluaran_enum not null,
  deskripsi    text not null,
  jumlah       numeric(15,2) not null check (jumlah > 0),
  metode       public.metode_bayar_enum not null,
  bukti        text,
  dicatat_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index pengeluaran_tanggal_idx      on public.pengeluaran (tanggal);
create index pengeluaran_dicatat_oleh_idx on public.pengeluaran (dicatat_oleh);

create trigger supplier_updated_at    before update on public.supplier    for each row execute function public.set_updated_at();
create trigger pengeluaran_updated_at before update on public.pengeluaran for each row execute function public.set_updated_at();

alter table public.supplier    enable row level security;
alter table public.pengeluaran enable row level security;

create policy "owner admin full access" on public.supplier for all to authenticated
  using ((select private.get_my_role()) in ('owner', 'admin'))
  with check ((select private.get_my_role()) in ('owner', 'admin'));

create policy "owner admin full access" on public.pengeluaran for all to authenticated
  using ((select private.get_my_role()) in ('owner', 'admin'))
  with check ((select private.get_my_role()) in ('owner', 'admin'));

create table public.audit_log (
  id        bigint generated always as identity primary key,
  tabel     text not null,
  record_id text not null,
  aksi      text not null check (aksi in ('INSERT', 'UPDATE', 'DELETE')),
  data_lama jsonb,
  data_baru jsonb,
  user_id   uuid,
  waktu     timestamptz not null default now()
);

create index audit_log_tabel_record_idx on public.audit_log (tabel, record_id);
create index audit_log_waktu_idx        on public.audit_log (waktu);
create index audit_log_user_id_idx      on public.audit_log (user_id);

alter table public.audit_log enable row level security;

revoke insert, update, delete, truncate on public.audit_log from authenticated, anon;

create policy "owner lihat audit" on public.audit_log for select to authenticated
  using ((select private.get_my_role()) = 'owner');

create or replace function private.catat_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  baris jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (tabel, record_id, aksi, data_lama, data_baru, user_id)
  values (
    tg_table_name,
    coalesce(baris ->> 'id', ''),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid()
  );
  return null;
end;
$$;

revoke all on function private.catat_audit() from public, anon, authenticated;

create trigger audit after insert or update or delete on public.customer       for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.sales          for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.mekanik        for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.inventory      for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.maintenance    for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.transaksi      for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.trade_in       for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.profiles       for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.foto_kendaraan for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.leasing        for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.pembayaran     for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.supplier       for each row execute function private.catat_audit();
create trigger audit after insert or update or delete on public.pengeluaran    for each row execute function private.catat_audit();
