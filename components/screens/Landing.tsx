import Link from 'next/link'
import type { Origem } from '@/lib/rotas'
import { buttonClass } from '@/lib/ui'
import { Logo, PinMark } from '../Logo'
import { Rotas } from '../Rotas'
import { TripCard } from '../TripCard'

const ORIGENS: Origem[] = [
  { nome: 'Bia', detalhe: 'São Paulo', tom: 'turquesa' },
  { nome: 'Caio', detalhe: 'BH', tom: 'oceano' },
  { nome: 'Vó Lena', detalhe: 'Recife', tom: 'oceano' },
  { nome: 'Enzo', detalhe: 'Salvador', tom: 'coral' },
]

const EXEMPLO = {
  code: 'TRC',
  name: 'Réveillon em Trancoso',
  destination: 'Trancoso, BA',
  dateLabel: '28 dez → 3 jan',
  dateFrom: '28 dez',
  dateTo: '3 jan',
  timingLabel: 'Faltam 26 dias',
  phase: 'antes' as const,
  cover: 0,
  people: [
    { id: 'exemplo-bia', name: 'Bia Rocha' },
    { id: 'exemplo-caio', name: 'Caio Lima' },
    { id: 'exemplo-lena', name: 'Lena Melo' },
    { id: 'exemplo-enzo', name: 'Enzo Reis' },
  ],
  peopleCount: 7,
}

const PARADAS = [
  {
    titulo: 'Crie a viagem',
    texto: 'Destino, datas e a cor do cartão. O código de três letras sai sozinho.',
  },
  {
    titulo: 'Mande o link no grupo',
    texto: 'Quem abre entra com Google ou e-mail, direto no navegador. Ninguém instala nada.',
  },
  {
    titulo: 'Decidam juntos',
    texto: 'Lugares, roteiro, gastos e reservas no mesmo lugar, à vista de todo mundo que vai.',
  },
]

export function Landing() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-14">
      <header className="flex items-center justify-between pt-[max(env(safe-area-inset-top),18px)]">
        <Logo height={30} />
        <Link href="/entrar" className={buttonClass('link')}>
          Entrar
        </Link>
      </header>

      <main>
        <section className="mt-9 flex flex-col gap-7 md:mt-20 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:grid-rows-[auto_auto] md:gap-x-16 md:gap-y-9">
          <div className="md:col-start-1 md:row-start-1 md:self-end">
            <h1 className="titulo-hero">
              <span className="block">Cada um sai de um canto.</span>
              <span className="block">A viagem é uma só.</span>
            </h1>
            <p className="mt-5 max-w-[36ch] text-[18px] leading-relaxed">
              Crie a viagem, mande o link no grupo e organizem tudo juntos: lugares, roteiro, gastos e
              reservas.
            </p>
          </div>

          <div className="md:col-start-2 md:row-span-2 md:row-start-1 md:self-center">
            <Rotas
              origens={ORIGENS}
              destino={{ nome: 'Trancoso, BA', detalhe: '28 dez → 3 jan' }}
              formaPino
              animar
              rotulo="Quatro rotas saindo de São Paulo, Belo Horizonte, Recife e Salvador se juntam e formam o pino de Trancoso."
              className="mx-auto max-w-[460px]"
            />
          </div>

          <div className="md:col-start-1 md:row-start-2 md:self-start">
            <Link
              href={`/entrar?next=${encodeURIComponent('/viagens/nova')}`}
              className={buttonClass('primary', 'w-full sm:w-auto', 'lg')}
            >
              Criar uma viagem
            </Link>
            <p className="mt-3 text-[15px] text-nevoa">Entre com Google ou e-mail. Sem senha.</p>
          </div>
        </section>

        <section
          aria-labelledby="como-funciona"
          className="mt-20 grid gap-8 md:mt-28 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-16"
        >
          <div>
            <h2 id="como-funciona" className="titulo-pagina">
              Como funciona
            </h2>
            <p className="mt-3 max-w-[34ch] text-[17px] text-nevoa">
              Do convite no WhatsApp até a volta, cada etapa fica no link da viagem.
            </p>
          </div>

          <ol>
            {PARADAS.map((parada, index) => {
              const ultima = index === PARADAS.length - 1
              return (
                <li key={parada.titulo} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-x-4 pb-9 last:pb-0">
                  {ultima ? null : (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-[14.5px] top-8 w-[3px] rounded-full bg-turquesa"
                    />
                  )}
                  <span aria-hidden="true" className="grid h-8 w-8 place-items-center">
                    {ultima ? (
                      <PinMark size={30} />
                    ) : (
                      <span className="h-4 w-4 rounded-full border-[3.5px] border-turquesa bg-espuma" />
                    )}
                  </span>
                  <div className="pt-0.5">
                    <h3 className="titulo-secao">{parada.titulo}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-nevoa">{parada.texto}</p>
                    {index === 0 ? <TripCard data={EXEMPLO} className="mt-5 max-w-md" /> : null}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      </main>

      <footer className="mt-20 flex items-center gap-3 border-t border-linha pt-6 text-[14px] text-nevoa">
        <PinMark size={20} />
        Viajaí — viagens em família e com os amigos.
      </footer>
    </div>
  )
}
