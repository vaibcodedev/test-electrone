import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Item } from '@/components/ui/item'
import { RecordMenu, RecordMenuButton } from '@/components/common/record-menu'
import type { RecordMenuBinding } from '@/components/common/record-menu'

/**
 * Selectable list row for master lists (shadcn Item; selected = ink like the reference). With `menu`
 * (`bindMenu(def, record, ctx)`) the row has the record menu: right click, and «⋯» in its top right corner
 * (beside the row's button, never inside it; the row keeps room for it).
 */
export function ListItem({
  active,
  onClick,
  children,
  className,
  align = 'center',
  menu
}: {
  active?: boolean
  onClick: () => void
  children: ReactNode
  className?: string
  /**
   * `top`: a grid card — the content is a column stretched to the row's full height (a footer can sit at the
   * bottom with mt-auto) instead of being centred vertically.
   */
  align?: 'center' | 'top'
  menu?: RecordMenuBinding
}): ReactElement {
  const top = align === 'top'
  const row = (
    <Item
      asChild
      variant={active ? 'active' : 'muted'}
      size="sm"
      className={cn(
        top && 'items-stretch',
        // Still the hovered row while the pointer is on its «⋯».
        menu && !active && 'group-hover/record-menu:bg-(--tile-hover)',
        className
      )}
    >
      <button
        type="button"
        onClick={onClick}
        data-active={active || undefined}
        aria-current={active || undefined}
      >
        {/* overflow-wrap: one long word (a pasted URL, «аааа…») wraps instead of widening the row. */}
        {/* Room for «⋯» beside the lines it covers; the last line (meta, time) reaches the row's right edge. */}
        <div
          className={cn(
            'w-full min-w-0 wrap-anywhere',
            top && 'flex flex-col',
            menu && '[&>*:first-child]:pr-7 [&>*:not(:last-child)]:pr-7'
          )}
        >
          {children}
        </div>
      </button>
    </Item>
  )
  if (!menu) return row
  return (
    // h-full: a grid card (align top) stretches to its cell through the area.
    <RecordMenu def={menu.def} record={menu.record} ctx={menu.ctx} className="h-full">
      {row}
      <RecordMenuButton onHover onInk={active} className="absolute top-2 right-2" />
    </RecordMenu>
  )
}
