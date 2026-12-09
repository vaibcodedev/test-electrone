import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, CalendarPlus } from 'lucide-react'
import type { Application } from '@shared/domain/jobs'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { WindowSpacer, useWindowedRows } from '@/components/common/data/window-spacer'
import { askToSchedule } from '../../../model/schedule-stage'
import { INTERVIEW_ROW_ESTIMATE, INTERVIEW_WINDOW_FROM } from '../../../model/constants'

const applicationKey = (a: Application): string => a.id

/** Vacancies already in «Співбесіда» / «Тестове» with nothing in the calendar; a long list renders only the rows near the screen. */
export function UndatedList({ applications }: { applications: Application[] }): ReactElement {
  const navigate = useNavigate()
  const { bodyRef, rows, before, after } = useWindowedRows(
    applications,
    applicationKey,
    INTERVIEW_ROW_ESTIMATE,
    { from: INTERVIEW_WINDOW_FROM, overscan: 6, gap: 8 }
  )
  return (
    <ItemGroup ref={bodyRef} className="gap-2">
      <WindowSpacer height={before} />
      {rows.map(({ item: a, key, measure }) => (
        <Item key={key} variant="muted" size="sm" className="gap-3" {...measure}>
          <ItemContent className="min-w-0">
            <ItemTitle className="w-full truncate">{a.company || a.title}</ItemTitle>
            <ItemDescription className="truncate text-caption">
              {[
                a.company ? a.title : '',
                a.status === 'test' ? 'Тестове без терміну здачі' : 'Співбесіда без дати'
              ]
                .filter(Boolean)
                .join(' · ')}
            </ItemDescription>
          </ItemContent>
          <ItemActions className="gap-1.5">
            <Button variant="subtle" size="sm" onClick={() => askToSchedule(a, a.status)}>
              <CalendarPlus /> Запланувати
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => navigate(`/jobs/applications?open=${a.id}`)}
            >
              Вакансія <ArrowRight />
            </Button>
          </ItemActions>
        </Item>
      ))}
      <WindowSpacer height={after} />
    </ItemGroup>
  )
}
