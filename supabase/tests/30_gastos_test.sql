-- Testes de Gastos e Pix. Rode depois de 20_fase1_test.sql: usa os mesmos usuários
-- (Ana, Bruno, Carla e Duda) e as funções de teste criadas lá.
\set ON_ERROR_STOP on
\set QUIET on

-- Ana cria o Carnaval; Bruno e Carla entram pelo link. Duda fica de fora. --------
do $$ declare v uuid; t text; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  v := public.create_trip('Carnaval em Olinda', 'Olinda, PE', '2027-02-12', '2027-02-17');
  perform test.put('g_trip', v::text);
  t := (select token from public.invites where trip_id = v and revoked_at is null);
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.accept_invite(t);
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.accept_invite(t);
end $$;
reset role;

-- Jantar de R$ 100,00 dividido igual entre os três ----------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; e uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  e := public.save_expense(v, null, '  Jantar no Bode do Nô ', 10000, '00000000-0000-0000-0000-00000000000a',
                           '2027-02-12', 'comida',
                           array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
                                 '00000000-0000-0000-0000-00000000000c']::uuid[]);
  perform test.put('g_jantar', e::text);
  perform test.ok((select description from public.expenses where id = e) = 'Jantar no Bode do Nô', 'descrição salva sem espaços nas pontas');
  perform test.ok((select sum(share_cents) from public.expense_shares where expense_id = e) = 10000, 'partes somam o total do gasto');
  perform test.ok((select share_cents from public.expense_shares where expense_id = e and user_id = '00000000-0000-0000-0000-00000000000a') = 3334, 'centavo que sobra fica com quem pagou');
  perform test.ok((select share_cents from public.expense_shares where expense_id = e and user_id = '00000000-0000-0000-0000-00000000000b') = 3333
              and (select share_cents from public.expense_shares where expense_id = e and user_id = '00000000-0000-0000-0000-00000000000c') = 3333, 'os outros pagam R$ 33,33 cada');
  perform test.ok((select split_mode from public.expenses where id = e) = 'igual', 'divisão igual registrada');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'expense_added') = 1, 'gasto novo vai para o histórico');
  perform test.ok(test.err(format('select public.member_balance(%L, %L)', v, '00000000-0000-0000-0000-00000000000a')) like 'permission denied%', 'saldo interno não é exposto pela API');
end $$;
reset role;

do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.ok(public.member_balance(v, '00000000-0000-0000-0000-00000000000a') = 6666
              and public.member_balance(v, '00000000-0000-0000-0000-00000000000b') = -3333
              and public.member_balance(v, '00000000-0000-0000-0000-00000000000c') = -3333, 'saldos depois do jantar');
end $$;

-- Quem vê o quê ------------------------------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok((select count(*) from public.expenses) = 1 and (select count(*) from public.expense_shares) = 3, 'Bruno vê o gasto e as partes');
  perform test.ok(test.err(format('insert into public.expenses (trip_id, description, amount_cents, paid_by, spent_on) values (%L, ''x'', 100, %L, ''2027-02-12'')', v, '00000000-0000-0000-0000-00000000000b')) like 'permission denied%', 'ninguém lança gasto direto na tabela');
  perform test.ok(test.err('update public.expense_shares set share_cents = 0') like 'permission denied%', 'ninguém mexe nas partes direto');
  perform test.ok(test.err('delete from public.settlements') like 'permission denied%', 'ninguém apaga acerto direto');

  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok((select count(*) from public.expenses) = 0 and (select count(*) from public.expense_shares) = 0, 'quem é de fora não vê os gastos');
  perform test.ok(test.err(format('select public.save_expense(%L, null, ''Golpe'', 100, %L, ''2027-02-12'', ''outro'', array[%L]::uuid[])', v, '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d')) = 'forbidden', 'quem é de fora não lança gasto');
  perform test.ok(test.err(format('select public.delete_expense(%L)', test.val('g_jantar'))) = 'expense_not_found', 'quem é de fora não apaga gasto');

  perform test.as_user(null);
  perform test.ok(test.err('select count(*) from public.expenses') like 'permission denied%', 'visitante não lê gastos');
  perform test.ok(test.err(format('select public.delete_expense(%L)', test.val('g_jantar'))) like 'permission denied%', 'visitante não chama as funções de gastos');
