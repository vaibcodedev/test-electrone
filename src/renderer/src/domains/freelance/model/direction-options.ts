import {
  purposeFits,
  TEMPLATE_DIRECTIONS,
  type MessageTemplate,
  type TemplateDirection
} from '@shared/domain/freelance'

/**
 * The «Фриланс» / «Вакансії» chips of the templates page: only a direction that really filters — with templates and
 * not all of them («Будь-де» ones count in both, so «Фриланс 13» beside «Усі 13» showed the same list). The chosen
 * one always stays, or there would be nothing to switch back from.
 */
export function directionOptions(
  templates: readonly Pick<MessageTemplate, 'purpose'>[],
  selected: TemplateDirection | undefined
): { value: TemplateDirection; count: number }[] {
  return TEMPLATE_DIRECTIONS.map((value) => ({
    value,
    count: templates.filter((t) => purposeFits(t.purpose, value)).length
  })).filter((o) => o.value === selected || (o.count > 0 && o.count < templates.length))
}

/** Templates per situation under a direction («Будь-де» ones count in both). */
export function situationCounts(
  all: readonly Pick<MessageTemplate, 'purpose' | 'situation'>[],
  d: TemplateDirection | undefined
): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of all)
    if (!d || purposeFits(t.purpose, d)) m.set(t.situation, (m.get(t.situation) ?? 0) + 1)
  return m
}
