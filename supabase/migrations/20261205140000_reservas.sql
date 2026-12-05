-- =============================================================================
-- Viajaí · Reservas e listas
-- Reservas (voo, hospedagem, carro, ingresso…) com código, datas e link;
-- a lista da viagem, com quem leva cada coisa; e a lista pessoal, que só a
-- própria pessoa vê. Tudo só muda por funções do banco.
-- Rode depois de 20261205130000_roteiro.sql.
-- =============================================================================

-- 1. Tabelas -------------------------------------------------------------------

create table public.bookings (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  kind       text not null default 'outro'
             check (kind in ('voo', 'hospedagem', 'carro', 'transporte', 'ingresso', 'outro')),
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  code       text check (code is null or char_length(code) between 1 and 60),
  starts_on  date,
  starts_at  time,
  ends_on    date,
  ends_at    time,
  location   text check (location is null or char_length(location) <= 200),
  url        text check (url is null or (url ~ '^https?://[^\s]+$' and char_length(url) <= 2000)),
  notes      text check (notes is null or char_length(notes) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_time_needs_date check (
    (starts_at is null or starts_on is not null) and (ends_at is null or ends_on is not null)
  ),
  constraint bookings_end_after_start check (
    ends_on is null or starts_on is null
    or ends_on > starts_on
    or (ends_on = starts_on and (ends_at is null or starts_at is null or ends_at >= starts_at))
  )
);
create index bookings_trip_idx on public.bookings (trip_id, starts_on);
comment on table public.bookings is 'Reservas da viagem. Quem está na viagem vê; muda quem lançou ou quem organiza.';

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.checklist_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  -- Nulo: item da lista da viagem. Preenchido: lista pessoal dessa pessoa.
  owner_id    uuid references public.profiles (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 140),
  assignee_id uuid references public.profiles (id) on delete set null,
  done        boolean not null default false,
  done_at     timestamptz,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint checklist_personal_has_no_assignee check (owner_id is null or assignee_id is null)
);
create index checklist_items_trip_idx on public.checklist_items (trip_id, owner_id, created_at);
comment on table public.checklist_items is 'Lista da viagem (owner_id nulo) e listas pessoais (só a dona vê).';


-- 2. Quem vê ---------------------------------------------------------------------

alter table public.bookings enable row level security;
alter table public.checklist_items enable row level security;

create policy "Reservas: quem está na viagem vê"
  on public.bookings for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Listas: a da viagem para todos, a pessoal só para a dona"
  on public.checklist_items for select to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = (select auth.uid())));


-- 3. Reservas ---------------------------------------------------------------------

