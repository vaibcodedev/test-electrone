import { useState, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { MissingFile, useMissingFile } from '@/components/common/media/missing-file'

/**
 * A picture that is smaller than its box (a 16px favicon, a small icon) is shown at its own size in the middle
 * instead of being stretched by `object-cover` into a blurry blow-up. `data-tall` marks a picture taller than it
 * is wide (a long screenshot: a caller may keep its top). The file is gone or unreadable — `fallback` (by default
 * `MissingFile`), never a broken-image icon. `size` — the file's own pixels, when known: the box takes its proportions
 * before the file loads (with `w-full` and an auto height), so what is under the picture doesn't jump down then.
 */
export function FittedImage({
  src,
  alt,
  className,
  fallback,
  size
}: {
  src: string | undefined
  alt: string
  className?: string
  fallback?: ReactNode
  size?: { width: number | null; height: number | null }
}): ReactElement {
  const [small, setSmall] = useState(false)
  const [tall, setTall] = useState(false)
  const { missing, onError } = useMissingFile(src)
  if (missing)
    return <>{fallback ?? <MissingFile label={false} className="size-full aspect-auto" />}</>
  return (
    <img
      src={src}
      alt={alt}
      width={size?.width ?? undefined}
      height={size?.height ?? undefined}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-small={small || undefined}
      data-tall={tall || undefined}
      onLoad={(e) => {
        const img = e.currentTarget
        setSmall(img.naturalWidth < img.clientWidth && img.naturalHeight < img.clientHeight)
        setTall(img.naturalHeight > img.naturalWidth)
      }}
      onError={onError}
      className={cn(className, 'data-small:object-scale-down data-small:object-center')}
    />
  )
}
