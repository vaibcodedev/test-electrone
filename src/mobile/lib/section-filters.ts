/**
 * What is chosen in each section's filter row, while the app is open: a record opened from the list and «back» find
 * the list as it was left. Not stored on the phone — a new start begins with the page's defaults, as Vault does.
 */
import { useCallback, useSyncExternalStore } from 'react'
import type { PhoneSection } from '@shared/domain/phone'
import { NO_FILTERS, type FilterState } from '../model/filters'

const states = new Map<PhoneSection, FilterState>()
const listeners = new Set<() => void>()

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => void listeners.delete(onChange)
}

export function setSectionFilters(section: PhoneSection, state: FilterState): void {
  states.set(section, state)
  for (const l of listeners) l()
}

/** Forgets every choice (the phone is disconnected). */
export function clearSectionFilters(): void {
  states.clear()
  for (const l of listeners) l()
}

export function useSectionFilters(
  section: PhoneSection
): [FilterState, (state: FilterState) => void] {
  const state = useSyncExternalStore(subscribe, () => states.get(section) ?? NO_FILTERS)
  const set = useCallback((next: FilterState) => setSectionFilters(section, next), [section])
  return [state, set]
}
