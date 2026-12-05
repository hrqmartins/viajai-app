<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/viajai-logo-escuro.svg">
    <img src="docs/marca/viajai-logo.svg" alt="Viajaí" width="300">
  </picture>
</p>

<h3 align="center">Cada um sai de um canto. A viagem é uma só.</h3>

<p align="center">
  Organizador de viagens em grupo para a família e os amigos.<br>
  Um link no grupo do WhatsApp e todo mundo planeja junto, direto no navegador.
</p>

<p align="center">
  <a href="https://viajai-sigma.vercel.app"><strong>viajai-sigma.vercel.app</strong></a>
</p>

<p align="center">
  <img src="docs/marca/rotas.svg" alt="Quatro rotas saindo de lugares diferentes se juntam e formam o pino do Viajaí" width="560">
</p>

---

## O que é

Toda viagem em grupo começa igual: um grupo no WhatsApp, cem links soltos, ninguém sabe quem pagou o quê. O Viajaí junta tudo numa página por viagem. Quem organiza cria a viagem, manda o link no grupo e cada pessoa entra com a conta Google ou com o e-mail, sem instalar nada.

## O que já funciona

- **Login** com conta Google ou link no e-mail (sem senha).
- **Suas viagens**: cada viagem é um cartão na cor que o grupo escolheu, com o código do destino em três letras, o trecho de ida e volta, quem vai e a contagem regressiva.
- **Criar e editar viagem**: o cartão se monta enquanto você preenche.
- **Convite por link**: vale 7 dias, vai direto para o WhatsApp e mostra uma prévia com o nome da viagem e as rotas do grupo. Quem organiza pode gerar um link novo ou desativar o atual.
- **Pessoas**: quem organiza e quem participa, chave Pix de cada um com botão de copiar, tornar organizador, remover e sair. A viagem nunca fica sem organizador.
- **Gastos e Pix**: cada um lança o que pagou e escolhe com quem dividir, igual para todos ou com valores diferentes. O Viajaí mostra o saldo de cada pessoa e o caminho com menos Pix para todo mundo ficar quite, com a chave de quem recebe e o **Pix Copia e Cola já com o valor**. Quem pagou marca "Já paguei" e o saldo se ajusta.
- **Lugares**: cole o link de um post do Instagram, de um vídeo do TikTok, do Google Maps ou de qualquer site e o lugar entra na lista com nome, foto e pino no mapa, quando o link deixa ler. Cada pessoa vota **Bora**, **Talvez** ou **Não**, e o mais votado ganha o selo de favorito do grupo. No Android, dá para mandar o link direto do Instagram ou do TikTok pelo botão Compartilhar, depois de instalar o app.
- **Roteiro**: os lugares do grupo entram nos dias da viagem, com horário se quiser. Cada dia mostra as paradas na ordem, no mapa e com a distância entre elas, e abre a rota inteira no Google Maps. Os mais votados aparecem primeiro na hora de encaixar.
- **Reservas**: voo, hospedagem, carro, ônibus ou barco e ingressos com código (com botão de copiar), datas, horários, local, link e o PDF ou a foto do voucher. Hospedagem mostra quantas noites; o que já passou desce para o fim.
- **Listas**: a lista da viagem, com quem leva cada coisa ("Eu levo") e quanto já está pronto, e a sua lista pessoal, que só você vê.
- **Perfil**: nome e chave Pix, visível só para quem viaja com você.
- **Instalável** na tela inicial do celular.

## Identidade

<img src="docs/marca/viajai-icone.svg" alt="Ícone do app" width="72" align="right">

O símbolo é um pino desenhado por duas rotas, turquesa e coral, que se encontram no topo: gente saindo de lugares diferentes para o mesmo destino. A ideia volta no app inteiro, nas rotas da página inicial, no convite e no roteiro.

| Cor | Hex | Uso |
| --- | --- | --- |
| Turquesa | `#10A5A0` | Marca e superfícies de destaque |
| Coral | `#FF6B45` | Ação principal e acento do "í" |
| Oceano | `#0C3B45` | Texto e fundos escuros |
| Espuma | `#F5F9F8` | Fundo |

