/**
 * Adding from the phone, as the publisher runs it: before each publish (and every PULL_MS while Vault runs, and on
 * «Опублікувати зараз») the inbox is taken, so the new records go out in the same snapshot. A Worker without the inbox
 * (not updated yet — «Оновити сховище») is remembered and the snapshot offers no adding; the phone's items wait there.
 */
import { PhoneHttpError, type PhoneWriter } from '@shared/domain/phone/client'
import { deriveInboxKey } from '@shared/domain/phone/inbox-crypto'
import { PHONE_SECTIONS, type InboxInfo, type PhoneSection } from '@shared/domain/phone/snapshot'
import type { PhoneInboxStatus } from '@shared/domain/phone/status'
import type { EntityType } from '@shared/entity-types'
import { log } from '../../../core/logger'
import { logLine } from '../errors'
import type { PhoneKeys } from '../keys'
import type { PhoneSources } from '../sources'
import { InboxIntake, type IntakeOutcome } from './intake'
import type { InboxLedger } from './ledger'
import type { InboxApi } from './types'

/** How often a running Vault looks into the inbox. */
export const PULL_MS = 2 * 60_000

export interface PhoneInboxDeps {
  ledger: InboxLedger
  /** The app's API (create and update paths only). */
  api: () => InboxApi
  /** Records were added: data:changed for the windows. */
  changed: (types: EntityType[]) => void
  /** `count` records came from the phone (a notification). */
  arrived: (count: number) => void
}

export class InboxRunner {
  /** The Worker has the inbox: learnt at the last pull; null — not asked yet. */
  supported: boolean | null = null
  private readonly intake: InboxIntake

  constructor(
    private readonly deps: PhoneInboxDeps,
    sections: () => readonly PhoneSection[],
    now: () => number
  ) {
    this.intake = new InboxIntake({ ledger: deps.ledger, api: deps.api, sections, now })
  }

  /**
   * Takes what waits; true — records were added. Errors never stop the publish: an old Worker (404) is noted,
   * another writer (409: the publish says so) and offline are left for the publish to report.
   */
  async take(writer: PhoneWriter, keys: PhoneKeys): Promise<boolean> {
    const out: IntakeOutcome = { applied: 0, rejected: 0, changed: [] }
    try {
      await this.intake.cycle(writer, await deriveInboxKey(keys.key), out)
      this.supported = true
    } catch (e) {
      if (e instanceof PhoneHttpError && e.status === 404 && e.code === 'not-found')
        this.supported = false
      else if (!(e instanceof PhoneHttpError && e.code === 'other-writer'))
        log.warn('[phone] inbox', logLine(e))
    }
    if (out.changed.length) this.deps.changed(out.changed)
    if (out.applied) this.deps.arrived(out.applied)
    return out.applied > 0
  }

  /** The snapshot's `inbox`: only while the Worker takes additions. */
  async info(
    keys: PhoneKeys,
    sources: PhoneSources,
    sections: readonly PhoneSection[]
  ): Promise<InboxInfo | undefined> {
    if (!this.supported) return undefined
    const platforms = sections.includes('clients')
      ? (await sources.platforms.list()).map((p) => ({ id: p.id, name: p.name }))
      : []
    // In the fixed order: equal settings give equal JSON (and the same hash).
    const accepts = PHONE_SECTIONS.filter((x) => sections.includes(x))
    return { key: await deriveInboxKey(keys.key), sections: accepts, platforms, edits: true }
  }

  status(): PhoneInboxStatus {
    try {
      return { supported: this.supported, ...this.deps.ledger.counts() }
    } catch (e) {
      // The database is being swapped (a backup restore): counts come back with the next status.
      log.warn('[phone] inbox counts', logLine(e))
      return { supported: this.supported, applied: 0, rejected: 0, lastAt: null }
    }
  }
}
