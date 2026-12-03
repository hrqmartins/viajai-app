-- =============================================================================
-- Viajaí · Fase 1 — perfis, viagens, participantes, convites e histórico
--
-- Rode este arquivo uma vez no SQL Editor do Supabase (ou com `supabase db push`).
-- Todas as tabelas têm RLS ligado e permissões explícitas (GRANT), como os
-- projetos novos do Supabase exigem desde 30/05/2026.
--
-- Regra geral: só quem participa de uma viagem enxerga os dados dela.
-- Tudo o que muda participantes ou convites passa por funções (RPC) que
-- conferem quem está pedindo; o app nunca grava nessas tabelas diretamente.
-- =============================================================================


-- 1. Tipos --------------------------------------------------------------------

create type public.trip_role as enum ('organizador', 'participante');


-- 2. Tabelas ------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url   text check (avatar_url is null or avatar_url ~ '^https://'),
  pix_key      text check (pix_key is null or char_length(pix_key) between 1 and 77),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is
  'Nome, foto e chave Pix de cada pessoa. Visível só para ela e para quem viaja junto.';

create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  destination text not null check (char_length(btrim(destination)) between 1 and 120),
  code        text check (code is null or code ~ '^[A-Z]{3}$'),
  start_date  date,
  end_date    date,
  cover_style smallint not null default 0 check (cover_style between 0 and 5),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint trips_dates_order check (start_date is null or end_date is null or end_date >= start_date),
  constraint trips_dates_length check (start_date is null or end_date is null or end_date - start_date <= 366)
);
comment on column public.trips.code is 'Código de 3 letras do cartão de embarque (ex.: TRC). Vazio = gerado pelo destino.';
comment on column public.trips.cover_style is 'Cor do cartão: 0 ipê-amarelo, 1 ipê-rosa, 2 mar, 3 mata, 4 ipê-roxo, 5 argila.';

create table public.trip_members (
  trip_id   uuid not null references public.trips (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.trip_role not null default 'participante',
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_members_user_id_idx on public.trip_members (user_id);

create table public.invites (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  token      text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz
);
create index invites_trip_id_idx on public.invites (trip_id, created_at desc);
comment on column public.invites.token is '32 caracteres hexadecimais aleatórios (122 bits). Vai no link /convite/<token>.';

create table public.activity (
  id         bigint generated always as identity primary key,
  trip_id    uuid not null references public.trips (id) on delete cascade,
  actor_id   uuid references auth.users (id) on delete set null,
  kind       text not null,
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_trip_id_idx on public.activity (trip_id, created_at desc);
comment on table public.activity is
  'Histórico da viagem (quem entrou, saiu, mudou o quê). Só gravado por funções do banco.';


-- 3. updated_at automático ----------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trips_set_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();


-- 4. Funções usadas nas políticas ---------------------------------------------
-- SECURITY DEFINER evita recursão de RLS ao consultar trip_members.

create function public.is_trip_member(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members m
    where m.trip_id = p_trip_id
      and m.user_id = auth.uid()
  );
$$;

create function public.is_trip_organizer(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members m
    where m.trip_id = p_trip_id
      and m.user_id = auth.uid()
      and m.role = 'organizador'
  );
$$;

create function public.shares_trip_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = auth.uid()
      and theirs.user_id = p_user_id
  );
$$;


-- 5. Perfil criado no primeiro login ------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name   text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(btrim(v_meta ->> 'full_name'), ''),
    nullif(btrim(v_meta ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Viajante'
  );

  v_avatar := coalesce(v_meta ->> 'avatar_url', v_meta ->> 'picture');
  if v_avatar is null or v_avatar !~ '^https://' or char_length(v_avatar) > 1000 then
    v_avatar := null;
  end if;

  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, left(v_name, 60), v_avatar)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 6. Histórico de edição da viagem --------------------------------------------

create function public.log_trip_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.name, new.destination, new.code, new.start_date, new.end_date, new.cover_style)
     is distinct from
     (old.name, old.destination, old.code, old.start_date, old.end_date, old.cover_style) then
    insert into public.activity (trip_id, actor_id, kind, payload)
    values (new.id, auth.uid(), 'trip_updated', jsonb_build_object('name', new.name));
  end if;
  return null;
end;
$$;

create trigger trips_log_update
  after update on public.trips
  for each row execute function public.log_trip_update();


-- 7. Ações do app (RPC) -------------------------------------------------------
-- Erros usam mensagens-chave em inglês; o app traduz para o português.

-- Cria a viagem, coloca quem criou como organizador e já gera o link de convite.
create function public.create_trip(
  p_name        text,
  p_destination text,
  p_start_date  date     default null,
  p_end_date    date     default null,
  p_cover_style smallint default 0,
  p_code        text     default null
)
returns uuid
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

  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;

  insert into public.trips (name, destination, code, start_date, end_date, cover_style, created_by)
  values (
    btrim(p_name),
    btrim(p_destination),
    nullif(upper(btrim(coalesce(p_code, ''))), ''),
    p_start_date,
    p_end_date,
    coalesce(p_cover_style, 0),
    v_uid
  )
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id, role)
  values (v_trip_id, v_uid, 'organizador');

  insert into public.invites (trip_id, created_by)
  values (v_trip_id, v_uid);

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (v_trip_id, v_uid, 'trip_created', jsonb_build_object('name', btrim(p_name)));

  return v_trip_id;
