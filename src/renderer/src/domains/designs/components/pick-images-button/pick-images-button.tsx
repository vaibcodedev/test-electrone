import { useRef, type ReactElement } from 'react'
import { ImagePlus } from 'lucide-react'
import type { FileSource } from '@shared/domain/designs'
import { toFileSources } from '@/lib/platform/files'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MEDIA_ACCEPT } from '../../model/media'

/** Hidden file input triggered by a shadcn Button; `hint` — a tooltip on the button (other ways to add). */
export function PickImagesButton({
  onSources,
  label = 'Завантажити',
  variant = 'soft',
  disabled,
  hint
}: {
  onSources: (sources: FileSource[]) => void
  label?: string
  variant?: 'soft' | 'lime'
  disabled?: boolean
  hint?: string
}): ReactElement {
  const ref = useRef<HTMLInputElement>(null)
  const button = (
    <Button variant={variant} disabled={disabled} onClick={() => ref.current?.click()}>
      <ImagePlus /> {label}
    </Button>
  )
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
      {hint ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
    </>
  )
}
