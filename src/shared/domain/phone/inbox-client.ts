/** The phone's side of the inbox over HTTP, with the read token: put a sealed item, ask what became of items. */
import { PhoneHttpError, phoneJson, phoneRequest, type PhoneFetch } from './client'
import {
  inboxItemRoute,
  ROUTES,
  type InboxPutResult,
  type InboxStatusItem,
  type InboxStatusRequest,
  type InboxStatusResult
} from './protocol'

export class PhoneInboxClient {
  constructor(
    private readonly fetchFn: PhoneFetch,
    private readonly pairing: { url: string; read: string }
  ) {}

  /** Sends a sealed item; the same id again only returns its state. PhoneHttpError: 404 — old Worker, 409 inbox-full. */
  async put(id: string, sealed: string, signal?: AbortSignal): Promise<InboxPutResult> {
    return phoneJson<InboxPutResult>(
      await phoneRequest(this.fetchFn, this.pairing.url, inboxItemRoute(id), this.pairing.read, {
        method: 'PUT',
        text: sealed,
        signal
      })
    )
  }

  /** What became of the items with these ids (at most INBOX_STATUS_MAX). */
  async status(ids: string[], signal?: AbortSignal): Promise<InboxStatusItem[]> {
    const body: InboxStatusRequest = { ids }
    const res = phoneJson<InboxStatusResult>(
      await phoneRequest(this.fetchFn, this.pairing.url, ROUTES.inboxStatus, this.pairing.read, {
        method: 'POST',
        json: body,
        signal
      })
    )
    return Array.isArray(res.items) ? res.items : []
  }

  /** The read token still reads the snapshot: false — 401 there too (the phone was disconnected). */
  async reads(signal?: AbortSignal): Promise<boolean> {
    try {
      await phoneRequest(this.fetchFn, this.pairing.url, ROUTES.current, this.pairing.read, {
        method: 'GET',
        signal
      })
      return true
    } catch (e) {
      if (e instanceof PhoneHttpError && e.status === 404) return true
      if (e instanceof PhoneHttpError && e.status === 401) return false
      throw e
    }
  }
}
