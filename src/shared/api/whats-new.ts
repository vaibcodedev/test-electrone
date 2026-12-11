import type { WhatsNewState } from '../domain/whats-new'

/** «Що нового» after an update of Vault and the steps it brings (services/whats-new). */
export interface WhatsNewApi {
  state(): Promise<WhatsNewState>
  /** The dialog was closed: this version is seen and the dialog does not open by itself again. */
  dismiss(): Promise<WhatsNewState>
}
