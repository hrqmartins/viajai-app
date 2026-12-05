-- Testes de Lugares e votos. Rode depois de 30_gastos_test.sql: usa os mesmos
-- usuários (Ana, Bruno, Carla e Duda) e as funções de teste do 20_fase1_test.sql.
\set ON_ERROR_STOP on
\set QUIET on

-- Ana cria a viagem; Bruno e Carla entram. Duda fica de fora. -------------------
do $$ declare v uuid; t text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Feriado em Paraty', 'Paraty, RJ', '2027-04-18', '2027-04-21');
  perform test.put('p_trip', v::text);
  t := (select token from public.invites where trip_id = v and revoked_at is null);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.accept_invite(t);
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.accept_invite(t);
end $$;
reset role;

-- Ana sugere um lugar com link, foto e ponto no mapa -----------------------------
do $$ declare v uuid := test.val('p_trip')::uuid; p uuid; photo text; begin
  photo := v::text || '/7f3c2a10-9b1e-4d55-a8c2-3e1f0b9d6a44.jpg';
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  p := public.add_place(v, '  Cachoeira do Tobogã ', 'passeio', ' Escorrega na pedra ', 'https://maps.app.goo.gl/abc123',
                        'maps', null, photo, -23.1836, -44.7686);
  perform test.put('p_toboga', p::text);
  perform test.ok((select name from public.places where id = p) = 'Cachoeira do Tobogã', 'nome salvo sem espaços nas pontas');
  perform test.ok((select note from public.places where id = p) = 'Escorrega na pedra', 'por que ir salvo sem espaços');
  perform test.ok((select photo_path from public.places where id = p) = photo, 'foto na pasta da viagem');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_added') = 1, 'lugar novo vai para o histórico');
  perform test.ok(public.can_write_place_photo(photo), 'quem está na viagem pode enviar foto para a pasta dela');
  perform test.ok(not public.can_write_place_photo('nao-e-uuid/foto.jpg'), 'pasta que não é viagem é recusada');
  perform test.ok(not public.can_write_place_photo(null), 'caminho vazio é recusado');
end $$;
reset role;

-- Validações ---------------------------------------------------------------------
do $$
declare
  v uuid := test.val('p_trip')::uuid;
  other uuid := (select id from public.trips where name = 'Fim de semana');
  base text := 'select public.add_place(%L, %L, %L, %L, %L, %L, null, %s, %s, %s)';
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, null, 'manual', quote_literal(other::text || '/7f3c2a10-9b1e-4d55-a8c2-3e1f0b9d6a44.jpg'), 'null', 'null')) = 'invalid_photo', 'foto de outra viagem é recusada');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, null, 'manual', quote_literal(v::text || '/../segredo.jpg'), 'null', 'null')) like '%photo_path%', 'caminho de foto estranho é recusado');
  perform test.ok(test.err(format(base, v, '   ', 'passeio', null, null, 'manual', 'null', 'null', 'null')) like '%places_name_check%', 'nome vazio é recusado');
  perform test.ok(test.err(format(base, v, 'X', 'balada', null, null, 'manual', 'null', 'null', 'null')) like '%category%', 'categoria inexistente é recusada');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', repeat('x', 281), null, 'manual', 'null', 'null', 'null')) like '%note%', 'por que ir com mais de 280 letras é recusado');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, 'javascript:alert(1)', 'site', 'null', 'null', 'null')) like '%url%', 'link que não é http é recusado');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, null, 'pinterest', 'null', 'null', 'null')) like '%source%', 'origem desconhecida é recusada');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, null, 'manual', 'null', '-23.1', 'null')) like '%places_location_pair%', 'latitude sem longitude é recusada');
  perform test.ok(test.err(format(base, v, 'X', 'passeio', null, null, 'manual', 'null', '95', '10')) like '%lat%', 'latitude fora do mundo é recusada');
  perform test.ok((select count(*) from public.places where trip_id = v) = 1, 'nenhuma tentativa recusada deixou lugar pela metade');
