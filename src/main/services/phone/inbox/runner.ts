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
import { DRAIN_ROUNDS, InboxIntake, type IntakeOutcome } from './intake'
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
    return (await this.run(writer, keys)).applied > 0
  }

  /**
   * Before a wipe: everything that waits is taken, until the Worker has nothing more. False — offline, or a queue that
   * would not empty: the wipe has to wait, or what the phone sent would go with it. A Worker without the inbox (404)
   * or another writer's (409) has nothing of this Vault's to take.
   */
  async drain(writer: PhoneWriter, keys: PhoneKeys): Promise<boolean> {
    return (await this.run(writer, keys, DRAIN_ROUNDS)).done
  }

  private async run(
    writer: PhoneWriter,
    keys: PhoneKeys,
    rounds?: number
  ): Promise<{ applied: number; done: boolean }> {
    const out: IntakeOutcome = { applied: 0, rejected: 0, changed: [] }
    let done = true
    try {
      await this.intake.cycle(writer, await deriveInboxKey(keys.key), out, rounds)
      this.supported = true
      done = !out.more
    } catch (e) {
      if (e instanceof PhoneHttpError && e.status === 404 && e.code === 'not-found')
        this.supported = false
      else if (!(e instanceof PhoneHttpError && e.code === 'other-writer')) {
        log.warn('[phone] inbox', logLine(e))
        done = false
      }
    }
    if (out.changed.length) this.deps.changed(out.changed)
    if (out.applied) this.deps.arrived(out.applied)
    return { applied: out.applied, done }
  }

  /**
   * The snapshot's `inbox`: unless the Worker is known to have none. Not asked yet (or a pull failed for a moment) —
   * offered: a Worker without it tells the phone itself («Оновити сховище»), and a passing failure never takes adding
   * away from the phone.
   */
  async info(
    keys: PhoneKeys,
    sources: PhoneSources,
    sections: readonly PhoneSection[]
  ): Promise<InboxInfo | undefined> {
    if (this.supported === false) return undefined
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
