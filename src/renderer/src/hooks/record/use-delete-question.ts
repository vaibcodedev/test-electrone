import { useCallback, useEffect, useRef, useState } from 'react'
import type { EntityRef } from '@shared/domain/common'
import type { ImpactItem, TrashItem } from '@shared/domain/system'
import { api } from '@/api/client'
import { reportError } from '@/api/errors'
import {
  deleteTitle,
  emptyTrashText,
  purgeImpactText,
  trashImpactText
} from '@/lib/format/delete-impact'

/** The question a delete asks (the words of `lib/format/delete-impact.ts`). */
export interface DeleteQuestion {
  title: string
  description: string
  confirmLabel: string
}

/**
 * Asked at the moment of the click, not kept warm: a record's impact would be re-read after every save. A main that
 * doesn't know the method yet (dev not restarted) or fails answers «nothing»: the trash still has «Відновити».
 */
async function impactOf(ref?: EntityRef): Promise<ImpactItem[]> {
  try {
    return await api.trash.impact(ref ? { type: ref.type, id: ref.id } : undefined)
  } catch (e) {
    reportError(e, 'delete-impact')
    return []
  }
}

/** «У кошик»: a question only when something goes along or stays without the record; null — trash at once. */
export async function trashQuestion(ref: EntityRef): Promise<DeleteQuestion | null> {
  const description = trashImpactText(ref.type, await impactOf(ref))
  return description ? { title: deleteTitle(ref.type), description, confirmLabel: 'У кошик' } : null
}

/** «Видалити назавжди?» of a record in the trash: always asked. */
export async function purgeQuestion(
  item: Pick<TrashItem, 'type' | 'id' | 'title'>
): Promise<DeleteQuestion> {
  return {
    title: 'Видалити назавжди?',
    description: purgeImpactText(item.type, item.title, await impactOf(item)),
    confirmLabel: 'Видалити назавжди'
  }
}

/** «Очистити кошик?»: always asked, with what goes along with everything in it. */
export async function emptyTrashQuestion(total: number): Promise<DeleteQuestion> {
  return {
    title: 'Очистити кошик?',
    description: emptyTrashText(total, await impactOf()),
    confirmLabel: 'Очистити кошик'
  }
}

/** Props of a controlled `Confirm` (spread them onto it). */
export interface DeleteConfirmProps extends DeleteQuestion {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/**
 * A delete button's question, asked after main says what goes along: `ask(trashQuestion(ref), run)` runs at once
 * when there is nothing to ask, else opens the dialog (render `<Confirm {...confirm} />`). A question that arrives
 * after its button unmounted (another record opened) is dropped; the plain delete still runs — it was clicked.
 * The question stays after closing, so the dialog fades out with its words.
 */
export function useDeleteQuestion(): {
  ask: (question: Promise<DeleteQuestion | null>, run: () => void) => void
  confirm: DeleteConfirmProps | null
} {
  const [asked, setAsked] = useState<{ question: DeleteQuestion; run: () => void } | null>(null)
  const [open, setOpen] = useState(false)
  const mounted = useRef(true)
  const pending = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  // One function for the component's life: list tiles kept between renders (memo rows) hold it.
  const ask = useCallback((question: Promise<DeleteQuestion | null>, run: () => void): void => {
    // A second click while main answers the first is the same click.
    if (pending.current) return
    pending.current = true
    void question.then((q) => {
      pending.current = false
      if (!q) return run()
      if (!mounted.current) return
      setAsked({ question: q, run })
      setOpen(true)
    })
  }, [])
  return {
    ask,
    confirm: asked && { ...asked.question, open, onOpenChange: setOpen, onConfirm: asked.run }
  }
}
