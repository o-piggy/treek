create type public.transmisi_enum        as enum ('manual', 'matic');
create type public.sumber_kendaraan_enum as enum ('beli', 'trade_in', 'titipan');
create type public.status_kendaraan_enum as enum ('tersedia', 'booking', 'terjual', 'maintenance');
create type public.status_bpkb_enum      as enum ('ada', 'di_leasing', 'proses');
create type public.metode_bayar_enum     as enum ('cash', 'transfer', 'kredit');
create type public.status_transaksi_enum as enum ('booking', 'lunas', 'batal');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.customer (
  id         bigint generated always as identity primary key,
  nama       text not null,
  no_hp      text not null,
  nik        varchar(16) unique,
  alamat     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sales (
  id         bigint generated always as identity primary key,
  nama       text not null,
  whatsapp   text not null,
  aktif      boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mekanik (
  id         bigint generated always as identity primary key,
  kategori   text not null,
  nama       text not null,
  no_hp      text,
  alamat     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory (
  id                bigint generated always as identity primary key,
  no_rangka         text not null unique,
  no_mesin          text not null unique,
  tnkb              text not null unique,
  merek             text not null,
  model             text not null,
  tahun             smallint not null check (tahun between 1950 and 2100),
  warna             text not null,
  kilometer         integer not null check (kilometer >= 0),
  transmisi         public.transmisi_enum not null,
  sumber            public.sumber_kendaraan_enum not null default 'beli',
  status            public.status_kendaraan_enum not null default 'tersedia',
  modal             numeric(15,2) not null check (modal >= 0),
  harga_jual        numeric(15,2) check (harga_jual >= 0),
  no_bpkb           text,
  status_bpkb       public.status_bpkb_enum not null default 'ada',
  masa_berlaku_stnk date,
  tanggal_masuk     date not null default current_date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index inventory_status_idx on public.inventory (status);

create table public.maintenance (
  id           bigint generated always as identity primary key,
  inventory_id bigint not null references public.inventory (id) on delete restrict,
  mekanik_id   bigint not null references public.mekanik (id) on delete restrict,
  nota         text,
  tanggal      date not null default current_date,
  jumlah       numeric(15,2) not null check (jumlah >= 0),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index maintenance_inventory_id_idx on public.maintenance (inventory_id);
create index maintenance_mekanik_id_idx   on public.maintenance (mekanik_id);

create table public.transaksi (
  id              bigint generated always as identity primary key,
  tanggal         date not null default current_date,
  inventory_id    bigint not null references public.inventory (id) on delete restrict,
  customer_id     bigint not null references public.customer (id) on delete restrict,
  sales_id        bigint not null references public.sales (id) on delete restrict,
  harga_jual      numeric(15,2) not null check (harga_jual >= 0),
  komisi          numeric(15,2) not null default 0 check (komisi >= 0),
  metode          public.metode_bayar_enum not null,
  status          public.status_transaksi_enum not null default 'booking',
  bukti_transaksi text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index transaksi_inventory_id_idx on public.transaksi (inventory_id);
create index transaksi_customer_id_idx  on public.transaksi (customer_id);
create index transaksi_sales_id_idx     on public.transaksi (sales_id);
create index transaksi_tanggal_idx      on public.transaksi (tanggal);

create unique index transaksi_inventory_aktif_uidx
  on public.transaksi (inventory_id)
  where status <> 'batal';

create table public.trade_in (
  id           bigint generated always as identity primary key,
  transaksi_id bigint not null references public.transaksi (id) on delete cascade,
  inventory_id bigint not null unique references public.inventory (id) on delete restrict,
  appraisal    numeric(15,2) not null check (appraisal >= 0),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index trade_in_transaksi_id_idx on public.trade_in (transaksi_id);

create trigger customer_updated_at    before update on public.customer    for each row execute function public.set_updated_at();
create trigger sales_updated_at       before update on public.sales       for each row execute function public.set_updated_at();
create trigger mekanik_updated_at     before update on public.mekanik     for each row execute function public.set_updated_at();
create trigger inventory_updated_at   before update on public.inventory   for each row execute function public.set_updated_at();
create trigger maintenance_updated_at before update on public.maintenance for each row execute function public.set_updated_at();
create trigger transaksi_updated_at   before update on public.transaksi   for each row execute function public.set_updated_at();
create trigger trade_in_updated_at    before update on public.trade_in    for each row execute function public.set_updated_at();

alter table public.customer    enable row level security;
alter table public.sales       enable row level security;
alter table public.mekanik     enable row level security;
alter table public.inventory   enable row level security;
alter table public.maintenance enable row level security;
alter table public.transaksi   enable row level security;
alter table public.trade_in    enable row level security;

create policy "staf full access" on public.customer    for all to authenticated using (true) with check (true);
create policy "staf full access" on public.sales       for all to authenticated using (true) with check (true);
create policy "staf full access" on public.mekanik     for all to authenticated using (true) with check (true);
create policy "staf full access" on public.inventory   for all to authenticated using (true) with check (true);
create policy "staf full access" on public.maintenance for all to authenticated using (true) with check (true);
create policy "staf full access" on public.transaksi   for all to authenticated using (true) with check (true);
create policy "staf full access" on public.trade_in    for all to authenticated using (true) with check (true);
