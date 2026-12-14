/**
 * The port to the banks: the app asks through Electron's net (net-transport.ts), unit tests and automated runs
 * through fakes that never touch the network. A source is named, never an address: the transport knows the two
 * fixed URLs (`RATES_URL`), so nothing else can be requested; a past day — only the NBU's, only as a date (`nbuDayUrl`).
 */
import type { RateSource } from '@shared/domain/exchange-rates'

/** The HTTP status and the parsed JSON body. */
export interface RatesReply {
  status: number
  body: unknown
}

/** `day` (yyyy-mm-dd) — the NBU's official rates of that date instead of the latest list (the NBU only). */
export type RatesTransport = (
  source: RateSource,
  signal: AbortSignal,
  day?: string
) => Promise<RatesReply>

/** No answer: offline, DNS, a timeout, a broken connection, a body too big or not JSON. */
export class RatesNetworkError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'RatesNetworkError'
  }
}
