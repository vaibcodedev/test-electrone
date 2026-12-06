import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { openUrl } from '@/lib/platform/open-url'
import { format } from 'date-fns'
import { BellRing, ExternalLink, Flame } from 'lucide-react'
import type { DailyBoard } from '@shared/domain/jobs'
import { useApi, useApiMutation } from '@/api/query'
import { LOCALE, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { BoardDot } from '../../board-label'

function TodayRow({ board }: { board: DailyBoard }): ReactElement {
  const checkin = useApiMutation('jobs', 'checkin')
  const t = board.today
  const target = board.dailyTarget
  // Met by applications alone: the mark is set and locked. It looks as done as a manual one (no faded
  // disabled state); the reason is in the description, readable without a hover or a focus stop.
  const auto = t.done && !t.checked
  return (
    <Item variant="muted" size="sm" className={cn(t.done && 'bg-chart-1/12')}>
      <Checkbox
        id={`board-${board.id}`}
        checked={t.checked || t.done}
        disabled={auto}
        onCheckedChange={(v) =>
          checkin.mutate({ boardId: board.id, day: t.day, checked: v === true })
        }
        aria-label={`Позначити ${board.name} на сьогодні`}
        className="size-5 rounded-full disabled:cursor-default disabled:opacity-100"
      />
      <ItemContent className="min-w-0">
        <ItemTitle className="flex items-center gap-2">
          <BoardDot color={board.color} />
          {board.name}
        </ItemTitle>
        <ItemDescription className="text-caption">
          {target > 0
            ? `${t.applied} з ${target} ${plural(target, ['відгуку', 'відгуків', 'відгуків'])}`
            : t.applied
              ? `${t.applied} ${plural(t.applied, ['відгук', 'відгуки', 'відгуків'])}`
              : 'просто перевірити'}
          {t.checked && !t.applied ? ' · перевірено, підхожих немає' : ''}
          {auto ? ' · зараховано автоматично' : ''}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {board.streak > 0 && (
          <Badge variant="soft" className="bg-card font-normal">
            <Flame className="text-warn" /> {board.streak}
          </Badge>
        )}
        {board.url && (
          <IconAction label={`Відкрити ${board.name}`} onClick={() => openUrl(board.url)}>
            <ExternalLink />
          </IconAction>
        )}
      </ItemActions>
    </Item>
  )
}

/** «Сьогодні»: the boards expected today with their marks, plus the evening reminder. */
export function TodayCard({
  today,
  className
}: {
  today: DailyBoard[]
  /** Place on the overview grid (gridRow). */
  className?: string
}): ReactElement {
  const navigate = useNavigate()
  const { data: settings } = useApi('settings', 'get')
  const expected = today.filter((b) => b.today.expected)
  const pending = expected.filter((b) => !b.today.done)
  const reminder = settings?.jobReminderTime
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Сьогодні, {format(new Date(), 'd MMMM', { locale: LOCALE })}</CardTitle>
        <CardDescription>
          {expected.length === 0
            ? 'Сьогодні на сайтах вихідний.'
            : pending.length
              ? `Не позначено: ${pending.map((b) => b.name).join(', ')}`
              : 'Усі сайти на сьогодні закрито.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {today.length === 0 ? (
          <EmptyState
            title="Сайтів поки немає"
            hint="Додайте Djinni, DOU, LinkedIn і задайте норму відгуків на день."
            action={
              <Button variant="subtle" onClick={() => navigate('/jobs/boards')}>
                Додати сайт
              </Button>
            }
            className="py-6"
          />
        ) : (
          <ItemGroup className="gap-1.5">
            {expected.map((b) => (
              <TodayRow key={b.id} board={b} />
            ))}
          </ItemGroup>
        )}
        {/* Wraps: in a narrow card the button goes under the text instead of squeezing it to a column. */}
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-card">
            <BellRing className="size-4 text-muted-foreground" />
          </span>
          <p className="min-w-0 flex-[1_1_10rem] text-caption leading-snug text-muted-foreground">
            {reminder ? (
              <>
                Нагадаю о{' '}
                <span className="font-medium text-foreground tabular-nums">{reminder}</span>, якщо
                щось не позначено
              </>
            ) : (
              'Вечірнє нагадування вимкнено'
            )}
          </p>
          <Button variant="subtle" size="xs" onClick={() => navigate('/settings')}>
            {reminder ? 'Змінити час' : 'Увімкнути'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
