-- =============================================================================
-- Viajaí · Lugares — as ideias do grupo, com foto, e os votos Bora, Talvez ou Não
--
-- Rode uma vez no SQL Editor do Supabase, depois de 20261204120000_gastos.sql.
--
-- O app lê o link (Instagram, TikTok, Google Maps ou site) no servidor e guarda a
-- foto no Storage, no bucket público "lugares", numa pasta com o id da viagem.
-- Como nas outras partes, o app só lê as tabelas; gravar passa por funções.
-- =============================================================================


-- 1. Tabelas ------------------------------------------------------------------

create table public.places (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  category    text not null default 'passeio'
              check (category in ('passeio', 'comida', 'praia', 'noite', 'compras', 'outro')),
  note        text check (note is null or char_length(note) <= 280),
  url         text check (url is null or (url ~ '^https?://[^\s]+$' and char_length(url) <= 2000)),
  source      text not null default 'manual'
              check (source in ('instagram', 'tiktok', 'maps', 'youtube', 'site', 'manual')),
  site_name   text check (site_name is null or char_length(site_name) <= 80),
  photo_path  text check (
                photo_path is null
                or photo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif|avif)$'
              ),
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint places_location_pair check ((lat is null) = (lng is null))
);
create index places_trip_id_idx on public.places (trip_id, created_at desc);
comment on table public.places is
  'Lugares que o grupo quer conhecer. A foto fica no Storage em lugares/<trip_id>/<arquivo>.';

-- Um voto por pessoa e lugar. Só contam os votos de quem ainda está na viagem.
create table public.place_votes (
  place_id   uuid not null references public.places (id) on delete cascade,
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  vote       text not null check (vote in ('bora', 'talvez', 'nao')),
  updated_at timestamptz not null default now(),
  primary key (place_id, user_id)
);
create index place_votes_trip_id_idx on public.place_votes (trip_id);
create index place_votes_user_id_idx on public.place_votes (user_id);

create trigger places_set_updated_at
  before update on public.places
  for each row execute function public.set_updated_at();


-- 2. Ações do app (RPC) -------------------------------------------------------

