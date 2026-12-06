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
