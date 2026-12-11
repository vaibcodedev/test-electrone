/**
 * One publish: build the snapshot → skip when its sections hash as last time → claim the address → register the read
 * token if needed → encrypt → upload → commit. A wipe left over from an offline «Від’єднати» runs before it
 * (publisher.ts).
 */
import { PhoneWriter, type PhoneFetch } from '@shared/domain/phone/client'
import { sealSnapshot, sha256 } from '@shared/domain/phone/crypto'
import type { InboxInfo } from '@shared/domain/phone/snapshot'
import type { PhoneConfig } from '../../core/config-shape'
import type { PhoneKeys, SecretStore } from './keys'
import { buildSnapshot } from './snapshot-builder'
import type { PhoneSources } from './sources'

export interface PhoneStore extends SecretStore {
  readonly phone: PhoneConfig
  updatePhone(patch: Partial<PhoneConfig>): PhoneConfig
}

export interface PublishContext {
  store: PhoneStore
  fetch: PhoneFetch
  sources: PhoneSources
  appVersion: string
  keys: PhoneKeys
  at: number
  /** Publish even when nothing changed («Опублікувати зараз»). */
  force: boolean
  /** Adding from the phone is on: the snapshot carries its key and choice lists. */
  inbox?: InboxInfo
}

export function writerFor(fetchFn: PhoneFetch, cfg: PhoneConfig, owner: string): PhoneWriter {
  if (!cfg.url || !cfg.installId) throw new Error('phone is not set up')
  return new PhoneWriter(fetchFn, cfg.url, owner, cfg.installId)
}

export async function publishOnce(ctx: PublishContext): Promise<'unchanged' | 'published'> {
  const { store, keys } = ctx
  const cfg = store.phone
  const snapshot = await buildSnapshot(ctx.sources, cfg.sections, ctx.at, ctx.appVersion, ctx.inbox)
  // Without the inbox the hash is the sections' alone, as before it existed (no needless republish).
  const { sections, inbox } = snapshot
  const hash = await sha256(JSON.stringify(inbox ? { sections, inbox } : sections))
  if (!ctx.force && hash === cfg.lastHash) return 'unchanged'
  const writer = writerFor(ctx.fetch, cfg, keys.owner)
  const status = await writer.claim(false)
  if (!status.reader || !store.phone.readerSent) {
    await writer.setReader(await sha256(keys.read))
    store.updatePhone({ readerSent: true })
  }
  const sealed = await sealSnapshot(JSON.stringify(snapshot), keys.key)
  await writer.publish(sealed)
  store.updatePhone({
    lastHash: hash,
    lastPublishedAt: ctx.at,
    lastSize: sealed.chunks.reduce((n, c) => n + c.length, 0)
  })
  return 'published'
}

export interface WipeTarget {
  url: string
  owner: string
  installId: string
}

/** `foreign` — another copy of Vault writes there: its data is not ours to wipe. */
export type WipeResult = 'wiped' | 'foreign' | 'failed'

/**
 * «Від’єднати», «Забути», a new address: wipes the copy at `target` when this installation is the writer there
 * (never another copy's data). `failed` — no answer or refused: the caller keeps what is needed to try again.
 */
export async function wipeAt(
  fetchFn: PhoneFetch,
  target: WipeTarget,
  warn: (what: string, e: unknown) => void
): Promise<WipeResult> {
  try {
    const writer = new PhoneWriter(fetchFn, target.url, target.owner, target.installId)
    const st = await writer.status()
    if (st.writer && st.writer !== target.installId) return 'foreign'
    await writer.wipe()
    return 'wiped'
  } catch (e) {
    warn('wipe', e)
    return 'failed'
  }
}
