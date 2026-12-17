import type { ReactElement } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import type { Design } from '@shared/domain/designs'
import { revealStoredFile } from '@/lib/platform/files'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { KIND_LABEL, designFileMeta, designTitle } from '../../../model/labels'
import { designMenu } from '../../../model/menu'
import { PaletteStrip } from '../../palette-strip'

/** A gallery tile: the picture with its palette strip, title and file meta; quick actions over the corner. */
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
  const title = designTitle(d)
  const meta = [KIND_LABEL[d.kind], designFileMeta(d)].filter(Boolean).join(' · ')
  return (
    <RecordCard layout="media" menu={bindMenu(designMenu, d, { onOpen })}>
      <RecordCard.Media>
        <RecordCard.Frame aspect="4/3">
          <RecordCard.Image path={d.imagePath} alt={title} top />
        </RecordCard.Frame>
        {/* The palette as one strip of segments (overlapping dots read as a switch); hex values — in the pane. */}
        <PaletteStrip colors={d.colors} className="mx-1.5 mt-2" />
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'design', id: d.id }}>
        {title}
      </RecordCard.Title>
      <RecordCard.Overlay reveal>
        {d.imagePath && (
          <RecordCard.OverlayAction
            label="Показати в папці"
            onClick={() => void revealStoredFile(d.imagePath!)}
          >
            <FolderOpen />
          </RecordCard.OverlayAction>
        )}
        <RecordCard.OverlayAction
          label="У кошик"
          className="hover:text-destructive"
          disabled={removing}
          onClick={onRemove}
        >
          <Trash2 />
        </RecordCard.OverlayAction>
        {/* The rest of the design's actions (copy the picture, moodboards, pins): the same menu as a right click. */}
        <RecordCard.OverlayMenu />
      </RecordCard.Overlay>
      {/* «Сайт · PNG · 1440 × 900»: the kind, then the file's format and size. */}
      <RecordCard.Meta className="mt-0.5 min-h-0 tabular-nums">
        {/* A narrow tile wraps between the facts instead of cutting the weight off. */}
        <span className="min-w-0">
          {meta.split(' · ').map((part, i) => (
            <span key={part}>
              {i > 0 && ' · '}
              <span className="whitespace-nowrap">{part}</span>
            </span>
          ))}
        </span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