end $$;
reset role;

-- Quem pode lançar e editar -------------------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; e uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.save_expense(%L, %L, ''Jantar'', 9000, %L, ''2027-02-12'', ''comida'', array[%L, %L]::uuid[])',
    v, test.val('g_jantar'), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')) = 'forbidden', 'participante não edita gasto dos outros');
  perform test.ok(test.err(format('select public.delete_expense(%L)', test.val('g_jantar'))) = 'forbidden', 'participante não apaga gasto dos outros');

  e := public.save_expense(v, null, 'Táxi até o Recife Antigo', 4500, '00000000-0000-0000-0000-00000000000c',
                           '2027-02-13', 'transporte',
                           array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[]);
  perform test.put('g_taxi', e::text);
  perform test.ok((select paid_by from public.expenses where id = e) = '00000000-0000-0000-0000-00000000000c', 'Bruno lança um gasto que a Carla pagou');
end $$;
reset role;

do $$ declare v uuid := test.val('g_trip')::uuid; e uuid := test.val('g_taxi')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.save_expense(v, e, 'Táxi até o Recife Antigo', 4600, '00000000-0000-0000-0000-00000000000c',
                              '2027-02-13', 'transporte',
                              array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[]);
  perform test.ok((select amount_cents from public.expenses where id = e) = 4600
              and (select count(*) from public.expense_shares where expense_id = e and share_cents = 2300) = 2, 'quem pagou corrige o valor e as partes acompanham');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'expense_updated') = 1, 'edição vai para o histórico');
end $$;
reset role;

do $$ begin
  perform test.ok((select updated_at > created_at from public.expenses where id = test.val('g_taxi')::uuid), 'data de alteração atualizada');
end $$;

do $$ declare v uuid := test.val('g_trip')::uuid; e uuid := test.val('g_taxi')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.save_expense(v, e, 'Táxi até o Recife Antigo', 4600, '00000000-0000-0000-0000-00000000000c',
                              '2027-02-13', 'transporte',
                              array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[]);
  perform test.ok(true, 'quem organiza edita gasto de qualquer pessoa');
end $$;
reset role;

-- Validações ------------------------------------------------------------------------
do $$
declare
  v uuid := test.val('g_trip')::uuid;
  other uuid;
  base text;
