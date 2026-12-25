create type public.role_enum             as enum ('admin', 'sales');
create type public.jenis_pembayaran_enum as enum ('dp', 'cicilan', 'pelunasan', 'pencairan_leasing');

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nama       text not null,
  role       public.role_enum not null default 'sales',
  sales_id   bigint unique references public.sales (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.foto_kendaraan (
  id           bigint generated always as identity primary key,
  inventory_id bigint not null references public.inventory (id) on delete cascade,
  url          text not null,
  is_utama     boolean not null default false,
  urutan       smallint not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index foto_kendaraan_inventory_id_idx on public.foto_kendaraan (inventory_id);
create unique index foto_kendaraan_utama_uidx on public.foto_kendaraan (inventory_id) where is_utama;

create table public.leasing (
  id         bigint generated always as identity primary key,
  nama       text not null unique,
  kontak     text,
  no_hp      text,
  aktif      boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transaksi
  add column leasing_id bigint references public.leasing (id) on delete restrict;

create index transaksi_leasing_id_idx on public.transaksi (leasing_id);

create table public.pembayaran (
  id           bigint generated always as identity primary key,
  transaksi_id bigint not null references public.transaksi (id) on delete cascade,
  tanggal      date not null default current_date,
  jenis        public.jenis_pembayaran_enum not null,
  jumlah       numeric(15,2) not null check (jumlah > 0),
  metode       public.metode_bayar_enum not null,
  bukti        text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index pembayaran_transaksi_id_idx on public.pembayaran (transaksi_id);

create trigger profiles_updated_at       before update on public.profiles       for each row execute function public.set_updated_at();
create trigger foto_kendaraan_updated_at before update on public.foto_kendaraan for each row execute function public.set_updated_at();
create trigger leasing_updated_at        before update on public.leasing        for each row execute function public.set_updated_at();
create trigger pembayaran_updated_at     before update on public.pembayaran     for each row execute function public.set_updated_at();

alter table public.profiles       enable row level security;
alter table public.foto_kendaraan enable row level security;
alter table public.leasing        enable row level security;
alter table public.pembayaran     enable row level security;

create policy "lihat profil sendiri" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "ubah profil sendiri" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "staf full access" on public.foto_kendaraan for all to authenticated using (true) with check (true);
create policy "staf full access" on public.leasing        for all to authenticated using (true) with check (true);
create policy "staf full access" on public.pembayaran     for all to authenticated using (true) with check (true);
