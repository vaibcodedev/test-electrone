import type { ReactElement } from 'react'
import { Separator } from '@/components/ui/separator'
import { Kbd } from '@/components/ui/kbd'

/** The footer every menu of the field shows: how to drive it without leaving the text. */
export function MenuKeysHint(): ReactElement {
  return (
    <>
      <Separator />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-meta text-muted-foreground">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> вибрати
        </span>
        <span className="flex items-center gap-1">
          <Kbd>Enter</Kbd> вставити
        </span>
        <span className="flex items-center gap-1">
          <Kbd>Esc</Kbd> закрити
        </span>
      </div>
    </>
  )
}
