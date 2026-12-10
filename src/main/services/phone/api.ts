import type { PhoneApi } from '@shared/api'
import type { PhoneService } from './index'

/** Settings → Телефон over RPC: the service's methods as the PhoneApi contract. */
export function phoneApi(s: PhoneService): PhoneApi {
  return {
    status: async () => s.status(),
    connect: (input) => s.connect(input),
    setEnabled: (input) => s.setEnabled(input),
    setSections: (input) => s.setSections(input),
    publishNow: () => s.publishNow(),
    takeover: () => s.takeover(),
    pairing: () => s.pairing(),
    copyPairing: () => s.copyPairing(),
    disconnect: () => s.disconnect(),
    forget: (input) => s.forget(input)
  }
}
