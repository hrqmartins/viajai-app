import Link from 'next/link'
import { Logo, PinMark } from '@/components/Logo'
import { buttonClass } from '@/lib/ui'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-12">
      <div className="pt-[max(env(safe-area-inset-top),18px)]">
        <Logo height={28} />
      </div>
      <section className="mt-14">
        <PinMark size={56} pontilhado className="text-nevoa/60" />
        <h1 className="titulo-pagina mt-6">Não encontramos essa página</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-nevoa">
          Se era uma viagem, ela pode ter sido apagada ou você não participa dela. Peça um convite para
          quem organiza.
        </p>
        <Link href="/viagens" className={buttonClass('primary', 'mt-8')}>
          Ir para suas viagens
        </Link>
      </section>
    </main>
  )
}
