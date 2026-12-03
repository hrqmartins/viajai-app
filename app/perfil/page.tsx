import type { Metadata } from 'next'
import { BackBar } from '@/components/Bars'
import { IconLogOut } from '@/components/icons'
import { ProfileForm } from '@/components/screens/ProfileForm'
import { SubmitButton } from '@/components/SubmitButton'
import { requireUser } from '@/lib/auth'
import { getProfile } from '@/lib/data'
import { cardClass } from '@/lib/ui'
import { signOut, updateProfile } from './actions'

export const metadata: Metadata = { title: 'Seu perfil' }

export default async function ProfilePage() {
  const user = await requireUser('/perfil')
  const profile = await getProfile(user.id)

  return (
    <>
      <BackBar href="/viagens" label="Viagens" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Seu perfil</h1>
        <ProfileForm
          action={updateProfile}
          defaults={{
            display_name: profile?.display_name ?? '',
            pix_key: profile?.pix_key ?? '',
          }}
        />

        <section className={`${cardClass} mt-12 p-5`}>
          <p className="text-[15px] text-nevoa">
            Conectado como <span className="font-bold text-oceano">{user.email ?? 'sua conta'}</span>
          </p>
          <form action={signOut} className="mt-4">
            <SubmitButton variant="ghost" pendingLabel="Saindo…">
              <IconLogOut className="h-4 w-4" />
              Sair da conta
            </SubmitButton>
          </form>
        </section>
      </main>
    </>
  )
}
