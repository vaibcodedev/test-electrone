import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ENTITY_META } from '@shared/entity-types'
import { useApiMutation } from '@/api/query'
import { fmtTitle } from '@/lib/format/format'

/**
 * «Нова картка з шаблону» into a column: the card is made filled in, the toast offers to open it (`onOpen` — the
 * board's own card sheet; without it the card's route).
 */
export function useCardFromTemplate(
  columnId: string,
  onOpen?: (cardId: string) => void
): (templateId: string) => void {
  const navigate = useNavigate()
  const create = useApiMutation('cards', 'fromTemplate', {
    onSuccess: (card) =>
      toast.success('Картку створено з шаблону', {
        description: fmtTitle(card.title),
        action: {
          label: 'Відкрити',
          onClick: () => (onOpen ? onOpen(card.id) : void navigate(ENTITY_META.card.route(card.id)))
        }
      })
  })
  const { mutate } = create
  return useCallback((templateId) => mutate({ columnId, templateId }), [mutate, columnId])
}
