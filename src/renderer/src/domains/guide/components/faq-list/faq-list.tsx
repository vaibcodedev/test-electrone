import type { ReactElement } from 'react'
import { FAQ } from '../../content/faq'
import { FaqItem } from '../faq-item'

/** Every FAQ answer in display order; which ones are open is controlled by the page (deep links). */
export function FaqList({
  openIds,
  setOpen
}: {
  openIds: Set<string>
  setOpen: (id: string, open: boolean) => void
}): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      {FAQ.map((f) => (
        <FaqItem
          key={f.id}
          faq={f}
          open={openIds.has(f.id)}
          onOpenChange={(o) => setOpen(f.id, o)}
        />
      ))}
    </div>
  )
}
