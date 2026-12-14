import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

/** The board's controls: the view switch, pin and favourite, «Про дошку», the menu, «Редагувати». */
const ACTIONS = ['w-64', 'size-8', 'size-8', 'size-8', 'size-8', 'w-32']

/**
 * A board's own header (BoardHeader) before it arrives: the name keeps two lines of the display face (the real one
 * reserves them too, so a long name never pushes the kanban down), the controls on the right.
 */
export function BoardHeaderStub(): ReactElement {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-8 pt-6 pb-4">
      <div className="min-w-0 flex-[1_1_14rem]">
        <div className="font-display my-1 min-h-[2lh] text-headline leading-[1.1]">
          <Skeleton inline className="h-8 w-96 max-w-full rounded-2xl align-top" />
        </div>
      </div>
      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2 pt-1">
        {ACTIONS.map((w, i) => (
          <Skeleton key={i} className={`h-8 rounded-full ${w}`} />
        ))}
      </div>
    </div>
  )
}
