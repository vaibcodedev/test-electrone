/**
 * Variety for the generated sections (gen-*.ts): which state record number `i` gets. In `states` every value turns
 * up within a few records (empty, short, long, a word without spaces); in `many` most records read normally and
 * the odd ones are empty or long, mixed through the list.
 */
import type { SeedContext } from './types'

export const cycle = <T>(list: readonly T[], i: number): T => list[i % list.length]

/** How filled record `i` is: `bare` — required fields only, `long` — at the limits. */
export type Fill = 'bare' | 'short' | 'full' | 'long'

export function fillOf(ctx: SeedContext, i: number): Fill {
  if (ctx.scale.kind === 'states') return cycle<Fill>(['short', 'full', 'bare', 'long', 'full'], i)
  if (i % 29 === 7) return 'long'
  if (i % 9 === 4) return 'bare'
  return i % 3 === 0 ? 'short' : 'full'
}

const WORDS = [
  'дашборд',
  'лендинг',
  'кеш',
  'міграція',
  'рефакторинг',
  'онбординг',
  'платежі',
  'пошук',
  'звіти',
  'сповіщення',
  'API',
  'тема',
  'форма',
  'таблиця',
  'графік',
  'мітки',
  'експорт',
  'імпорт',
  'календар',
  'бекап'
]
const VERBS = [
  'Зробити',
  'Перевірити',
  'Переписати',
  'Додати',
  'Прибрати',
  'Описати',
  'Пришвидшити'
]

/** «Додати кеш для звітів #12»: readable and unique. */
export function phrase(i: number): string {
  return `${cycle(VERBS, i)} ${cycle(WORDS, i * 7 + 3)} для ${cycle(WORDS, i * 3 + 11)}`
}

const LONG_WORD = 'Найнеймовірнішийдовжелезнийідентифікатор'.repeat(4)

/** A title for record `i`: normal, or at the limit / one word without spaces when the fill is `long`. */
export function titleOf(
  ctx: SeedContext,
  i: number,
  base: string,
  max: number = ctx.max.title
): string {
  const plain = `${base} ${i + 1}`
  if (fillOf(ctx, i) !== 'long') return plain.slice(0, max)
  return i % 2
    ? `${plain}: ${'дуже довга назва, що не влазить у рядок '.repeat(10)}`.slice(0, max)
    : `${plain} ${LONG_WORD}`.slice(0, max)
}

const PARAGRAPH =
  'Коротко, що тут і навіщо: контекст, що вже пробували, що вийшло. Посилання на джерело й наступний крок. '

/** Markdown text for a body/description field (or '' for `bare`). */
export function textOf(ctx: SeedContext, i: number, max: number): string {
  switch (fillOf(ctx, i)) {
    case 'bare':
      return ''
    case 'short':
      return `Одне речення про запис ${i + 1}.`.slice(0, max)
    case 'full':
      return `## Деталі\n\n${PARAGRAPH}\n\n- перший пункт\n- **другий** пункт\n- \`код\` у тексті\n\n${PARAGRAPH}`.slice(
        0,
        max
      )
    case 'long':
      return `${LONG_WORD}\n\n${PARAGRAPH.repeat(Math.ceil(max / PARAGRAPH.length))}`.slice(0, max)
  }
}

/** Plain text (no Markdown) for fields shown as text on tiles: descriptions, short notes. */
export function plainOf(ctx: SeedContext, i: number, max: number): string {
  return textOf(ctx, i, max)
    .replace(/^#+ |^- |\*\*|`/gm, '')
    .replace(/\n+/g, ' ')
    .trim()
}

/** Per-status count of a kanban: 40 cards in every column in `many`. */
export const perStatus = (ctx: SeedContext, statuses: number): number =>
  ctx.scale.kind === 'many' ? statuses * 40 : Math.max(ctx.scale.list, statuses * 2)

/** Day offsets that cover «прострочено / сьогодні / завтра / цього тижня / пізніше» and «без дати» (null). */
export const DUE_DAYS: readonly (number | null)[] = [-20, -3, -1, 0, 0, 1, 3, 6, 14, 45, null]

/** Timestamps spread back over `days` days (charts get a history): record `i` of `n`. */
export function spreadBack(
  ctx: SeedContext,
  i: number,
  n: number,
  days: number,
  hour = 12
): number {
  return ctx.at(-Math.floor((i * days) / Math.max(1, n)), hour)
}

/** A count of `states` or `many` size for a list with a minimum of `min` items in `states`. */
export const countOf = (ctx: SeedContext, size: 'list' | 'side' | 'nested', min = 0): number =>
  Math.max(ctx.scale[size], min)