end $$;
reset role;

-- Quem vê e quem mexe -------------------------------------------------------------
do $$ declare v uuid := test.val('p_trip')::uuid; p uuid := test.val('p_toboga')::uuid; q uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok((select count(*) from public.places) = 1, 'Bruno vê o lugar da Ana');
  perform test.ok(test.err(format('insert into public.places (trip_id, name) values (%L, ''x'')', v)) like 'permission denied%', 'ninguém grava lugar direto na tabela');
  perform test.ok(test.err(format('insert into public.place_votes (place_id, trip_id, user_id, vote) values (%L, %L, %L, ''bora'')', p, v, '00000000-0000-0000-0000-00000000000b')) like 'permission denied%', 'ninguém grava voto direto na tabela');
  perform test.ok(test.err(format('select public.update_place(%L, ''Golpe'', ''passeio'', null)', p)) = 'forbidden', 'participante não edita lugar dos outros');
  perform test.ok(test.err(format('select public.delete_place(%L)', p)) = 'forbidden', 'participante não apaga lugar dos outros');

  q := public.add_place(v, 'Quiosque do Zé', 'comida', null, 'https://www.instagram.com/p/C1abc/', 'instagram', 'Instagram', null, null, null);
  perform test.put('p_quiosque', q::text);
  perform public.update_place(q, 'Quiosque do Zé na Praia', 'praia', 'Peixe frito');
  perform test.ok((select name = 'Quiosque do Zé na Praia' and category = 'praia' and note = 'Peixe frito' from public.places where id = q), 'quem sugeriu edita o próprio lugar');
  perform public.update_place(q, 'Quiosque do Zé na Praia', 'praia', '   ');
  perform test.ok((select note from public.places where id = q) is null, 'por que ir em branco vira vazio');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok((select count(*) from public.places) = 0, 'quem é de fora não vê os lugares');
  perform test.ok(test.err(format('select public.add_place(%L, ''X'', ''passeio'', null, null, ''manual'', null, null, null, null)', v)) = 'forbidden', 'quem é de fora não sugere lugar');
  perform test.ok(test.err(format('select public.vote_place(%L, ''bora'')', p)) = 'place_not_found', 'quem é de fora não vota');
  perform test.ok(not public.can_write_place_photo(v::text || '/7f3c2a10-9b1e-4d55-a8c2-3e1f0b9d6a44.jpg'), 'quem é de fora não envia foto para a viagem');

  perform test.as_user(null);
  perform test.ok(test.err('select count(*) from public.places') like 'permission denied%', 'visitante não lê lugares');
  perform test.ok(test.err(format('select public.vote_place(%L, ''bora'')', p)) like 'permission denied%', 'visitante não vota');
end $$;
reset role;

-- Votos ------------------------------------------------------------------------------
do $$ declare p uuid := test.val('p_toboga')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.vote_place(p, 'bora');
  perform test.ok((select vote from public.place_votes where place_id = p and user_id = '00000000-0000-0000-0000-00000000000b') = 'bora', 'Bruno vota Bora');
  perform public.vote_place(p, 'talvez');
  perform test.ok((select count(*) from public.place_votes where place_id = p and user_id = '00000000-0000-0000-0000-00000000000b') = 1
              and (select vote from public.place_votes where place_id = p and user_id = '00000000-0000-0000-0000-00000000000b') = 'talvez', 'trocar o voto não duplica');
  perform public.vote_place(p, '');
  perform test.ok((select count(*) from public.place_votes where place_id = p) = 0, 'tirar o voto apaga');
  perform test.ok(test.err(format('select public.vote_place(%L, ''sim'')', p)) = 'invalid_vote', 'voto que não existe é recusado');
  perform public.vote_place(p, 'bora');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.vote_place(p, 'nao');
  perform test.ok((select count(*) from public.place_votes where place_id = p) = 2, 'cada pessoa tem o seu voto');
  perform test.ok((select count(*) from public.place_votes) = 2, 'Carla vê os votos da viagem');
