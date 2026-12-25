-- Status aktif sales selalu mengikuti status aktif staf (karyawan) yang terhubung.
create or replace function private.sinkron_aktif_sales()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  update public.sales set aktif = new.aktif where karyawan_id = new.id and aktif is distinct from new.aktif;
  return new;
end $$;

drop trigger if exists sinkron_aktif_sales on public.karyawan;
create trigger sinkron_aktif_sales after update of aktif on public.karyawan
for each row when (old.aktif is distinct from new.aktif)
execute function private.sinkron_aktif_sales();

-- Rapikan data yang sudah tidak sinkron.
update public.sales s set aktif = k.aktif
from public.karyawan k
where k.id = s.karyawan_id and s.aktif is distinct from k.aktif;
