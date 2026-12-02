import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { IllustrationName } from '@/components/common/feedback/illustration'

/** One section of the guide's table of contents. */
export interface GuideSection {
  id: string
  title: string
  icon: LucideIcon
  /** Where «Відкрити розділ» leads. */
  route?: string
  /** A 3D picture beside the section text (docs/design-system.md → Иллюстрации). */
  illustration?: IllustrationName
  body: ReactNode
}

export interface Faq {
  /** Anchor without the prefix: /guide#faq-<id> opens and scrolls to it. */
  id: string
  q: string
  a: ReactNode
}
