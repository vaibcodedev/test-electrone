import { IDLE_CHOICES, type IdleMinutes } from '@shared/domain/time'

/** «Налаштування → Таймер»: how each idle threshold reads in the list. */
export const IDLE_LABEL: Record<IdleMinutes, string> = {
  0: 'Не питати',
  5: 'Після 5 хв',
  10: 'Після 10 хв',
  15: 'Після 15 хв',
  30: 'Після 30 хв'
}

/** The list order: the shortest first, «Не питати» last. */
export const IDLE_OPTIONS: readonly IdleMinutes[] = [...IDLE_CHOICES.filter((m) => m > 0), 0]

export const isIdleMinutes = (v: number): v is IdleMinutes =>
  (IDLE_CHOICES as readonly number[]).includes(v)
