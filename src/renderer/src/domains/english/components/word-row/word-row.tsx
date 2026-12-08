import type { ReactElement } from 'react'
import type { Word } from '@shared/domain/english'
import { fillGaps, hasGaps } from '@shared/english-gaps'
import { fmtDay } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { KIND_LABEL, STAGE_COLOR, STAGE_LABEL_ONE } from '../../model/labels'
import { bindMenu } from '@/components/common/record-menu'
import { wordMenu } from '../../model/menu'

/** A word in the dictionary: term + kind on top, translation, the work sentence it came from, then stage and due. */
export function WordRow({
  word: w,
  active,
  now,
  showKind,
  onOpen
}: {
  word: Word
  active: boolean
  /** Page-level clock (render must stay pure). */
  now: number
  /** False while the list is filtered by kind: the same kind on every card is noise. */
  showKind: boolean
  onOpen: () => void
}): ReactElement {
  const muted = active ? 'text-ink-muted' : 'text-muted-foreground'
  const rule = w.kind === 'rule'
  // A rule shows its first example as a sentence (gaps filled), not its bracket markup.
  const example = rule ? fillGaps(w.example.trim().split('\n')[0] ?? '') : w.example
  const due = w.dueAt <= now ? 'повторити сьогодні' : `повторення ${fmtDay(w.dueAt)}`
  return (
    // Top-aligned in a stretched grid cell: a short card no longer floats in the middle, and the stage line is
    // pinned to the bottom (mt-auto), on one line across the row.
    <ListItem
      active={active}
      onClick={onOpen}
      className="h-full items-stretch [&>div]:flex [&>div]:flex-col"
      menu={bindMenu(wordMenu, w, { onOpen })}
    >
      <div className="flex items-baseline gap-2">
        <span className="font-display min-w-0 truncate text-heading leading-tight">{w.term}</span>
        <FavoriteMark entity={{ type: 'word', id: w.id }} onInk={active} className="self-center" />
        {/* Keeps its width (up to 2/5 of the line), the long term gives way: both shrinking left a lone «[». */}
        {w.transcription && (
          <span className={cn('max-w-2/5 shrink-0 truncate text-caption', muted)}>
            {w.transcription}
          </span>
        )}
      </div>
      {w.translation ? (
        <div
          className={cn(
            'mt-0.5 truncate text-body',
            active ? 'text-ink-foreground/85' : 'text-foreground/85'
          )}
        >
          {w.translation}
        </div>
      ) : (
        // Not a value: a missing translation must not read like one.
        <div className={cn('mt-0.5 truncate text-body italic', muted)}>
          {rule ? 'Правило не описано' : 'Переклад не додано'}
        </div>
      )}
      {example && (
        <div className={cn('mt-1.5 truncate text-caption italic', muted)}>«{example}»</div>
      )}
      {/* Quiet text, no badge: a warm badge on every row was louder than the word itself. */}
      {/* The last line: ListItem leaves it the full width (the room for «⋯» is kept only beside the lines above). */}
      <div className={cn('mt-auto flex items-center gap-3 pt-2.5 text-meta', muted)}>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: STAGE_COLOR[w.stage] }} />
          {STAGE_LABEL_ONE[w.stage]}
        </span>
        <span className="min-w-0 truncate">
          {rule && !hasGaps(w.example) ? 'не в тренуванні' : due}
        </span>
        {/* Most entries are words: only the other kinds are marked. */}
        {showKind && w.kind !== 'word' && (
          <span className="ml-auto shrink-0">{KIND_LABEL[w.kind]}</span>
        )}
      </div>
    </ListItem>
  )
}
