/**
 * A pretend Worker for automated runs of an unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META): not a single
 * request leaves the computer. It accepts every write and remembers nothing; this install is always the writer, and
 * the phone never added anything.
 */
import type { PhoneFetch } from '@shared/domain/phone/client'
import { PHONE_PROTOCOL, ROUTES, type OwnerStatus } from '@shared/domain/phone/protocol'

const reply = (body: unknown): { status: number; text(): Promise<string> } => ({
  status: 200,
  text: async () => JSON.stringify(body)
})

function installIdOf(body: string | undefined): string | null {
  try {
    const b = JSON.parse(body ?? '{}') as { installId?: unknown }
    return typeof b.installId === 'string' ? b.installId : null
  } catch {
    return null
  }
}

export const fakePhoneFetch: PhoneFetch = async (url, init) => {
  const path = new URL(url).pathname
  if (path === ROUTES.inboxPull) return reply({ items: [], more: false })
  if (path !== ROUTES.status && path !== ROUTES.claim) return reply({ ok: true })
  const status: OwnerStatus = {
    protocol: PHONE_PROTOCOL,
    writer: installIdOf(init.body),
    reader: true,
    current: null
  }
  return reply(status)
}
