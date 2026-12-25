create or replace function private.rupiah(p_nilai numeric)
returns text language sql immutable set search_path = ''
as $$ select 'Rp ' || replace(to_char(coalesce(p_nilai, 0), 'FM999,999,999,999,999'), ',', '.'); $$;

create or replace function private.lepas_mobil(p_inventory_id bigint)
returns void language sql set search_path = ''
as $$
  update public.inventory i
  set status = 'tersedia'
  where i.id = p_inventory_id
    and i.status in ('booking', 'terjual')
    and not exists (
      select 1 from public.transaksi t
      where t.inventory_id = p_inventory_id and t.status <> 'batal'
    );
$$;

create or replace function private.sinkron_transaksi(p_id bigint)
returns void language plpgsql set search_path = ''
as $$
declare
  t          public.transaksi%rowtype;
  v_tagihan  numeric;
  v_terbayar numeric;
  v_status   public.status_transaksi_enum;
  v_mobil    public.status_kendaraan_enum;
begin
  select * into t from public.transaksi where id = p_id for update;
  if not found then
    return;
  end if;

  if t.status = 'batal' then
    perform private.lepas_mobil(t.inventory_id);
    return;
  end if;

  v_tagihan := t.harga_jual
    - coalesce((select sum(appraisal) from public.tukar_tambah where transaksi_id = p_id), 0);
  v_terbayar := coalesce((select sum(jumlah) from public.pembayaran where transaksi_id = p_id), 0);

  if v_terbayar > v_tagihan then
    raise exception 'Total pembayaran (%) melebihi tagihan (%)',
      private.rupiah(v_terbayar), private.rupiah(v_tagihan)
      using errcode = 'check_violation';
  end if;

  v_status := t.status;
  if v_terbayar > 0 and v_terbayar >= v_tagihan then
    v_status := 'lunas';
  elsif t.status = 'lunas' and v_terbayar < v_tagihan then
    v_status := 'booking';
  end if;

  if v_status is distinct from t.status then
    update public.transaksi set status = v_status where id = p_id;
  end if;

  v_mobil := case when v_status = 'lunas' then 'terjual' else 'booking' end;
  update public.inventory
  set status = v_mobil
  where id = t.inventory_id
    and status in ('tersedia', 'booking', 'terjual')
    and status is distinct from v_mobil;
end;
$$;

create or replace function private.cek_pembayaran()
returns trigger language plpgsql set search_path = ''
as $$
declare
  t         public.transaksi%rowtype;
  v_tagihan numeric;
  v_lain    numeric;
begin
  select * into t from public.transaksi where id = new.transaksi_id for update;
  if not found then
    return new;
  end if;

  if t.status = 'batal' then
    raise exception 'Transaksi #% sudah dibatalkan, tidak bisa menerima pembayaran', t.id
      using errcode = 'check_violation';
  end if;

  v_tagihan := t.harga_jual
    - coalesce((select sum(appraisal) from public.tukar_tambah where transaksi_id = t.id), 0);
  v_lain := coalesce((
    select sum(jumlah) from public.pembayaran
    where transaksi_id = t.id and id is distinct from new.id
  ), 0);

  if v_lain + new.jumlah > v_tagihan then
    raise exception 'Melebihi sisa tagihan: sisa % (tagihan %, sudah dibayar %), pembayaran yang diinput %',
      private.rupiah(v_tagihan - v_lain), private.rupiah(v_tagihan), private.rupiah(v_lain),
      private.rupiah(new.jumlah)
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create or replace function private.sinkron_dari_pembayaran()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.sinkron_transaksi(new.transaksi_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.transaksi_id is distinct from new.transaksi_id) then
    perform private.sinkron_transaksi(old.transaksi_id);
  end if;
  return null;
end;
$$;

create or replace function private.sinkron_dari_tukar_tambah()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.sinkron_transaksi(new.transaksi_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.transaksi_id is distinct from new.transaksi_id) then
    perform private.sinkron_transaksi(old.transaksi_id);
  end if;
  return null;
end;
$$;

create or replace function private.cek_transaksi_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'lunas' then
    raise exception 'Status lunas terjadi otomatis setelah pembayaran menutup tagihan. Simpan sebagai booking, lalu catat pembayarannya.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function private.cek_transaksi_update()
returns trigger language plpgsql set search_path = ''
as $$
declare
  v_tagihan  numeric;
  v_terbayar numeric;
  v_mobil    public.status_kendaraan_enum;
begin
  v_tagihan := new.harga_jual
    - coalesce((select sum(appraisal) from public.tukar_tambah where transaksi_id = new.id), 0);
  v_terbayar := coalesce((select sum(jumlah) from public.pembayaran where transaksi_id = new.id), 0);

  if new.status = 'lunas' and v_tagihan > v_terbayar then
    raise exception 'Status lunas hanya bisa jika tagihan sudah terbayar penuh (sisa %). Catat pembayarannya dulu.',
      private.rupiah(v_tagihan - v_terbayar)
      using errcode = 'check_violation';
  end if;

  if new.status <> 'batal' and v_tagihan < v_terbayar then
    raise exception 'Harga jual (setelah tukar tambah: %) lebih kecil dari pembayaran yang sudah diterima (%)',
      private.rupiah(v_tagihan), private.rupiah(v_terbayar)
      using errcode = 'check_violation';
  end if;

  if old.status = 'batal' and new.status <> 'batal' then
    select status into v_mobil from public.inventory where id = new.inventory_id;
    if v_mobil is distinct from 'tersedia' then
      raise exception 'Transaksi batal tidak bisa diaktifkan lagi: mobil sekarang berstatus %', v_mobil
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.sinkron_dari_transaksi()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or old.status is distinct from new.status
     or old.harga_jual is distinct from new.harga_jual
     or old.inventory_id is distinct from new.inventory_id then
    if tg_op = 'UPDATE' and old.inventory_id is distinct from new.inventory_id then
      perform private.lepas_mobil(old.inventory_id);
    end if;
    perform private.sinkron_transaksi(new.id);
  end if;
  return null;
