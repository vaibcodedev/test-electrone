import { useContext } from 'react'
import { CardTemplatesContext, type CardTemplatesValue } from '../model/card-templates'

/** The board's templates; null outside a board page (a story, the calendar of all boards). */
export function useCardTemplates(): CardTemplatesValue | null {
  return useContext(CardTemplatesContext)
}
