import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import type { LedgerRow } from '../../model/types'

/**
 * A history read on the phone (a debt's «Історія»), as Vault lists it: what happened and when on the left, what it did
 * to the balance and what was left on the right. Rows are not buttons — entries change on the computer.
 */
export function LedgerList({
  label,
  rows,
  note
}: {
  label: string
  rows: LedgerRow[]
  note?: string
}): ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-caption leading-snug font-semibold text-muted-foreground">{label}</h2>
      <ItemGroup className="gap-1">
        {rows.map((r) => (
          <Item key={r.key} variant="muted" size="xs" className="flex-nowrap items-start px-3">
            <ItemContent className="min-w-0 gap-0.5">
              <ItemTitle>{r.title}</ItemTitle>
              <span className="text-caption text-muted-foreground tabular-nums">{r.date}</span>
              {r.detail && (
                <ItemDescription className="line-clamp-none text-caption wrap-anywhere">
                  {r.detail}
                </ItemDescription>
              )}
            </ItemContent>
            <ItemActions className="flex-col items-end gap-0.5 text-right">
              <span
                className={cn(
                  'text-body font-medium whitespace-nowrap tabular-nums',
                  r.down && 'text-success'
                )}
              >
                {r.change}
              </span>
              <span className="text-meta whitespace-nowrap text-muted-foreground tabular-nums">
                {r.after}
              </span>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      {note && <p className="text-caption text-muted-foreground">{note}</p>}
    </section>
  )
}
