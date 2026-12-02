import type { ReactElement, Ref } from 'react'
import { Link2Off } from 'lucide-react'
import { ENTITY_TYPES } from '@shared/entity-types'
import { ENTITY_ICON } from '@/app/navigation'
import { CHIP_ICON } from './markdown-editor-model'

/** The type icons the link chips of a MarkdownEditor copy (lucide, rendered once per field, hidden). */
export function LinkChipIcons({ ref }: { ref: Ref<HTMLDivElement> }): ReactElement {
  return (
    <div ref={ref} hidden>
      {ENTITY_TYPES.map((type) => {
        const Icon = ENTITY_ICON[type]
        return <Icon key={type} data-icon-for={type} aria-hidden className={CHIP_ICON} />
      })}
      <Link2Off data-icon-for="missing" aria-hidden className={CHIP_ICON} />
    </div>
  )
}
