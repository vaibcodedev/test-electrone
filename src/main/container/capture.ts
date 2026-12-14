import { CaptureServer } from '../services/capture-server'
import type { Container } from './index'

/** The local bridge for the Chrome extension (Settings → «Розширення для Chrome»). */
export function createCapture(c: Container, iconPath: string): CaptureServer {
  const capture = new CaptureServer(
    c.config,
    () => c.api,
    c.bus,
    (route) => c.windows.showMain(route),
    iconPath,
    { folder: c.extensionFolder, onExtensionSeen: () => void c.whatsNew.changed() }
  )
  // «Під’єднати до Vault» in the extension: the window comes up with the question; the dialog follows changes.
  capture.onPairChange((pending) => {
    if (pending) c.windows.showMain()
    c.bus.emit('capture:pair', pending)
  })
  return capture
}
