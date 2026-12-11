import './lib/setup'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './components/app'
import { PhoneController } from './lib/controller'
import { IdbStorage } from './lib/storage'
import { watchAppUpdate, watchStaleChunks } from './lib/app-update'

/** How often an open app asks about entries waiting for Vault. */
const WAITING_POLL_MS = 30_000

/** A request that hangs (a captive portal, a dead mobile network) ends as «no connection» instead of spinning. */
const FETCH_TIMEOUT_MS = 60_000

const controller = new PhoneController(
  new IdbStorage(),
  (url, init) =>
    fetch(url, {
      ...init,
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS)
    }),
  window.location.origin
)
void controller.start()

// Fresh data when the app is opened again or the network comes back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void controller.refresh()
})
window.addEventListener('online', () => void controller.refresh())
// Added here and not answered yet: Vault takes the inbox every two minutes while it runs.
setInterval(() => {
  if (document.visibilityState === 'visible' && controller.waiting()) void controller.refresh()
}, WAITING_POLL_MS)

// Without it iOS may throw the stored copy away under pressure.
void navigator.storage?.persist?.()
watchAppUpdate()
watchStaleChunks()
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App controller={controller} />
  </StrictMode>
)
