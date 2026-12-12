import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { format } from 'date-fns'
import { ArrowRight, CircleAlert } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import type { DueCard } from '@shared/domain/boards'
import { LOCALE, capitalize } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { SegmentBar } from '@/components/common/data/segment-bar'
import { Illustration } from '@/components/common/feedback/illustration'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { GROUPS, TODAY_LIMIT, headline, lateText } from '../../model/today'
import { RowLink } from '../row-link'
import { RecordMenu } from '@/components/common/record-menu'
import { entityMenu } from '@/components/common/record-menu'

/** The ink hero tile: today's and overdue board cards. */
export function TodayCard({
  cards,
  overdue,
  overdueTotal = overdue.length,
  className
}: {
  cards: DueCard[]
  /** The longest-missed deadlines; `overdueTotal` counts them all (the server sends at most 20). */
  overdue: DueCard[]
  overdueTotal?: number
  /** Column span from the home grid (layout.ts). */
  className?: string
}): ReactElement {
  const all = [...overdue, ...cards]
  const done = all.filter((c) => c.columnIsDone).length
  const lateOpen = overdue.filter((c) => !c.columnIsDone)
  // Missed deadlines the server only counted: in the totals and in «Ще N», never silently gone.
  const unlisted = Math.max(0, overdueTotal - overdue.length)
  const lateCount = lateOpen.length + unlisted
  const total = all.length + unlisted
  const todayOpen = cards.filter((c) => !c.columnIsDone)
  const open = [...lateOpen, ...todayOpen]
  const more = Math.max(0, open.length - TODAY_LIMIT) + unlisted
  // One limit for both groups; the late ones come first, so today's never push them out.
  const shown = open.slice(0, TODAY_LIMIT)
  const lateIds = new Set(lateOpen.map((c) => c.id))
  const named = lateOpen.length > 0 && todayOpen.length > 0
  const [todayStart] = useState(() => new Date().setHours(0, 0, 0, 0))
  const navigate = useNavigate()
  return (
    <Card
      className={cn('@container relative min-h-75 gap-0 bg-ink p-6 text-ink-foreground', className)}
    >
      <div className="flex items-center justify-between text-caption text-ink-muted">
        <span>{capitalize(format(new Date(), 'EEEE, d MMMM', { locale: LOCALE }))}</span>
        {total > 0 && (
          <Badge variant="soft" className="bg-ink-foreground/10 text-ink-foreground tabular-nums">
            {done}/{total}
          </Badge>
        )}
      </div>
      <h2 className="font-display mt-3 text-title">
        {headline(todayOpen.length, lateCount, total)}
      </h2>
      {all.length > 0 && (
        <SegmentBar
          value={done}
          total={total}
          segments={Math.min(total, 8)}
          className="mt-4 text-ink-foreground"
        />
      )}
      <div className="mt-4 flex flex-col gap-3">
        {GROUPS.map(({ key, label }) => {
          const late = key === 'late'
          const rows = shown.filter((c) => lateIds.has(c.id) === late)
          if (!rows.length) return null
          return (
            <section key={key} aria-label={label}>
              {/* Both groups are named, so a row needs no status of its own — no «прострочено» on every line. */}
              {named && (
                <h3 className="mb-1 flex items-center gap-1.5 px-2 text-caption font-semibold text-ink-muted">
                  {late && <CircleAlert aria-hidden className="size-4" />}
                  {label}
                  <span className="tabular-nums">{late ? lateCount : todayOpen.length}</span>
                </h3>
              )}
              <ItemGroup className="gap-0.5">
                {rows.map((c) => (
                  <RecordMenu
                    asChild
                    key={c.id}
                    def={entityMenu}
                    record={{ type: 'card', id: c.id, title: c.title }}
                  >
                    <RowLink
                      to={ENTITY_META.card.route(c.id)}
                      // On ink the lime ring is invisible in the dark theme (≈1,1:1): focus takes the ink-foreground colour.
                      // [button]:hover — the same variant as Item's own bg-surface hover, so tailwind-merge replaces it
                      // (a plain hover: lost to it, and the row turned into a dark pill with dark text).
                      className="rounded-xl text-ink-foreground [button]:hover:bg-ink-foreground/8 focus-visible:border-ink-foreground focus-visible:ring-ink-foreground/60"
                    >
                      <ItemMedia>
                        <span
                          className={cn(
                            'size-2 rounded-full',
                            PRIORITY_DOT[c.priority],
                            // No priority: a visible hollow ring on ink and on paper alike, not an invisible hole.
                            c.priority === 'none' && 'ring-ink-muted'
                          )}
                        />
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="w-full truncate text-lead font-normal">
                          {c.title}
                        </ItemTitle>
                      </ItemContent>
                      {/* Late: how late (a fact; no status colours on ink, §6). Today: the board — it gives way to the title. */}
                      <span
                        className="max-w-[40%] min-w-0 shrink-0 truncate text-caption text-ink-muted"
                        title={late ? undefined : c.boardTitle}
                      >
                        {late ? lateText(todayStart, c.dueAt!) : c.boardTitle}
                      </span>
                    </RowLink>
                  </RecordMenu>
                ))}
              </ItemGroup>
            </section>
          )
        })}
      </div>
      {more > 0 && (
        <Button
          variant="subtle"
          size="xs"
          className="mt-2 self-start bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/15 focus-visible:outline-ink-foreground"
          onClick={() => navigate('/calendar')}
        >
          Ще {more} <ArrowRight />
        </Button>
      )}
      {!all.length && (
        <p className="mt-4 max-w-sm text-body text-ink-muted">
          Поставте дедлайн картці на дошці — вона з’явиться тут у потрібний день.
        </p>
      )}
      {/* The hero picture of a calm day; a narrow card has no room beside the text. */}
      {!open.length && (
        <Illustration
          name={all.length ? 'trophy' : 'tea-cup'}
          size="hero"
          className="absolute right-6 bottom-6 @max-md:hidden"
        />
      )}
    </Card>
  )
}
