alter table public.karyawan
  add column user_id uuid unique references auth.users (id) on delete restrict;

update public.karyawan k
set user_id = p.id
from public.profiles p
where p.karyawan_id = k.id and k.user_id is null;

insert into public.karyawan (nama, jabatan, user_id)
select p.nama,
       (case p.role::text
          when 'owner' then 'owner'
          when 'admin' then 'admin'
          when 'sales' then 'sales'
          else 'lainnya' end)::public.jabatan_enum,
       p.id
from public.profiles p
where p.karyawan_id is null
  and not exists (select 1 from public.karyawan k where k.user_id = p.id);

update public.profiles p
set karyawan_id = k.id
from public.karyawan k
where k.user_id = p.id and p.karyawan_id is null;

alter table public.karyawan alter column user_id set not null;
alter table public.profiles alter column karyawan_id set not null;
alter table public.sales    alter column karyawan_id set not null;

create or replace function private.cek_profil_karyawan()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.karyawan k where k.id = new.karyawan_id and k.user_id = new.id
  ) then
    raise exception 'Profil harus terhubung ke karyawan dengan uid yang sama'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function private.cek_profil_karyawan() from public, anon, authenticated;

create trigger cek_profil_karyawan before insert or update of karyawan_id on public.profiles
  for each row execute function private.cek_profil_karyawan();
