-- =============================================================================
-- Viajaí · Gastos e Pix — quem pagou, como dividir e os acertos entre as pessoas
--
-- Rode uma vez no SQL Editor do Supabase, depois de 20261202000000_fase1_base.sql.
--
-- Valores sempre em centavos de real (bigint), nunca em número quebrado.
-- Saldo de cada pessoa na viagem:
--     o que pagou − a parte dela nos gastos + o que já devolveu − o que já recebeu
-- Positivo: tem a receber. Negativo: tem a pagar. A soma de todos é sempre zero.
--
-- Como na Fase 1, o app só lê estas tabelas. Lançar, editar e apagar passa por
-- funções que conferem quem está pedindo e mantêm a soma das partes igual ao total.
-- =============================================================================


-- 1. Tabelas ------------------------------------------------------------------

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  description  text not null check (char_length(btrim(description)) between 1 and 80),
  amount_cents bigint not null check (amount_cents between 1 and 100000000),
  paid_by      uuid not null references public.profiles (id) on delete restrict,
  spent_on     date not null check (spent_on between date '2000-01-01' and date '2100-12-31'),
  category     text not null default 'outro'
               check (category in ('hospedagem', 'comida', 'transporte', 'passeio', 'mercado', 'outro')),
  split_mode   text not null default 'igual' check (split_mode in ('igual', 'valores')),
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index expenses_trip_id_idx on public.expenses (trip_id, spent_on desc, created_at desc);
create index expenses_paid_by_idx on public.expenses (paid_by);
comment on table public.expenses is
  'Gastos da viagem. Até R$ 1.000.000,00 cada. Quem pagou continua no gasto mesmo se sair da viagem.';
comment on column public.expenses.split_mode is
  'igual: total dividido igualmente (o centavo que sobra fica com quem pagou). valores: cada parte digitada.';

