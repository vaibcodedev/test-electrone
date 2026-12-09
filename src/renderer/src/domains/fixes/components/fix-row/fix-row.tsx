import type { ReactElement } from 'react'
import type { Fix } from '@shared/domain/fixes'
import { fmtRelative } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { TagList } from '@/components/common/record/tags'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { firstLine } from '../../model/first-line'
import { NO_ERROR_TEXT } from '../../model/constants'

/** An error in the master list: title, the error's first line, one meta line. */
export function FixRow({
  fix,
  active,
  onOpen,
  menu
}: {
  fix: Pick<Fix, 'id' | 'title' | 'errorText' | 'resolved' | 'context' | 'tags' | 'updatedAt'>
  active: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const line = firstLine(fix.errorText)
  return (
    <ListItem active={active} onClick={onOpen} menu={menu}>
      {/* Height follows content: title line, error line (or what is missing), one meta line (status · place · tags … time).
          Only the unresolved state is marked: as a badge, not a coloured dot (docs/design-system.md → Чипы и строки). */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-body font-medium">{fix.title}</span>
        <FavoriteMark entity={{ type: 'fix', id: fix.id }} onInk={active} />
      </div>
      {line ? (
        <div
          className={cn(
            'mt-1 truncate font-mono text-meta',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {line}
        </div>
      ) : (
        // Not a value: said in words, on the same line, so the row keeps its height.
        <div className="mt-1 truncate text-meta">
          <MissingText onInk={active}>{NO_ERROR_TEXT}</MissingText>
        </div>
      )}
      <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
        {!fix.resolved && (
          <Badge
            variant={active ? 'soft' : 'destructive'}
            className={cn('h-5 shrink-0', active && 'bg-ink-foreground/12 text-ink-foreground')}
          >
            Не вирішено
          </Badge>
        )}
        {fix.context && (
          <Badge
            variant="outline"
            truncate
            className={cn('h-5 max-w-40', active && 'border-ink-foreground/20 text-ink-foreground')}
          >
            {fix.context}
          </Badge>
        )}
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <TagList tags={fix.tags} max={2} className="flex-nowrap" />
        </div>
        <span
          className={cn(
            'ml-auto shrink-0 text-meta whitespace-nowrap',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {fmtRelative(fix.updatedAt)}
        </span>
      </div>
    </ListItem>
  )
}
