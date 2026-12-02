import { snippetInputSchema, type SnippetLanguage } from '@shared/domain/snippets'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(snippetInputSchema)

/**
 * Language dot colour: chart tokens only — status colours (destructive, warn…) would read as a state
 * (docs/design-system.md → Цвета).
 */
export const LANGUAGE_COLOR: Record<SnippetLanguage, string> = {
  typescript: 'var(--chart-2)',
  javascript: 'var(--chart-3)',
  tsx: 'var(--chart-2)',
  graphql: 'var(--chart-1)',
  liquid: 'var(--chart-4)',
  css: 'var(--chart-4)',
  html: 'var(--chart-3)',
  json: 'var(--chart-5)',
  bash: 'var(--muted-foreground)',
  sql: 'var(--chart-4)',
  markdown: 'var(--muted-foreground)',
  text: 'var(--muted-foreground)'
}

/** «раз / рази / разів» after the copy counter. */
export const TIMES: [string, string, string] = ['раз', 'рази', 'разів']
