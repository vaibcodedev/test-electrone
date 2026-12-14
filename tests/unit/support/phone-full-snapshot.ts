/**
 * Vault's own snapshot of a database with records in every section, made as the phone makes them (every
 * self-contained sample of phone-op-samples.ts, `copies` times with numbered titles). Test files mock 'electron' and
 * the logger first.
 */
import { expect } from 'vitest'
import { PHONE_SECTIONS, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import type { PhoneOpInput } from '@shared/domain/phone/ops'
import type { PhoneSources } from '@main/services/phone/sources'
import { buildSnapshot } from '@main/services/phone/snapshot-builder'
import type { InboxSetup } from './phone-inbox'
import { OP_SAMPLES, OP_TYPES } from './phone-op-samples'

/** Operations that name no record: they make one on their own. */
export const SELF_CONTAINED = OP_TYPES.filter(
  (t) =>
    !t.endsWith('.update') &&
    !['id', 'templateId', 'run', 'debtId', 'planId'].some((k) => k in OP_SAMPLES[t])
)

const numbered = (op: PhoneOpInput, n: number): PhoneOpInput => {
  if (n === 1) return op
  const o = { ...op } as Record<string, unknown>
  for (const k of ['title', 'name', 'term', 'question'])
    if (typeof o[k] === 'string') o[k] = `${o[k] as string} ${n}`
  if (op.type === 'bookmark.create') o.url = `${op.url}/${n}`
  return o as PhoneOpInput
}

export async function fullSnapshot(s: InboxSetup, copies = 1): Promise<PhoneSnapshot> {
  for (let n = 1; n <= copies; n++)
    for (const t of SELF_CONTAINED) await s.send(numbered(OP_SAMPLES[t], n))
  for (let left = true; left;) {
    const out = await s.take()
    expect(out.rejected).toBe(0)
    left = !!out.more
  }
  return buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms: [] }
  )
}
