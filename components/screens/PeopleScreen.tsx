import Link from 'next/link'
import type { ActionState } from '@/lib/action-state'
import { firstName } from '@/lib/trips'
import type { Person, Role } from '@/lib/types'
import { buttonClass, cardClass } from '@/lib/ui'
import { prettyUrl } from '@/lib/urls'
import { ActionForm } from '../ActionForm'
import { Avatar } from '../Avatar'
import { ConfirmSubmit } from '../ConfirmSubmit'
import { CopyButton } from '../CopyButton'
import { IconChevronDown, IconCrown, IconLink } from '../icons'
import { ShareInvite } from '../ShareInvite'
import { SubmitButton } from '../SubmitButton'

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>

export type MemberView = {
  person: Person
  role: Role
  pixKey: string | null
}

export type PeopleActions = {
  createInvite: Action
  revokeInvite: Action
  removeMember: Action
  setRole: Action
  leave: Action
}

function InviteCard({
  tripName,
  invite,
  isOrganizer,
  organizerName,
  actions,
}: {
  tripName: string
  invite: { url: string; daysLeft: number } | null
  isOrganizer: boolean
  organizerName: string
  actions: PeopleActions
}) {
  if (!invite) {
    return (
      <div className={`${cardClass} p-5`}>
        <p className="text-[16px] leading-relaxed">
          {isOrganizer
            ? 'Nenhum link de convite ativo. Crie um para chamar mais gente.'
            : `Nenhum link de convite ativo. Peça para ${organizerName} criar um.`}
        </p>
        {isOrganizer ? (
          <ActionForm action={actions.createInvite} className="mt-4">
            <SubmitButton pendingLabel="Criando…">Criar link de convite</SubmitButton>
          </ActionForm>
        ) : null}
      </div>
    )
  }

  return (
    <div className={`${cardClass} p-5`}>
      <p className="text-[16px] leading-relaxed">Mande no grupo. Quem abrir o link entra na viagem.</p>
      <div className="mt-4 flex items-center gap-2 rounded-2xl bg-turquesa-claro px-3.5 py-3">
        <IconLink className="h-4 w-4 shrink-0 text-turquesa-escuro" />
        <span className="min-w-0 flex-1 truncate font-mono text-[14px]" title={invite.url}>
          {prettyUrl(invite.url)}
        </span>
      </div>
      <ShareInvite url={invite.url} tripName={tripName} />
      <p className="mt-3 text-[14px] text-nevoa">
        {invite.daysLeft <= 1 ? 'Vale até amanhã.' : `Vale por mais ${invite.daysLeft} dias.`}
      </p>

      {isOrganizer ? (
        <div className="mt-3 flex flex-wrap items-start gap-x-6 border-t border-linha pt-2">
          <ActionForm action={actions.createInvite}>
            <SubmitButton variant="link" pendingLabel="Gerando…">
              Gerar link novo
            </SubmitButton>
          </ActionForm>
          <ActionForm action={actions.revokeInvite}>
            <ConfirmSubmit variant="link" label="Desativar link" confirmLabel="Desativar" />
          </ActionForm>
        </div>
      ) : null}
    </div>
  )
}

