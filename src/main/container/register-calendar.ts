import { STAGE_DEADLINE_SOURCE, STAGE_SOURCE } from '../modules/jobs'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import type { Container } from './index'

/** One calendar for everything: each module adds its dated items; interview events open the vacancy. */
export function registerCalendarFeeds(
  c: Pick<Container, 'calendar' | 'boards' | 'crm' | 'finance' | 'jobs'>
): void {
  for (const m of [c.boards, c.crm, c.finance, c.jobs]) {
    c.calendar.addFeedProvider((from, to) => m.calendarFeed(from, to))
  }
  const stageRoute = (e: { sourceId: string | null }): Partial<CalendarItem> | null => {
    const appId = e.sourceId ? c.jobs.applicationOfStage(e.sourceId) : null
    // The colour too: older stage events keep the one saved when they were created.
    return appId
      ? {
          source: 'interview',
          ref: { type: 'application', id: appId },
          color: FEED_COLOR.interview
        }
      : null
  }
  c.calendar.decorateSource(STAGE_SOURCE, stageRoute)
  c.calendar.decorateSource(STAGE_DEADLINE_SOURCE, stageRoute)
}
