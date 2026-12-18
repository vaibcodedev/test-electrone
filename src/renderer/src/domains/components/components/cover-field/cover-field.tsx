import type { ReactElement } from 'react'
import { Clipboard, ImagePlus, X } from 'lucide-react'
import type { UiComponent } from '@shared/domain/components'
import type { FileSource } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { fileUrl, isImageFile } from '@/lib/platform/files'
import { cn } from '@/lib/utils'
import { useFileDrop, usePasteFiles } from '@/hooks/ui/use-file-drop'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { SectionLabel } from '@/components/common/data/section-label'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FittedImage } from '@/components/common/media/fitted-image'
import { MissingFile } from '@/components/common/media/missing-file'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'

/** Screenshot / GIF of the component: drop, paste (Ctrl+V) or take from clipboard — each an explicit action. */
export function CoverField({
  item
}: {
  item: Pick<UiComponent, 'id' | 'coverPath'>
}): ReactElement | null {
  const readOnly = useReadOnly()
  const setCover = useApiMutation('components', 'setCover', {
    successMessage: 'Обкладинку оновлено'
  })
  const removeCover = useApiMutation('components', 'removeCover')
  const apply = (sources: FileSource[]): void => {
    if (sources[0]) setCover.mutate({ id: item.id, source: sources[0] })
  }
  const { isOver, props } = useFileDrop(apply, { accept: isImageFile })
  // Ctrl+V outside a field changes the record: only while it can be edited (always, for a component).
  usePasteFiles(apply, !readOnly)

  if (readOnly && !item.coverPath) return null
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Скриншот або GIF</SectionLabel>
      <div {...(readOnly ? {} : props)}>
        {item.coverPath ? (
          <Card
            className={cn(
              'relative gap-0 overflow-hidden bg-card py-0',
              isOver && 'ring-2 ring-inset ring-ring'
            )}
          >
            <FittedImage
              src={fileUrl(item.coverPath)}
              alt=""
              fallback={<MissingFile />}
              className="max-h-48 w-full object-cover"
            />
            {!readOnly && (
              // A card plate over the screenshot: a bare ghost icon would vanish on a busy image.
              <IconAction
                label="Прибрати обкладинку"
                className="absolute top-2 right-2 bg-card/90 hover:bg-card"
                onClick={() => removeCover.mutate(item.id)}
              >
                <X />
              </IconAction>
            )}
          </Card>
        ) : (
          <Empty
            className={cn(
              'gap-2 border border-dashed border-input p-5 md:p-5',
              isOver && 'border-ring bg-lime-soft'
            )}
          >
            <EmptyMedia variant="icon" className="size-9 rounded-full bg-card">
              <ImagePlus className="size-4 text-muted-foreground" />
            </EmptyMedia>
            <EmptyDescription className="text-caption">
              Перетягніть картинку або натисніть Ctrl+V
            </EmptyDescription>
          </Empty>
        )}
      </div>
      {/* outline, not soft: soft is bg-surface, the same as this column, and read as grey text. */}
      <Button
        data-edit-only
        variant="outline"
        size="xs"
        className="self-start"
        onClick={() => setCover.mutate({ id: item.id, source: { kind: 'clipboard' } })}
      >
        <Clipboard /> З буфера обміну
      </Button>
    </section>
  )
}
