import { useRef, type ReactElement, type ReactNode } from 'react'
import { MissingFile, useMissingFile } from '@/components/common/media/missing-file'
import { useReducedMotion } from '@/hooks/ui/use-reduced-motion'
import { useHoverPlayback } from './use-hover-playback'

/**
 * Tiles and pickers: muted, looping, no controls; «hover» plays while the card is pointed at or focused (and pauses
 * where it is when they leave). With «reduce motion» nothing starts by itself — the first frame stays, as with `none`.
 */
export function MutedVideo({
  src,
  className,
  play,
  fallback
}: {
  src: string | undefined
  className?: string
  play: 'hover' | 'none' | 'auto'
  /** The file is gone: this instead of a black box (by default `MissingFile`). */
  fallback?: ReactNode
}): ReactElement {
  const { missing, onError } = useMissingFile(src)
  const ref = useRef<HTMLVideoElement>(null)
  const reduced = useReducedMotion()
  useHoverPlayback(ref, play === 'hover' && !reduced)
  if (missing)
    return <>{fallback ?? <MissingFile label={false} className="size-full aspect-auto" />}</>
  const moving = play === 'auto' && !reduced
  return (
    <video
      ref={ref}
      // #t=0.1: the first frame shows at rest instead of a black box.
      src={moving ? src : src && `${src}#t=0.1`}
      className={className}
      onError={onError}
      muted
      loop
      autoPlay={moving}
      preload="metadata"
      playsInline
    />
  )
}
