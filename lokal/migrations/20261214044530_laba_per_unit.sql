create or replace function public.hpp_kendaraan(p_ids bigint[] default null)
returns table (
  inventory_id       bigint,
  modal              numeric,
  rekondisi          numeric,
  rekondisi_estimasi numeric,
  hpp                numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if coalesce(private.get_my_role(), '') not in ('owner', 'admin') then
    raise exception 'Hanya owner dan admin yang bisa melihat HPP'
      using errcode = 'insufficient_privilege';
  end if;

  return query
  select i.id,
         i.modal,
         coalesce(m.disetujui, 0),
         coalesce(m.menunggu, 0),
         i.modal + coalesce(m.disetujui, 0) + coalesce(m.menunggu, 0)
  from public.inventory i
  left join lateral (
    select sum(mt.jumlah) filter (where mt.status = 'disetujui') as disetujui,
           sum(mt.jumlah) filter (where mt.status = 'menunggu')  as menunggu
    from public.maintenance mt
    where mt.inventory_id = i.id
  ) m on true
  where p_ids is null or i.id = any (p_ids);
end;
$$;

create or replace function public.laba_per_unit(p_dari date, p_sampai date)
returns table (
  transaksi_id       bigint,
  tanggal            date,
  status             public.status_transaksi_enum,
  inventory_id       bigint,
  tnkb               text,
  merek              text,
  model              text,
  tahun              smallint,
  sales              text,
  harga_jual         numeric,
  modal              numeric,
  rekondisi          numeric,
  rekondisi_estimasi numeric,
  komisi             numeric,
  hpp                numeric,
  laba               numeric,
  margin             numeric,
  umur_stok          integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if coalesce(private.get_my_role(), '') not in ('owner', 'admin') then
    raise exception 'Hanya owner dan admin yang bisa melihat laporan laba'
      using errcode = 'insufficient_privilege';
  end if;

  return query
  select t.id,
         t.tanggal,
         t.status,
         i.id,
         i.tnkb,
         i.merek,
         i.model,
         i.tahun,
         s.nama,
         t.harga_jual,
         h.modal,
         h.rekondisi,
         h.rekondisi_estimasi,
         t.komisi,
         h.hpp,
         t.harga_jual - h.hpp - t.komisi,
         case when t.harga_jual > 0
              then round((t.harga_jual - h.hpp - t.komisi) / t.harga_jual, 4) end,
         (t.tanggal - i.tanggal_masuk)
  from public.transaksi t
  join public.inventory i on i.id = t.inventory_id
  left join public.sales s on s.id = t.sales_id
  cross join lateral public.hpp_kendaraan(array[i.id]) h
  where t.status <> 'batal'
    and t.tanggal between p_dari and p_sampai
  order by t.tanggal desc, t.id desc;
end;
$$;

revoke all on function public.hpp_kendaraan(bigint[]) from public, anon;
grant execute on function public.hpp_kendaraan(bigint[]) to authenticated;
revoke all on function public.laba_per_unit(date, date) from public, anon;
grant execute on function public.laba_per_unit(date, date) to authenticated;
