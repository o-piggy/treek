-- Modal kendaraan hanya bisa dibaca/diubah owner & admin.
-- Semua akun login tetap boleh MENGISI modal saat menambah stok (INSERT tetap penuh).
-- Catatan: kolom baru di inventory perlu di-GRANT select/update ke authenticated secara manual.
do $$
declare kolom text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into kolom
  from information_schema.columns
  where table_schema = 'public' and table_name = 'inventory' and column_name <> 'modal';

  execute 'revoke select, update on public.inventory from authenticated, anon';
  execute format('grant select (%s), update (%s) on public.inventory to authenticated', kolom, kolom);
end $$;

create or replace function public.modal_kendaraan(p_ids bigint[])
returns table(id bigint, modal numeric)
language plpgsql stable security definer set search_path to ''
as $$
#variable_conflict use_column
begin
  if coalesce(private.get_my_role(), '') not in ('owner', 'admin') then
    raise exception 'Hanya owner dan admin yang bisa melihat modal' using errcode = 'insufficient_privilege';
  end if;
  return query select i.id, i.modal from public.inventory i where i.id = any(p_ids);
end $$;

create or replace function public.set_modal_kendaraan(p_id bigint, p_modal numeric)
returns void
language plpgsql security definer set search_path to ''
as $$
begin
  if coalesce(private.get_my_role(), '') not in ('owner', 'admin') then
    raise exception 'Hanya owner dan admin yang bisa mengubah modal' using errcode = 'insufficient_privilege';
  end if;
  if p_modal is null or p_modal < 0 then
    raise exception 'Modal tidak valid' using errcode = 'check_violation';
  end if;
  update public.inventory set modal = p_modal where id = p_id;
  if not found then
    raise exception 'Kendaraan tidak ditemukan' using errcode = 'no_data_found';
  end if;
end $$;

revoke all on function public.modal_kendaraan(bigint[]) from public, anon;
revoke all on function public.set_modal_kendaraan(bigint, numeric) from public, anon;
grant execute on function public.modal_kendaraan(bigint[]) to authenticated;
grant execute on function public.set_modal_kendaraan(bigint, numeric) to authenticated;
