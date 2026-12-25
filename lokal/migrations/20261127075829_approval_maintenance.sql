create type public.status_approval_enum as enum ('menunggu', 'disetujui', 'ditolak');

alter table public.maintenance
  add column status         public.status_approval_enum not null default 'menunggu',
  add column diajukan_oleh  uuid default auth.uid() references auth.users (id) on delete set null,
  add column disetujui_oleh uuid references auth.users (id) on delete set null,
  add column disetujui_pada timestamptz,
  add column catatan_owner  text;

create index maintenance_diajukan_oleh_idx  on public.maintenance (diajukan_oleh);
create index maintenance_disetujui_oleh_idx on public.maintenance (disetujui_oleh);
create index maintenance_menunggu_idx on public.maintenance (tanggal) where status = 'menunggu';

create or replace function private.cek_approval_maintenance()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  peran text;
begin
  if uid is null then
    return coalesce(new, old);
  end if;

  peran := private.get_my_role();

  if tg_op = 'DELETE' then
    if old.status = 'disetujui' then
      raise exception 'Tagihan maintenance #% sudah dibayar owner dan tidak bisa dihapus', old.id
        using errcode = 'insufficient_privilege';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    new.diajukan_oleh := uid;
    if peran = 'owner' and new.status <> 'menunggu' then
      new.disetujui_oleh := uid;
      new.disetujui_pada := now();
    else
      new.status         := 'menunggu';
      new.disetujui_oleh := null;
      new.disetujui_pada := null;
      new.catatan_owner  := null;
    end if;
    return new;
  end if;

  if old.status = 'disetujui' then
    raise exception 'Tagihan maintenance #% sudah dibayar owner dan terkunci', old.id
      using errcode = 'insufficient_privilege';
  end if;

  new.diajukan_oleh := old.diajukan_oleh;

  if peran = 'owner' then
    if new.status is distinct from old.status and new.status <> 'menunggu' then
      new.disetujui_oleh := uid;
      new.disetujui_pada := now();
    elsif new.status = 'menunggu' then
      new.disetujui_oleh := null;
      new.disetujui_pada := null;
    else
      new.disetujui_oleh := old.disetujui_oleh;
      new.disetujui_pada := old.disetujui_pada;
    end if;
  else
    if new.status is distinct from old.status
       and not (old.status = 'ditolak' and new.status = 'menunggu') then
      raise exception 'Hanya owner yang bisa menyetujui atau menolak tagihan maintenance'
        using errcode = 'insufficient_privilege';
    end if;
    if old.status = 'ditolak' then
      new.status := 'menunggu';
    end if;
    new.disetujui_oleh := case when new.status = 'menunggu' then null else old.disetujui_oleh end;
    new.disetujui_pada := case when new.status = 'menunggu' then null else old.disetujui_pada end;
    new.catatan_owner  := old.catatan_owner;
  end if;

  return new;
end;
$$;

revoke all on function private.cek_approval_maintenance() from public, anon, authenticated;

create trigger approval before insert or update or delete on public.maintenance
  for each row execute function private.cek_approval_maintenance();
