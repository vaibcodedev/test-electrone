import type { ReactElement, ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { PageGrid, gridRow } from '@/components/layouts/page-grid'
import {
  CollectionSkeleton,
  LIST_ROW,
  type CollectionShape
} from '@/components/common/data/virtual-list'
import { LANE_HANG } from '@/components/common/data/virtual-list/virtual-list-model'
import { useCollectionView } from '@/hooks/ui/use-collection-view'
import { useBaseEmpty } from '@/api/query'
import { RECORD_PAGE } from '@/components/layouts/record-page-layout'
import { RowSkeleton } from '../row-skeleton'
import { BoardHeaderStub } from './board-header-stub'
import { CalendarStub } from './calendar-stub'
import { HeaderStub } from './header-stub'
import { SkeletonBlocks } from './skeleton-blocks'
import { useShownSkeleton } from './skeleton-handoff'
import {
  emptyBaseShape,
  type SkeletonBlock,
  type SkeletonCollection,
  type SkeletonKind,
  type SkeletonLayoutProps as LayoutProps
} from './page-skeleton-model'

/** VirtualGrid's defaults, for a grid route that doesn't say its tiles. */
const GRID_TILE = { minColumnWidth: 240, rowHeight: 220, gap: 12 } as const

/** PageBody's room around the page's content: the header's 32px at the sides, 32px under it. */
const BODY = 'min-h-0 flex-1 overflow-hidden px-8 pb-8'

/** A page under its header: `header: false` (BodySkeleton) — the page drew its own header, only the body. */
function Frame({
  shape,
  header = true,
  className,
  children
}: LayoutProps & { className?: string; children: ReactNode }): ReactElement {
  return (
    <>
      {header && <HeaderStub shape={shape} />}
      <div className={cn(header && BODY, className)}>{children}</div>
    </>
  )
}

/** The list region of a collection page: its quick-add field, then the list's own first-page skeleton. */
function CollectionLayout({
  shape,
  header = true,
  tiles
}: LayoutProps & { tiles: boolean }): ReactElement {
  const list: SkeletonCollection = shape?.list ?? {}
  // «Плитки / Список» as the page will show it (tiles unless the list was chosen).
  const [view] = useCollectionView(list.viewKey ?? '')
  const hasTiles = !!list.tiles || (tiles && !list.rows)
  const showTiles = hasTiles && (!list.rows || view === 'tiles')
  const collection: CollectionShape = showTiles
    ? { tiles: { ...GRID_TILE, ...list.tiles, gap: list.tiles?.gap ?? GRID_TILE.gap } }
    : {
        rows: { height: list.rows?.height ?? LIST_ROW.height, gap: list.rows?.gap ?? LIST_ROW.gap }
      }
  return (
    <>
      {header && <HeaderStub shape={shape} />}
      {/* The list region of the page (`flex-1 px-8 pb-6`) and VirtualList's box: its lane hangs in the padding. */}
      <div className={cn('flex min-h-0 flex-1 flex-col gap-2', header && 'px-8 pb-6')}>
        {list.lead !== undefined && (
          <Skeleton className="shrink-0 rounded-full" style={{ height: list.lead }} />
        )}
        <div className={cn('min-h-0 flex-1 overflow-hidden scrollbar-gutter-stable', LANE_HANG)}>
          <CollectionSkeleton shape={collection} />
        </div>
      </div>
    </>
  )
}

/** A page over an empty base (`base` counts 0): header, quick-add field (`list.lead`); its empty state comes with it. */
function EmptyBaseLayout({ shape, header = true }: LayoutProps): ReactElement {
  const lead = shape?.list?.lead
  return (
    <>
      {header && <HeaderStub shape={shape} />}
      {lead !== undefined && (
        <div className={cn('flex flex-col', header && 'px-8')}>
          <Skeleton className="shrink-0 rounded-full" style={{ height: lead }} />
        </div>
      )}
    </>
  )
}

const ListLayout = (props: LayoutProps): ReactElement => (
  <CollectionLayout {...props} tiles={false} />
)

const GridLayout = (props: LayoutProps): ReactElement => <CollectionLayout {...props} tiles />

/**
 * Kanban columns (`shape.columns`). Down to the page's bottom (`fill`, the proposals board): frames with cards. A board's
 * columns follow their cards, so their height is the data's: a thin outline with the column's name only, nothing
 * to give way to a column of another height. `header.record` — the board's own header (BoardHeaderStub).
 */
function BoardLayout(props: LayoutProps): ReactElement {
  const { width, fill } = props.shape?.columns ?? { width: 288 }
  const own = props.shape?.header?.record
  return (
    <>
      {own && props.header !== false && <BoardHeaderStub />}
      <Frame
        shape={{ header: { actions: 2 }, ...props.shape }}
        header={!own && props.header}
        className={cn('flex min-h-0 flex-1 flex-col gap-3', own && 'px-8 pb-6')}
      >
        {props.shape?.blocks && <SkeletonBlocks rows={props.shape.blocks} />}
        <div className={cn('flex min-h-0 flex-1 gap-3 overflow-hidden', !fill && 'items-stretch')}>
          {[4, 2, 3, 1, 2].map((cards, i) =>
            fill ? (
              <div
                key={i}
                className="flex shrink-0 flex-col gap-2 rounded-3xl bg-surface p-2"
                style={{ width }}
              >
                <Skeleton className="m-2 h-4 w-24 rounded-full" />
                {Array.from({ length: cards }, (_, j) => (
                  <Skeleton key={j} className="h-16 rounded-2xl" />
                ))}
              </div>
            ) : (
              <div
                key={i}
                className="flex shrink-0 flex-col rounded-3xl p-2 ring-1 ring-foreground/6 ring-inset"
                style={{ width }}
              >
                <Skeleton className="m-2 h-4 w-24 rounded-full" />
              </div>
            )
          )}
        </div>
      </Frame>
    </>
  )
}

function DashboardLayout(): ReactElement {
  const [today, agenda] = gridRow([7, 5])
  const [quick, timer, english] = gridRow([6, 3, 3])
  return (
    <div className="min-h-0 flex-1 overflow-hidden p-6">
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
    </div>
  )
}

/** Plain overview without its own blocks: a row of tiles, two wide cards, two halves. */
const OVERVIEW_BLOCKS: readonly (readonly SkeletonBlock[])[] = [
  [1, 1, 1, 1].map(() => ({ span: 1, height: 112 })),
  [
    { span: 7, height: 256 },
    { span: 5, height: 256 }
  ],
  [
    { span: 1, height: 160 },
    { span: 1, height: 160 }
  ]
]

function OverviewLayout(props: LayoutProps): ReactElement {
  return (
    <Frame {...props}>
      <SkeletonBlocks rows={props.shape?.blocks ?? OVERVIEW_BLOCKS} gap={props.shape?.gap} />
    </Frame>
  )
}

function FormLayout(props: LayoutProps): ReactElement {
  if (props.shape?.blocks) return <OverviewLayout {...props} />
  return (
    <Frame {...props} className="flex max-w-4xl flex-col gap-3">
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
    </Frame>
  )
}

/** A record's own page (RECORD_PAGE): actions row, title, the summary card and sections; the aside on the right. */
function DetailLayout({ shape }: LayoutProps): ReactElement {
  return (
    <div className={cn(RECORD_PAGE.container, 'overflow-hidden')}>
      <div className={RECORD_PAGE.row}>
        <div className={RECORD_PAGE.body}>
          <div className="mb-4 flex h-8 items-center justify-between gap-2">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-8 w-32 rounded-full" />
          </div>
          {shape?.blocks ? (
            <SkeletonBlocks rows={shape.blocks} />
          ) : (
            <>
              <div className="font-display text-title">
                <Skeleton inline className="h-9 w-80 max-w-full rounded-2xl align-top" />
              </div>
              <Skeleton className="mt-5 h-28 rounded-3xl" />
              <div className="mt-8 flex flex-col gap-10">
                {[3, 2].map((rows, i) => (
                  <div key={i} className="flex flex-col gap-3">
                    <Skeleton className="h-6 w-32 rounded-full" />
                    {Array.from({ length: rows }, (_, j) => (
                      <RowSkeleton key={j} height={52} />
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        {shape?.aside !== false && (
          <div className={RECORD_PAGE.aside}>
            <div className="flex flex-col gap-6">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-20 rounded-full" />
                  <Skeleton className="h-5 w-40 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Trainers (flashcards, question practice): a progress bar and one centred card. */
function FocusLayout(): ReactElement {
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

const LAYOUTS: Record<SkeletonKind, (props: LayoutProps) => ReactNode> = {
  list: ListLayout,
  grid: GridLayout,
  board: BoardLayout,
  calendar: CalendarStub,
  dashboard: DashboardLayout,
  overview: OverviewLayout,
  form: FormLayout,
  detail: DetailLayout,
  focus: FocusLayout
}

/** The stub layout of a page kind (a list for an unknown one). */
export function SkeletonLayout({
  kind,
  shape,
  header
}: LayoutProps & { kind: SkeletonKind }): ReactNode {
  useShownSkeleton()
  const empty = useBaseEmpty(shape?.base)
  if (empty && shape) {
    // Over an empty base: its header (and cards, when the page keeps them), no list stubs.
    const bare = emptyBaseShape(shape)
    const Layout = bare.blocks || bare.columns ? (LAYOUTS[kind] ?? ListLayout) : EmptyBaseLayout
    return <Layout shape={bare} header={header} />
  }
  const Layout = LAYOUTS[kind] ?? ListLayout
  return <Layout shape={shape} header={header} />
}
