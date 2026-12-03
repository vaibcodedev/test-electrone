import { useState, type ReactElement } from 'react'
import { fileUrl, isVideoPath, thumbUrl } from '@/lib/platform/files'
import { cn } from '@/lib/utils'
import { FittedImage } from '@/components/common/media/fitted-image'
import { MissingFile } from '@/components/common/media/missing-file'
import { DesignVideo } from '../design-video'

/**
 * Image or video of a stored file. A video plays by `play`: «hover» (tiles — the first frame at rest, plays while
 * its card is pointed at or focused, back to the start after), «controls» (the design dialog — the player, started
 * by its own ▶), «none» (pickers — the first frame), «auto» (previews — muted loop).
 */
export function DesignMedia({
  path,
  className,
  alt = '',
  play = 'hover',
  full = false
}: {
  path: string | null
  className?: string
  alt?: string
  play?: 'hover' | 'controls' | 'none' | 'auto'
  /** The original picture (the open design); tiles take the thumbnail. */
  full?: boolean
}): ReactElement {
  // The file was removed from the data folder: the picture says so instead of a broken-image icon.
  const [failed, setFailed] = useState<string | null>(null)
  if (!path) return <div className={cn('aspect-video bg-surface', className)} />
  if (failed === path) return <MissingFile label={full} className={className} />
  if (isVideoPath(path))
    return <DesignVideo src={fileUrl(path)} className={className} play={play} />
  return (
    <FittedImage
      src={full ? fileUrl(path) : thumbUrl(path)}
      alt={alt}
      onError={() => setFailed(path)}
      className={className}
    />
  )
}
