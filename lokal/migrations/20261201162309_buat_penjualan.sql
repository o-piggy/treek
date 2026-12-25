create or replace function public.buat_penjualan(
  p_inventory_id bigint,
  p_customer_id  bigint,
  p_sales_id     bigint,
  p_harga_jual   numeric,
  p_komisi       numeric default 0,
  p_metode       public.metode_bayar_enum default 'cash',
  p_status       public.status_transaksi_enum default 'booking',
  p_tanggal      date default current_date,
  p_tukar_tambah jsonb default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status_mobil public.status_kendaraan_enum;
  v_lama_id      bigint;
  v_transaksi_id bigint;
  v_appraisal    numeric;
begin
  select status into v_status_mobil
  from public.inventory where id = p_inventory_id for update;

  if not found then
    raise exception 'Mobil yang dijual tidak ditemukan atau Anda tidak punya akses'
      using errcode = 'no_data_found';
  end if;
  if v_status_mobil <> 'tersedia' then
    raise exception 'Mobil ini berstatus %, bukan tersedia', v_status_mobil
      using errcode = 'check_violation';
  end if;

  if p_tukar_tambah is not null then
    v_appraisal := (p_tukar_tambah ->> 'appraisal')::numeric;
    if v_appraisal is null then
      raise exception 'Nilai appraisal tukar tambah wajib diisi'
        using errcode = 'check_violation';
    end if;

    insert into public.inventory
      (tnkb, merek, model, tahun, warna, kilometer, transmisi,
       no_rangka, no_mesin, sumber, status, modal, tanggal_masuk)
    values (
      p_tukar_tambah ->> 'tnkb',
      p_tukar_tambah ->> 'merek',
      p_tukar_tambah ->> 'model',
      (p_tukar_tambah ->> 'tahun')::smallint,
      p_tukar_tambah ->> 'warna',
      (p_tukar_tambah ->> 'kilometer')::integer,
      (p_tukar_tambah ->> 'transmisi')::public.transmisi_enum,
      p_tukar_tambah ->> 'no_rangka',
      p_tukar_tambah ->> 'no_mesin',
      'trade_in', 'tersedia', v_appraisal, p_tanggal
    )
    returning id into v_lama_id;
  end if;

  insert into public.transaksi
    (tanggal, inventory_id, customer_id, sales_id, harga_jual, komisi, metode, status)
  values
    (p_tanggal, p_inventory_id, p_customer_id, p_sales_id, p_harga_jual,
     coalesce(p_komisi, 0), p_metode, p_status)
  returning id into v_transaksi_id;

  if v_lama_id is not null then
    insert into public.tukar_tambah (transaksi_id, inventory_id, appraisal)
    values (v_transaksi_id, v_lama_id, v_appraisal);
  end if;

  update public.inventory
  set status = case when p_status = 'lunas' then 'terjual'::public.status_kendaraan_enum
                    else 'booking'::public.status_kendaraan_enum end
  where id = p_inventory_id;

  return v_transaksi_id;
end;
$$;

revoke all on function public.buat_penjualan(bigint, bigint, bigint, numeric, numeric,
  public.metode_bayar_enum, public.status_transaksi_enum, date, jsonb) from public, anon;
grant execute on function public.buat_penjualan(bigint, bigint, bigint, numeric, numeric,
  public.metode_bayar_enum, public.status_transaksi_enum, date, jsonb) to authenticated;
