import type { ReactElement } from 'react'
import { Link2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { mentionsHeadline } from '../../../model/hub'

/**
 * Shown as the project opens when records mention its name but are not tied to it: «5 записів згадують «назва»»,
 * one short line under it, «Переглянути» (the «Пов’язане» tab with the list) and «Зв’язати всі». Nothing is linked
 * until one of them is pressed. The buttons stand under the text and move to its right only where the row has room
 * for both (a container query on the block itself: the 600px sheet keeps them under); a long name ends with «…».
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
  const headline = mentionsHeadline(count, name)
  return (
    <div className="@container/notice" role="status" data-suggestions-notice>
      <Item
        variant="muted"
        size="sm"
        className="flex-col flex-nowrap items-stretch gap-3 @2xl/notice:flex-row @2xl/notice:items-center"
      >
        <ItemContent className="min-w-0 flex-none gap-1 @2xl/notice:flex-[1_1_6rem]">
          {/* The icon on the headline's own line, centred on it; the caption under the text, not under the icon. */}
          <ItemTitle className="w-full">
            <Link2 aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate" title={headline}>
              {headline}
            </span>
          </ItemTitle>
          <ItemDescription className="pl-6 text-caption">
            Ще не пов’язані з проєктом
          </ItemDescription>
        </ItemContent>
        <ItemActions className="pl-6 @2xl/notice:pl-0">
          <Button size="xs" variant="outline" onClick={onReview}>
            Переглянути
          </Button>
          <Button size="xs" variant="outline" disabled={linking} onClick={onLinkAll}>
            {linking && <Spinner />} Зв’язати всі
          </Button>
        </ItemActions>
      </Item>
    </div>
  )
}
