/**
 * What the tests of the sections the phone got later share: Vault's snapshot of the test database (taking changes)
 * and an operation sent and taken as the phone sends it. Test files mock 'electron' and the logger first.
 */
import type { PhoneOpInput } from '@shared/domain/phone/ops'
import {
  PHONE_SECTIONS,
  type PhoneSection,
  type PhoneSnapshot
} from '@shared/domain/phone/snapshot'
import type { PhoneSources } from '@main/services/phone/sources'
import { buildSnapshot } from '@main/services/phone/snapshot-builder'
import type { InboxSetup } from './phone-inbox'

export interface MoreHelpers {
  snapshotOf: (sections?: readonly PhoneSection[]) => Promise<PhoneSnapshot>
  /** Sends and takes; the ledger row's state and message. */
  run: (op: PhoneOpInput, id?: string) => Promise<{ state?: string; message?: string | null }>
}

export function moreHelpers(s: () => InboxSetup): MoreHelpers {
  return {
    snapshotOf: (sections = PHONE_SECTIONS) =>
      buildSnapshot(
        { ...s().api, pins: { refs: async () => [] } } as unknown as PhoneSources,
        sections,
        s().clock.now,
        't',
        { key: s().key, sections: [...sections], platforms: [], edits: true }
      ),
    run: async (op, id) => {
      const sent = await s().send(op, id)
      await s().take()
      const row = s().ledger.get(sent)
      return { state: row?.state, message: row?.message }
    }
  }
}

/** A later write gets a later `updatedAt`. */
export const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 5))
