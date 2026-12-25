create type public.status_stnk as enum ('ada', 'proses', 'tidak_ada');
alter table public.inventory
  add column if not exists status_stnk public.status_stnk,
  add column if not exists file_stnk text;
