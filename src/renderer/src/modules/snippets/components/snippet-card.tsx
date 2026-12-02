import type { ReactElement } from 'react'
import type { Snippet } from '@shared/domain/snippets'
import { cn } from '@/lib/utils'
import { fmtRelative, mdPreview, plural } from '@/lib/format/format'
import { LANGUAGE_LABEL } from '@/lib/format/code-language'
import { clickableProps } from '@/lib/platform/clickable'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { CopyButton } from '@/components/common/actions/copy-button'
import { CodeBlock } from '@/components/common/editor/code-block'
import type { RecordMenuBinding } from '@/features/record-menu/model'
import { RecordMenuTile } from '@/features/record-menu/record-menu'
import { LANGUAGE_COLOR, TIMES } from '../model/constants'

/**
 * Grid card: header (title + language dot), one-line description, a fixed 6-line code preview
 * (wrapped, no scroll), footer with tags, date/copies and «Скопіювати» when there is code to copy.
 * Every card has the same height: the code box, the description line and the footer height are always there.
 */
export function SnippetCard({
  item,
  active,
  compact,
  onOpen,
  onCopied,
  menu
}: {
  item: Pick<
    Snippet,
    'id' | 'title' | 'language' | 'description' | 'code' | 'tags' | 'copyCount' | 'updatedAt'
  >
  active: boolean
  compact: boolean
  onOpen: () => void
  /** The code went to the clipboard: counted for «Часто копіюю». */
  onCopied: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const muted = active ? 'text-ink-muted' : 'text-muted-foreground'
  const hasCode = !!item.code.trim()
  const description = mdPreview(item.description)
  return (
    <RecordMenuTile menu={menu} onInk={active} buttonClassName="absolute top-[13px] right-3">
      <Card
        {...clickableProps(onOpen)}
        aria-current={active || undefined}
        // `tile` brings hover, cursor and the focus ring. The ink card keeps the global :focus-visible outline, only
        // drawn inside: `outline-none` would set the outline style to none for the focus-visible state too.
        className={cn(
          'h-full min-w-0 gap-3 py-4',
          active ? 'bg-ink text-ink-foreground focus-visible:-outline-offset-2' : 'tile'
        )}
      >
        {/* pr-10: room for the «⋯» in the corner (it sits beside the card, not inside its button). */}
        <CardHeader className="gap-1 pr-10 pl-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-body font-semibold">{item.title}</span>
              <FavoriteMark entity={{ type: 'snippet', id: item.id }} onInk={active} />
            </span>
            <span className={cn('flex shrink-0 items-center gap-1.5 text-meta', muted)}>
              <span
                className="size-2 rounded-full"
                style={{ background: LANGUAGE_COLOR[item.language] }}
              />
              {LANGUAGE_LABEL[item.language]}
            </span>
          </div>
          {/* Compact (a record is open): the description, which tells snippets apart, only when there is one. */}
          {compact ? (
            description && <div className={cn('truncate text-caption', muted)}>{description}</div>
          ) : (
            <div className={cn('min-h-5 truncate text-caption', muted)}>{description || ' '}</div>
          )}
        </CardHeader>
        {!compact && (
          <CardContent className="min-w-0 px-4">
            {hasCode ? (
              <div className="h-36 overflow-hidden rounded-xl">
                <CodeBlock
                  preview
                  code={item.code}
                  language={item.language}
                  maxLines={6}
                  className="h-full rounded-xl text-meta"
                />
              </div>
            ) : (
              // No frame: a dashed box read as an input. The height stays, so the cards of a row line up.
              <div
                className={cn('grid h-36 place-items-center px-4 text-center text-caption', muted)}
              >
                Коду ще немає
              </div>
            )}
          </CardContent>
        )}
        <CardFooter className={cn('min-h-7 min-w-0 gap-3 px-4', !compact && 'mt-auto')}>
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            {!compact && <TagList tags={item.tags} max={2} className="flex-nowrap" />}
            <span className={cn('shrink-0 truncate text-meta', muted)}>
              {item.copyCount > 0
                ? `скопійовано ${item.copyCount} ${plural(item.copyCount, TIMES)}`
                : fmtRelative(item.updatedAt)}
            </span>
          </div>
          {/* No code — no button: a disabled «Скопіювати» in every empty card did nothing and said nothing. */}
          {hasCode && (
            <CopyButton
              text={item.code}
              label="Скопіювати"
              message="Код скопійовано"
              variant="subtle"
              size="xs"
              onCopied={onCopied}
              className={cn(
                'shrink-0',
                active && 'bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/15'
              )}
            />
          )}
        </CardFooter>
      </Card>
    </RecordMenuTile>
  )
}
