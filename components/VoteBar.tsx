'use client'

import { useOptimistic } from 'react'
import { VOTES, type Vote } from '@/lib/places'
import { IconCheck } from './icons'

type Tally = { myVote: Vote | null; counts: Record<Vote, number> }

const SELECTED: Record<Vote, string> = {
  bora: 'border-turquesa-escuro bg-turquesa-claro',
  talvez: 'border-[#B98A0F] bg-[#FDF1CC]',
  nao: 'border-coral bg-coral-claro',
}

function apply(state: Tally, next: Vote | null): Tally {
  const counts = { ...state.counts }
  if (state.myVote) counts[state.myVote] = Math.max(0, counts[state.myVote] - 1)
  if (next) counts[next] += 1
  return { myVote: next, counts }
}

/**
 * Bora, Talvez ou Não. O voto aparece na hora; tocar de novo no mesmo tira o voto.
 * Se o servidor recusar, volta ao que era quando a página atualizar.
 */
export function VoteBar({
  placeId,
  placeName,
  myVote,
  counts,
  action,
}: {
  placeId: string
  placeName: string
  myVote: Vote | null
  counts: Record<Vote, number>
  action: (formData: FormData) => Promise<void>
}) {
  const [tally, setTally] = useOptimistic<Tally, Vote | null>({ myVote, counts }, apply)

  async function vote(formData: FormData) {
    const chosen = formData.get('vote')
    const next = chosen === tally.myVote ? null : (chosen as Vote)
    setTally(next)
    formData.set('vote', next ?? '')
    await action(formData)
  }

  return (
    <form action={vote}>
      <input type="hidden" name="place_id" value={placeId} />
      <div role="group" aria-label={`Seu voto para ${placeName}`} className="grid grid-cols-3 gap-2">
        {VOTES.map((option) => {
          const active = tally.myVote === option.id
          return (
            <button
              key={option.id}
              type="submit"
              name="vote"
              value={option.id}
              aria-pressed={active}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] text-[15px] font-bold text-oceano transition-colors ${
                active ? SELECTED[option.id] : 'border-linha bg-papel hover:border-oceano/40'
              }`}
            >
              {active ? <IconCheck className="h-4 w-4" /> : null}
              {option.label}
              <span className={`tabular-nums ${active ? '' : 'font-normal text-nevoa'}`}>{tally.counts[option.id]}</span>
            </button>
          )
        })}
      </div>
    </form>
  )
}