-- Adiciona um lugar. A foto, se houver, já foi enviada para a pasta desta viagem.
create function public.add_place(
  p_trip_id    uuid,
  p_name       text,
  p_category   text,
  p_note       text,
  p_url        text,
  p_source     text,
  p_site_name  text,
  p_photo_path text,
  p_lat        double precision,
  p_lng        double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_member(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_photo_path is not null and split_part(p_photo_path, '/', 1) <> p_trip_id::text then
    raise exception 'invalid_photo';
  end if;
  if (select count(*) from public.places where trip_id = p_trip_id) >= 300 then
    raise exception 'too_many_places';
  end if;

  insert into public.places
    (trip_id, name, category, note, url, source, site_name, photo_path, lat, lng, created_by)
  values
    (p_trip_id, btrim(p_name), coalesce(p_category, 'passeio'), nullif(btrim(coalesce(p_note, '')), ''),
     nullif(btrim(coalesce(p_url, '')), ''), coalesce(p_source, 'manual'),
     nullif(btrim(coalesce(p_site_name, '')), ''), p_photo_path, p_lat, p_lng, v_uid)
  returning id into v_id;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (p_trip_id, v_uid, 'place_added', jsonb_build_object('place_id', v_id, 'name', btrim(p_name)));

  return v_id;
end;
$$;

-- Muda nome, categoria e o "por que ir". Pode quem sugeriu ou quem organiza.
create function public.update_place(p_place_id uuid, p_name text, p_category text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_place public.places%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_place from public.places where id = p_place_id for update;
  if not found or not public.is_trip_member(v_place.trip_id) then
    raise exception 'place_not_found';
  end if;
  if v_place.created_by is distinct from v_uid and not public.is_trip_organizer(v_place.trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.places
     set name     = btrim(p_name),
         category = coalesce(p_category, 'passeio'),
         note     = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_place_id;
end;
$$;

-- Apaga o lugar e devolve o caminho da foto, para o app tirar do Storage.
create function public.delete_place(p_place_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_place public.places%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_place from public.places where id = p_place_id for update;
  if not found or not public.is_trip_member(v_place.trip_id) then
    raise exception 'place_not_found';
  end if;
  if v_place.created_by is distinct from v_uid and not public.is_trip_organizer(v_place.trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  delete from public.places where id = p_place_id;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (v_place.trip_id, v_uid, 'place_deleted', jsonb_build_object('name', v_place.name));

  return v_place.photo_path;
end;
$$;

-- Vota (bora, talvez, nao) ou tira o voto (nulo ou vazio).
create function public.vote_place(p_place_id uuid, p_vote text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_trip_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select trip_id into v_trip_id from public.places where id = p_place_id;
  if not found or not public.is_trip_member(v_trip_id) then
    raise exception 'place_not_found';
  end if;

  if p_vote is null or p_vote = '' then
    delete from public.place_votes where place_id = p_place_id and user_id = v_uid;
    return;
  end if;
  if p_vote not in ('bora', 'talvez', 'nao') then
    raise exception 'invalid_vote';
  end if;

  insert into public.place_votes (place_id, trip_id, user_id, vote)
  values (p_place_id, v_trip_id, v_uid, p_vote)
  on conflict (place_id, user_id) do update set vote = excluded.vote, updated_at = now();
end;
$$;

-- Usada pelas regras do Storage: o arquivo precisa estar na pasta de uma viagem
-- de quem está enviando ("<trip_id>/<arquivo>").
create function public.can_write_place_photo(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := split_part(coalesce(p_name, ''), '/', 1);
begin
  if v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_trip_member(v_folder::uuid);
end;
$$;


-- 3. Row Level Security -------------------------------------------------------

alter table public.places      enable row level security;
alter table public.place_votes enable row level security;

create policy "Lugares: quem está na viagem vê"
  on public.places for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Votos: quem está na viagem vê"
  on public.place_votes for select to authenticated
  using (public.is_trip_member(trip_id));


-- 4. Permissões explícitas (Data API) -----------------------------------------

revoke all on table public.places, public.place_votes from anon, authenticated;
grant select on table public.places, public.place_votes to authenticated;
grant all on table public.places, public.place_votes to service_role;

revoke execute on function
  public.add_place(uuid, text, text, text, text, text, text, text, double precision, double precision),
  public.update_place(uuid, text, text, text),
  public.delete_place(uuid),
  public.vote_place(uuid, text),
  public.can_write_place_photo(text)
  from public, anon, authenticated;

grant execute on function
  public.add_place(uuid, text, text, text, text, text, text, text, double precision, double precision),
  public.update_place(uuid, text, text, text),
  public.delete_place(uuid),
  public.vote_place(uuid, text),
  public.can_write_place_photo(text)
  to authenticated;

grant execute on all functions in schema public to service_role;


-- 5. Fotos no Storage (só existe no Supabase) -----------------------------------
-- Bucket público: a foto abre pelo endereço, que tem dois ids aleatórios.
-- Enviar e apagar só quem está na viagem da pasta.

do $storage$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('lugares', 'lugares', true, 5242880,
            array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
    on conflict (id) do nothing;

    execute $p$
      create policy "Lugares: quem está na viagem envia fotos"
        on storage.objects for insert to authenticated
        with check (bucket_id = 'lugares' and public.can_write_place_photo(name))
    $p$;
    execute $p$
      create policy "Lugares: quem está na viagem vê as fotos"
        on storage.objects for select to authenticated
        using (bucket_id = 'lugares' and public.can_write_place_photo(name))
    $p$;
    execute $p$
      create policy "Lugares: quem está na viagem apaga fotos"
        on storage.objects for delete to authenticated
        using (bucket_id = 'lugares' and public.can_write_place_photo(name))
    $p$;
  end if;
end
$storage$;
