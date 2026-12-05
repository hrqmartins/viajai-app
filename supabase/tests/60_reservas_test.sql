-- Testes de Reservas e listas. Rode depois de 50_roteiro_test.sql: usa os mesmos
-- usuários (Ana, Bruno, Carla e Duda) e as funções de teste do 20_fase1_test.sql.
\set ON_ERROR_STOP on
\set QUIET on

-- Ana cria a viagem; Bruno e Carla entram. Duda fica de fora. -------------------
do $$ declare v uuid; t text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Reservas em Jeri', 'Jericoacoara, CE', '2027-07-10', '2027-07-17');
  perform test.put('b_trip', v::text);
  t := (select token from public.invites where trip_id = v and revoked_at is null);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.accept_invite(t);
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.accept_invite(t);
end $$;
reset role;

-- Reservas -------------------------------------------------------------------------
do $$
declare
  v uuid := test.val('b_trip')::uuid;
  b uuid;
  h uuid;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  b := public.save_booking(v, null, 'voo', '  Voo GRU → FOR ', ' XPTO12 ', '2027-07-10', '06:40', '2027-07-10', '09:55',
                           'Guarulhos, terminal 2', 'https://www.voegol.com.br/minhas-viagens', ' Bagagem de 23 kg ');
  perform test.put('b_voo', b::text);
  perform test.ok((select title = 'Voo GRU → FOR' and code = 'XPTO12' and notes = 'Bagagem de 23 kg' from public.bookings where id = b), 'Bruno lança o voo sem espaços sobrando');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'booking_added') = 1, 'reserva nova vai para o histórico');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform test.ok((select count(*) from public.bookings where trip_id = v) = 1, 'Carla vê a reserva do grupo');
  perform test.ok(test.err(format('select public.save_booking(%L, %L, ''voo'', ''Voo mudado'', null, null, null, null, null, null, null, null)', v, b)) = 'forbidden', 'Carla não muda a reserva do Bruno');
  perform test.ok(test.err(format('select public.delete_booking(%L)', b)) = 'forbidden', 'Carla não apaga a reserva do Bruno');
  h := public.save_booking(v, null, 'hospedagem', 'Pousada do Vento', null, '2027-07-10', '14:00', '2027-07-17', '11:00',
                           null, null, null);
  perform test.ok((select ends_on = '2027-07-17' from public.bookings where id = h), 'Carla lança a hospedagem');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.save_booking(v, b, 'voo', 'Voo GRU → FOR', 'XPTO99', '2027-07-10', '07:10', '2027-07-10', '10:25', null, null, null);
  perform test.ok((select code = 'XPTO99' and starts_at = '07:10' and location is null from public.bookings where id = b), 'quem organiza corrige a reserva de outra pessoa');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok((select count(*) from public.bookings where trip_id = v) = 0, 'Duda, de fora, não vê as reservas');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''voo'', ''Intruso'', null, null, null, null, null, null, null, null)', v)) = 'forbidden', 'Duda não lança reserva');
  perform test.ok(test.err(format('select public.delete_booking(%L)', b)) = 'booking_not_found', 'Duda não apaga reserva');

  perform test.as_user(null);
  perform test.ok(test.err('select count(*) from public.bookings') like 'permission denied%', 'visitante não lê reservas');
end $$;
reset role;

-- Regras dos campos da reserva -------------------------------------------------------
do $$
declare
  v uuid := test.val('b_trip')::uuid;
  b uuid := test.val('b_voo')::uuid;
  other uuid := (select id from public.trips where name = 'Roteiro em Ubatuba');
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''voo'', ''   '', null, null, null, null, null, null, null, null)', v)) like '%violates check constraint%', 'reserva sem nome é recusada');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''foguete'', ''Lua'', null, null, null, null, null, null, null, null)', v)) like '%violates check constraint%', 'tipo que não existe é recusado');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''voo'', ''Volta'', null, ''2027-07-17'', null, ''2027-07-16'', null, null, null, null)', v)) like '%bookings_end_after_start%', 'fim antes do começo é recusado');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''voo'', ''Volta'', null, null, ''10:00'', null, null, null, null, null)', v)) like '%bookings_time_needs_date%', 'horário sem data é recusado');
  perform test.ok(test.err(format('select public.save_booking(%L, null, ''outro'', ''Link'', null, null, null, null, null, null, ''javascript:alert(1)'', null)', v)) like '%violates check constraint%', 'link que não é http é recusado');
  perform test.ok(test.err(format('select public.save_booking(%L, %L, ''voo'', ''Trocar de viagem'', null, null, null, null, null, null, null, null)', other, b)) in ('booking_not_found', 'forbidden'), 'reserva não muda de viagem');
  perform public.delete_booking(b);
  perform test.ok((select count(*) from public.bookings where id = b) = 0, 'Bruno apaga a própria reserva');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'booking_deleted') = 1, 'reserva apagada vai para o histórico');
