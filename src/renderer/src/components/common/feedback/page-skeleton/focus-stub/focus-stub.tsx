import type { ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

/** Trainers (flashcards, question practice): a progress bar and one centred card. */
export function FocusStub(): ReactElement {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-hidden px-8 pt-7 pb-8">
      <div className="flex items-center gap-4">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-1.5 flex-1 rounded-full" />
        <Skeleton className="h-4 w-10 rounded-full" />
      </div>
      <div className="flex flex-1 items-center justify-center">
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <Skeleton className="h-85 rounded-3xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      </div>
    </div>
  )
}
