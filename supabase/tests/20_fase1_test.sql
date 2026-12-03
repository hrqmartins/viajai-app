-- Testes de segurança e regras da Fase 1. Cada linha "ok" é uma regra verificada.
\set ON_ERROR_STOP on
\set QUIET on

create schema test;
grant usage on schema test to anon, authenticated;
create table test.vars (k text primary key, v text);
grant all on test.vars to anon, authenticated;

create function test.put(k text, v text) returns void language sql as
  $$ insert into test.vars values (put.k, put.v) on conflict (k) do update set v = excluded.v $$;
create function test.val(k text) returns text language sql as
  $$ select v from test.vars where vars.k = val.k $$;
create function test.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok  %', msg;
end $$;
create function test.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, false);
  if p is null then execute 'set role anon'; else execute 'set role authenticated'; end if;
end $$;
create function test.err(q text) returns text language plpgsql as $$
begin
  execute q;
  return 'sem erro';
exception when others then
  return sqlerrm;
end $$;
grant execute on all functions in schema test to anon, authenticated;

-- Usuários entram como o Supabase Auth faz (papel supabase_auth_admin) -------
set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@exemplo.com',
   '{"full_name":"Ana Souza","avatar_url":"https://lh3.googleusercontent.com/a/ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bruno.lima@exemplo.com', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'carla@exemplo.com',
   '{"name":"Carla Dias","picture":"http://inseguro.com/foto.png"}'),
  ('00000000-0000-0000-0000-00000000000d', null, '{}');
reset role;

