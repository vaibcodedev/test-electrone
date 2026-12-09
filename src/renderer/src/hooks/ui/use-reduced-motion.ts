import { useSyncExternalStore } from 'react'
import { reducedMotion } from '@/lib/motion/motion'

const QUERY = '(prefers-reduced-motion: reduce)'

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

/**
 * «Reduce motion» of the system as render state, for what CSS can't switch off: media that would start moving by
 * itself (a looping video on a tile). Animations of JS read `reducedMotion()` once, at the moment they start.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, reducedMotion)
}