end;
$$;

create or replace function private.sinkron_dari_transaksi_hapus()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform private.lepas_mobil(old.inventory_id);
  return null;
end;
$$;

create trigger cek_pembayaran
  before insert or update on public.pembayaran
  for each row execute function private.cek_pembayaran();
create trigger sinkron_pembayaran
  after insert or update or delete on public.pembayaran
  for each row execute function private.sinkron_dari_pembayaran();

create trigger sinkron_tukar_tambah
  after insert or update or delete on public.tukar_tambah
  for each row execute function private.sinkron_dari_tukar_tambah();

create trigger cek_transaksi_insert
  before insert on public.transaksi
  for each row execute function private.cek_transaksi_insert();
create trigger cek_transaksi_update
  before update on public.transaksi
  for each row execute function private.cek_transaksi_update();
create trigger sinkron_transaksi
  after insert or update on public.transaksi
  for each row execute function private.sinkron_dari_transaksi();
create trigger sinkron_transaksi_hapus
  after delete on public.transaksi
  for each row execute function private.sinkron_dari_transaksi_hapus();

revoke all on function private.rupiah(numeric) from public, anon;
revoke all on function private.lepas_mobil(bigint) from public, anon;
revoke all on function private.sinkron_transaksi(bigint) from public, anon;
grant execute on function private.rupiah(numeric) to authenticated, service_role;
grant execute on function private.lepas_mobil(bigint) to authenticated, service_role;
grant execute on function private.sinkron_transaksi(bigint) to authenticated, service_role;

create or replace view public.ringkasan_transaksi
with (security_invoker = true) as
with x as (
  select t.id as transaksi_id,
         t.tanggal,
         t.status,
         t.inventory_id,
         t.customer_id,
         t.sales_id,
         t.harga_jual,
         coalesce((select sum(tt.appraisal) from public.tukar_tambah tt where tt.transaksi_id = t.id), 0)
           as nilai_tukar_tambah,
         coalesce((select sum(p.jumlah) from public.pembayaran p where p.transaksi_id = t.id), 0)
           as terbayar,
         (select max(p.tanggal) from public.pembayaran p where p.transaksi_id = t.id)
           as pembayaran_terakhir
  from public.transaksi t
)
select x.transaksi_id,
       x.tanggal,
       x.status,
       x.inventory_id,
       x.customer_id,
       x.sales_id,
       x.harga_jual,
       x.nilai_tukar_tambah,
       x.harga_jual - x.nilai_tukar_tambah                 as tagihan,
       x.terbayar,
       x.harga_jual - x.nilai_tukar_tambah - x.terbayar    as sisa,
       x.pembayaran_terakhir,
       case
         when x.status = 'batal' then 'batal'
         when x.terbayar >= x.harga_jual - x.nilai_tukar_tambah
              and (x.terbayar > 0 or x.harga_jual - x.nilai_tukar_tambah <= 0) then 'lunas'
         when x.terbayar > 0 then 'sebagian'
         else 'belum'
       end                                                  as status_bayar,
       ((now() at time zone 'Asia/Jakarta')::date - x.tanggal) as umur_hari,
       c.nama   as customer_nama,
       c.no_hp  as customer_hp,
       s.nama   as sales_nama,
       i.merek, i.model, i.tahun, i.tnkb
from x
join public.customer  c on c.id = x.customer_id
join public.inventory i on i.id = x.inventory_id
left join public.sales s on s.id = x.sales_id;

revoke all on public.ringkasan_transaksi from public, anon;
grant select on public.ringkasan_transaksi to authenticated;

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
  v_appraisal    numeric := 0;
  v_tagihan      numeric;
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
     coalesce(p_komisi, 0), p_metode,
     case when p_status = 'lunas' then 'booking'::public.status_transaksi_enum else p_status end)
  returning id into v_transaksi_id;

  if v_lama_id is not null then
    insert into public.tukar_tambah (transaksi_id, inventory_id, appraisal)
    values (v_transaksi_id, v_lama_id, v_appraisal);
  end if;

  if p_status = 'lunas' then
    v_tagihan := p_harga_jual - v_appraisal;
    if v_tagihan > 0 then
      insert into public.pembayaran (transaksi_id, tanggal, jenis, jumlah, metode, notes)
      values (v_transaksi_id, p_tanggal, 'pelunasan', v_tagihan, p_metode,
              'Pelunasan otomatis: penjualan dicatat lunas');
    else
      update public.transaksi set status = 'lunas' where id = v_transaksi_id;
    end if;
  end if;

  return v_transaksi_id;
end;
$$;

revoke all on function public.buat_penjualan(bigint, bigint, bigint, numeric, numeric,
  public.metode_bayar_enum, public.status_transaksi_enum, date, jsonb) from public, anon;
grant execute on function public.buat_penjualan(bigint, bigint, bigint, numeric, numeric,
  public.metode_bayar_enum, public.status_transaksi_enum, date, jsonb) to authenticated;
