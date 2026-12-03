import { BookOpen, GitBranch, Package, type LucideIcon } from 'lucide-react'
import { libraryInputSchema, type Library, type LibraryStatus } from '@shared/domain/libraries'
import { limitsOf, isLikelyUrl } from '@/lib/form/limits'

export const LIMITS = limitsOf(libraryInputSchema)

/** Status badge tone (docs/design-system.md → Чипы и строки): in use — success, trying — info, the rest neutral. */
export const STATUS_BADGE: Record<LibraryStatus, 'success' | 'info' | 'soft'> = {
  used: 'success',
  favorite: 'success',
  testing: 'info',
  want: 'soft',
  dropped: 'soft'
}

export type LibraryLinks = Pick<Library, 'npmUrl' | 'githubUrl' | 'docsUrl'>

/** The library's sites, in the order of its link buttons. */
export const LIBRARY_LINKS: { key: keyof LibraryLinks; label: string; icon: LucideIcon }[] = [
  { key: 'npmUrl', label: 'npm', icon: Package },
  { key: 'githubUrl', label: 'GitHub', icon: GitBranch },
  { key: 'docsUrl', label: 'Документація', icon: BookOpen }
]

export const isUrl = (value: string): boolean => !!value.trim() && isLikelyUrl(value)

/** The links of a library that are real addresses, in button order: nothing to show — no button row at all. */
export const libraryLinks = (
  lib: LibraryLinks
): ((typeof LIBRARY_LINKS)[number] & { url: string })[] =>
  LIBRARY_LINKS.map((l) => ({ ...l, url: lib[l.key] })).filter((l) => isUrl(l.url))
