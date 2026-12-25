alter table public.maintenance
  add column file_nota    text,
  add column bukti_bayar  text,
  add column metode_bayar public.metode_bayar_enum;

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
    if new.file_nota is null or btrim(new.file_nota) = '' then
      raise exception 'File nota wajib dilampirkan saat mengajukan tagihan maintenance'
        using errcode = 'check_violation';
    end if;

    new.diajukan_oleh := uid;

    if peran = 'owner' and new.status <> 'menunggu' then
      if new.status = 'disetujui'
         and (new.bukti_bayar is null or btrim(new.bukti_bayar) = '' or new.metode_bayar is null) then
        raise exception 'Bukti bayar dan metode bayar wajib diisi saat menyetujui tagihan'
          using errcode = 'check_violation';
      end if;
      new.disetujui_oleh := uid;
      new.disetujui_pada := now();
    else
      new.status         := 'menunggu';
      new.disetujui_oleh := null;
      new.disetujui_pada := null;
      new.catatan_owner  := null;
      new.bukti_bayar    := null;
      new.metode_bayar   := null;
    end if;
    return new;
  end if;

  if old.status = 'disetujui' then
    raise exception 'Tagihan maintenance #% sudah dibayar owner dan terkunci', old.id
      using errcode = 'insufficient_privilege';
  end if;

  if new.file_nota is null or btrim(new.file_nota) = '' then
    raise exception 'File nota tidak boleh dikosongkan'
      using errcode = 'check_violation';
  end if;

  new.diajukan_oleh := old.diajukan_oleh;

  if peran = 'owner' then
    if new.status = 'disetujui'
       and (new.bukti_bayar is null or btrim(new.bukti_bayar) = '' or new.metode_bayar is null) then
      raise exception 'Bukti bayar dan metode bayar wajib diisi saat menyetujui tagihan'
        using errcode = 'check_violation';
    end if;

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
    new.bukti_bayar    := old.bukti_bayar;
    new.metode_bayar   := old.metode_bayar;
  end if;

  return new;
end;
$$;

revoke all on function private.cek_approval_maintenance() from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dokumen', 'dokumen', false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy "staf lihat dokumen" on storage.objects
  for select to authenticated
  using (bucket_id = 'dokumen');

create policy "staf upload dokumen" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dokumen');