end $$;
reset role;

-- Lista da viagem ------------------------------------------------------------------
do $$
declare
  v uuid := test.val('b_trip')::uuid;
  i uuid;
  j uuid;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  i := public.add_checklist_item(v, '  Protetor solar ', false, null);
  j := public.add_checklist_item(v, 'Caixa de som', false, '00000000-0000-0000-0000-00000000000c');
  perform test.put('c_protetor', i::text);
  perform test.put('c_som', j::text);
  perform test.ok((select body = 'Protetor solar' and assignee_id is null and owner_id is null from public.checklist_items where id = i), 'Ana põe o protetor na lista da viagem');
  perform test.ok((select assignee_id = '00000000-0000-0000-0000-00000000000c' from public.checklist_items where id = j), 'item pode sair com responsável');
  perform test.ok(test.err(format('select public.add_checklist_item(%L, ''Rede'', false, ''00000000-0000-0000-0000-00000000000d'')', v)) = 'invalid_assignee', 'responsável precisa estar na viagem');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.claim_checklist_item(i, true);
  perform test.ok((select assignee_id = '00000000-0000-0000-0000-00000000000b' from public.checklist_items where id = i), 'Bruno diz que leva o protetor');
  perform public.set_checklist_done(i, true);
  perform test.ok((select done and done_at is not null from public.checklist_items where id = i), 'Bruno marca como feito');
  perform public.set_checklist_done(i, false);
  perform test.ok((select not done and done_at is null from public.checklist_items where id = i), 'e desmarca');
  perform test.ok(test.err(format('select public.claim_checklist_item(%L, false)', j)) = 'forbidden', 'Bruno não solta o item da Carla');
  perform test.ok(test.err(format('select public.delete_checklist_item(%L)', j)) = 'forbidden', 'Bruno não apaga item que a Ana criou');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.claim_checklist_item(j, false);
  perform test.ok((select assignee_id is null from public.checklist_items where id = j), 'Carla solta a caixa de som');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok((select count(*) from public.checklist_items where trip_id = v) = 0, 'Duda, de fora, não vê a lista');
  perform test.ok(test.err(format('select public.set_checklist_done(%L, true)', i)) = 'item_not_found', 'Duda não marca item');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.delete_checklist_item(j);
  perform test.ok((select count(*) from public.checklist_items where id = j) = 0, 'quem criou apaga o item');
end $$;
reset role;

-- Lista pessoal -----------------------------------------------------------------------
do $$
declare
  v uuid := test.val('b_trip')::uuid;
  p uuid;
begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  p := public.add_checklist_item(v, 'Carregador do celular', true, null);
  perform test.ok((select owner_id = '00000000-0000-0000-0000-00000000000b' from public.checklist_items where id = p), 'item pessoal fica com o Bruno');
  perform test.ok(test.err(format('select public.add_checklist_item(%L, ''Remédio'', true, ''00000000-0000-0000-0000-00000000000b'')', v)) = 'invalid_assignee', 'lista pessoal não tem responsável');
  perform test.ok(test.err(format('select public.claim_checklist_item(%L, true)', p)) = 'invalid_assignee', 'nem dá para assumir item pessoal');
  perform public.set_checklist_done(p, true);
  perform test.ok((select done from public.checklist_items where id = p), 'Bruno marca o próprio item');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform test.ok((select count(*) from public.checklist_items where id = p) = 0, 'nem quem organiza vê a lista pessoal do Bruno');
  perform test.ok(test.err(format('select public.set_checklist_done(%L, false)', p)) = 'item_not_found', 'nem marca');
  perform test.ok(test.err(format('select public.delete_checklist_item(%L)', p)) = 'item_not_found', 'nem apaga');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.delete_checklist_item(p);
  perform test.ok((select count(*) from public.checklist_items where id = p) = 0, 'Bruno apaga o próprio item');
  perform test.ok(test.err(format('update public.checklist_items set done = true where trip_id = %L', v)) like 'permission denied%', 'ninguém muda a lista direto na tabela');
  perform test.ok(test.err(format('select public.visible_checklist_item(%L)', test.val('c_protetor'))) like 'permission denied%', 'a função interna não fica exposta');
end $$;
reset role;

-- Apagar a viagem leva reservas e listas junto ---------------------------------------
do $$ declare v uuid := test.val('b_trip')::uuid; begin
  delete from public.trips where id = v;
  perform test.ok((select count(*) from public.bookings where trip_id = v) = 0
              and (select count(*) from public.checklist_items where trip_id = v) = 0, 'reservas e listas são apagadas com a viagem');
end $$;

\echo 'Todos os testes de reservas passaram.'
