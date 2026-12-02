import type { ReactElement } from 'react'
import type { Tag } from '@shared/domain/common'

/** Colour dot + name of a tag in a picker list; a long name ends with «…» inside the popover. */
export function TagOptionName({ tag }: { tag: Pick<Tag, 'name' | 'color'> }): ReactElement {
  return (
    <>
      <span
        className="size-2 shrink-0 rounded-full ring-1 ring-foreground/20"
        style={{ background: tag.color ?? 'var(--muted-foreground)' }}
      />
      <span className="min-w-0 flex-1 truncate" title={tag.name}>
        {tag.name}
      </span>
    </>
  )
}
