/** Settings → «Курси валют»: the latest exchange rates Vault takes from a bank by itself. */

import type { ExchangeRatesState, RatesRefreshResult } from '../domain/exchange-rates'

export interface RatesApi {
  /** The switch, the latest rates (against UAH) and the last failure. */
  state(): Promise<ExchangeRatesState>
  /** «Оновити зараз»: asks the bank (never sooner than it renews its list); the answer says why it could not. */
  refresh(): Promise<RatesRefreshResult>
}
