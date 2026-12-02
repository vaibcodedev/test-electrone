import { createContext } from 'react'
import type { CardTemplate } from '@shared/domain/boards'

/** The open board's card templates and the way to the «Шаблони карток» dialog, for its columns and menus. */
export interface CardTemplatesValue {
  boardId: string
  templates: CardTemplate[]
  /** Opens «Шаблони карток»; `create` — straight into a new template. */
  manage: (create?: boolean) => void
}

export const CardTemplatesContext = createContext<CardTemplatesValue | null>(null)
