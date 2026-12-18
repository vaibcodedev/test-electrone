import { Children, type ReactElement, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Check } from 'lucide-react'
import type { EntityRef } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { CardTitle } from '@/components/ui/card'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { useRecordCard } from './record-card-context'
import { CLAMP, TITLE_TYPE } from './record-card-model'
import { useCardLink } from './use-card-link'

/**
 * The card's name, always first and always readable (never grey). With `to` or `onOpen` it becomes the card's
 * stretched link (useCardLink): the whole card opens the record, the accessible name is the title itself.
 * `entity` adds ★ when the record is in «Обране». Long titles stop at two lines (one in `compact`).
 */
export function RecordCardTitle({
  to,
  onOpen,
  entity,
  className,
  children
}: {
  /** Route of the record (a page of its own). */
  to?: string
  /** Opens the record in place (`?open=`, a sheet). */
  onOpen?: () => void
  entity?: EntityRef
  className?: string
  children: ReactNode
}): ReactElement {
  const { layout, accent, selected } = useRecordCard()
  const link = useCardLink()
  // The whole name on hover: a clamped title loses its end (the root lifts `[title]` above the stretched link).
  // The name is the text children: a mark inline before it (a kanban card's priority dot) stays out of it.
  const name = Children.toArray(children)
    .filter((c) => typeof c === 'string' || typeof c === 'number')
    .join('')
  const text = (
    <span title={name || undefined} className={cn(CLAMP[layout].title, 'text-left')}>
      {children}
    </span>
  )
  const interactive = to !== undefined || onOpen !== undefined
  // The type goes on the control too: the button's own `text-body font-medium` would win over inheritance.
  const type = cn(
    'leading-tight transition-colors duration-150 ease-soft',
    TITLE_TYPE[layout],
    className
  )
  return (
    <CardTitle
      data-slot="record-card-title"
      className={cn(
        '[grid-area:title] flex min-w-0 items-start gap-1.5',
        // A one-line row: the title sits on the middle of the row, level with the status and «⋯» beside it.
        layout === 'compact' && 'self-center',
        type
      )}
    >
      {interactive ? (
        // A link-title: never underlined — the whole card answers the pointer (fill + ring), see record-card-model.ts.
        // `translate-none`, not the button's press shift: any `translate` makes the link the containing block of its
        // ::after, the stretched area shrank to the title on mousedown and the click landed outside it.
        <Button
          asChild
          variant="link"
          {...link}
          className={cn(
            'min-w-0 shrink justify-start whitespace-normal text-current no-underline hover:no-underline active:translate-none',
            type,
            link.className
          )}
        >
          {to !== undefined ? (
            <Link to={to}>{text}</Link>
          ) : (
            <button type="button" onClick={onOpen}>
              {text}
            </button>
          )}
        </Button>
      ) : (
        text
      )}
      {entity && (
        <FavoriteMark entity={entity} onInk={accent === 'ink'} className="h-[1lh] items-center" />
      )}
      {/* Selected is said in words and a mark, not by the colour of the card alone. */}
      {selected && (
        // 1lh = one line of the title: the mark centres on the first line, however long the name wraps.
        <span className="flex h-[1lh] shrink-0 items-center">
          <Check aria-hidden data-slot="record-card-selected" className="size-4" />
        </span>
      )}
    </CardTitle>
  )
}