Títulos em [Gabarito](https://fonts.google.com/specimen/Gabarito), texto em [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) e chaves Pix em Atkinson Hyperlegible Mono, para ninguém confundir 0 com O. A geometria da marca fica em [`lib/rotas.ts`](lib/rotas.ts); logo, ícones do app e a imagem do convite saem dela.

## Tecnologia

- [Next.js 16](https://nextjs.org) (App Router, Server Actions) e React 19
- [Supabase](https://supabase.com): Postgres com Row Level Security e login
- [Tailwind CSS 4](https://tailwindcss.com)
- Mapinhas dos lugares com os mapas do [OpenStreetMap](https://www.openstreetmap.org/copyright), sem biblioteca de mapa
- [Vercel](https://vercel.com) para publicar, com uma tarefa diária que impede o Supabase gratuito de pausar

## Rodar no computador

Precisa de Node.js 20.9 ou mais novo.

```bash
cp .env.example .env.local   # preencha a URL do projeto e a Publishable key
npm install
npm run dev
```

Abra http://localhost:3000. O `.env.local` fica fora do Git.

## Configurar o Supabase

1. **SQL Editor → New query**: cole e rode, nesta ordem, [`20261202000000_fase1_base.sql`](supabase/migrations/20261202000000_fase1_base.sql), [`20261204120000_gastos.sql`](supabase/migrations/20261204120000_gastos.sql), [`20261205120000_lugares.sql`](supabase/migrations/20261205120000_lugares.sql), [`20261205130000_roteiro.sql`](supabase/migrations/20261205130000_roteiro.sql) e [`20261205140000_reservas.sql`](supabase/migrations/20261205140000_reservas.sql), da pasta `supabase/migrations`. A de lugares cria o bucket `lugares` do Storage, para as fotos, e a de reservas cria o bucket privado `reservas`, para os PDFs.
2. **Project Settings → API Keys**: copie a URL do projeto e a **Publishable key** para o `.env.local` (e para a Vercel).
3. **Authentication → URL Configuration**: Site URL com o endereço do app e, em Redirect URLs, `https://SEU-APP.vercel.app/**` e `http://localhost:3000/**`.
4. **Quem consegue entrar**: sem SMTP próprio, o Supabase só envia e-mail para quem é da equipe do projeto. Para a família e os amigos, ative o **login com Google** (Authentication → Sign In / Providers) ou configure um SMTP (Resend e Brevo têm plano gratuito). Com SMTP, use o template [`supabase/templates/magic_link.html`](supabase/templates/magic_link.html) no e-mail de Magic Link: o link funciona em outro aparelho e o e-mail traz um código de 6 dígitos.

<details>
<summary>Login com Google</summary>

1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto.
2. **APIs & Services → OAuth consent screen**: tipo External, nome do app `Viajaí`.
3. **Credentials → Create credentials → OAuth client ID → Web application**
   - Authorized JavaScript origins: `https://SEU-APP.vercel.app` e `http://localhost:3000`
   - Authorized redirect URI: `https://SEU-PROJETO.supabase.co/auth/v1/callback`
4. No Supabase, **Authentication → Sign In / Providers → Google**: ative e cole o Client ID e o Client secret.

</details>

## Publicar na Vercel

1. Importe este repositório na Vercel (**Add New → Project**).
2. Em **Environment Variables**, cadastre `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Publique. As variáveis `NEXT_PUBLIC_*` entram no app na hora do build: se mudar alguma, faça **Redeploy**.

`CRON_SECRET` é opcional. Sem ele, a rota `/api/keepalive` aceita só o agendador da Vercel.

O plano gratuito da Vercel (Hobby) é para uso pessoal e não comercial, que é o caso do Viajaí.

## Segurança

- **Row Level Security** em todas as tabelas: só quem participa enxerga a viagem, os participantes e os convites.
- Participantes e convites só mudam por funções do banco que conferem quem está pedindo; o app nunca grava direto nessas tabelas.
- Permissões explícitas (`GRANT`) para cada tabela e função.
- Convites com 122 bits aleatórios, validade de 7 dias e um link ativo por viagem.
- A chave Pix de alguém só aparece para quem divide uma viagem com essa pessoa.
- Gastos e acertos também só mudam por funções do banco: a soma das partes é sempre o total, valores ficam em centavos inteiros e só quem lançou, quem pagou ou quem organiza altera um gasto.
- PDFs e fotos das reservas ficam num bucket privado, numa pasta por viagem. Só quem está na viagem envia, e o arquivo abre por um link assinado que vale um minuto.
- A lista pessoal fica escondida pelo próprio banco: nem quem organiza a viagem consegue ler, marcar ou apagar a lista de outra pessoa.
- Ninguém sai nem é removido da viagem com contas a acertar. Os gastos de quem já saiu ficam travados, para o saldo dessa pessoa não mudar depois.
- O Pix Copia e Cola só é montado quando o tipo da chave é inequívoco. Um número de 11 dígitos que pode ser CPF ou celular não vira código, porque errar a chave é mandar dinheiro para outra pessoa.
- Links colados são lidos pelo servidor com cuidado: só `http` e `https` nas portas padrão, nenhum endereço da rede interna (cada redirecionamento é conferido de novo), tempo e tamanho limitados. O app se apresenta como `ViajaiBot`; quando um site pede login, como o Instagram costuma fazer, a pessoa digita o nome do lugar.
- Fotos de lugares ficam no Storage com nome aleatório, numa pasta por viagem, e só quem está na viagem pode enviar ou apagar. A imagem só é aceita se os primeiros bytes forem de JPG, PNG, WebP, GIF ou AVIF. A prévia da foto antes de salvar passa por uma rota do app que só atende quem está logado.
- Sessão validada no servidor com `getClaims()` e redirecionamento depois do login só para caminhos internos.
- Nenhuma chave no repositório: o app usa só a URL do projeto e a chave publicável, lidas das variáveis de ambiente. A senha do banco nunca entra no app.

## Testes do banco

[`supabase/tests/`](supabase/tests) tem 278 verificações das regras acima. Rode num PostgreSQL 15+ vazio, nunca no projeto do Supabase:

```bash
createdb viajai_test
psql -d viajai_test -f supabase/tests/00_supabase_stub.sql
psql -d viajai_test -f supabase/migrations/20261202000000_fase1_base.sql
psql -d viajai_test -f supabase/migrations/20261204120000_gastos.sql
psql -d viajai_test -f supabase/migrations/20261205120000_lugares.sql
psql -d viajai_test -f supabase/migrations/20261205130000_roteiro.sql
psql -d viajai_test -f supabase/migrations/20261205140000_reservas.sql
psql -d viajai_test -f supabase/tests/20_fase1_test.sql
psql -d viajai_test -f supabase/tests/30_gastos_test.sql
psql -d viajai_test -f supabase/tests/40_lugares_test.sql
psql -d viajai_test -f supabase/tests/50_roteiro_test.sql
psql -d viajai_test -f supabase/tests/60_reservas_test.sql
```

## Estrutura

```
app/                      rotas (Next.js App Router)
  entrar/                 login com Google, link e código
  auth/                   retorno do Google e do link do e-mail
  viagens/                suas viagens e nova viagem
  viagens/[id]/(abas)/    lugares, roteiro, gastos, reservas, pessoas
  viagens/[id]/gastos/    lançar e editar gasto
  viagens/[id]/lugares/   colar link, prévia, editar e votar
  viagens/[id]/roteiro/   pôr lugares nos dias
  viagens/[id]/reservas/  nova reserva, editar, abrir o PDF e as listas
  compartilhar/           recebe links do botão Compartilhar do celular
  convite/[token]/        página do convite e imagem do WhatsApp
  perfil/                 nome e chave Pix
  api/keepalive/          tarefa diária
  api/imagem/             prévia da foto de um link, só para quem está logado
components/               cartão da viagem, rotas, logo, telas
lib/                      Supabase, datas, dinheiro, Pix, leitura de links, validação, geometria da marca
supabase/                 migrações, template de e-mail e testes
docs/marca/               logo e ilustrações deste README
proxy.ts                  renova a sessão a cada requisição
```
