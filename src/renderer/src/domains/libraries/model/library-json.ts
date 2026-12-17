import type { Library } from '@shared/domain/libraries'
import { tagNames } from '@shared/domain/import'

/** A library in the JSON import's format («Скопіювати як JSON»): import it back and it is the same library. */
export function libraryJson(
  l: Library
): Pick<
  Library,
  'name' | 'purpose' | 'notes' | 'npmUrl' | 'githubUrl' | 'docsUrl' | 'installCmd' | 'status'
> & { tags?: string[] } {
  return {
    name: l.name,
    purpose: l.purpose,
    installCmd: l.installCmd,
    npmUrl: l.npmUrl,
    githubUrl: l.githubUrl,
    docsUrl: l.docsUrl,
    status: l.status,
    notes: l.notes,
    ...tagNames(l.tags)
  }
}
