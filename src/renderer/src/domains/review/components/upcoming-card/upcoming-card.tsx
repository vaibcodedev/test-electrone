import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { WeekSnapshot } from '@shared/domain/review'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { ListCard } from '@/components/common/data/list-card'
import { EventDate } from '@/components/common/data/event-date'

/**
 * «Наступного тижня»: what the calendar holds for the coming week, from today on; a row opens its page. `past` — a
 * week reviewed after it ended: the days after it may have passed already.
 */
export function UpcomingCard({
  upcoming,
  past = false,
  className
}: {
  upcoming: WeekSnapshot['upcoming']
  past?: boolean
  /** Place on the page grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  return (
    <ListCard title="Наступного тижня" className={className}>
      {upcoming.length ? (
        <ItemGroup className="-mx-2.5 gap-1">
          {upcoming.map((u, idx) => (
            <Item
              key={`${u.route}:${idx}`}
              asChild
              size="xs"
              className="cursor-pointer hover:bg-(--tile-hover)"
            >
              <button type="button" className="w-full text-left" onClick={() => navigate(u.route)}>
                {/* On a surface card the date block takes bg-card (DS §10); an all-day event has no time. */}
                <EventDate when={u.at} withTime={!u.allDay} className="bg-card" />
                <ItemContent className="min-w-0">
                  <ItemTitle className="w-full truncate font-normal">{u.title}</ItemTitle>
                </ItemContent>
              </button>
            </Item>
          ))}
        </ItemGroup>
      ) : (
        <CardEmptyText>
          {past
            ? 'Попереду з того тижня в календарі нічого.'
            : 'У календарі на наступний тиждень порожньо.'}
        </CardEmptyText>
      )}
    </ListCard>
  )
}