function MemberItem({
  member,
  isMe,
  canManage,
  canStepDown,
  actions,
}: {
  member: MemberView
  isMe: boolean
  canManage: boolean
  canStepDown: boolean
  actions: PeopleActions
}) {
  const { person, role, pixKey } = member
  const organizer = role === 'organizador'

  return (
    <li className="px-4 py-4">
      <div className="flex items-center gap-3">
        <Avatar person={person} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">
            {person.name}
            {isMe ? <span className="font-normal text-nevoa"> (você)</span> : null}
          </p>
          <p className="flex items-center gap-1 text-[14px] text-nevoa">
            {organizer ? <IconCrown className="h-4 w-4 text-coral" /> : null}
            {organizer ? 'Organiza a viagem' : 'Participa'}
          </p>
        </div>
      </div>

      {pixKey ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-espuma py-1 pl-3.5 pr-1">
          <span className="min-w-0 flex-1 truncate font-mono text-[14px]">
            <span className="font-sans font-bold text-nevoa">Pix </span>
            {pixKey}
          </span>
          <CopyButton value={pixKey} compact />
        </div>
      ) : isMe ? (
        <Link href="/perfil" className={buttonClass('link', 'mt-1')}>
          Cadastrar minha chave Pix
        </Link>
      ) : null}

      {canManage && !isMe ? (
        <details className="group mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-full text-[15px] font-bold text-nevoa [&::-webkit-details-marker]:hidden">
            Opções
            <IconChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-1 flex flex-wrap items-start gap-2">
            <ActionForm action={actions.setRole}>
              <input type="hidden" name="user_id" value={person.id} />
              <input type="hidden" name="role" value={organizer ? 'participante' : 'organizador'} />
              <SubmitButton variant="ghost" pendingLabel="Salvando…">
                {organizer ? 'Tirar da organização' : 'Tornar organizador'}
              </SubmitButton>
            </ActionForm>
            <ActionForm action={actions.removeMember}>
              <input type="hidden" name="user_id" value={person.id} />
              <ConfirmSubmit
                label="Remover da viagem"
                confirmLabel={`Remover ${firstName(person.name)}`}
                pendingLabel="Removendo…"
              />
            </ActionForm>
          </div>
        </details>
      ) : null}

      {isMe && canStepDown ? (
        <ActionForm action={actions.setRole} className="mt-2">
          <input type="hidden" name="user_id" value={person.id} />
          <input type="hidden" name="role" value="participante" />
          <SubmitButton variant="link" pendingLabel="Salvando…">
            Deixar de organizar
          </SubmitButton>
        </ActionForm>
      ) : null}
    </li>
  )
}

export function PeopleScreen({
  tripName,
  members,
  myId,
  invite,
  justCreated,
  actions,
}: {
  tripName: string
  members: MemberView[]
  myId: string
  invite: { url: string; daysLeft: number } | null
  justCreated: boolean
  actions: PeopleActions
}) {
  const me = members.find((member) => member.person.id === myId)
  const isOrganizer = me?.role === 'organizador'
  const organizers = members.filter((member) => member.role === 'organizador')
  const onlyMember = members.length === 1
  const soleOrganizer = isOrganizer && organizers.length === 1
  const organizerName = organizers[0] ? firstName(organizers[0].person.name) : 'quem organiza'

  return (
    <div className="mt-7 space-y-9">
      {justCreated ? (
        <p role="status" className="rounded-[22px] bg-coral-claro px-4 py-3.5 text-[16px] font-bold leading-snug">
          Viagem criada. Agora mande o convite no grupo para o pessoal entrar.
        </p>
      ) : null}

      <section aria-labelledby="convite">
        <h1 id="convite" className="titulo-secao mb-3">
          Convite
        </h1>
        <InviteCard
          tripName={tripName}
          invite={invite}
          isOrganizer={isOrganizer}
          organizerName={organizerName}
          actions={actions}
        />
      </section>

      <section aria-labelledby="quem-vai">
        <h2 id="quem-vai" className="titulo-secao mb-3">
          Quem vai <span className="font-sans text-[16px] font-normal text-nevoa">({members.length})</span>
        </h2>
        <ul className={`${cardClass} divide-y divide-linha`}>
          {members.map((member) => (
            <MemberItem
              key={member.person.id}
              member={member}
              isMe={member.person.id === myId}
              canManage={isOrganizer}
              canStepDown={isOrganizer && organizers.length > 1}
              actions={actions}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="sair" className={`${cardClass} p-5`}>
        <h2 id="sair" className="text-[17px] font-bold">
          Sair da viagem
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-nevoa">
          {onlyMember
            ? 'Você é a única pessoa na viagem. Sair apaga a viagem.'
            : soleOrganizer
              ? 'Antes de sair, torne outra pessoa organizadora.'
              : 'Você deixa de ver a viagem. Para voltar, vai precisar de um convite novo.'}
        </p>
        <ActionForm action={actions.leave} className="mt-4">
          <ConfirmSubmit
            label={onlyMember ? 'Sair e apagar a viagem' : 'Sair da viagem'}
            confirmLabel="Confirmar saída"
            pendingLabel="Saindo…"
            disabled={soleOrganizer && !onlyMember}
          />
        </ActionForm>
      </section>
    </div>
  )
}
