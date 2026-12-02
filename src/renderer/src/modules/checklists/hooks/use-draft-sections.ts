import { useState } from 'react'
import type { ChecklistItem } from '@shared/domain/checklists'

/**
 * Sections added in edit mode that have no items yet: they live here until their first item makes them real.
 * A name already taken (by a section or another draft) changes nothing.
 */
export function useDraftSections(groups: [string, ChecklistItem[]][]): {
  /** Every draft, real ones included until they are dropped. */
  drafts: string[]
  /** Drafts that are not a real section yet: the ones to show. */
  shown: string[]
  add: (name: string) => void
  rename: (name: string, next: string) => void
  remove: (name: string) => void
} {
  const [drafts, setDrafts] = useState<string[]>([])
  const taken = (name: string): boolean => groups.some(([s]) => s === name) || drafts.includes(name)
  return {
    drafts,
    shown: drafts.filter((name) => !groups.some(([s]) => s === name)),
    add: (name) => {
      if (!taken(name)) setDrafts((d) => [...d, name])
    },
    rename: (name, next) => {
      if (next && !taken(next)) setDrafts((d) => d.map((x) => (x === name ? next : x)))
    },
    remove: (name) => setDrafts((d) => d.filter((x) => x !== name))
  }
}
