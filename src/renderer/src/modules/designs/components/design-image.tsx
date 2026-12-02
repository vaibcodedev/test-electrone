import { useState, type ReactElement } from 'react'
import { cn } from '@/lib/utils'

/**
 * A picture that is smaller than its box (a 16px favicon, a small icon) is shown at its own size in the middle
 * instead of being stretched by `object-cover` into a blurry blow-up.
 */
export function DesignImage({
  src,
  alt,
  className
}: {
  src: string | undefined
  alt: string
  className?: string
}): ReactElement {
  const [small, setSmall] = useState(false)
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-small={small || undefined}
      onLoad={(e) => {
        const img = e.currentTarget
        setSmall(img.naturalWidth < img.clientWidth && img.naturalHeight < img.clientHeight)
      }}
      className={cn(className, 'data-small:object-scale-down data-small:object-center')}
    />
  )
}