do $$ begin
  perform test.ok((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'Ana Souza', 'perfil criado com o nome do Google');
  perform test.ok((select avatar_url from public.profiles where id = '00000000-0000-0000-0000-00000000000a') like 'https://%', 'foto https aceita');
  perform test.ok((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'bruno.lima', 'sem nome: usa o início do e-mail');
  perform test.ok((select avatar_url from public.profiles where id = '00000000-0000-0000-0000-00000000000c') is null, 'foto http é descartada');
  perform test.ok((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'Viajante', 'sem nome nem e-mail: Viajante');
end $$;

-- Ana cria a viagem ---------------------------------------------------------
do $$ declare v uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Réveillon em Trancoso', 'Trancoso, BA', '2026-12-28', '2027-01-03', 1::smallint, 'trc');
  perform test.put('trip', v::text);
  perform test.ok((select count(*) from public.trips) = 1, 'Ana vê a viagem que criou');
  perform test.ok((select role from public.trip_members where trip_id = v and user_id = '00000000-0000-0000-0000-00000000000a') = 'organizador', 'quem cria vira organizador');
  perform test.ok((select code from public.trips where id = v) = 'TRC', 'código salvo em maiúsculas');
  perform test.ok((select count(*) from public.invites where trip_id = v and revoked_at is null) = 1, 'link de convite criado junto');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'trip_created') = 1, 'criação vai para o histórico');
  perform test.put('token1', (select token from public.invites where trip_id = v));
end $$;
reset role;

-- Bruno ainda não participa -------------------------------------------------
do $$ declare r record; v uuid := test.val('trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok((select count(*) from public.trips) = 0, 'quem não participa não vê a viagem');
  perform test.ok((select count(*) from public.invites) = 0, 'quem não participa não vê convites');
  perform test.ok((select count(*) from public.trip_members) = 0, 'quem não participa não vê participantes');
  perform test.ok((select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 0, 'perfil da Ana invisível para estranhos');
  select * into r from public.invite_preview(test.val('token1'));
  perform test.ok(r.status = 'valido' and r.trip_name = 'Réveillon em Trancoso' and r.member_count = 1
                  and r.organizer_name = 'Ana Souza' and r.is_member = false, 'prévia do convite com os dados certos');
  perform test.ok(test.err(format('select public.create_invite(%L)', v)) = 'forbidden', 'estranho não cria convite');
end $$;
reset role;

-- Visitante sem login (o robô do WhatsApp) ----------------------------------
do $$ declare r record; begin
  perform test.as_user(null);
  select * into r from public.invite_preview(test.val('token1'));
  perform test.ok(r.status = 'valido' and r.trip_name is not null and r.is_member = false, 'visitante vê a prévia do convite');
  perform test.ok(test.err('select count(*) from public.trips') like 'permission denied%', 'visitante não lê viagens');
  perform test.ok(test.err('select count(*) from public.profiles') like 'permission denied%', 'visitante não lê perfis');
  perform test.ok(test.err(format('select public.accept_invite(%L)', test.val('token1'))) like 'permission denied%', 'visitante não aceita convite');
  perform test.ok(test.err('select public.create_trip(''X'', ''Y'')') like 'permission denied%', 'visitante não cria viagem');
  perform test.ok(public.keepalive() = 1, 'keepalive responde para a tarefa diária');
  perform test.ok((select count(*) from public.invite_preview('nao-e-um-token')) = 0, 'token malformado não retorna nada');
  perform test.ok((select count(*) from public.invite_preview(repeat('f', 32))) = 0, 'token inexistente não retorna nada');
end $$;
reset role;

-- Bruno entra pelo link ------------------------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; r uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  r := public.accept_invite(test.val('token1'));
  perform test.ok(r = v, 'Bruno entra pelo convite');
  perform test.ok((select count(*) from public.trips) = 1, 'Bruno passa a ver a viagem');
  perform test.ok((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'Ana Souza', 'Bruno vê o perfil da Ana');
  perform test.ok(public.accept_invite(test.val('token1')) = v, 'aceitar de novo só volta para a viagem');
  perform test.ok((select count(*) from public.trip_members where trip_id = v) = 2, 'sem participante duplicado');

  update public.trips set name = 'Hackeado' where id = v;
  perform test.ok((select name from public.trips where id = v) = 'Réveillon em Trancoso', 'participante não edita a viagem');
  delete from public.trips where id = v;
  perform test.ok((select count(*) from public.trips where id = v) = 1, 'participante não apaga a viagem');
  perform test.ok(test.err('insert into public.trips (name, destination) values (''x'', ''y'')') like 'permission denied%', 'ninguém insere viagem direto na tabela');
  perform test.ok(test.err(format('insert into public.trip_members (trip_id, user_id) values (%L, %L)', v, '00000000-0000-0000-0000-00000000000c')) like 'permission denied%', 'ninguém se adiciona direto na tabela');
  perform test.ok(test.err(format('update public.invites set expires_at = now() + interval ''1 year'' where trip_id = %L', v)) like 'permission denied%', 'ninguém altera convite direto');
  perform test.ok(test.err(format('select public.create_invite(%L)', v)) = 'forbidden', 'participante não cria convite');
  perform test.ok(test.err(format('select public.remove_member(%L, %L)', v, '00000000-0000-0000-0000-00000000000a')) = 'forbidden', 'participante não remove ninguém');
  perform test.ok(test.err(format('select public.set_member_role(%L, %L, %L)', v, '00000000-0000-0000-0000-00000000000b', 'organizador')) = 'forbidden', 'participante não se promove');

  update public.profiles set pix_key = 'bruno@pix.com' where id = '00000000-0000-0000-0000-00000000000b';
  perform test.ok((select pix_key from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'bruno@pix.com', 'Bruno salva a própria chave Pix');
  update public.profiles set pix_key = 'golpe@pix.com' where id = '00000000-0000-0000-0000-00000000000a';
  perform test.ok((select pix_key from public.profiles where id = '00000000-0000-0000-0000-00000000000a') is null, 'ninguém altera o Pix de outra pessoa');
  perform test.ok(test.err('update public.profiles set avatar_url = ''https://x.com/a.png'' where id = ''00000000-0000-0000-0000-00000000000b''') like 'permission denied%', 'foto não é editável pela API');
  perform test.ok(test.err(format('update public.trips set created_by = %L where id = %L', '00000000-0000-0000-0000-00000000000b', v)) like 'permission denied%', 'autor da viagem protegido');
end $$;
reset role;

-- Carla, de fora, continua sem ver nada --------------------------------------
do $$ begin
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform test.ok((select count(*) from public.trips) = 0, 'Carla não vê a viagem');
  perform test.ok((select count(*) from public.profiles) = 1, 'Carla só vê o próprio perfil');
  perform test.ok((select count(*) from public.activity) = 0, 'Carla não vê o histórico');
end $$;
reset role;

-- Ana edita, passa a organização e sai ---------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  update public.trips set name = 'Réveillon 2027' where id = v;
  perform test.ok((select name from public.trips where id = v) = 'Réveillon 2027', 'organizadora edita a viagem');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'trip_updated') = 1, 'edição vai para o histórico');
  update public.trips set name = 'Réveillon 2027' where id = v;
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'trip_updated') = 1, 'salvar sem mudar nada não suja o histórico');
  perform test.ok(test.err(format('update public.trips set end_date = %L where id = %L', '2026-01-01', v)) like '%trips_dates_order%', 'volta antes da ida é recusada');
  perform test.ok(test.err(format('select public.set_member_role(%L, %L, %L)', v, '00000000-0000-0000-0000-00000000000a', 'participante')) = 'last_organizer', 'viagem nunca fica sem organizador');
  perform test.ok(test.err(format('select public.leave_trip(%L)', v)) = 'last_organizer', 'única organizadora não sai sem passar o cargo');
  perform public.set_member_role(v, '00000000-0000-0000-0000-00000000000b', 'organizador');
  perform test.ok((select role from public.trip_members where trip_id = v and user_id = '00000000-0000-0000-0000-00000000000b') = 'organizador', 'Bruno vira organizador');
  perform public.leave_trip(v);
  perform test.ok((select count(*) from public.trips) = 0, 'Ana sai e deixa de ver a viagem');
end $$;
reset role;

-- Ciclo de vida dos links ----------------------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; t2 text; r record; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  t2 := public.create_invite(v);
  perform test.put('token2', t2);
  perform test.ok(t2 ~ '^[0-9a-f]{32}$', 'link novo tem 32 caracteres aleatórios');
  perform test.ok((select count(*) from public.invites where trip_id = v and revoked_at is null) = 1, 'só um link ativo por vez');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  select * into r from public.invite_preview(test.val('token1'));
  perform test.ok(r.status = 'revogado' and r.trip_name is null and r.member_count is null, 'link desativado não mostra dados da viagem');
  perform test.ok(test.err(format('select public.accept_invite(%L)', test.val('token1'))) = 'invite_inactive', 'link desativado não funciona');
  perform test.ok(test.err(format('select public.accept_invite(%L)', repeat('0', 32))) = 'invite_not_found', 'link inexistente avisa');
  perform test.ok(public.accept_invite(t2) = v, 'Carla entra pelo link novo');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.remove_member(v, '00000000-0000-0000-0000-00000000000c');
  perform test.ok((select count(*) from public.trip_members where trip_id = v and user_id = '00000000-0000-0000-0000-00000000000c') = 0, 'organizador remove participante');
  perform test.ok(test.err(format('select public.remove_member(%L, %L)', v, '00000000-0000-0000-0000-00000000000b')) = 'use_leave', 'organizador não se remove pelo botão de remover');
  perform test.ok(test.err(format('select public.remove_member(%L, %L)', v, '00000000-0000-0000-0000-00000000000c')) = 'not_member', 'remover quem já saiu avisa');
  perform public.revoke_invites(v);
  perform test.ok((select count(*) from public.invites where trip_id = v and revoked_at is null) = 0, 'desativar link funciona');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform test.ok((select count(*) from public.trips) = 0, 'removida não vê mais a viagem');
end $$;
reset role;

-- Link vencido ---------------------------------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; t3 text; r record; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  t3 := public.create_invite(v);
  execute 'reset role';
  update public.invites set expires_at = now() - interval '1 minute' where token = t3;
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  select * into r from public.invite_preview(t3);
  perform test.ok(r.status = 'expirado' and r.trip_name is null, 'link vencido não mostra dados');
  perform test.ok(test.err(format('select public.accept_invite(%L)', t3)) = 'invite_inactive', 'link vencido não funciona');
end $$;
reset role;

-- Limite de 50 pessoas -------------------------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; t5 text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  t5 := public.create_invite(v);
  execute 'reset role';
  insert into auth.users (id, email)
    select gen_random_uuid(), 'extra' || g || '@exemplo.com' from generate_series(1, 49) g;
  insert into public.trip_members (trip_id, user_id)
    select v, u.id from auth.users u where u.email like 'extra%';
  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok(test.err(format('select public.accept_invite(%L)', t5)) = 'trip_full', 'viagem cheia recusa a 51ª pessoa');
  execute 'reset role';
  delete from public.trip_members where trip_id = v and user_id in (select id from auth.users where email like 'extra%');
end $$;
reset role;

-- Saídas até apagar a viagem -------------------------------------------------
do $$ declare v uuid := test.val('trip')::uuid; t4 text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  t4 := public.create_invite(v);
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.accept_invite(t4);
  perform test.ok((select role from public.trip_members where trip_id = v and user_id = '00000000-0000-0000-0000-00000000000a') = 'participante', 'Ana volta como participante');
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.leave_trip(%L)', v)) = 'last_organizer', 'Bruno não sai sendo o único organizador');
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.leave_trip(v);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.leave_trip(v);
  execute 'reset role';
  perform test.ok((select count(*) from public.trips where id = v) = 0, 'última pessoa sai e a viagem é apagada');
  perform test.ok((select count(*) from public.invites where trip_id = v) = 0, 'convites são apagados junto');
  perform test.ok((select count(*) from public.activity where trip_id = v) = 0, 'histórico é apagado junto');
end $$;
reset role;

-- Validações ao criar ---------------------------------------------------------
do $$ begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform test.ok(test.err('select public.create_trip(''X'', ''Y'', ''2027-01-10'', ''2027-01-01'')') like '%trips_dates_order%', 'datas invertidas recusadas');
  perform test.ok(test.err('select public.create_trip(''   '', ''Y'')') like '%trips_name_check%', 'nome vazio recusado');
  perform test.ok(test.err('select public.create_trip(''X'', ''Y'', null, null, 9::smallint)') like '%cover_style%', 'cor inexistente recusada');
  perform test.ok(test.err('select public.create_trip(''X'', ''Y'', null, null, 0::smallint, ''LONGO'')') like '%code%', 'código fora do padrão recusado');
  perform test.ok(test.err('select public.create_trip(''X'', ''Y'', ''2027-01-01'', ''2028-06-01'')') like '%trips_dates_length%', 'viagem de mais de um ano recusada');
  perform test.ok(public.create_trip('Fim de semana', 'Ilhabela', null, null) is not null, 'viagem sem data é aceita');
end $$;
reset role;

\echo 'Todos os testes passaram.'
