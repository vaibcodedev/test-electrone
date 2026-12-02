import type { IcsSource } from '@shared/domain/calendar'
import { LOCALE } from '@/lib/format/format'

/** Column heads of the month grid. */
export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

/** Month cell geometry (px) for the «how many lines fit» count: padding, day header, one item line, gap. */
export const CELL = { pad: 16, header: 26, line: 19, gap: 2 }

/** Weeks start on Monday, in Ukrainian. */
export const WEEK = { weekStartsOn: 1 as const, locale: LOCALE }

export type CalendarView = 'month' | 'week'

export const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Місяць' },
  { value: 'week', label: 'Тиждень' }
]

/** The .ics export dialog: what each source adds to the file. */
export const ICS_SOURCE_TEXT: Record<IcsSource, { label: string; hint: string }> = {
  event: { label: 'Мої події', hint: 'Усі, з повторенням і нагадуваннями' },
  card: { label: 'Дедлайни карток', hint: 'Картки дошок, які ще не в «Готово»' },
  money: { label: 'Оплати й платежі', hint: 'Очікувані оплати проєктів і регулярні платежі' },
  project: { label: 'Дедлайни проєктів', hint: 'Незавершені проєкти клієнтів' },
  jobs: { label: 'Співбесіди й «Нагадати про себе»', hint: 'Етапи вакансій і дати нагадувань' },
  credential: {
    label: 'Терміни доступів',
    hint: 'Коли спливає API-ключ і коли продовжити домен — без паролів'
  }
}