begin
  other := (select id from public.trips where name = 'Fim de semana');
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  base := 'select public.save_expense(%L, %s, %L, %s, %L, %L, %L, %s%s)';

  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado', 'array[]::uuid[]', '')) = 'empty_split', 'dividir com ninguém é recusado');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado', 'null', '')) = 'empty_split', 'lista vazia é recusada');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'', ''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'invalid_participant', 'pessoa repetida na divisão é recusada');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'', ''00000000-0000-0000-0000-00000000000d'']::uuid[]', '')) = 'invalid_participant', 'não divide com quem é de fora');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000d', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'invalid_participant', 'quem pagou precisa estar na viagem');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 0, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'invalid_amount', 'valor zero é recusado');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 100000001, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'invalid_amount', 'valor acima de R$ 1 milhão é recusado');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 'null', '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'mercado',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'invalid_amount', 'gasto sem valor é recusado');
  perform test.ok(test.err(format(base, v, 'null', 'Pousada', 10000, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'hospedagem',
    'array[''00000000-0000-0000-0000-00000000000a'', ''00000000-0000-0000-0000-00000000000b'']::uuid[]', ', array[5000, 4000]::bigint[]')) = 'shares_mismatch', 'partes que não somam o total são recusadas');
  perform test.ok(test.err(format(base, v, 'null', 'Pousada', 10000, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'hospedagem',
    'array[''00000000-0000-0000-0000-00000000000a'', ''00000000-0000-0000-0000-00000000000b'']::uuid[]', ', array[11000, -1000]::bigint[]')) = 'shares_mismatch', 'parte negativa é recusada');
  perform test.ok(test.err(format(base, v, 'null', 'Pousada', 10000, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'hospedagem',
    'array[''00000000-0000-0000-0000-00000000000a'', ''00000000-0000-0000-0000-00000000000b'']::uuid[]', ', array[10000]::bigint[]')) = 'shares_mismatch', 'número de partes diferente do de pessoas é recusado');
  perform test.ok(test.err(format(base, v, 'null', 'Show', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'balada',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) like '%category%', 'categoria inexistente é recusada');
  perform test.ok(test.err(format(base, v, 'null', '   ', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'outro',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) like '%description%', 'descrição vazia é recusada');
  perform test.ok(test.err(format(base, v, 'null', repeat('x', 81), 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'outro',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) like '%description%', 'descrição com mais de 80 letras é recusada');
  perform test.ok(test.err(format(base, v, 'null', 'Água', 500, '00000000-0000-0000-0000-00000000000a', '1999-12-31', 'outro',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) like '%spent_on%', 'data absurda é recusada');
  perform test.ok(test.err(format(base, v, quote_literal(gen_random_uuid()), 'Água', 500, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'outro',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'expense_not_found', 'editar gasto inexistente avisa');
  perform test.ok(test.err(format(base, other, quote_literal(test.val('g_jantar')), 'Jantar', 10000, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'comida',
    'array[''00000000-0000-0000-0000-00000000000a'']::uuid[]', '')) = 'expense_not_found', 'gasto não muda de viagem');
  perform test.ok((select count(*) from public.expenses where trip_id = v) = 2, 'nenhuma tentativa recusada deixou gasto pela metade');
end $$;
reset role;

-- Valores diferentes e centavos -----------------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; e uuid; f uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  e := public.save_expense(v, null, 'Pousada Amparo', 90000, '00000000-0000-0000-0000-00000000000a', '2027-02-12', 'hospedagem',
                           array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
                                 '00000000-0000-0000-0000-00000000000c']::uuid[],
                           array[30000, 40000, 20000]::bigint[]);
  perform test.put('g_pousada', e::text);
  perform test.ok((select split_mode from public.expenses where id = e) = 'valores'
              and (select share_cents from public.expense_shares where expense_id = e and user_id = '00000000-0000-0000-0000-00000000000b') = 40000, 'cada pessoa com o valor digitado');

  f := public.save_expense(v, null, 'Picolé', 1001, '00000000-0000-0000-0000-00000000000a', '2027-02-13', 'comida',
                           array['00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b']::uuid[]);
  perform test.ok((select share_cents from public.expense_shares where expense_id = f and user_id = '00000000-0000-0000-0000-00000000000b') = 501
              and (select share_cents from public.expense_shares where expense_id = f and user_id = '00000000-0000-0000-0000-00000000000c') = 500, 'sem quem pagou na divisão, o centavo segue a ordem fixa');
  perform public.delete_expense(f);
  perform test.ok((select count(*) from public.expense_shares where expense_id = f) = 0, 'apagar o gasto apaga as partes');
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'expense_deleted') = 1, 'gasto apagado vai para o histórico');
end $$;
reset role;

do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.ok(public.member_balance(v, '00000000-0000-0000-0000-00000000000a') = 66666
              and public.member_balance(v, '00000000-0000-0000-0000-00000000000b') = -45633
              and public.member_balance(v, '00000000-0000-0000-0000-00000000000c') = -21033, 'saldos com os três gastos');
  perform test.ok((select sum(public.member_balance(v, user_id)) from public.trip_members where trip_id = v) = 0, 'a soma dos saldos é zero');
end $$;

-- Ninguém sai devendo ----------------------------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform test.ok(test.err(format('select public.remove_member(%L, %L)', v, '00000000-0000-0000-0000-00000000000b')) = 'pending_balance', 'não remove quem tem conta a acertar');
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.leave_trip(%L)', v)) = 'pending_balance_self', 'não sai quem tem conta a acertar');
end $$;
reset role;

-- Acertos ------------------------------------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; s uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform test.ok(test.err(format('select public.add_settlement(%L, %L, %L, 1000)', v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')) = 'forbidden', 'quem não está no acerto não registra');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform test.ok(test.err(format('select public.add_settlement(%L, %L, %L, 100)', v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b')) = 'invalid_settlement', 'acerto consigo mesmo é recusado');
  perform test.ok(test.err(format('select public.add_settlement(%L, %L, %L, 100)', v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d')) = 'invalid_participant', 'acerto com quem é de fora é recusado');
  perform test.ok(test.err(format('select public.add_settlement(%L, %L, %L, 0)', v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')) = 'invalid_amount', 'acerto de zero é recusado');

  s := public.add_settlement(v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 45633);
  perform test.put('g_acerto_bruno', s::text);
  perform test.ok((select paid_on is not null and created_by = '00000000-0000-0000-0000-00000000000b' from public.settlements where id = s), 'Bruno registra o Pix que mandou');

  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform test.ok(test.err(format('select public.delete_settlement(%L)', s)) = 'forbidden', 'quem não está no acerto não desfaz');
  perform test.as_user('00000000-0000-0000-0000-00000000000d');
  perform test.ok(test.err(format('select public.delete_settlement(%L)', s)) = 'settlement_not_found', 'quem é de fora não vê o acerto');

  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.delete_settlement(s);
  perform test.ok((select count(*) from public.settlements where id = s) = 0, 'quem registrou desfaz o acerto');
  s := public.add_settlement(v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 45633, '2027-02-18');
  perform test.ok((select paid_on from public.settlements where id = s) = '2027-02-18', 'acerto com a data informada');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  s := public.add_settlement(v, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c', 100);
  perform test.ok(s is not null, 'quem organiza registra acerto entre outras pessoas');
  perform public.delete_settlement(s);
  perform test.ok((select count(*) from public.settlements where id = s) = 0, 'quem organiza desfaz acerto entre outras pessoas');

  s := public.add_settlement(v, '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 21033);
  perform test.put('g_acerto_carla', s::text);
  perform test.ok((select count(*) from public.activity where trip_id = v and kind = 'settlement_added') = 4
              and (select count(*) from public.activity where trip_id = v and kind = 'settlement_deleted') = 2, 'acertos vão para o histórico');
end $$;
reset role;

do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.ok((select bool_and(public.member_balance(v, user_id) = 0) from public.trip_members where trip_id = v), 'depois dos acertos todo mundo fica quite');
end $$;

-- Quem sai com tudo acertado; os gastos com essa pessoa ficam travados -----------------
do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000c');
  perform public.leave_trip(v);
  perform test.ok((select count(*) from public.expenses) = 0, 'Carla sai quite e deixa de ver os gastos');

  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform test.ok((select count(*) from public.expenses where trip_id = v) = 3, 'gastos com a Carla continuam na viagem');
  perform test.ok(test.err(format('select public.save_expense(%L, %L, ''Jantar'', 12000, %L, ''2027-02-12'', ''comida'', array[%L, %L]::uuid[])',
    v, test.val('g_jantar'), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')) = 'expense_locked', 'gasto com quem saiu não muda mais');
  perform test.ok(test.err(format('select public.delete_expense(%L)', test.val('g_taxi'))) = 'expense_locked', 'gasto pago por quem saiu não é apagado');
  perform test.ok(test.err(format('select public.delete_settlement(%L)', test.val('g_acerto_carla'))) = 'settlement_locked', 'acerto com quem saiu não é desfeito');
  perform test.ok(test.err(format('select public.save_expense(%L, null, ''Água'', 500, %L, ''2027-02-14'', ''mercado'', array[%L, %L]::uuid[])',
    v, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c')) = 'invalid_participant', 'não divide gasto novo com quem saiu');
end $$;
reset role;

do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.ok(public.member_balance(v, '00000000-0000-0000-0000-00000000000c') = 0, 'saldo de quem saiu continua zero');
end $$;

-- Apagar a viagem leva os gastos junto ---------------------------------------------
do $$ declare v uuid := test.val('g_trip')::uuid; begin
  perform test.as_user('00000000-0000-0000-0000-00000000000b');
  perform public.leave_trip(v);
  perform test.as_user('00000000-0000-0000-0000-00000000000a');
  perform public.leave_trip(v);
  execute 'reset role';
  perform test.ok((select count(*) from public.trips where id = v) = 0, 'última pessoa sai e a viagem é apagada');
  perform test.ok((select count(*) from public.expenses where trip_id = v) = 0
              and (select count(*) from public.expense_shares where trip_id = v) = 0
              and (select count(*) from public.settlements where trip_id = v) = 0, 'gastos, partes e acertos são apagados junto');
end $$;
reset role;

\echo 'Todos os testes de gastos passaram.'
