import { memo, type ReactElement } from 'react'
import { countLabel } from '@/lib/format/format'

/**
 * The page's record count beside its title («Дошки 12»): one line less above the list than a subtitle with the
 * number (docs/design-system.md §10). Muted, proportional digits (tabular ones in the display face spread «11» into
 * «1 1»); `hasMore` — more pages to load: «60+». A screen reader hears «, 12 дошок».
 */
export const TitleCount = memo(function TitleCount({
  n,
  hasMore = false,
  forms
}: {
  n: number
  hasMore?: boolean
  /** One, few, many: ['дошка', 'дошки', 'дошок']. */
  forms: [string, string, string]
}): ReactElement {
  return (
    <>
      {' '}
      <span aria-hidden className="whitespace-nowrap text-muted-foreground">
        {hasMore ? `${n}+` : n}
      </span>
      <span className="sr-only">{`, ${countLabel(n, hasMore, forms)}`}</span>
    </>
  )
})
