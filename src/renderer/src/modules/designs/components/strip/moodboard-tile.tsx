import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { LayoutGrid, Star } from 'lucide-react'
import type { Moodboard } from '@shared/domain/designs'
import { Card } from '@/components/ui/card'
import { clickableProps } from '@/lib/platform/clickable'
import { cn } from '@/lib/utils'
import { designCount } from '../../model/labels'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { moodboardMenu } from '../../model/menu'
import { DesignMedia } from '../design-media'
/**
 * A moodboard tile: cover mosaic of up to four images (shadcn Card). An empty board is a compact tile with one
 * quiet cell — four blank cells looked like a broken preview. `layout="grid"` fills a grid cell (the «Усі
 * добірки» dialog); `onOpen` runs before navigating (closes that dialog).
 */
export function MoodboardTile({
  board,
  layout = 'strip',
  onOpen
}: {
  board: Moodboard
  layout?: 'strip' | 'grid'
  onOpen?: () => void
}): ReactElement {
  const navigate = useNavigate()
  const empty = board.itemCount === 0
  const cells = [...board.previewPaths, null, null, null, null].slice(0, 4)
  const tint = board.color ? { background: `${board.color}33` } : undefined
  const open = (): void => {
    onOpen?.()
    navigate(`/designs/boards/${board.id}`)
  }
  return (
    // Right click only: the strip's tiles are narrow, a «⋯» would cover the title.
    <RecordMenu asChild def={moodboardMenu} record={board} ctx={{ onOpen: open }}>
      <Card
        {...clickableProps(open)}
        className={cn(
          'tile gap-1.5 rounded-2xl p-1.5 text-left',
          // One width for every tile in the strip: a narrower empty tile cut its own title to «Но…».
          layout === 'grid' ? 'size-full' : 'w-44 shrink-0'
        )}
      >
        {empty ? (
          <div
            className="grid aspect-video place-items-center rounded-xl bg-foreground/5"
            style={tint}
          >
            <LayoutGrid className="size-4 text-muted-foreground" aria-hidden />
          </div>
        ) : (
          <div className="grid aspect-video grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-xl">
            {cells.map((p, i) =>
              p ? (
                <DesignMedia key={i} path={p} className="size-full object-cover" />
              ) : (
                <div key={i} className="size-full bg-card" style={tint} />
              )
            )}
          </div>
        )}
        {/* Title on its own line, the count under it: side by side the count took the title's room. */}
        <div className="flex min-w-0 flex-col px-1.5 pb-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            {board.favorite && (
              <>
                <Star className="size-3.5 shrink-0 fill-current text-warn" aria-hidden />
                <span className="sr-only">В обраному</span>
              </>
            )}
            <span className="min-w-0 truncate text-body font-semibold" title={board.title}>
              {board.title}
            </span>
          </span>
          <span className="text-meta text-muted-foreground">
            {empty ? 'Порожня' : designCount(board.itemCount)}
          </span>
        </div>
      </Card>
    </RecordMenu>
  )
}
