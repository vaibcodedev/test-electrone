import type { ReactElement } from 'react'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * An EntityRow while its list loads: the same Item (size, icon circle, title and meta lines) with stubs in the
 * lines, so the real rows take exactly its place.
 */
export function EntityRowSkeleton(): ReactElement {
  return (
    <Item size="xs" aria-hidden>
      <ItemMedia variant="icon" className="bg-foreground/7" />
      <ItemContent className="min-w-0 gap-0.5">
        <ItemTitle className="w-full text-body">
          <Skeleton inline className="h-3.5 w-3/5 rounded-full" />
        </ItemTitle>
        <ItemDescription className="line-clamp-1 text-meta">
          <Skeleton inline className="h-3 w-2/5 rounded-full" />
        </ItemDescription>
      </ItemContent>
    </Item>
  )
}
