import { app } from 'electron'
import { WhatsNewService, parsePretend } from '../services/whats-new'
import { automatedRun } from '../system/test-windows'
import type { Container } from './index'

/**
 * «Що нового» for this process. «Тестовий режим» and automated runs never notice an update (their config files are
 * made by tests) — unless an unpackaged run pretends one with VAULT_SNAP_WHATS_NEW (screenshots, e2e).
 */
export function createWhatsNew(c: Container): WhatsNewService {
  return new WhatsNewService({
    store: c.config,
    version: app.getVersion(),
    quiet: c.profile.kind !== 'main' || automatedRun(),
    pretend: app.isPackaged ? null : parsePretend(process.env.VAULT_SNAP_WHATS_NEW),
    phone: () => c.phone.status(),
    extension: () => ({
      shipped: c.extensionFolder.bundledVersion,
      target: c.extensionFolder.version
    }),
    emit: (state) => c.bus.emit('whats-new:changed', state)
  })
}
