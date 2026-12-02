import type { ReactElement } from 'react'
import type { Library } from '@shared/domain/libraries'
import { clickableProps } from '@/lib/platform/clickable'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import type { RecordMenuBinding } from '@/features/record-menu/model'
import { RecordMenuTile } from '@/features/record-menu/record-menu'
import { InstallCommand } from './install-command'
import { LinkButtons } from './link-buttons'
import { StatusBadge } from './status-badge'

/**
 * Grid card in the same language as snippet cards: equal height (h-full, footer pinned), purpose
 * one line with reserved height, install row when there is a command. With a record open the list turns into
 * compact one-line rows (title + status), so a narrow list pane stays readable.
 */
export function LibraryCard({
  lib,
  active,
  compact,
  onOpen,
  menu
}: {
  lib: Pick<
    Library,
    | 'id'
    | 'name'
    | 'status'
    | 'purpose'
    | 'installCmd'
    | 'tags'
    | 'npmUrl'
    | 'githubUrl'
    | 'docsUrl'
  >
  active: boolean
  compact: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const muted = active ? 'text-ink-muted' : 'text-muted-foreground'
  // `tile` brings hover, cursor and the focus ring. The ink card keeps the global :focus-visible outline, only
  // drawn inside: `outline-none` would set the outline style to none for the focus-visible state too.
  const base = cn(
    'h-full min-w-0',
    active ? 'bg-ink text-ink-foreground focus-visible:-outline-offset-2' : 'tile'
  )
  if (compact) {
    return (
      <RecordMenuTile
        menu={menu}
        onHover
        onInk={active}
        buttonClassName="absolute top-1/2 right-3 -mt-3"
      >
        <Card
          {...clickableProps(onOpen)}
          aria-current={active || undefined}
          className={cn(base, 'gap-0 py-3 pr-10 pl-4')}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-body font-semibold">{lib.name}</span>
              <FavoriteMark entity={{ type: 'library', id: lib.id }} onInk={active} />
            </span>
            <StatusBadge status={lib.status} onInk={active} />
          </div>
        </Card>
      </RecordMenuTile>
    )
  }
  return (
    <RecordMenuTile menu={menu} onInk={active}>
      <Card
        {...clickableProps(onOpen)}
        aria-current={active || undefined}
        className={cn(base, 'gap-3 py-4')}
      >
        <CardHeader className="gap-1 pr-10 pl-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-body font-semibold">{lib.name}</span>
              <FavoriteMark entity={{ type: 'library', id: lib.id }} onInk={active} />
            </span>
            <StatusBadge status={lib.status} onInk={active} />
          </div>
          <div className={cn('min-h-5 truncate text-caption', muted)}>{lib.purpose || ' '}</div>
        </CardHeader>
        {lib.installCmd.trim() && (
          <CardContent className="min-w-0 px-4">
            <InstallCommand cmd={lib.installCmd} onInk={active} />
          </CardContent>
        )}
        {/* Tags on their own row: next to three link buttons they shrank to bare dots. */}
        <CardFooter className="mt-auto min-w-0 flex-col items-stretch gap-2 px-4">
          <TagList tags={lib.tags} max={3} className="flex-nowrap overflow-hidden" />
          <LinkButtons lib={lib} onInk={active} />
        </CardFooter>
      </Card>
    </RecordMenuTile>
  )
}
