/** Hash addresses: «#/», «#/s/<section>», «#/s/<section>/<record>» — the system's «back» gesture works. */
import { useLayoutEffect, useSyncExternalStore } from 'react'
import { PHONE_SECTIONS, type PhoneSection } from '@shared/domain/phone'

export type Route =
  | { page: 'home' }
  | { page: 'section'; section: PhoneSection }
  | { page: 'record'; section: PhoneSection; key: string }

export function parseRoute(hash: string): Route {
  const [, s, section, key] = hash.replace(/^#/, '').split('/')
  const known = PHONE_SECTIONS.find((id) => id === section)
  if (s !== 's' || !known) return { page: 'home' }
  return key
    ? { page: 'record', section: known, key: decodeURIComponent(key) }
    : { page: 'section', section: known }
}

export const sectionHref = (section: PhoneSection): string => `#/s/${section}`

export const recordHref = (section: PhoneSection, key: string): string =>
  `#/s/${section}/${encodeURIComponent(key)}`

/** Where each list was scrolled to, by address. */
const positions = new Map<string, number>()
let moved = false

function subscribe(onChange: () => void): () => void {
  const listener = (e: HashChangeEvent): void => {
    positions.set(new URL(e.oldURL).hash, window.scrollY)
    moved = true
    onChange()
  }
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

/** «Назад»: the previous screen, or `fallback` when the app was opened right here. */
export function goBack(fallback: string): void {
  if (moved) window.history.back()
  else window.location.hash = fallback
}

/** The current route; a list comes back where it was left, a record opens at its top. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual'
    window.scrollTo(0, parseRoute(hash).page === 'record' ? 0 : (positions.get(hash) ?? 0))
  }, [hash])
  return parseRoute(hash)
}
