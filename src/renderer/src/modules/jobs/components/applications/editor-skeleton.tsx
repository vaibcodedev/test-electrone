import { type ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

/** The sheet's shape while `jobs.get` is on its way: header row, title, a 2×2 grid of fields. */
export function EditorSkeleton(): ReactElement {
  return (
    <div aria-hidden className="flex flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-8 w-44 rounded-full" />
        <Skeleton className="ml-auto h-8 w-28 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
      </div>
      <div className="flex flex-col gap-5 px-6 py-5">
        <Skeleton className="h-8 w-2/3 rounded-2xl" />
        <div className="grid grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3.5 w-24 rounded-full" />
              <Skeleton className="h-9 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
