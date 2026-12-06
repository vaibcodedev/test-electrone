import { Children, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fileUrl, isVideoPath, thumbUrl } from '@/lib/platform/files'
import { FittedImage } from '@/components/common/media/fitted-image'
import { MutedVideo } from '@/components/common/media/muted-video'
import { IconAction } from '@/components/common/actions/icon-action'
import { RecordMenuButton } from '@/components/common/record-menu'
import { FRAME_ASPECT, OVERLAY_BUTTON, type FrameAspect } from './record-card-media-model'

/**
 * The picture's box inside `RecordCard.Media`: rounded 18 (the card's 24 minus its 6px frame), clipped. `isolate` +
 * `contain: paint` make the clip hold for an iframe or a transformed child too (overflow alone let a scaled live
 * preview leak past the corners). `aspect` — the frame's proportions; without it the content sets the height.
 */
export function RecordCardFrame({
  aspect,
  className,
  children
}: {
  aspect?: FrameAspect
  className?: string
  children?: ReactNode
}): ReactElement {
  return (
    <div
      data-slot="record-card-frame"
      className={cn(
        // A tint of the card's own text colour: the well under a transparent picture or a placeholder reads on
        // paper, ink and lime alike (an ink card remaps `foreground`; a fixed bg-card lost its muted text).
        'relative isolate w-full overflow-clip rounded-xl bg-foreground/5 [contain:paint]',
        aspect && FRAME_ASPECT[aspect],
        className
      )}
    >
      {children}
    </div>
  )
}

/**
 * A stored picture or video filling its frame. Tiles take the thumbnail (`thumbUrl`; the original is for the open
 * record), a picture smaller than the frame keeps its own size (`FittedImage`), a video shows its first frame and
 * plays muted while the card is pointed at or focused. No file, or it is gone — `fallback` (by default a quiet
 * «no picture» icon), never a broken image.
 */
export function RecordCardImage({
  path,
  alt = '',
  top,
  fallback,
  className
}: {
  path: string | null | undefined
  alt?: string
  /** Screenshots: keep the top of a long page, not its middle; a square or wide picture stays centred. */
  top?: boolean
  fallback?: ReactNode
  className?: string
}): ReactElement {
  const fill = cn('size-full object-cover', className)
  // No path — a quiet icon; a file that is gone — `fallback` or `MissingFile` (icon only: a tile has no room for the sentence).
  const empty = fallback ?? (
    <div className="grid size-full place-items-center text-muted-foreground">
      <ImageOff aria-hidden className="size-6" />
    </div>
  )
  if (!path) return <>{empty}</>
  if (isVideoPath(path))
    return (
      <MutedVideo
        src={fileUrl(path)}
        play="hover"
        fallback={fallback}
        className={cn(fill, top && 'object-top')}
      />
    )
  return (
    <FittedImage
      src={thumbUrl(path)}
      alt={alt}
      fallback={fallback}
      className={cn(fill, top && 'data-tall:object-top')}
    />
  )
}

/**
 * Badges and quick actions laid over the picture's top corner, 6px in from its edge (12px from the card's: clear of
 * the 18px curve). It follows `RecordCard.Title` in the markup, so Tab and screen readers meet the name first.
 * `reveal` — actions: shown on hover, on keyboard focus anywhere in the card and while their menu is open; badges
 * stay. Gaps between the buttons let the click through to the card.
 */
export function RecordCardOverlay({
  side = 'end',
  reveal,
  className,
  children
}: {
  side?: 'start' | 'end'
  reveal?: boolean
  className?: string
  children?: ReactNode
}): ReactElement | null {
  if (!Children.toArray(children).length) return null
  return (
    <div
      data-slot="record-card-overlay"
      className={cn(
        'pointer-events-none absolute top-3 flex items-center gap-1.5 *:pointer-events-auto',
        side === 'end' ? 'right-3' : 'left-3',
        reveal &&
          'opacity-0 transition-opacity duration-150 ease-soft group-focus-within/record-card:opacity-100 group-hover/record-card:opacity-100 has-aria-expanded:opacity-100',
        className
      )}
    >
      {children}
    </div>
  )
}

/** An icon action on the picture (`RecordCard.Overlay`): on a card plate, readable over any screenshot. */
export function RecordCardOverlayAction({
  className,
  ...props
}: Omit<ComponentProps<typeof IconAction>, 'size'>): ReactElement {
  return <IconAction {...props} size="icon-sm" className={cn(OVERLAY_BUTTON, className)} />
}

/** «⋯» of the card's record menu on the picture (RecordCard `menu`), last in `RecordCard.Overlay`. */
export function RecordCardOverlayMenu(): ReactElement {
  return <RecordMenuButton className={OVERLAY_BUTTON} />
}