end;
$$;

-- Gera um link novo e desativa os anteriores. Só organizador.
create function public.create_invite(p_trip_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_token text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.invites
     set revoked_at = now()
   where trip_id = p_trip_id
     and revoked_at is null;

  insert into public.invites (trip_id, created_by)
  values (p_trip_id, v_uid)
  returning token into v_token;

  insert into public.activity (trip_id, actor_id, kind)
  values (p_trip_id, v_uid, 'invite_created');

  return v_token;
end;
$$;

-- Desativa todos os links da viagem. Só organizador.
create function public.revoke_invites(p_trip_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.invites
     set revoked_at = now()
   where trip_id = p_trip_id
     and revoked_at is null;

  insert into public.activity (trip_id, actor_id, kind)
  values (p_trip_id, v_uid, 'invite_revoked');
end;
$$;

-- Prévia do convite. Funciona sem login (é o que aparece no WhatsApp).
-- Convite vencido ou desativado devolve só o status, sem dados da viagem.
create function public.invite_preview(p_token text)
returns table (
  status         text,
  trip_id        uuid,
  trip_name      text,
  destination    text,
  code           text,
  start_date     date,
  end_date       date,
  cover_style    smallint,
  member_count   integer,
  organizer_name text,
  is_member      boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with invite as (
    select i.trip_id as tid,
           case
             when i.revoked_at is not null then 'revogado'
             when i.expires_at <= now()    then 'expirado'
             else 'valido'
           end as st
    from public.invites i
    where p_token ~ '^[0-9a-f]{32}$'
      and i.token = p_token
  ),
  info as (
    select invite.st,
           t.id, t.name, t.destination, t.code, t.start_date, t.end_date, t.cover_style,
           exists (
             select 1 from public.trip_members m
             where m.trip_id = t.id and m.user_id = auth.uid()
           ) as mine
    from invite
    join public.trips t on t.id = invite.tid
  )
  select
    info.st,
    case when info.st = 'valido' or info.mine then info.id end,
    case when info.st = 'valido' or info.mine then info.name end,
    case when info.st = 'valido' or info.mine then info.destination end,
    case when info.st = 'valido' or info.mine then info.code end,
    case when info.st = 'valido' or info.mine then info.start_date end,
    case when info.st = 'valido' or info.mine then info.end_date end,
    case when info.st = 'valido' or info.mine then info.cover_style end,
    case when info.st = 'valido' or info.mine then (
      select count(*)::integer from public.trip_members m where m.trip_id = info.id
    ) end,
    case when info.st = 'valido' or info.mine then (
      select p.display_name
      from public.trip_members m
      join public.profiles p on p.id = m.user_id
      where m.trip_id = info.id and m.role = 'organizador'
      order by m.joined_at
      limit 1
    ) end,
    info.mine
  from info;
$$;

-- Entra na viagem pelo link. Quem já participa volta direto para a viagem.
create function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_invite   public.invites%rowtype;
  v_inserted integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_invite from public.invites where token = p_token;
  if not found then
    raise exception 'invite_not_found';
  end if;

  if exists (
    select 1 from public.trip_members
    where trip_id = v_invite.trip_id and user_id = v_uid
  ) then
    return v_invite.trip_id;
  end if;

  if v_invite.revoked_at is not null or v_invite.expires_at <= now() then
    raise exception 'invite_inactive';
  end if;

  -- Trava a viagem para contar participantes sem corrida.
  perform 1 from public.trips where id = v_invite.trip_id for update;

  if (select count(*) from public.trip_members where trip_id = v_invite.trip_id) >= 50 then
    raise exception 'trip_full';
  end if;

  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;

  insert into public.trip_members (trip_id, user_id, role)
  values (v_invite.trip_id, v_uid, 'participante')
  on conflict (trip_id, user_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted > 0 then
    insert into public.activity (trip_id, actor_id, kind)
    values (v_invite.trip_id, v_uid, 'member_joined');
  end if;

  return v_invite.trip_id;
end;
$$;

-- Sai da viagem. Quem é a última pessoa apaga a viagem ao sair.
-- O único organizador precisa passar a organização para alguém antes.
create function public.leave_trip(p_trip_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_role       public.trip_role;
  v_members    integer;
  v_organizers integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  perform 1 from public.trips where id = p_trip_id for update;

  select role into v_role
  from public.trip_members
  where trip_id = p_trip_id and user_id = v_uid;
  if not found then
    raise exception 'not_member';
  end if;

  select count(*), count(*) filter (where role = 'organizador')
    into v_members, v_organizers
  from public.trip_members
  where trip_id = p_trip_id;

  if v_members = 1 then
    delete from public.trips where id = p_trip_id;
    return;
  end if;

  if v_role = 'organizador' and v_organizers = 1 then
    raise exception 'last_organizer';
  end if;

  delete from public.trip_members where trip_id = p_trip_id and user_id = v_uid;

  insert into public.activity (trip_id, actor_id, kind)
  values (p_trip_id, v_uid, 'member_left');
end;
$$;

-- Remove outra pessoa da viagem. Só organizador.
create function public.remove_member(p_trip_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = v_uid then
    raise exception 'use_leave';
  end if;

  perform 1 from public.trips where id = p_trip_id for update;

  delete from public.trip_members where trip_id = p_trip_id and user_id = p_user_id;
  if not found then
    raise exception 'not_member';
  end if;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (p_trip_id, v_uid, 'member_removed', jsonb_build_object('user_id', p_user_id));
end;
$$;

-- Torna alguém organizador ou participante. Só organizador.
-- A viagem nunca fica sem organizador.
create function public.set_member_role(p_trip_id uuid, p_user_id uuid, p_role public.trip_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform 1 from public.trips where id = p_trip_id for update;

  if p_role = 'participante' and not exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and role = 'organizador' and user_id <> p_user_id
  ) then
    raise exception 'last_organizer';
  end if;

  update public.trip_members
     set role = p_role
   where trip_id = p_trip_id and user_id = p_user_id;
  if not found then
    raise exception 'not_member';
  end if;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (p_trip_id, v_uid, 'role_changed',
          jsonb_build_object('user_id', p_user_id, 'role', p_role));
end;
$$;

-- Usada pela tarefa diária da Vercel para o projeto gratuito não pausar.
create function public.keepalive()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.trips limit 1;
  return 1;
end;
$$;


-- 8. Row Level Security -------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.trips        enable row level security;
alter table public.trip_members enable row level security;
alter table public.invites      enable row level security;
alter table public.activity     enable row level security;

create policy "Perfis: ver o próprio e o de quem viaja junto"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_trip_with(id));

create policy "Perfis: editar só o próprio"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Viagens: participantes veem"
  on public.trips for select to authenticated
  using (public.is_trip_member(id));

create policy "Viagens: organizador edita"
  on public.trips for update to authenticated
  using (public.is_trip_organizer(id))
  with check (public.is_trip_organizer(id));

create policy "Viagens: organizador apaga"
  on public.trips for delete to authenticated
  using (public.is_trip_organizer(id));

create policy "Participantes: quem está na viagem vê"
  on public.trip_members for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Convites: quem está na viagem vê"
  on public.invites for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Histórico: quem está na viagem vê"
  on public.activity for select to authenticated
  using (public.is_trip_member(trip_id));


-- 9. Permissões explícitas (Data API) -----------------------------------------
-- Começa do zero para não herdar permissões automáticas de projetos antigos.

revoke all on table
  public.profiles, public.trips, public.trip_members, public.invites, public.activity
  from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name, pix_key) on table public.profiles to authenticated;

grant select, delete on table public.trips to authenticated;
grant update (name, destination, code, start_date, end_date, cover_style)
  on table public.trips to authenticated;

grant select on table public.trip_members to authenticated;
grant select on table public.invites      to authenticated;
grant select on table public.activity     to authenticated;

grant all on table
  public.profiles, public.trips, public.trip_members, public.invites, public.activity
  to service_role;
grant usage, select on sequence public.activity_id_seq to service_role;

-- Funções: ninguém executa por padrão; liberamos uma a uma.
revoke execute on function
  public.set_updated_at(),
  public.handle_new_user(),
  public.log_trip_update(),
  public.is_trip_member(uuid),
  public.is_trip_organizer(uuid),
  public.shares_trip_with(uuid),
  public.create_trip(text, text, date, date, smallint, text),
  public.create_invite(uuid),
  public.revoke_invites(uuid),
  public.invite_preview(text),
  public.accept_invite(text),
  public.leave_trip(uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, public.trip_role),
  public.keepalive()
  from public, anon, authenticated;

grant execute on function
  public.is_trip_member(uuid),
  public.is_trip_organizer(uuid),
  public.shares_trip_with(uuid),
  public.create_trip(text, text, date, date, smallint, text),
  public.create_invite(uuid),
  public.revoke_invites(uuid),
  public.accept_invite(text),
  public.leave_trip(uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, public.trip_role)
  to authenticated;

grant execute on function
  public.invite_preview(text),
  public.keepalive()
  to anon, authenticated;

grant execute on all functions in schema public to service_role;
