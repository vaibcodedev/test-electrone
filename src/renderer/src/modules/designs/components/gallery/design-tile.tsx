import type { ReactElement } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import type { Design } from '@shared/domain/designs'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { IconAction } from '@/components/common/actions/icon-action'
import { Card } from '@/components/ui/card'
import { clickableProps } from '@/lib/platform/clickable'
import { revealStoredFile } from '@/lib/platform/files'
import { RecordMenu, RecordMenuButton } from '@/features/record-menu/record-menu'
import { KIND_LABEL, designFileMeta, designTitle } from '../../model/labels'
import { designMenu } from '../../model/menu'
import { DesignMedia } from '../design-media'
import { PaletteStrip } from '../palette-strip'

/** A gallery tile: the picture, its palette strip, title and file meta; quick actions over the corner. */
export function DesignTile({
  design: d,
  onOpen,
  onRemove,
  removing
}: {
  design: Design
  onOpen: () => void
  /** Quick delete: to the trash without a question. */
  onRemove: () => void
  removing: boolean
}): ReactElement {
  return (
    <RecordMenu def={designMenu} record={d} ctx={{ onOpen }} className="group/design">
      <Card
        {...clickableProps(onOpen)}
        // A surface frame around every image: dark screenshots on a dark page still read as separate tiles.
        className="group tile relative block w-full gap-0 overflow-hidden rounded-2xl bg-surface p-1.5 text-left"
      >
        <DesignMedia
          path={d.imagePath}
          alt={designTitle(d)}
          className="block aspect-4/3 w-full rounded-xl object-cover object-top"
        />
        {/* The palette as one strip of segments (overlapping dots read as a switch); hex values — in the pane. */}
        <PaletteStrip colors={d.colors} className="mx-1.5 mt-2" />
        <div className="min-w-0 px-1.5 pt-1.5 pb-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-body font-semibold" title={designTitle(d)}>
              {designTitle(d)}
            </span>
            <FavoriteMark entity={{ type: 'design', id: d.id }} />
          </div>
          {/* «Сайт · PNG · 1440 × 900»: the kind, then the file's format and size. */}
          <div className="truncate text-meta text-muted-foreground tabular-nums">
            {[KIND_LABEL[d.kind], designFileMeta(d)].filter(Boolean).join(' · ')}
          </div>
        </div>
      </Card>
      {/* Next to the card, not in it: a button inside the role=button tile would be nested controls. Over the
        picture's corner (tile 24 − 6 frame = picture 18; 12px in clears its curve), shown on hover and focus. */}
      <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-focus-within/design:opacity-100 group-hover/design:opacity-100 has-aria-expanded:opacity-100">
        {d.imagePath && (
          <IconAction
            label="Показати в папці"
            size="icon-sm"
            className="bg-card shadow-sm hover:bg-card"
            onClick={() => void revealStoredFile(d.imagePath!)}
          >
            <FolderOpen />
          </IconAction>
        )}
        <IconAction
          label="У кошик"
          size="icon-sm"
          className="bg-card shadow-sm hover:bg-card hover:text-destructive"
          disabled={removing}
          onClick={onRemove}
        >
          <Trash2 />
        </IconAction>
        {/* The rest of the design's actions (copy the picture, moodboards, pins): the same menu as a right click. */}
        <RecordMenuButton className="size-8 bg-card text-foreground shadow-sm hover:bg-card" />
      </div>
    </RecordMenu>
  )
}
