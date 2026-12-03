'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import type { LoginState } from '@/lib/action-state'
import { alertClass, buttonClass, hintClass, inputClass, labelClass } from '@/lib/ui'
import { IconGoogleG, IconMail } from '../icons'
import { Logo } from '../Logo'
import { SubmitButton } from '../SubmitButton'

type LoginAction = (state: LoginState, formData: FormData) => Promise<LoginState>

export function LoginScreen({
  next,
  notice,
  googleAction,
  sendAction,
  verifyAction,
}: {
  next: string
  notice: string | null
  googleAction: (formData: FormData) => Promise<void>
  sendAction: LoginAction
  verifyAction: LoginAction
}) {
  const [sent, sendFormAction] = useActionState(sendAction, null)
  const [verified, verifyFormAction] = useActionState(verifyAction, null)
  const [changingEmail, setChangingEmail] = useState(false)

  // Quando chega a resposta de um novo envio, volta para a tela do código.
  useEffect(() => {
    setChangingEmail(false)
  }, [sent])

  const showCode = sent?.step === 'code' && !changingEmail
  const email = sent?.email ?? ''
  const joiningTrip = next.startsWith('/convite/')
  const creatingTrip = next === '/viagens/nova'

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10">
      <div className="pt-[max(env(safe-area-inset-top),18px)]">
        <Link href="/" className="-m-1.5 inline-block rounded-xl p-1.5" aria-label="Viajaí, início">
          <Logo height={28} />
        </Link>
      </div>

      <section className="mt-12">
        <h1 className="titulo-pagina">
          {joiningTrip
            ? 'Entre para aceitar o convite'
            : creatingTrip
              ? 'Entre para criar a viagem'
              : 'Entre para planejar com o grupo'}
        </h1>
        <p className="mt-3 text-[17px] leading-relaxed text-nevoa">
          Use sua conta Google ou receba um link no e-mail. Não precisa criar senha.
        </p>

        {notice ? (
          <p role="alert" className={`${alertClass.erro} mt-6`}>
            {notice}
          </p>
        ) : null}

        {showCode ? (
          <form action={verifyFormAction} className="mt-8">
            <div className="flex items-start gap-3 rounded-[22px] bg-turquesa-claro p-4">
              <IconMail className="mt-0.5 h-5 w-5 shrink-0 text-turquesa-escuro" />
              <p className="text-[16px] leading-snug">
                Enviamos um link para <strong className="break-all">{email}</strong>. Abra o e-mail
                neste aparelho e toque no link. Se vier um código de 6 dígitos, digite aqui.
              </p>
            </div>

            <label htmlFor="token" className={`${labelClass} mt-6`}>
              Código do e-mail
            </label>
            <input
              id="token"
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              minLength={6}
              maxLength={10}
              required
              className={`${inputClass} mt-2 text-center font-mono text-[24px] tracking-[0.3em]`}
            />
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="next" value={next} />

            {verified?.error ? (
              <p role="alert" className="mt-2 text-[14px] font-bold text-perigo">
                {verified.error}
              </p>
            ) : null}

            <SubmitButton className="mt-4 w-full" pendingLabel="Conferindo…">
              Entrar
            </SubmitButton>
            <button
              type="button"
              onClick={() => setChangingEmail(true)}
              className={buttonClass('link', 'mt-3 w-full')}
            >
              Usar outro e-mail
            </button>
            <p className={`${hintClass} text-center`}>
              Não chegou? Olhe o spam ou espere um minuto e peça de novo.
            </p>
          </form>
        ) : (
          <>
            <form action={googleAction} className="mt-8">
              <input type="hidden" name="next" value={next} />
              <SubmitButton variant="dark" size="lg" className="w-full" pendingLabel="Abrindo o Google…">
                <IconGoogleG className="h-5 w-5" />
                Continuar com Google
              </SubmitButton>
            </form>

            <div className="my-7 flex items-center gap-3 text-[14px] font-bold text-nevoa">
              <span className="h-[1.5px] flex-1 bg-linha" />
              ou pelo e-mail
              <span className="h-[1.5px] flex-1 bg-linha" />
            </div>

            <form action={sendFormAction}>
              <label htmlFor="email" className={labelClass}>
                Seu e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={email}
                placeholder="voce@exemplo.com"
                className={`${inputClass} mt-2`}
              />
              <input type="hidden" name="next" value={next} />

              {sent?.step === 'email' && sent.error ? (
                <p role="alert" className="mt-2 text-[14px] font-bold text-perigo">
                  {sent.error}
                </p>
              ) : null}

              <SubmitButton className="mt-4 w-full" pendingLabel="Enviando…">
                Receber link de acesso
              </SubmitButton>
            </form>
          </>
        )}
      </section>
    </main>
  )
}
