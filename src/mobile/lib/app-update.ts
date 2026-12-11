import { stashForRestart } from './form-stash'

/**
 * A newer phone app: the storage was updated and its service worker (sw.js: skipWaiting + clients.claim) took this page
 * over. The page itself still runs the old code, so «Є оновлення → Перезапустити» shows; a reload loses nothing — the
 * pairing and the outbox are in IndexedDB, the open form is stashed (form-stash.ts). A home-screen app is kept alive
 * for days on iOS: whenever it comes back to the screen it asks for a newer sw.js.
 */
let ready = false
const listeners = new Set<() => void>()

export function watchAppUpdate(): void {
  if (!('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  // The first install also takes the page over: that is not an update.
  const controlled = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    if (!controlled || ready) return
    ready = true
    for (const l of listeners) l()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    void sw
      .getRegistration()
      .then((r) => r?.update())
      .catch(() => undefined)
  })
}

export const subscribeAppUpdate = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const appUpdateReady = (): boolean => ready

export function restartForUpdate(): void {
  stashForRestart()
  window.location.reload()
}

const STALE_CHUNK_KEY = 'vault-stale-chunk-reload'
/** One reload a minute at most: a chunk that is missing for another reason must not reload the page in a loop. */
const STALE_CHUNK_PAUSE_MS = 60_000

/**
 * A lazy part of the app (the QR reader) failed to load: the storage was updated while this page stayed open, and the
 * old chunk is gone from the server and the new service worker's cache. Vite tells it with `vite:preloadError`; the
 * page restarts on the new app instead of failing.
 */
export function watchStaleChunks(): void {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const last = Number(sessionStorage.getItem(STALE_CHUNK_KEY) ?? 0)
      if (Date.now() - last < STALE_CHUNK_PAUSE_MS) return
      sessionStorage.setItem(STALE_CHUNK_KEY, String(Date.now()))
    } catch {
      return // no sessionStorage (private mode): no guard against a loop, so the error stays as is
    }
    event.preventDefault()
    restartForUpdate()
  })
}
