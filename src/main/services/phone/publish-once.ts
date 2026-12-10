/**
 * One publish: build the snapshot → skip when its sections hash as last time → (wipe left over from an offline
 * «Від’єднати») → claim the address → register the read token if needed → encrypt → upload → commit.
 */
import { PhoneWriter, type PhoneFetch } from '@shared/domain/phone/client'
import { sealSnapshot, sha256 } from '@shared/domain/phone/crypto'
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
}

export function writerFor(fetchFn: PhoneFetch, cfg: PhoneConfig, owner: string): PhoneWriter {
  if (!cfg.url || !cfg.installId) throw new Error('phone is not set up')
  return new PhoneWriter(fetchFn, cfg.url, owner, cfg.installId)
}

export async function publishOnce(ctx: PublishContext): Promise<'unchanged' | 'published'> {
  const { store, keys } = ctx
  const cfg = store.phone
  const snapshot = await buildSnapshot(ctx.sources, cfg.sections, ctx.at, ctx.appVersion)
  const hash = await sha256(JSON.stringify(snapshot.sections))
  if (!ctx.force && !cfg.wipePending && hash === cfg.lastHash) return 'unchanged'
  const writer = writerFor(ctx.fetch, cfg, keys.owner)
  if (cfg.wipePending) {
    const st = await writer.status()
    if (!st.writer || st.writer === cfg.installId) await writer.wipe()
    store.updatePhone({ wipePending: false, readerSent: false })
  }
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

/**
 * «Від’єднати» / «Забути»: wipes the cloud copy when this copy is the writer there (never another copy's data).
 * Offline — remembered, the next publish wipes first.
 */
export async function wipeCloud(
  store: PhoneStore,
  fetchFn: PhoneFetch,
  owner: string,
  warn: (what: string, e: unknown) => void
): Promise<void> {
  const cfg = store.phone
  if (!cfg.url || !cfg.installId) return
  try {
    const writer = writerFor(fetchFn, cfg, owner)
    const st = await writer.status()
    if (st.writer && st.writer !== cfg.installId) return
    await writer.wipe()
    store.updatePhone({ wipePending: false })
  } catch (e) {
    warn('wipe', e)
    store.updatePhone({ wipePending: true })
  }
}
