import type { ReactElement } from 'react'
import { ChevronRight } from 'lucide-react'
import { fmtRelative } from '@/lib/format/format'
import { Item } from '@/components/ui/item'
import { ProgressLine } from '@/components/common/data/progress-line'
import type { Entry } from '../../model/types'
import { EntryTags } from '../entry-tags'
import { FigureTiles } from '../figure-tiles'
import { Marks } from '../marks'
import { SiteMark } from '../site-mark'

/** Tags on a card: a few, then «+N» (the record shows them all). */
const TAGS_ON_CARD = 3

/**
 * A record in a list, drawn like Vault's record card (`RecordCard`): a surface tile with the title and one line about
 * it, a sum on the right, a bar or small tiles when the record has them, then its badges and tags with the time of the
 * last change. The whole card opens the record: a phone has no hover, so its chevron says so at rest (static tiles have
 * none and no fill, FigureTiles), and the card answers the press with the desktop hover look.
 */
export function EntryCard({ href, entry: e }: { href: string; entry: Entry }): ReactElement {
  const meta = (e.marks?.length ?? 0) > 0 || e.tags.length > 0 || e.updatedAt !== undefined
  return (
    <Item
      asChild
      variant="muted"
      className="flex-col flex-nowrap items-stretch gap-3 rounded-3xl p-4 transition-[background-color,box-shadow] active:bg-(--tile-hover) active:inset-ring active:inset-ring-(--card-ring)"
    >
      <a href={href}>
        <div className="flex items-start gap-3">
          {e.site && <SiteMark url={e.site.url} title={e.site.title} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="line-clamp-2 text-body font-semibold wrap-anywhere">{e.title}</h3>
            {e.hint && <p className="line-clamp-2 text-caption text-muted-foreground">{e.hint}</p>}
          </div>
          {e.aside && (
            <span className="flex max-w-2/5 shrink-0 flex-col text-right text-body font-semibold tabular-nums">
              {e.aside.split(' · ').map((part) => (
                <span key={part}>{part}</span>
              ))}
            </span>
          )}
          <ChevronRight
            aria-hidden
            className="-mr-1 mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
        </div>
        {e.progress && (
          <ProgressLine
            value={e.progress.done}
            total={e.progress.total}
            states={e.progress.states}
            label={e.progress.label}
            continuous={e.progress.continuous}
          />
        )}
        {e.figures && <FigureTiles items={e.figures} tone="card" />}
        {meta && (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {e.marks && <Marks marks={e.marks} />}
            <EntryTags names={e.tags} max={TAGS_ON_CARD} className="w-auto" />
            {e.updatedAt !== undefined && (
              <span className="ml-auto pl-1 text-meta whitespace-nowrap text-muted-foreground">
                {fmtRelative(e.updatedAt)}
              </span>
            )}
          </div>
        )}
      </a>
    </Item>
  )
}
