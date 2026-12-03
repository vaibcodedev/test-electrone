import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { LayoutGrid } from 'lucide-react'
import type { Moodboard } from '@shared/domain/designs'
import { cn } from '@/lib/utils'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { designCount } from '../../model/labels'
import { moodboardMenu } from '../../model/menu'

/**
 * A moodboard tile: cover mosaic of up to four pictures. An empty board shows one quiet cell — four blank cells
 * looked like a broken preview. `layout="grid"` fills a grid cell (the «Усі добірки» dialog); `onOpen` runs before
 * navigating (closes that dialog). Right click only: the strip's tiles are narrow, a «⋯» would cover the title.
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
  // A button, not a link: a link would start the browser's own drag when the strip is dragged sideways.
  const open = (): void => {
    onOpen?.()
    void navigate(`/designs/boards/${board.id}`)
  }
  return (
    <RecordCard
      layout="media"
      density="compact"
      menu={bindMenu(moodboardMenu, board, { onOpen: open })}
      // One width for every tile in the strip: a narrower empty tile cut its own title to «Но…».
      className={cn(layout === 'strip' && 'w-44 shrink-0')}
    >
      <RecordCard.Media>
        {empty ? (
          <RecordCard.Frame aspect="video" className="bg-foreground/5">
            <div className="grid size-full place-items-center" style={tint}>
              <LayoutGrid className="size-4 text-muted-foreground" aria-hidden />
            </div>
          </RecordCard.Frame>
        ) : (
          <RecordCard.Frame
            aspect="video"
            className="grid grid-cols-2 grid-rows-2 gap-0.5 bg-transparent"
          >
            {cells.map((p, i) => (
              <RecordCard.Image
                key={i}
                path={p}
                fallback={<div className="size-full bg-card" style={tint} />}
              />
            ))}
          </RecordCard.Frame>
        )}
      </RecordCard.Media>
      <RecordCard.Title onOpen={open} entity={{ type: 'moodboard', id: board.id }}>
        {board.title}
      </RecordCard.Title>
      <RecordCard.Meta className="mt-0.5 min-h-0">
        {empty ? 'Порожня' : designCount(board.itemCount)}
      </RecordCard.Meta>
    </RecordCard>
  )
}
