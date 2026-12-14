import { cn } from '@/lib/utils'
import { useSkeletonReveal } from '@/hooks/ui/use-skeleton'

/**
 * `inline` — a bar inside a line of text (a heading, a paragraph): a `span` laid out as inline-block, so the line
 * keeps its own height (the text's line box) and the page doesn't move when the text replaces it; a `div` would not
 * be allowed inside `<p>` / `<h1>`.
 * A bar on its own (not inside a SkeletonReveal) holds its place unseen for SKELETON_DELAY and then fades in, so a
 * quick load never paints it (docs/design-system.md §11); its pulse starts after the fade.
 */
function Skeleton({
  className,
  inline,
  ...props
}: React.ComponentProps<'div'> & { inline?: boolean }) {
  const { state, nested } = useSkeletonReveal(undefined, false)
  // How a lone bar comes in (audit-flicker reads it); inside a SkeletonReveal the box says it.
  const reveal = nested ? undefined : state
  const classes = cn(
    'rounded-md bg-accent',
    state === 'hidden' && 'invisible',
    state === 'fading' ? 'animate-skeleton-pulse-in' : 'animate-pulse',
    inline && 'inline-block align-middle',
    className
  )
  if (inline)
    return (
      <span
        data-slot="skeleton"
        data-skeleton={reveal}
        className={classes}
        {...(props as React.ComponentProps<'span'>)}
      />
    )
  return <div data-slot="skeleton" data-skeleton={reveal} className={classes} {...props} />
}

export { Skeleton }
