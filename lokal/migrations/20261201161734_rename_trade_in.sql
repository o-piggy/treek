alter table public.trade_in rename to tukar_tambah;
alter index public.trade_in_transaksi_id_idx rename to tukar_tambah_transaksi_id_idx;
alter trigger trade_in_updated_at on public.tukar_tambah rename to tukar_tambah_updated_at;
