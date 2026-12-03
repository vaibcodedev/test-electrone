import type { ActiveTimer, TimeRecord } from '@shared/domain/time'
import { T0 } from '@/lib/storybook/seed-queries'

const HOUR = 3_600_000

/** Two finished records of a CRM project: one billable, one not. */
export const RECORDS: TimeRecord[] = [
  {
    id: 'e1',
    entityType: 'project',
    entityId: 'p1',
    description: 'Верстка каталогу',
    startedAt: T0 - 5 * HOUR,
    endedAt: T0 - 3 * HOUR,
    minutes: 120,
    billable: true,
    source: 'timer',
    createdAt: T0
  },
  {
    id: 'e2',
    entityType: 'project',
    entityId: 'p1',
    description: 'Дзвінок із клієнтом',
    startedAt: T0 - 8 * HOUR,
    endedAt: T0 - 7 * HOUR,
    minutes: 45,
    billable: false,
    source: 'manual',
    createdAt: T0
  }
]

/** The running timer, 25 minutes in. */
export const ACTIVE: ActiveTimer = {
  ...RECORDS[0],
  id: 'e3',
  endedAt: null,
  minutes: 25,
  // A live clock: the bar counts from now, like a timer started 25 minutes ago.
  startedAt: Date.now() - 25 * 60_000,
  title: 'Редизайн інтернет-магазину',
  pendingIdle: null
}
