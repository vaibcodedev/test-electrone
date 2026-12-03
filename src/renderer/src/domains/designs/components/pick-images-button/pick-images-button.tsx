import { useRef, type ReactElement } from 'react'
import { ImagePlus } from 'lucide-react'
import type { FileSource } from '@shared/domain/designs'
import { toFileSources } from '@/lib/platform/files'
import { Button } from '@/components/ui/button'
import { MEDIA_ACCEPT } from '../../model/media'

/** Hidden file input triggered by a shadcn Button. */
export function PickImagesButton({
  onSources,
  label = 'Завантажити',
  variant = 'soft',
  disabled
}: {
  onSources: (sources: FileSource[]) => void
  label?: string
  variant?: 'soft' | 'lime'
  disabled?: boolean
}): ReactElement {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={MEDIA_ACCEPT}
        multiple
        hidden
        onChange={async (e) => {
          if (e.target.files?.length) onSources(await toFileSources(e.target.files))
          e.target.value = ''
        }}
      />
      <Button variant={variant} disabled={disabled} onClick={() => ref.current?.click()}>
        <ImagePlus /> {label}
      </Button>
    </>
  )
}
