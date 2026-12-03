import { useRef, type ReactElement } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import type { Bookmark } from '@shared/domain/bookmarks'
import type { FileSource } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { isImageFile, toFileSources } from '@/lib/platform/files'
import { useFileDrop, usePasteFiles } from '@/hooks/ui/use-file-drop'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { Button } from '@/components/ui/button'

/**
 * The bookmark's own picture: «Своя картинка» / «Замінити картинку» (a file, or dropped or pasted onto the page while
 * editing) and «Прибрати свою» — the site's picture is read again then. A chosen picture is never replaced by
 * «Оновити дані сайту». Shown only while editing.
 */
export function ImageActions({
  item
}: {
  item: Pick<Bookmark, 'id' | 'imagePath' | 'imageCustom'>
}): ReactElement | null {
  const readOnly = useReadOnly()
  const fileRef = useRef<HTMLInputElement>(null)
  const setImage = useApiMutation('bookmarks', 'setImage', {
    successMessage: 'Картинку збережено'
  })
  const removeImage = useApiMutation('bookmarks', 'removeImage')
  const apply = (sources: FileSource[]): void => {
    if (sources[0]) setImage.mutate({ id: item.id, source: sources[0] })
  }
  const { props } = useFileDrop(apply, { accept: isImageFile })
  usePasteFiles(apply, !readOnly)
  return (
    <div data-edit-only className="flex flex-wrap items-center gap-2" {...(readOnly ? {} : props)}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        data-bookmark-image-input
        onChange={async (e) => {
          if (e.target.files?.length) apply(await toFileSources(e.target.files))
          e.target.value = ''
        }}
      />
      <Button
        variant="soft"
        size="xs"
        disabled={setImage.isPending}
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus data-icon="inline-start" />
        {item.imagePath ? 'Замінити картинку' : 'Додати картинку'}
      </Button>
      {item.imageCustom && (
        <Button
          variant="ghost"
          size="xs"
          disabled={removeImage.isPending}
          onClick={() => removeImage.mutate(item.id)}
        >
          <Trash2 data-icon="inline-start" />
          Прибрати свою
        </Button>
      )}
    </div>
  )
}
