import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { EntityRef } from '@shared/domain/common'
import type { LinkSuggestion, ProjectRelated } from '@shared/domain/dev-hub'
import { currentRefKey, refKey } from '@shared/wikilinks'
import { useApi, useApiMutation } from '@/api/query'
import { plural } from '@/lib/format/format'

/** «Сховати» on the suggestions: per project, the records it hid (a new mention shows up again). */
const HIDDEN_KEY = 'vault:dev-hidden-suggestions'

type Hidden = Record<string, string[]>

/** Keys hidden before a type was renamed (`fix:` → `problem:`) stay hidden. */
function readHidden(): Hidden {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(
      Object.entries(raw as Record<string, unknown>).map(([project, keys]) => [
        project,
        Array.isArray(keys)
          ? keys.filter((k): k is string => typeof k === 'string').map(currentRefKey)
          : []
      ])
    )
  } catch {
    return {}
  }
}

const NO_SUGGESTIONS: LinkSuggestion[] = []

export interface ProjectHub {
  related: ProjectRelated | undefined
  relatedFailed: boolean
  retryRelated: () => void
  /** Not tied yet and not hidden. */
  suggestions: LinkSuggestion[]
  linking: boolean
  linkAll: () => void
  linkOne: (ref: EntityRef) => void
  hide: () => void
  unlink: (linkId: string) => void
}

/** What the project's page shows besides the folder: the tied records and the mentions offered for linking. */
export function useProjectHub(projectId: string): ProjectHub {
  const related = useApi('devProjects', 'related', projectId)
  const { data: found = NO_SUGGESTIONS } = useApi('devProjects', 'suggestLinks', projectId)
  const [hidden, setHidden] = useState(() => new Set(readHidden()[projectId] ?? []))
  const suggestions = useMemo(() => found.filter((s) => !hidden.has(refKey(s))), [found, hidden])
  const link = useApiMutation('devProjects', 'linkMany', {
    onSuccess: (n) => void toast.success(linkedMessage(n))
  })
  const unlinkMutation = useApiMutation('links', 'remove', { successMessage: 'Зв’язок прибрано' })
  const { mutate } = link
  const linkRefs = useCallback(
    (refs: EntityRef[]) =>
      mutate({ projectId, refs: refs.slice(0, 100).map(({ type, id }) => ({ type, id })) }),
    [mutate, projectId]
  )
  const hide = useCallback(() => {
    const keys = [...hidden, ...suggestions.map(refKey)]
    const all = readHidden()
    all[projectId] = keys
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(all))
    setHidden(new Set(keys))
  }, [hidden, suggestions, projectId])
  return {
    related: related.data,
    relatedFailed: related.isError,
    retryRelated: () => void related.refetch(),
    suggestions,
    linking: link.isPending,
    linkAll: () => linkRefs(suggestions),
    linkOne: (ref) => linkRefs([ref]),
    hide,
    unlink: (linkId) => unlinkMutation.mutate(linkId)
  }
}

/** «Зв’язано 3 записи» after «Зв’язати всі». */
export function linkedMessage(n: number): string {
  return n > 0
    ? `Зв’язано ${n} ${plural(n, ['запис', 'записи', 'записів'])}`
    : 'Ці записи вже пов’язані'
}
