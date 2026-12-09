import type { ReactElement } from 'react'
import type { Snippet } from '@shared/domain/snippets'
import { cn } from '@/lib/utils'
import { fmtRelative, mdPreview, plural } from '@/lib/format/format'
import { LANGUAGE_LABEL } from '@/lib/format/code-language'
import { FitRow } from '@/components/common/data/fit-row'
import { TagList } from '@/components/common/record/tags'
import { CopyButton } from '@/components/common/actions/copy-button'
import { CodeBlock } from '@/components/common/editor/code-block'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { LANGUAGE_COLOR, TIMES } from '../../model/constants'

/**
 * Grid card: title with the language, one-line description, a fixed 6-line code preview (wrapped, no scroll) and
 * the bottom line with tags, date/copies and «Скопіювати» (an empty place without code). Every card has the same height: the
 * code box and the description line are always there. Compact (a record is open beside the list): title,
 * description (or that there is none), the bottom line.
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
  const hasCode = !!item.code.trim()
  const description = mdPreview(item.description)
  return (
    <RecordCard
      menu={menu}
      layout={compact ? 'compact' : 'stack'}
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'snippet', id: item.id }}>
        {item.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      {/* The line says it when empty, on the tile and in the list row: the code boxes of a grid row line up. */}
      <RecordCard.Description className={cn(!compact && 'min-h-5')}>
        {description || <MissingText>{NO_DESCRIPTION}</MissingText>}
      </RecordCard.Description>
      {!compact && (
        <RecordCard.Body>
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
            <div className="grid h-36 place-items-center px-4 text-center text-caption text-muted-foreground">
              Коду ще немає
            </div>
          )}
        </RecordCard.Body>
      )}
      {/* A narrow card moves «Скопіювати» to a second line rather than cut the language or the time. */}
      <RecordCard.Meta className="mt-3 flex-wrap gap-y-2">
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            aria-hidden
            className="size-2 rounded-full"
            style={{ background: LANGUAGE_COLOR[item.language] }}
          />
          {LANGUAGE_LABEL[item.language]}
        </span>
        {/* Tags only get what is left over (basis 0): they give way first, the date or the copy count stays whole. */}
        <FitRow className="flex-1 basis-0">
          {!compact && <TagList tags={item.tags} max={2} className={TEXT_TILE.tags} />}
        </FitRow>
        {/* The time ends every card's line, «Скопіювати» stands before it (and moves to a second line with it): no
            code — no button, and no room held for one, which left the time hanging in the middle. */}
        <span className="ml-auto flex shrink-0 items-center gap-3">
          {hasCode && (
            <CopyButton
              text={item.code}
              label="Скопіювати"
              message="Код скопійовано"
              variant="subtle"
              size="xs"
              onCopied={onCopied}
            />
          )}
          <span>
            {item.copyCount > 0
              ? `скопійовано ${item.copyCount} ${plural(item.copyCount, TIMES)}`
              : fmtRelative(item.updatedAt)}
          </span>
        </span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
