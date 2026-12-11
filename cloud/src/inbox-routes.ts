/**
 * The inbox routes (protocol.ts, stage 2). The phone's read token may append items and ask about the ids it names —
 * nothing else; pulling and answering need the owner key and the writer's install id (the dev copy of Vault set up on
 * the same storage never takes the installed one's items).
 */
import {
  INBOX_ID_RE,
  INBOX_ITEM_TEXT_MAX,
  INBOX_PENDING_MAX,
  INBOX_PULL_MAX,
  INBOX_RESULT_TEXT_MAX,
  INBOX_STATUS_MAX,
  ROUTES,
  type InboxAck
} from '../../src/shared/domain/phone/protocol'
import { body, fail, jsonBody, ok } from './http'
import type { InboxStore } from './inbox-store'

export interface InboxGuards {
  /** null — the paired phone; otherwise the answer to give. */
  reader(): Promise<Response | null>
  owner(): Promise<Response | null>
  writer(b: Record<string, unknown> | null): Promise<Response | null>
}

const ITEM_PATH = /^\/api\/v1\/inbox\/([A-Za-z0-9_-]{22})$/
const B64URL = /^[A-Za-z0-9_-]+$/
/** An ack of INBOX_PULL_MAX answers with room for the JSON around them. */
const ACK_JSON_MAX = INBOX_PULL_MAX * (INBOX_RESULT_TEXT_MAX + 200)
const STATUS_JSON_MAX = INBOX_STATUS_MAX * 40 + 100

export const isInboxPath = (path: string): boolean => path.startsWith('/api/v1/inbox/')

function acks(raw: unknown): InboxAck[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > INBOX_PULL_MAX) return null
  const out: InboxAck[] = []
  for (const a of raw as Record<string, unknown>[]) {
    if (!a || typeof a !== 'object') return null
    const { id, state, result } = a
    if (typeof id !== 'string' || !INBOX_ID_RE.test(id)) return null
    if (state !== 'applied' && state !== 'rejected') return null
    if (typeof result !== 'string' || result.length > INBOX_RESULT_TEXT_MAX) return null
    if (!B64URL.test(result)) return null
    out.push({ id, state, result })
  }
  return out
}

export async function inboxRoute(
  request: Request,
  path: string,
  guards: InboxGuards,
  store: InboxStore
): Promise<Response> {
  const m = request.method
  const item = ITEM_PATH.exec(path)
  if (item || path === ROUTES.inboxStatus) {
    if (m !== (item ? 'PUT' : 'POST')) return fail('method-not-allowed')
    const denied = await guards.reader()
    if (denied) return denied
    if (!item) {
      const ids = (await jsonBody(request, STATUS_JSON_MAX))?.ids
      if (!Array.isArray(ids) || ids.length > INBOX_STATUS_MAX) return fail('bad-request')
      if (!ids.every((id) => typeof id === 'string' && INBOX_ID_RE.test(id)))
        return fail('bad-request')
      return ok({ items: await store.status([...new Set(ids as string[])]) })
    }
    const id = item[1]
    const known = await store.state(id)
    // A retry: the stored state, the body is not even read.
    if (known) return ok({ id, state: known })
    const data = await body(request, INBOX_ITEM_TEXT_MAX)
    if (data === null) return fail('too-large')
    if (!B64URL.test(data)) return fail('bad-request')
    if ((await store.pendingCount()) >= INBOX_PENDING_MAX) return fail('inbox-full')
    await store.put(id, data)
    return ok({ id, state: 'pending' })
  }

  if (path !== ROUTES.inboxPull && path !== ROUTES.inboxAck) return fail('not-found')
  if (m !== 'POST') return fail('method-not-allowed')
  const denied = await guards.owner()
  if (denied) return denied
  const b = await jsonBody(request, path === ROUTES.inboxAck ? ACK_JSON_MAX : undefined)
  const wrong = await guards.writer(b)
  if (wrong) return wrong
  if (path === ROUTES.inboxPull) return ok(await store.pull())
  const answers = acks(b?.items)
  if (!answers) return fail('bad-request')
  await store.ack(answers)
  return ok()
}
