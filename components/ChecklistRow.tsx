'use client'

import { useOptimistic } from 'react'
import type { ChecklistItemView } from '@/lib/bookings'
import { buttonClass } from '@/lib/ui'
import { Avatar } from './Avatar'
import { IconCheck, IconPlus } from './icons'

type FormAction = (formData: FormData) => Promise<void>

/** Item de lista. Marcar responde na hora; o servidor confirma em seguida. */
export function ChecklistRow({
  item,
  shared,
  setDone,
  claim,
  remove,
}: {
  item: ChecklistItemView
  shared: boolean
  setDone: FormAction
  claim: FormAction
  remove: FormAction
}) {
  const [done, setOptimisticDone] = useOptimistic(item.done, (_current: boolean, next: boolean) => next)

  async function toggle(formData: FormData) {
    setOptimisticDone(!done)
    await setDone(formData)
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <form action={toggle}>
        <input type="hidden" name="item_id" value={item.id} />
        <input type="hidden" name="done" value={done ? '0' : '1'} />
        <button
          type="submit"
          aria-label={done ? `Desmarcar ${item.body}` : `Marcar ${item.body} como pronto`}
          aria-pressed={done}
          className={`grid h-11 w-11 place-items-center rounded-full`}
        >
          <span
            className={`grid h-7 w-7 place-items-center rounded-lg border-2 ${
              done ? 'border-turquesa-escuro bg-turquesa-escuro text-papel' : 'border-linha bg-papel'
            }`}
          >
            {done ? <IconCheck className="h-4 w-4" /> : null}
          </span>
        </button>
      </form>

      <div className="min-w-0 flex-1">
        <p className={`text-[16px] leading-snug ${done ? 'text-nevoa line-through decoration-2' : ''}`}>{item.body}</p>
        {shared && item.assignee ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-nevoa">
            <Avatar person={item.assignee} size={18} />
            {item.mine ? 'Você leva' : `${item.assignee.name.split(/\s+/)[0]} leva`}
          </p>
        ) : null}
      </div>

      {shared && !item.assignee && !done ? (
        <form action={claim}>
          <input type="hidden" name="item_id" value={item.id} />
          <input type="hidden" name="claim" value="1" />
          <button type="submit" className={buttonClass('ghost', 'h-9 whitespace-nowrap px-3 text-[14px]')}>
            Eu levo
          </button>
        </form>
      ) : null}
      {shared && item.canRelease ? (
        <form action={claim}>
          <input type="hidden" name="item_id" value={item.id} />
          <input type="hidden" name="claim" value="0" />
          <button type="submit" className="min-h-11 px-1 text-[13px] font-bold text-nevoa underline underline-offset-4">
            Soltar
          </button>
        </form>
      ) : null}
      {item.canDelete ? (
        <form action={remove}>
          <input type="hidden" name="item_id" value={item.id} />
          <button
            type="submit"
            aria-label={`Apagar ${item.body}`}
            className="grid h-11 w-9 place-items-center rounded-full text-nevoa hover:text-perigo"
          >
            <IconPlus className="h-4 w-4 rotate-45" />
          </button>
        </form>
      ) : null}
    </li>
  )
}
