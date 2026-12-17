import type { UiComponent } from '@shared/domain/components'
import { tagNames } from '@shared/domain/import'

/**
 * A component in the JSON import's format («Скопіювати як JSON»): import it back and it is the same component.
 * The screenshot is a file and stays out, as in the import.
 */
export function componentJson(c: UiComponent): Pick<
  UiComponent,
  'title' | 'description' | 'code' | 'language' | 'sourceUrl' | 'previewBg'
> & {
  tags?: string[]
} {
  return {
    title: c.title,
    description: c.description,
    code: c.code,
    language: c.language,
    sourceUrl: c.sourceUrl,
    previewBg: c.previewBg,
    ...tagNames(c.tags)
  }
}
