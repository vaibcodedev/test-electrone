import type { CardRepeat, RepeatFreq } from '@shared/domain/boards'

export const REPEAT_LABEL: Record<RepeatFreq | 'none', string> = {
  none: 'Не повторюється',
  daily: 'Щодня',
  weekly: 'Щотижня',
  monthly: 'Щомісяця'
}

/** ISO weekday (1 = понеділок) → short and full names. */
export const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
export const WEEKDAY_FULL = [
  'понеділок',
  'вівторок',
  'середа',
  'четвер',
  'п’ятниця',
  'субота',
  'неділя'
]

/** ISO weekday of a timestamp's local day. */
export const isoWeekday = (ts: number): number => ((new Date(ts).getDay() + 6) % 7) + 1

/** «Щодня», «Щотижня: пн, ср», «Щомісяця, 31-го» — the rule in words (tile tooltip, toast). */
export function repeatText(rule: CardRepeat): string {
  switch (rule.freq) {
    case 'daily':
      return REPEAT_LABEL.daily
    case 'weekly':
      return rule.days.length === 7
        ? `${REPEAT_LABEL.weekly}: щодня`
        : `${REPEAT_LABEL.weekly}: ${rule.days.map((d) => WEEKDAY_SHORT[d - 1].toLowerCase()).join(', ')}`
    case 'monthly':
      return rule.day ? `${REPEAT_LABEL.monthly}, ${rule.day}-го` : REPEAT_LABEL.monthly
  }
}

/** The repeat of a card in a few letters: «щодня», «пн, ср», «31-го». */
export function repeatShort(rule: CardRepeat): string {
  if (rule.freq === 'daily') return 'щодня'
  if (rule.freq === 'monthly') return rule.day ? `${rule.day}-го` : 'щомісяця'
  return rule.days.length === 7
    ? 'щодня'
    : rule.days.map((d) => WEEKDAY_SHORT[d - 1].toLowerCase()).join(', ')
}

/** The choices of «Повторення», «none» first. */
export const FREQS: (RepeatFreq | 'none')[] = ['none', 'daily', 'weekly', 'monthly']

/** The rule a new choice in «Повторення» starts with: weekly on the deadline's (or today's) weekday. */
export function ruleFor(freq: RepeatFreq, dueAt: number | null): CardRepeat {
  if (freq === 'weekly') return { freq, days: [isoWeekday(dueAt ?? Date.now())] }
  // The day of the month is the deadline's: main fills it in (and keeps «31-го» through лютий).
  return { freq }
}
