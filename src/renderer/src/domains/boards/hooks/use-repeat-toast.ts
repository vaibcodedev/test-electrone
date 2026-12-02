import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { ENTITY_META } from '@shared/entity-types'
import type { CardRepeatOutcome } from '@shared/domain/boards'
import { fmtDay, fmtTitle, plural } from '@/lib/format/format'
import { hasTime } from '../model/due'

const dueText = (ts: number): string =>
  hasTime(ts) ? `${fmtDay(ts)} о ${format(ts, 'HH:mm')}` : fmtDay(ts)

/**
 * Tells about the next card of a repeating series after a move into «Готово»: its date and «Відкрити». The outcome
 * may be missing — an older main returned nothing from a move.
 */
export function useRepeatToast(): (outcome: CardRepeatOutcome | void | null | undefined) => void {
  const navigate = useNavigate()
  return useCallback(
    (outcome) => {
      const spawned = outcome?.spawned ?? []
      const blocked = outcome?.blocked ?? []
      if (spawned.length === 1) {
        const next = spawned[0]
        toast.success(`Наступна картка — ${dueText(next.dueAt)}`, {
          description: fmtTitle(next.title),
          action: { label: 'Відкрити', onClick: () => navigate(ENTITY_META.card.route(next.id)) }
        })
      } else if (spawned.length > 1) {
        toast.success(
          `Створено ${spawned.length} ${plural(spawned.length, ['наступну картку', 'наступні картки', 'наступних карток'])}`,
          {
            description: spawned
              .map((s) => `${fmtTitle(s.title)} — ${dueText(s.dueAt)}`)
              .join('; '),
            action: {
              label: 'Відкрити',
              onClick: () => navigate(ENTITY_META.card.route(spawned[0].id))
            }
          }
        )
      }
      if (blocked.length) {
        toast.warning('Наступну картку не створено', {
          description: `На дошці немає колонки для нових карток — усі позначені «Готово». Додайте колонку й перенесіть «${fmtTitle(blocked[0])}» у «Готово» ще раз.`,
          duration: 10_000
        })
      }
    },
    [navigate]
  )
}
