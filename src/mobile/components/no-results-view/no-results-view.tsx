import type { ReactElement } from 'react'
import { RotateCcw, SearchX } from 'lucide-react'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'

/**
 * Vault's `NoResults` on the phone: nothing under the search or the filters — what narrowed it, and «Скинути
 * фільтри». Drawn like `EmptyView` (no 3D picture).
 */
export function NoResultsView({
  search,
  filtered,
  onReset
}: {
  search: string
  /** A filter besides the search is on. */
  filtered: boolean
  onReset: () => void
}): ReactElement {
  return (
    <Empty className="flex-1 justify-center py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-14 rounded-full bg-foreground/7">
          <SearchX className="size-6 text-muted-foreground" />
        </EmptyMedia>
        <EmptyTitle className="text-lead font-medium">Нічого не знайдено</EmptyTitle>
        <EmptyDescription className="text-body">{noResultsHint(search, filtered)}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="soft" size="lg" onClick={onReset}>
          <RotateCcw /> Скинути фільтри
        </Button>
      </EmptyContent>
    </Empty>
  )
}
