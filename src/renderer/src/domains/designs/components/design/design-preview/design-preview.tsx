import { useRef, type ReactElement } from 'react'
import { FolderOpen, Maximize2, Replace } from 'lucide-react'
import type { Design, FileSource } from '@shared/domain/designs'
import { revealStoredFile, toFileSources } from '@/lib/platform/files'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IconAction } from '@/components/common/actions/icon-action'
import { DesignMedia } from '../../design-media'
import { designTitle } from '../../../model/labels'
import { MEDIA_ACCEPT } from '../../../model/media'

/** The open design's picture (or video player) with «Показати в папці», «Відкрити…» and «Замінити». */
export function DesignPreview({
  design,
  video,
  onOpenImage,
  onReplace
}: {
  design: Pick<
    Design,
    'imagePath' | 'title' | 'sourceUrl' | 'createdAt' | 'imageWidth' | 'imageHeight'
  >
  video: boolean
  onOpenImage: () => void
  onReplace: (source: FileSource) => void
}): ReactElement {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    // p-2.5: Card's 28px corner minus 10px is the picture's 18 (rounded-xl) — concentric corners.
    <Card className="group relative gap-0 overflow-hidden bg-surface p-2.5">
      {/* A tall page screenshot stays a preview here; the full size opens in the system viewer. The click is a
          mouse shortcut, the keyboard has «Відкрити картинку» in the corner. */}
      {video ? (
        // A video plays here by its own ▶ (the player's controls); a click on it must not open the system viewer.
        <DesignMedia
          path={design.imagePath}
          full
          play="controls"
          className="max-h-[56vh] w-full rounded-xl object-contain"
        />
      ) : (
        <div className="cursor-zoom-in" onClick={onOpenImage}>
          <DesignMedia
            path={design.imagePath}
            full
            alt={designTitle(design)}
            // Its box from the stored size: the title and fields under it don't jump down when the file loads.
            size={{ width: design.imageWidth, height: design.imageHeight }}
            className="max-h-[56vh] w-full rounded-xl object-contain"
          />
        </div>
      )}
      {design.imagePath && (
        // top/right 5: inside the picture, clear of the card's 28px corner curve.
        <div className="absolute top-5 right-5 flex gap-1.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-focus-visible:opacity-100">
          <IconAction
            label="Показати в папці"
            className="bg-card shadow-sm hover:bg-card"
            onClick={() => void revealStoredFile(design.imagePath!)}
          >
            <FolderOpen />
          </IconAction>
          <IconAction
            label={video ? 'Відкрити відео' : 'Відкрити картинку'}
            className="bg-card shadow-sm hover:bg-card"
            onClick={onOpenImage}
          >
            <Maximize2 />
          </IconAction>
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        accept={MEDIA_ACCEPT}
        hidden
        onChange={async (e) => {
          const [source] = e.target.files ? await toFileSources(e.target.files) : []
          if (source) onReplace(source)
          e.target.value = ''
        }}
      />
      {/* Edit only: a new file changes the record (DS §8). */}
      <Button
        data-edit-only
        variant="soft"
        size="sm"
        // Clear of the corner curve; on a video it goes to the top-left, off the player's bar.
        className={cn(
          'absolute bg-card opacity-0 shadow-sm group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-card focus-visible:opacity-100',
          video ? 'top-5 left-5' : 'right-5 bottom-5'
        )}
        onClick={() => fileInput.current?.click()}
      >
        <Replace /> Замінити
      </Button>
    </Card>
  )
}
