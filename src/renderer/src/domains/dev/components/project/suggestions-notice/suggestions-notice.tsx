import type { ReactElement } from 'react'
import { Link2 } from 'lucide-react'
import { plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'

/**
 * Shown as the project opens when records mention its name but are not tied to it: one row with «Переглянути»
 * (the «Пов’язане» tab with the list) and «Зв’язати всі». Nothing is linked until one of them is pressed.
 */
export function SuggestionsNotice({
  name,
  count,
  linking,
  onReview,
  onLinkAll
}: {
  name: string
  count: number
  linking: boolean
  onReview: () => void
  onLinkAll: () => void
}): ReactElement {
  return (
    <Item variant="muted" size="sm" role="status" data-suggestions-notice>
      <ItemMedia variant="icon">
        <Link2 />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="text-body">
          {count} {plural(count, ['запис згадує', 'записи згадують', 'записів згадують'])} «{name}»
        </ItemTitle>
        <ItemDescription className="text-caption">
          Їх ще не пов’язано з проєктом — зв’яжіть, щоб вони були тут.
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap">
        <Button size="xs" variant="outline" onClick={onReview}>
          Переглянути
        </Button>
        <Button size="xs" variant="outline" disabled={linking} onClick={onLinkAll}>
          {linking && <Spinner />} Зв’язати всі
        </Button>
      </ItemActions>
    </Item>
  )
}
