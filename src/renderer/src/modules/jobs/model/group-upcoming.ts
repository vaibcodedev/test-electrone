import { addDays, isToday, isTomorrow, startOfDay } from 'date-fns'
import type { StageWithApplication } from '@shared/domain/jobs'
import { stageDate } from './labels'

export function groupUpcoming(
  list: StageWithApplication[],
  now: number
): { title: string; items: StageWithApplication[] }[] {
  // Calendar days, not 7 × 24 h: a DST change would shift the edge by an hour.
  const week = addDays(startOfDay(now), 7).getTime()
  const groups: Record<string, StageWithApplication[]> = {
    Сьогодні: [],
    Завтра: [],
    'Цього тижня': [],
    Пізніше: []
  }
  for (const s of list) {
    const t = stageDate(s)
    if (!t) groups['Пізніше'].push(s)
    else if (isToday(t) || t < now) groups['Сьогодні'].push(s)
    else if (isTomorrow(t)) groups['Завтра'].push(s)
    else if (t < week) groups['Цього тижня'].push(s)
    else groups['Пізніше'].push(s)
  }
  return Object.entries(groups)
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title, items }))
}