-- A parte de cada pessoa em cada gasto. A soma das partes é sempre o total do gasto.
create table public.expense_shares (
  expense_id  uuid not null references public.expenses (id) on delete cascade,
  trip_id     uuid not null references public.trips (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete restrict,
  share_cents bigint not null check (share_cents between 0 and 100000000),
  primary key (expense_id, user_id)
);
create index expense_shares_trip_user_idx on public.expense_shares (trip_id, user_id);
create index expense_shares_user_id_idx on public.expense_shares (user_id);

-- Dinheiro que uma pessoa já devolveu para outra (normalmente por Pix).
create table public.settlements (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  from_user    uuid not null references public.profiles (id) on delete restrict,
  to_user      uuid not null references public.profiles (id) on delete restrict,
  amount_cents bigint not null check (amount_cents between 1 and 100000000),
  paid_on      date not null check (paid_on between date '2000-01-01' and date '2100-12-31'),
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint settlements_different_people check (from_user <> to_user)
);
create index settlements_trip_id_idx on public.settlements (trip_id, created_at desc);
create index settlements_from_user_idx on public.settlements (from_user);
create index settlements_to_user_idx on public.settlements (to_user);
comment on table public.settlements is
  'Acertos: from_user pagou amount_cents para to_user fora do app (Pix, dinheiro).';

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();


-- 2. Saldo de uma pessoa (uso interno) ----------------------------------------

create function public.member_balance(p_trip_id uuid, p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select (
      coalesce((select sum(e.amount_cents) from public.expenses e
                where e.trip_id = p_trip_id and e.paid_by = p_user_id), 0)
    - coalesce((select sum(s.share_cents) from public.expense_shares s
                where s.trip_id = p_trip_id and s.user_id = p_user_id), 0)
    + coalesce((select sum(t.amount_cents) from public.settlements t
                where t.trip_id = p_trip_id and t.from_user = p_user_id), 0)
    - coalesce((select sum(t.amount_cents) from public.settlements t
                where t.trip_id = p_trip_id and t.to_user = p_user_id), 0)
  )::bigint;
$$;

-- Verdadeiro se todo mundo envolvido no gasto ainda está na viagem.
-- Quem sai precisa estar com o saldo zerado; os gastos com essa pessoa ficam
-- travados para o saldo dela nunca mais mudar.
create function public.expense_is_open(p_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from (
      select e.trip_id, e.paid_by as user_id from public.expenses e where e.id = p_expense_id
      union
      select s.trip_id, s.user_id from public.expense_shares s where s.expense_id = p_expense_id
    ) p
    where not exists (
      select 1 from public.trip_members m
      where m.trip_id = p.trip_id and m.user_id = p.user_id
    )
  );
$$;


-- 3. Ações do app (RPC) -------------------------------------------------------
-- Erros usam mensagens-chave em inglês; o app traduz para o português.

-- Lança um gasto novo (p_expense_id nulo) ou altera um existente.
-- Sem p_share_cents, divide igualmente entre p_user_ids. Com p_share_cents,
-- cada pessoa tem a parte da mesma posição, e a soma precisa dar o total.
create function public.save_expense(
  p_trip_id      uuid,
  p_expense_id   uuid,
  p_description  text,
  p_amount_cents bigint,
  p_paid_by      uuid,
  p_spent_on     date,
  p_category     text,
  p_user_ids     uuid[],
  p_share_cents  bigint[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_expense public.expenses%rowtype;
  v_id      uuid;
  v_count   integer := coalesce(cardinality(p_user_ids), 0);
  v_mode    text := case when p_share_cents is null then 'igual' else 'valores' end;
  v_base    bigint;
  v_rest    bigint;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_trip_member(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Trava a viagem: lançar gasto e sair da viagem não acontecem ao mesmo tempo.
  perform 1 from public.trips where id = p_trip_id for update;

  if p_expense_id is not null then
    select * into v_expense
    from public.expenses
    where id = p_expense_id and trip_id = p_trip_id
    for update;
    if not found then
      raise exception 'expense_not_found';
    end if;
    -- Edita quem lançou, quem pagou ou quem organiza.
    if v_expense.created_by is distinct from v_uid
       and v_expense.paid_by <> v_uid
       and not public.is_trip_organizer(p_trip_id) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    if not public.expense_is_open(p_expense_id) then
      raise exception 'expense_locked';
    end if;
  end if;

  if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 100000000 then
    raise exception 'invalid_amount';
  end if;

  if v_count = 0 then
    raise exception 'empty_split';
  end if;
  if v_count > 50
     or array_position(p_user_ids, null) is not null
     or (select count(distinct u) from unnest(p_user_ids) as u) <> v_count then
    raise exception 'invalid_participant';
  end if;

  -- Quem pagou e quem divide precisam estar na viagem agora.
  if p_paid_by is null or not exists (
    select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_paid_by
  ) then
    raise exception 'invalid_participant';
  end if;
  if exists (
    select 1 from unnest(p_user_ids) as u
    where not exists (
      select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = u
    )
  ) then
    raise exception 'invalid_participant';
  end if;

  if v_mode = 'valores' then
    if cardinality(p_share_cents) <> v_count
       or array_position(p_share_cents, null) is not null
       or exists (select 1 from unnest(p_share_cents) as c where c < 0)
       or (select sum(c) from unnest(p_share_cents) as c) <> p_amount_cents then
      raise exception 'shares_mismatch';
    end if;
  end if;

  if p_expense_id is null then
    insert into public.expenses
      (trip_id, description, amount_cents, paid_by, spent_on, category, split_mode, created_by)
    values
      (p_trip_id, btrim(p_description), p_amount_cents, p_paid_by, p_spent_on,
       coalesce(p_category, 'outro'), v_mode, v_uid)
    returning id into v_id;
  else
    update public.expenses
       set description  = btrim(p_description),
           amount_cents = p_amount_cents,
           paid_by      = p_paid_by,
           spent_on     = p_spent_on,
           category     = coalesce(p_category, 'outro'),
           split_mode   = v_mode
     where id = p_expense_id;
    v_id := p_expense_id;
    delete from public.expense_shares where expense_id = v_id;
  end if;

  if v_mode = 'igual' then
    -- Partes iguais; os centavos que sobram vão um a um, começando por quem pagou.
    v_base := p_amount_cents / v_count;
    v_rest := p_amount_cents - v_base * v_count;
    insert into public.expense_shares (expense_id, trip_id, user_id, share_cents)
    select v_id, p_trip_id, ordered.user_id,
           v_base + case when ordered.position <= v_rest then 1 else 0 end
    from (
      select x.user_id,
             row_number() over (order by (x.user_id = p_paid_by) desc, x.user_id) as position
      from unnest(p_user_ids) as x (user_id)
    ) as ordered;
  else
    insert into public.expense_shares (expense_id, trip_id, user_id, share_cents)
    select v_id, p_trip_id, x.user_id, x.share_cents
    from unnest(p_user_ids, p_share_cents) as x (user_id, share_cents);
  end if;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (
    p_trip_id,
    v_uid,
    case when p_expense_id is null then 'expense_added' else 'expense_updated' end,
    jsonb_build_object('expense_id', v_id, 'description', btrim(p_description), 'amount_cents', p_amount_cents)
  );

  return v_id;
end;
$$;

-- Apaga um gasto. Mesmas regras de quem pode editar.
create function public.delete_expense(p_expense_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_trip_id uuid;
  v_expense public.expenses%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select trip_id into v_trip_id from public.expenses where id = p_expense_id;
  if not found or not public.is_trip_member(v_trip_id) then
    raise exception 'expense_not_found';
  end if;

  perform 1 from public.trips where id = v_trip_id for update;
  select * into v_expense from public.expenses where id = p_expense_id for update;
  if not found then
    raise exception 'expense_not_found';
  end if;

  if v_expense.created_by is distinct from v_uid
     and v_expense.paid_by <> v_uid
     and not public.is_trip_organizer(v_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.expense_is_open(p_expense_id) then
    raise exception 'expense_locked';
  end if;

  delete from public.expenses where id = p_expense_id;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (v_trip_id, v_uid, 'expense_deleted',
          jsonb_build_object('description', v_expense.description, 'amount_cents', v_expense.amount_cents));
end;
$$;

-- Registra que p_from devolveu p_amount_cents para p_to.
-- Registra quem pagou, quem recebeu ou quem organiza.
create function public.add_settlement(
  p_trip_id      uuid,
  p_from         uuid,
  p_to           uuid,
  p_amount_cents bigint,
  p_paid_on      date default null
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
  if p_from is null or p_to is null or p_from = p_to then
    raise exception 'invalid_settlement';
  end if;
  if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 100000000 then
    raise exception 'invalid_amount';
  end if;

  perform 1 from public.trips where id = p_trip_id for update;

  if (select count(*) from public.trip_members
      where trip_id = p_trip_id and user_id in (p_from, p_to)) <> 2 then
    raise exception 'invalid_participant';
  end if;
  if v_uid <> p_from and v_uid <> p_to and not public.is_trip_organizer(p_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.settlements (trip_id, from_user, to_user, amount_cents, paid_on, created_by)
  values (p_trip_id, p_from, p_to, p_amount_cents,
          coalesce(p_paid_on, (now() at time zone 'America/Sao_Paulo')::date), v_uid)
  returning id into v_id;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (p_trip_id, v_uid, 'settlement_added',
          jsonb_build_object('from', p_from, 'to', p_to, 'amount_cents', p_amount_cents));

  return v_id;
end;
$$;

-- Desfaz um acerto. Pode quem registrou, quem pagou, quem recebeu ou quem organiza.
create function public.delete_settlement(p_settlement_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_trip_id    uuid;
  v_settlement public.settlements%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select trip_id into v_trip_id from public.settlements where id = p_settlement_id;
  if not found or not public.is_trip_member(v_trip_id) then
    raise exception 'settlement_not_found';
  end if;

  perform 1 from public.trips where id = v_trip_id for update;
  select * into v_settlement from public.settlements where id = p_settlement_id for update;
  if not found then
    raise exception 'settlement_not_found';
  end if;

  if v_settlement.created_by is distinct from v_uid
     and v_uid <> v_settlement.from_user
     and v_uid <> v_settlement.to_user
     and not public.is_trip_organizer(v_trip_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.trip_members
      where trip_id = v_trip_id and user_id in (v_settlement.from_user, v_settlement.to_user)) <> 2 then
    raise exception 'settlement_locked';
  end if;

  delete from public.settlements where id = p_settlement_id;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (v_trip_id, v_uid, 'settlement_deleted',
          jsonb_build_object('from', v_settlement.from_user, 'to', v_settlement.to_user,
                             'amount_cents', v_settlement.amount_cents));
end;
$$;


-- 4. Sair e remover só com as contas acertadas --------------------------------
-- Mesmas regras da Fase 1, mais uma: quem tem saldo diferente de zero não sai
-- nem é removido. Assim ninguém some devendo ou com dinheiro para receber.

create or replace function public.leave_trip(p_trip_id uuid)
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

  if public.member_balance(p_trip_id, v_uid) <> 0 then
    raise exception 'pending_balance_self';
  end if;

  delete from public.trip_members where trip_id = p_trip_id and user_id = v_uid;

  insert into public.activity (trip_id, actor_id, kind)
  values (p_trip_id, v_uid, 'member_left');
end;
$$;

create or replace function public.remove_member(p_trip_id uuid, p_user_id uuid)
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

  if public.member_balance(p_trip_id, p_user_id) <> 0 then
    raise exception 'pending_balance';
  end if;

  delete from public.trip_members where trip_id = p_trip_id and user_id = p_user_id;
  if not found then
    raise exception 'not_member';
  end if;

  insert into public.activity (trip_id, actor_id, kind, payload)
  values (p_trip_id, v_uid, 'member_removed', jsonb_build_object('user_id', p_user_id));
end;
$$;


-- 5. Row Level Security -------------------------------------------------------

alter table public.expenses       enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements    enable row level security;

create policy "Gastos: quem está na viagem vê"
  on public.expenses for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Partes: quem está na viagem vê"
  on public.expense_shares for select to authenticated
  using (public.is_trip_member(trip_id));

create policy "Acertos: quem está na viagem vê"
  on public.settlements for select to authenticated
  using (public.is_trip_member(trip_id));


-- 6. Permissões explícitas (Data API) -----------------------------------------

revoke all on table public.expenses, public.expense_shares, public.settlements
  from anon, authenticated;

grant select on table public.expenses, public.expense_shares, public.settlements to authenticated;
grant all on table public.expenses, public.expense_shares, public.settlements to service_role;

revoke execute on function
  public.member_balance(uuid, uuid),
  public.expense_is_open(uuid),
  public.save_expense(uuid, uuid, text, bigint, uuid, date, text, uuid[], bigint[]),
  public.delete_expense(uuid),
  public.add_settlement(uuid, uuid, uuid, bigint, date),
  public.delete_settlement(uuid)
  from public, anon, authenticated;

grant execute on function
  public.save_expense(uuid, uuid, text, bigint, uuid, date, text, uuid[], bigint[]),
  public.delete_expense(uuid),
  public.add_settlement(uuid, uuid, uuid, bigint, date),
  public.delete_settlement(uuid)
  to authenticated;

grant execute on all functions in schema public to service_role;
