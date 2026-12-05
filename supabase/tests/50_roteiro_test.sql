-- Testes do Roteiro. Rode depois de 40_lugares_test.sql: usa os mesmos usuários
-- (Ana, Bruno, Carla e Duda) e as funções de teste do 20_fase1_test.sql.
\set ON_ERROR_STOP on
\set QUIET on

-- Ana cria a viagem de 3 dias; Bruno entra. Duda fica de fora. -----------------
do $$ declare v uuid; t text; p uuid; q uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Roteiro em Ubatuba', 'Ubatuba, SP', '2027-02-13', '2027-02-15');
  perform test.put('r_trip', v::text);
  t := (select token from public.invites where trip_id = v and revoked_at is null);
  p := public.add_place(v, 'Praia do Félix', 'praia', null, null, 'manual', null, null, -23.3912, -45.0006);
  q := public.add_place(v, 'Bar do Deco', 'noite', null, null, 'manual', null, null, null, null);
  perform test.put('r_felix', p::text);
  perform test.put('r_deco', q::text);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.accept_invite(t);
end $$;
reset role;

-- Quem está na viagem põe lugares nos dias -------------------------------------
do $$
declare
  v uuid := test.val('r_trip')::uuid;
  p uuid := test.val('r_felix')::uuid;
  q uuid := test.val('r_deco')::uuid;
  first_at timestamptz;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.schedule_place(p, '2027-02-14', '09:30');
  perform test.ok((select day = '2027-02-14' and start_time = '09:30' from public.places where id = p), 'Bruno põe a praia no dia 2 às 9h30');
  perform test.ok((select scheduled_at is not null from public.places where id = p), 'guarda quando entrou no dia');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_scheduled') = 1, 'entrar no roteiro vai para o histórico');
  first_at := (select scheduled_at from public.places where id = p);

  perform public.schedule_place(p, '2027-02-14', null);
  perform test.ok((select day = '2027-02-14' and start_time is null from public.places where id = p), 'tira o horário e fica no mesmo dia');
  perform test.ok((select scheduled_at = first_at from public.places where id = p), 'mudar só o horário não muda a ordem de chegada');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_scheduled') = 1, 'mudar o horário não enche o histórico');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.schedule_place(q, '2027-02-13', '21:00');
  perform public.schedule_place(q, '2027-02-15', '21:00');
  perform test.ok((select day = '2027-02-15' from public.places where id = q), 'Ana muda o bar de dia');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_scheduled') = 3, 'mudar de dia vai para o histórico');
end $$;
reset role;

-- Datas e permissões ---------------------------------------------------------------
do $$
declare
  v uuid := test.val('r_trip')::uuid;
  p uuid := test.val('r_felix')::uuid;
  w uuid;
  x uuid;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-12'', null)', p)) = 'day_outside_trip', 'dia antes da viagem é recusado');
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-16'', null)', p)) = 'day_outside_trip', 'dia depois da viagem é recusado');
  perform test.ok((select day = '2027-02-14' from public.places where id = p), 'dia recusado não muda nada');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-14'', null)', p)) = 'place_not_found', 'Duda, de fora, não mexe no roteiro');
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-14'', null)', gen_random_uuid())) = 'place_not_found', 'lugar que não existe avisa');

  perform test.as_user(null);
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-14'', null)', p)) like 'permission denied%', 'visitante não chama a função');

  -- Viagem sem datas não tem dias
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  w := public.create_trip('Sem data ainda', 'Ilha Grande, RJ', null, null);
  x := public.add_place(w, 'Lopes Mendes', 'praia', null, null, 'manual', null, null, null, null);
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-02-14'', null)', x)) = 'trip_without_dates', 'viagem sem datas pede as datas antes');
end $$;
reset role;

-- Viagem de um dia só (sem data de volta)
do $$ declare w uuid := (select id from public.trips where name = 'Sem data ainda'); x uuid; begin
  update public.trips set start_date = '2027-03-01' where id = w;
  x := (select id from public.places where trip_id = w);
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.schedule_place(x, '2027-03-01', null);
  perform test.ok((select day = '2027-03-01' from public.places where id = x), 'viagem de um dia aceita o próprio dia');
  perform test.ok(test.err(format('select public.schedule_place(%L, ''2027-03-02'', null)', x)) = 'day_outside_trip', 'e só ele');
end $$;
reset role;

-- Tirar do roteiro e regras da tabela ---------------------------------------------
do $$
declare
  v uuid := test.val('r_trip')::uuid;
  p uuid := test.val('r_felix')::uuid;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.schedule_place(p, null, '10:00');
  perform test.ok((select day is null and start_time is null and scheduled_at is null from public.places where id = p), 'tirar do roteiro limpa dia e horário');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_unscheduled') = 1, 'sair do roteiro vai para o histórico');
  perform public.schedule_place(p, null, null);
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_unscheduled') = 1, 'tirar de novo não repete o histórico');
  perform test.ok(test.err(format('update public.places set day = ''2027-02-14'' where id = %L', p)) like 'permission denied%', 'ninguém muda o dia direto na tabela');
end $$;
reset role;

do $$ declare p uuid := test.val('r_felix')::uuid; begin
  perform test.ok(test.err(format('update public.places set start_time = ''10:00'', day = null where id = %L', p)) like '%places_time_needs_day%', 'horário sem dia não existe');
end $$;

\echo 'Todos os testes de roteiro passaram.'
