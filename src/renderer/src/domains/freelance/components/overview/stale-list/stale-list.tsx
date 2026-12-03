import type { ReactElement } from 'react'
import type { Proposal } from '@shared/domain/freelance'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { sentLabel } from '../../../model/proposal-labels'

/** Proposals without a reply for a while (the first 8): a row opens the proposal. */
export function StaleList({
  items,
  platformName,
  now,
  onOpen
}: {
  items: Proposal[]
  platformName: (id: string | null) => string | undefined
  now: number
  onOpen: (p: Proposal) => void
}): ReactElement {
  return (
    <ItemGroup className="gap-1.5">
      {items.slice(0, 8).map((p) => (
        <Item key={p.id} asChild size="xs" variant="muted" className="bg-card">
          <button type="button" className="w-full text-left" onClick={() => onOpen(p)}>
            <ItemContent className="min-w-0">
              <ItemTitle className="w-full truncate font-normal">{p.jobTitle}</ItemTitle>
              <ItemDescription className="text-caption">
                {[platformName(p.platformId), p.sentAt && `надіслано ${sentLabel(p.sentAt, now)}`]
                  .filter(Boolean)
                  .join(' · ')}
              </ItemDescription>
            </ItemContent>
          </button>
        </Item>
      ))}
    </ItemGroup>
  )
}
