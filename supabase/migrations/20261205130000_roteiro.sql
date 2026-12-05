-- =============================================================================
-- Viajaí · Roteiro
-- Os lugares do grupo ganham um dia da viagem e, se quiserem, um horário.
-- Qualquer pessoa da viagem monta o roteiro; quem organiza não precisa aprovar.
-- Rode depois de 20261205120000_lugares.sql.
-- =============================================================================

-- 1. Dia e horário no lugar ---------------------------------------------------

alter table public.places
  add column day          date,
  add column start_time   time,
  add column scheduled_at timestamptz,
  add constraint places_time_needs_day check (start_time is null or day is not null);

comment on column public.places.day is 'Dia do roteiro (dentro das datas da viagem). Nulo: ainda sem dia.';
comment on column public.places.start_time is 'Horário opcional no dia; ordena as paradas.';
comment on column public.places.scheduled_at is 'Quando entrou no dia; desempata as paradas sem horário.';

create index places_trip_day_idx on public.places (trip_id, day);


-- 2. Pôr num dia, mudar o horário ou tirar do roteiro -------------------------
-- Dia nulo tira o lugar do roteiro. O dia precisa estar dentro das datas.

create function public.schedule_place(p_place_id uuid, p_day date, p_time time)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_place public.places%rowtype;
  v_start date;
  v_end   date;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_place from public.places where id = p_place_id for update;
  if not found or not public.is_trip_member(v_place.trip_id) then
    raise exception 'place_not_found';
  end if;

  if p_day is null then
    if v_place.day is null then
      return;
    end if;
    update public.places
       set day = null, start_time = null, scheduled_at = null
     where id = p_place_id;
    insert into public.activity (trip_id, actor_id, kind, payload)
    values (v_place.trip_id, v_uid, 'place_unscheduled',
            jsonb_build_object('place_id', v_place.id, 'name', v_place.name, 'day', v_place.day));
    return;
  end if;

  select start_date, coalesce(end_date, start_date) into v_start, v_end
    from public.trips where id = v_place.trip_id;
  if v_start is null then
    raise exception 'trip_without_dates';
  end if;
  if p_day < v_start or p_day > v_end then
    raise exception 'day_outside_trip';
  end if;

  update public.places
     set day          = p_day,
         start_time   = p_time,
         scheduled_at = case when v_place.day is distinct from p_day then now() else coalesce(v_place.scheduled_at, now()) end
   where id = p_place_id;

  if v_place.day is distinct from p_day then
    insert into public.activity (trip_id, actor_id, kind, payload)
    values (v_place.trip_id, v_uid, 'place_scheduled',
            jsonb_build_object('place_id', v_place.id, 'name', v_place.name, 'day', p_day));
  end if;
end;
$$;


-- 3. Permissões ---------------------------------------------------------------

revoke execute on function public.schedule_place(uuid, date, time) from public, anon, authenticated;
grant execute on function public.schedule_place(uuid, date, time) to authenticated, service_role;
