import './lib/setup'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './components/app'
import { PhoneController } from './lib/controller'
import { IdbStorage } from './lib/storage'
import { watchAppUpdate } from './lib/app-update'

/** How often an open app asks about entries waiting for Vault. */
const WAITING_POLL_MS = 30_000

const controller = new PhoneController(
  new IdbStorage(),
  (url, init) => fetch(url, { ...init, cache: 'no-store' }),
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
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App controller={controller} />
  </StrictMode>
)
