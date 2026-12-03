import { useRef, useState, type ReactElement } from 'react'
import { ImagePlus } from 'lucide-react'
import type { FileSource } from '@shared/domain/designs'
import { type PortfolioCase } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { fileUrl, isImageFile, toFileSources } from '@/lib/platform/files'
import { cn } from '@/lib/utils'
import { useFileDrop, usePasteFiles } from '@/hooks/ui/use-file-drop'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { MissingFile } from '@/components/common/media/missing-file'

/**
 * Cover screenshot. Rendered inside DetailPane, so it sees the record mode: drop, Ctrl+V and
 * «Вибрати файл» work only while editing; in view mode only the image itself is shown.
 */
export function CaseCover({ c }: { c: PortfolioCase }): ReactElement | null {
  const readOnly = useReadOnly()
  const fileRef = useRef<HTMLInputElement>(null)
  // The cover file was removed from the data folder: the frame says so, not a broken-image icon.
  const [coverFailed, setCoverFailed] = useState<string | null>(null)
  const setCover = useApiMutation('cases', 'setCover', { successMessage: 'Обкладинку оновлено' })
  const onFiles = (sources: FileSource[]): void => {
    if (sources[0]) setCover.mutate({ id: c.id, source: sources[0] })
  }
  const { isOver, props } = useFileDrop(onFiles, { accept: isImageFile })
  usePasteFiles(onFiles, !readOnly)
  // Nothing to show while reading: no empty wrapper in the stack (it added a gap above the title).
  if (readOnly && !c.coverPath) return null
  return (
    <div {...(readOnly ? {} : props)}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          if (e.target.files?.length) onFiles(await toFileSources(e.target.files))
          e.target.value = ''
        }}
      />
      {c.coverPath ? (
        <>
          {/* Framed like a design preview: the whole screenshot is visible and never melts into the pane. */}
          {/* Concentric: Card 28 − the 10px frame = the screenshot's 18 (it had 24 in an 8px frame). */}
          <Card
            className={cn(
              'overflow-hidden bg-surface p-2.5',
              isOver && 'ring-2 ring-inset ring-ring'
            )}
          >
            {coverFailed === c.coverPath ? (
              <MissingFile className="rounded-xl" />
            ) : (
              <img
                src={fileUrl(c.coverPath)}
                alt=""
                onError={() => setCoverFailed(c.coverPath)}
                className="max-h-80 w-full rounded-xl object-contain ring-1 ring-foreground/8"
              />
            )}
          </Card>
          <Button
            variant="ghost"
            size="sm"
            data-edit-only
            className="mt-1 -ml-3"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus /> Замінити обкладинку
          </Button>
        </>
      ) : (
        <Empty
          className={cn(
            'gap-3 border border-dashed border-input p-6 md:p-6',
            isOver && 'border-ring bg-lime-soft'
          )}
        >
          <ImagePlus className="size-6 text-muted-foreground" />
          <EmptyDescription className="text-caption">
            Перетягніть скриншот, вставте Ctrl+V або виберіть файл
          </EmptyDescription>
          <Button variant="soft" size="sm" onClick={() => fileRef.current?.click()}>
            Вибрати файл
          </Button>
        </Empty>
      )}
    </div>
  )
}