-- Cria (p_booking_id nulo) ou altera uma reserva. Altera quem lançou ou quem organiza.
create function public.save_booking(
  p_trip_id    uuid,
  p_booking_id uuid,
  p_kind       text,
  p_title      text,
  p_code       text,
  p_starts_on  date,
  p_starts_at  time,
  p_ends_on    date,
  p_ends_at    time,
  p_location   text,
  p_url        text,
  p_notes      text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_member(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_booking_id is null then
    if (select count(*) from public.bookings where trip_id = p_trip_id) >= 200 then
      raise exception 'too_many_bookings';
    end if;
    insert into public.bookings
      (trip_id, kind, title, code, starts_on, starts_at, ends_on, ends_at, location, url, notes, created_by)
    values
      (p_trip_id, coalesce(p_kind, 'outro'), btrim(p_title), nullif(btrim(coalesce(p_code, '')), ''),
       p_starts_on, p_starts_at, p_ends_on, p_ends_at,
       nullif(btrim(coalesce(p_location, '')), ''), nullif(btrim(coalesce(p_url, '')), ''),
       nullif(btrim(coalesce(p_notes, '')), ''), v_uid)
    returning id into v_id;

    insert into public.activity (trip_id, actor_id, kind, payload)
    values (p_trip_id, v_uid, 'booking_added', jsonb_build_object('booking_id', v_id, 'title', btrim(p_title)));
    return v_id;
  end if;

  select * into v_booking from public.bookings where id = p_booking_id and trip_id = p_trip_id for update;
  if not found then
    raise exception 'booking_not_found';
  end if;
  if v_booking.created_by is distinct from v_uid and not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.bookings
     set kind      = coalesce(p_kind, 'outro'),
         title     = btrim(p_title),
         code      = nullif(btrim(coalesce(p_code, '')), ''),
         starts_on = p_starts_on,
         starts_at = p_starts_at,
         ends_on   = p_ends_on,
         ends_at   = p_ends_at,
         location  = nullif(btrim(coalesce(p_location, '')), ''),
         url       = nullif(btrim(coalesce(p_url, '')), ''),
         notes     = nullif(btrim(coalesce(p_notes, '')), '')
   where id = p_booking_id;
  return p_booking_id;
end;
$$;

create function public.delete_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_booking public.bookings%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or not public.is_trip_member(v_booking.trip_id) then
    raise exception 'booking_not_found';
  end if;
  if v_booking.created_by is distinct from v_uid and not public.is_trip_organizer(v_booking.trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  delete from public.bookings where id = p_booking_id;
  insert into public.activity (trip_id, actor_id, kind, payload)
  values (v_booking.trip_id, v_uid, 'booking_deleted', jsonb_build_object('title', v_booking.title));
end;
$$;


-- 4. Listas -----------------------------------------------------------------------

-- Item novo. Na lista da viagem pode já sair com alguém responsável;
-- na lista pessoal ninguém mais vê nem é responsável.
create function public.add_checklist_item(p_trip_id uuid, p_body text, p_personal boolean, p_assignee uuid)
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
  if coalesce(p_personal, false) and p_assignee is not null then
    raise exception 'invalid_assignee';
  end if;
  if p_assignee is not null
     and not exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_assignee) then
    raise exception 'invalid_assignee';
  end if;
  if (select count(*) from public.checklist_items
       where trip_id = p_trip_id
         and owner_id is not distinct from (case when coalesce(p_personal, false) then v_uid end)) >= 300 then
    raise exception 'too_many_items';
  end if;

  insert into public.checklist_items (trip_id, owner_id, body, assignee_id, created_by)
  values (p_trip_id, case when coalesce(p_personal, false) then v_uid end, btrim(p_body), p_assignee, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

-- Item que a pessoa consegue ver (lista da viagem ou a própria lista).
create function public.visible_checklist_item(p_item_id uuid)
returns public.checklist_items
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item public.checklist_items%rowtype;
begin
  select * into v_item from public.checklist_items where id = p_item_id;
  if not found
     or not public.is_trip_member(v_item.trip_id)
     or (v_item.owner_id is not null and v_item.owner_id <> auth.uid()) then
    raise exception 'item_not_found';
  end if;
  return v_item;
end;
$$;

-- Marca ou desmarca. Na lista da viagem qualquer pessoa marca.
create function public.set_checklist_done(p_item_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.checklist_items%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  v_item := public.visible_checklist_item(p_item_id);
  update public.checklist_items
     set done = coalesce(p_done, false),
         done_at = case when coalesce(p_done, false) then coalesce(v_item.done_at, now()) end
   where id = p_item_id;
end;
$$;

-- "Eu levo" (assumir) ou soltar o item da lista da viagem.
-- Soltar pode quem está com o item ou quem organiza.
create function public.claim_checklist_item(p_item_id uuid, p_claim boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_item public.checklist_items%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  v_item := public.visible_checklist_item(p_item_id);
  if v_item.owner_id is not null then
    raise exception 'invalid_assignee';
  end if;
  if coalesce(p_claim, false) then
    update public.checklist_items set assignee_id = v_uid where id = p_item_id;
  else
    if v_item.assignee_id is distinct from v_uid and not public.is_trip_organizer(v_item.trip_id) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    update public.checklist_items set assignee_id = null where id = p_item_id;
  end if;
end;
$$;

-- Apaga: na lista da viagem, quem criou ou quem organiza; na pessoal, a dona.
create function public.delete_checklist_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_item public.checklist_items%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  v_item := public.visible_checklist_item(p_item_id);
  if v_item.owner_id is null
     and v_item.created_by is distinct from v_uid
     and not public.is_trip_organizer(v_item.trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.checklist_items where id = p_item_id;
end;
$$;


-- 5. Permissões explícitas (Data API) --------------------------------------------

revoke all on table public.bookings, public.checklist_items from anon, authenticated;
grant select on table public.bookings, public.checklist_items to authenticated;
grant all on table public.bookings, public.checklist_items to service_role;

revoke execute on function
  public.save_booking(uuid, uuid, text, text, text, date, time, date, time, text, text, text),
  public.delete_booking(uuid),
  public.add_checklist_item(uuid, text, boolean, uuid),
  public.visible_checklist_item(uuid),
  public.set_checklist_done(uuid, boolean),
  public.claim_checklist_item(uuid, boolean),
  public.delete_checklist_item(uuid)
  from public, anon, authenticated;

grant execute on function
  public.save_booking(uuid, uuid, text, text, text, date, time, date, time, text, text, text),
  public.delete_booking(uuid),
  public.add_checklist_item(uuid, text, boolean, uuid),
  public.set_checklist_done(uuid, boolean),
  public.claim_checklist_item(uuid, boolean),
  public.delete_checklist_item(uuid)
  to authenticated;

grant execute on all functions in schema public to service_role;
