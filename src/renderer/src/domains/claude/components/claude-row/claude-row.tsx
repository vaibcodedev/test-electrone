import type { ReactElement } from 'react'
import { ThumbsUp } from 'lucide-react'
import { CLAUDE_KIND_LABEL, type ClaudeItem } from '@shared/domain/claude'
import { fmtRelative } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { TagList } from '@/components/common/record/tags'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { MissingText } from '@/components/common/feedback/missing-text'
import { textPreviewLine } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { CopyButton } from '@/components/common/actions/copy-button'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_TEXT } from '../../model/constants'

/**
 * A record in the master list. A prompt with text gets its own «Скопіювати» beside the row's «⋯»;
 * `showKind` — the type badge, left out while the list is filtered by one kind.
 */
export function ClaudeRow({
  item,
  active,
  showKind,
  onOpen,
  onCopied,
  menu
}: {
  item: Pick<
    ClaudeItem,
    'id' | 'kind' | 'title' | 'summary' | 'content' | 'works' | 'tags' | 'updatedAt'
  >
  active: boolean
  showKind: boolean
  onOpen: () => void
  /** The prompt went to the clipboard: counted for «Часто копіюю». */
  onCopied: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const copyable = item.kind === 'prompt' && !!item.content.trim()
  const muted = active ? 'text-ink-muted' : 'text-muted-foreground'
  // As on the tile: the summary, else the start of the text itself.
  const text = item.summary || textPreviewLine(item.content, item.title)
  return (
    <div className="relative">
      {/* Room for the copy button only beside the title and summary: the meta line keeps the full
          width, so the time lines up with the rows without a button. */}
      <ListItem active={active} onClick={onOpen} menu={menu}>
        <div className={cn('flex min-w-0 items-center gap-1.5', copyable && 'pr-9')}>
          <span className="truncate text-body font-medium">{item.title}</span>
          <FavoriteMark entity={{ type: 'claude', id: item.id }} onInk={active} />
        </div>
        <div className={cn('mt-1 line-clamp-2 text-caption', muted, copyable && 'pr-9')}>
          {!text ? (
            <MissingText onInk={active}>{NO_TEXT}</MissingText>
          ) : item.summary ? (
            text
          ) : (
            <PreviewText body={item.content} title={item.title} inline />
          )}
        </div>
        {/* One meta line like notes and problems: type (unless filtered by it) · status · tags … time. */}
        <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
          {showKind && (
            <Badge
              variant="outline"
              className={cn(
                'h-5 shrink-0 font-normal',
                active && 'border-ink-foreground/20 text-ink-foreground'
              )}
            >
              {CLAUDE_KIND_LABEL[item.kind]}
            </Badge>
          )}
          {item.kind === 'prompt' && item.works && (
            <Badge
              variant={active ? 'soft' : 'success'}
              className={cn('h-5 shrink-0', active && 'bg-ink-foreground/12 text-ink-foreground')}
            >
              <ThumbsUp /> Працює
            </Badge>
          )}
          <div className="flex min-w-0 flex-1 overflow-hidden">
            <TagList tags={item.tags} max={2} className="flex-nowrap" />
          </div>
          <span className={cn('ml-auto shrink-0 text-meta whitespace-nowrap', muted)}>
            {fmtRelative(item.updatedAt)}
          </span>
        </div>
      </ListItem>
      {copyable && (
        <CopyButton
          text={item.content}
          variant="subtle"
          size="xs"
          message="Промт скопійовано"
          onCopied={onCopied}
          className={cn(
            // Left of the row's «⋯».
            'absolute top-2.5 right-10',
            active && 'bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/15'
          )}
        />
      )}
    </div>
  )
}
