import { cn } from '@/lib/utils'

/**
 * `inline` — a bar inside a line of text (a heading, a paragraph): a `span` laid out as inline-block, so the line
 * keeps its own height (the text's line box) and the page doesn't move when the text replaces it; a `div` would not
 * be allowed inside `<p>` / `<h1>`.
 */
function Skeleton({
  className,
  inline,
  ...props
}: React.ComponentProps<'div'> & { inline?: boolean }) {
  const classes = cn(
    'animate-pulse rounded-md bg-accent',
    inline && 'inline-block align-middle',
    className
  )
  if (inline)
    return (
      <span data-slot="skeleton" className={classes} {...(props as React.ComponentProps<'span'>)} />
    )
  return <div data-slot="skeleton" className={classes} {...props} />
}

export { Skeleton }
