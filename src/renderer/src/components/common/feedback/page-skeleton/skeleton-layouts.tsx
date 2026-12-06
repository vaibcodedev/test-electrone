import type { ReactElement, ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import { RowSkeleton } from '../row-skeleton'
import { CardSkeleton } from '../card-skeleton'
import type { SkeletonKind, SkeletonLayoutProps as LayoutProps } from './page-skeleton-model'

/**
 * Title row (+ action buttons on the right), the subtitle under the whole row, then the filter row — the same
 * geometry as PageHeader and FilterBar. `chips` undefined: the page has no filter row.
 */
function HeaderStub({
  actions = 1,
  chips,
  tags = false
}: {
  actions?: number
  chips?: number
  tags?: boolean
}): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-10 items-start justify-between gap-6">
        <Skeleton className="h-9 w-56 rounded-2xl" />
        {actions > 0 && (
          <div className="flex gap-2">
            {Array.from({ length: actions }, (_, i) => (
              <Skeleton
                key={i}
                className={cn('h-9 rounded-full', i === actions - 1 ? 'w-32' : 'w-28')}
              />
            ))}
          </div>
        )}
      </div>
      <Skeleton className="-mt-2 h-4 w-104 max-w-full rounded-full" />
      {chips !== undefined && (
        <div className="flex items-center gap-2">
          {Array.from({ length: chips }, (_, i) => (
            <Skeleton key={i} className={cn('h-8 rounded-full', i === 0 ? 'w-14' : 'w-24')} />
          ))}
          {/* TagFilter (only where the page has one) + SearchInput (h-8 w-72), as in FilterBar. */}
          <div className="ml-auto flex gap-2">
            {tags && <Skeleton className="h-8 w-24 rounded-full" />}
            <Skeleton className="h-8 w-72 rounded-full" />
          </div>
        </div>
      )}
    </div>
  )
}

function ListLayout({ filters, header = true }: LayoutProps): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      {header && <HeaderStub chips={filters?.chips ?? 5} tags={filters?.tags} />}
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

function GridLayout({ filters, header = true }: LayoutProps): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      {header && <HeaderStub chips={filters?.chips ?? 4} tags={filters?.tags} />}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
        {Array.from({ length: 8 }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

function BoardLayout({ header = true }: LayoutProps): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      {header && <HeaderStub actions={2} />}
      <div className="flex gap-3 overflow-hidden">
        {[4, 2, 3, 1].map((cards, i) => (
          <div
            key={i}
            className="flex w-[288px] shrink-0 flex-col gap-2 rounded-3xl bg-surface p-2"
          >
            <Skeleton className="m-2 h-4 w-24 rounded-full" />
            {Array.from({ length: cards }, (_, j) => (
              <Skeleton key={j} className="h-16 rounded-2xl" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function CalendarLayout({ header = true }: LayoutProps): ReactElement {
  return (
    <div className="flex flex-col gap-5">
      {header && <HeaderStub actions={3} />}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="h-23 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

function DashboardLayout(): ReactElement {
  const [today, agenda] = gridRow([7, 5])
  const [quick, timer, english] = gridRow([6, 3, 3])
  return (
    <PageGrid>
      <Skeleton className="col-span-12 h-16 rounded-3xl" />
      <Skeleton className={cn(today, 'h-72 rounded-3xl')} />
      <Skeleton className={cn(agenda, 'h-72 rounded-3xl')} />
      <div className={cn(quick, 'grid grid-cols-2 gap-3')}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-3xl" />
        ))}
      </div>
      <Skeleton className={cn(timer, 'h-59 rounded-3xl')} />
      <Skeleton className={cn(english, 'h-59 rounded-3xl')} />
    </PageGrid>
  )
}

function OverviewLayout({ header = true }: LayoutProps): ReactElement {
  const [wide, narrow] = gridRow([7, 5])
  const halves = gridRow([6, 6])
  return (
    <div className="flex flex-col gap-5">
      {header && <HeaderStub actions={2} />}
      <PageGrid>
        <div className="col-span-12 grid grid-cols-2 gap-3 @xl/page-grid:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
        <Skeleton className={cn(wide, 'h-64 rounded-3xl')} />
        <Skeleton className={cn(narrow, 'h-64 rounded-3xl')} />
        {halves.map((span, i) => (
          <Skeleton key={i} className={cn(span, 'h-40 rounded-3xl')} />
        ))}
      </PageGrid>
    </div>
  )
}

function FormLayout({ header = true }: LayoutProps): ReactElement {
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      {header && <HeaderStub actions={0} />}
      {[2, 3, 4].map((rows, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-3xl bg-surface p-5">
          <Skeleton className="mb-1 h-4 w-32 rounded-full" />
          {Array.from({ length: rows }, (_, j) => (
            <div
              key={j}
              className="flex items-center justify-between rounded-2xl bg-card px-4 py-3"
            >
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3.5 w-48 rounded-full" />
                <Skeleton className="h-3 w-72 max-w-full rounded-full" />
              </div>
              <Skeleton className="h-6 w-10 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function DetailLayout(): ReactElement {
  return (
    <div className="flex gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-10 w-80 max-w-full rounded-2xl" />
        <Skeleton className="h-28 rounded-3xl" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <RowSkeleton key={i} height={52} />
          ))}
        </div>
        <Skeleton className="h-40 rounded-3xl" />
      </div>
      <div className="flex w-64 shrink-0 flex-col gap-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-3 w-20 rounded-full" />
            <Skeleton className="h-9 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Trainers (flashcards, question practice): a progress bar and one centred card. */
function FocusLayout(): ReactElement {
  return (
    <div className="flex h-full flex-col gap-6">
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

const LAYOUTS: Record<SkeletonKind, (props: LayoutProps) => ReactNode> = {
  list: ListLayout,
  grid: GridLayout,
  board: BoardLayout,
  calendar: CalendarLayout,
  dashboard: DashboardLayout,
  overview: OverviewLayout,
  form: FormLayout,
  detail: DetailLayout,
  focus: FocusLayout
}

/** The stub layout of a page kind (a list for an unknown one). */
export function SkeletonLayout({
  kind,
  ...props
}: LayoutProps & { kind: SkeletonKind }): ReactNode {
  const Layout = LAYOUTS[kind] ?? ListLayout
  return <Layout {...props} />
}
