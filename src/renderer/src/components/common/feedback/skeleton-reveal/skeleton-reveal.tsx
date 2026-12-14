import type { ComponentProps, ReactElement } from 'react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'
import { SKELETON_DELAY } from '@/lib/motion/skeleton-timing'
import { SkeletonRevealContext, useSkeletonReveal } from '@/hooks/ui/use-skeleton'

/**
 * A skeleton that comes in as a whole (a page, a list, a card stub): from the first frame it holds its place
 * unseen (`opacity-0`, `inert`), so nothing moves when it shows or when the content takes it; after `delay` it fades
 * in (`animate-skeleton-in`), or at once when it takes over from a skeleton on screen. The Skeleton bars inside keep
 * no timer of their own. When it leaves after being seen, the content in its box fades in (docs/design-system.md
 * §11). `asChild` — the reveal goes on the child (a Card stub) instead of a `div`.
 */
export function SkeletonReveal({
  delay = SKELETON_DELAY,
  asChild,
  className,
  children,
  'aria-hidden': ariaHidden,
  ...props
}: ComponentProps<'div'> & { delay?: number; asChild?: boolean }): ReactElement {
  const { state, nested, ref } = useSkeletonReveal(delay)
  const hidden = state === 'hidden'
  const Comp = asChild ? Slot.Root : 'div'
  return (
    <SkeletonRevealContext.Provider value>
      <Comp
        {...props}
        ref={ref}
        data-skeleton={nested ? undefined : state}
        inert={hidden || undefined}
        aria-hidden={hidden || ariaHidden}
        className={cn(
          hidden && 'opacity-0',
          state === 'fading' && 'animate-skeleton-in',
          className
        )}
      >
        {children}
      </Comp>
    </SkeletonRevealContext.Provider>
  )
}