end $$;
reset role;

-- Quem organiza apaga; a foto volta para o app tirar do Storage --------------------
do $$ declare v uuid := test.val('p_trip')::uuid; q uuid := test.val('p_quiosque')::uuid; p uuid := test.val('p_toboga')::uuid; r text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  r := public.delete_place(q);
  perform test.ok(r is null and (select count(*) from public.places where id = q) = 0, 'quem organiza apaga lugar de qualquer pessoa');
  perform test.ok(test.err(format('select public.delete_place(%L)', q)) = 'place_not_found', 'apagar de novo avisa');

  r := public.delete_place(p);
  perform test.ok(r = v::text || '/7f3c2a10-9b1e-4d55-a8c2-3e1f0b9d6a44.jpg', 'apagar devolve o caminho da foto');
  perform test.ok((select count(*) from public.place_votes where place_id = p) = 0, 'votos vão junto com o lugar');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'place_deleted') = 2, 'lugar apagado vai para o histórico');
end $$;
reset role;

-- Limite de 300 lugares por viagem -------------------------------------------------
do $$ declare v uuid := test.val('p_trip')::uuid; begin
  insert into public.places (trip_id, name) select v, 'Lugar ' || g from generate_series(1, 300) g;
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.add_place(%L, ''Mais um'', ''passeio'', null, null, ''manual'', null, null, null, null)', v)) = 'too_many_places', 'viagem com 300 lugares não aceita mais');
end $$;
reset role;

-- Apagar a viagem leva lugares e votos junto ----------------------------------------
do $$ declare v uuid := test.val('p_trip')::uuid; begin
  delete from public.trips where id = v;
  perform test.ok((select count(*) from public.places where trip_id = v) = 0
              and (select count(*) from public.place_votes where trip_id = v) = 0, 'lugares e votos são apagados com a viagem');
end $$;

-- Fotos no Storage: só quem está na viagem envia, vê e apaga ---------------------
do $$ declare v uuid; t text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Fotos em Ilhabela', 'Ilhabela, SP', '2027-06-01', '2027-06-04');
  perform test.put('s_trip', v::text);
  t := (select token from public.invites where trip_id = v and revoked_at is null);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.accept_invite(t);
end $$;
reset role;

do $$
declare
  v uuid := test.val('s_trip')::uuid;
  n int;
begin
  perform test.ok((select public and file_size_limit = 5242880 from storage.buckets where id = 'lugares'), 'bucket lugares é público e aceita até 5 MB');
  perform test.ok((select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'Lugares:%') = 3, 'três regras de fotos no Storage');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  insert into storage.objects (bucket_id, name) values ('lugares', v::text || '/0b9d6a44-7f3c-2a10-9b1e-4d55a8c23e1f.jpg');
  perform test.ok(true, 'Ana envia foto para a pasta da viagem dela');
  perform test.ok(test.err(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'lugares', gen_random_uuid()::text || '/x.jpg')) like '%row-level security%', 'pasta de viagem que não existe é recusada');
  perform test.ok(test.err(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'lugares', 'solta.jpg')) like '%row-level security%', 'foto fora de pasta é recusada');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok(test.err(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'lugares', v::text || '/a.jpg')) like '%row-level security%', 'Duda, de fora, não envia foto para a viagem');
  perform test.ok((select count(*) from storage.objects where bucket_id = 'lugares') = 0, 'Duda não vê as fotos da viagem');
  delete from storage.objects where bucket_id = 'lugares';
  get diagnostics n = row_count;
  perform test.ok(n = 0, 'Duda não apaga as fotos da viagem');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok((select count(*) from storage.objects where bucket_id = 'lugares') = 1, 'Bruno, da viagem, vê a foto');
  delete from storage.objects where bucket_id = 'lugares';
  get diagnostics n = row_count;
  perform test.ok(n = 1, 'quem está na viagem apaga a foto');
end $$;
reset role;

\echo 'Todos os testes de lugares passaram.'
