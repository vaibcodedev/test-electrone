import { useEffect, useRef, type ReactElement } from 'react'

/** Tiles and pickers: muted, looping, no controls; «hover» plays while the card is pointed at or focused. */
export function MutedVideo({
  src,
  className,
  play
}: {
  src: string | undefined
  className?: string
  play: 'hover' | 'none' | 'auto'
}): ReactElement {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current
    if (play !== 'hover' || !video) return
    const card = video.closest<HTMLElement>('[data-slot="card"]') ?? video.parentElement
    if (!card) return
    const start = (): void => void video.play().catch(() => undefined)
    const stop = (): void => {
      video.pause()
      video.currentTime = 0
    }
    card.addEventListener('pointerenter', start)
    card.addEventListener('pointerleave', stop)
    card.addEventListener('focusin', start)
    card.addEventListener('focusout', stop)
    return () => {
      card.removeEventListener('pointerenter', start)
      card.removeEventListener('pointerleave', stop)
      card.removeEventListener('focusin', start)
      card.removeEventListener('focusout', stop)
    }
  }, [play])
  return (
    <video
      ref={ref}
      // #t=0.1: the first frame shows at rest instead of a black box.
      src={play === 'auto' ? src : src && `${src}#t=0.1`}
      className={className}
      muted
      loop
      autoPlay={play === 'auto'}
      preload="metadata"
      playsInline
    />
  )
}
