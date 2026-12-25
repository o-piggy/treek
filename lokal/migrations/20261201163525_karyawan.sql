create type public.jabatan_enum as enum ('owner', 'admin', 'sales', 'mekanik', 'lainnya');

create table public.karyawan (
  id            bigint generated always as identity primary key,
  nama          text not null,
  jabatan       public.jabatan_enum not null default 'lainnya',
  no_hp         text,
  nik           varchar(16) unique,
  alamat        text,
  tanggal_masuk date not null default current_date,
  gaji_pokok    numeric(15,2) check (gaji_pokok >= 0),
  aktif         boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.sales
  add column karyawan_id bigint unique references public.karyawan (id) on delete set null;

alter table public.profiles
  add column karyawan_id bigint unique references public.karyawan (id) on delete set null;

alter table public.pengeluaran
  add column karyawan_id bigint references public.karyawan (id) on delete restrict;

create index pengeluaran_karyawan_id_idx on public.pengeluaran (karyawan_id);

create trigger karyawan_updated_at before update on public.karyawan
  for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.karyawan
  for each row execute function private.catat_audit();

alter table public.karyawan enable row level security;

create policy "owner admin full access" on public.karyawan for all to authenticated
  using ((select private.get_my_role()) in ('owner', 'admin'))
  with check ((select private.get_my_role()) in ('owner', 'admin'));
