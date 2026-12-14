/**
 * The port to the banks: the app asks through Electron's net (net-transport.ts), unit tests and automated runs
 * through fakes that never touch the network. A source is named, never an address: the transport knows the two
 * fixed URLs (`RATES_URL`), so nothing else can be requested.
 */
import type { RateSource } from '@shared/domain/exchange-rates'

/** The HTTP status and the parsed JSON body. */
export interface RatesReply {
  status: number
  body: unknown
}

export type RatesTransport = (source: RateSource, signal: AbortSignal) => Promise<RatesReply>

/** No answer: offline, DNS, a timeout, a broken connection, a body too big or not JSON. */
export class RatesNetworkError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'RatesNetworkError'
  }
}
