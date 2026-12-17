import type { PortfolioCase } from '@shared/domain/freelance'
import { tagNames } from '@shared/domain/import'

/**
 * A portfolio case in the JSON import's format («Скопіювати як JSON»): the text fields and the link. The cover is a
 * file and the project a link to another record — both stay out, as in the import.
 */
export function caseJson(
  c: PortfolioCase
): Pick<
  PortfolioCase,
  'title' | 'niche' | 'client' | 'problem' | 'whatDone' | 'result' | 'stack' | 'url' | 'textEn'
> & { tags?: string[] } {
  return {
    title: c.title,
    niche: c.niche,
    client: c.client,
    problem: c.problem,
    whatDone: c.whatDone,
    result: c.result,
    stack: c.stack,
    url: c.url,
    textEn: c.textEn,
    ...tagNames(c.tags)
  }
}
