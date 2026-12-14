/**
 * Pretend banks for e2e and screenshots of an unpackaged build (VAULT_NO_NOTIFY): not a single request leaves the
 * computer. monobank answers in its real shape (a selling and a buying price for USD and EUR, a cross rate for PLN
 * and GBP); the NBU's latest list is never needed, its rates of a past day answer for any date (`FAKE_NBU_DAY`).
 */
import type { RatesTransport } from './transport'

export const FAKE_MONOBANK = [
  { currencyCodeA: 840, currencyCodeB: 980, date: 1_797_000_000, rateBuy: 41.2, rateSell: 41.6 },
  { currencyCodeA: 978, currencyCodeB: 980, date: 1_797_000_000, rateBuy: 44.5, rateSell: 45.1 },
  { currencyCodeA: 978, currencyCodeB: 840, date: 1_797_000_000, rateBuy: 1.075, rateSell: 1.085 },
  { currencyCodeA: 826, currencyCodeB: 980, date: 1_797_000_000, rateCross: 52.8 },
  { currencyCodeA: 985, currencyCodeB: 980, date: 1_797_000_000, rateCross: 10.4 }
]

/** The NBU's official rates of any day (its real shape). */
export const FAKE_NBU_DAY = [
  { r030: 840, txt: 'Долар США', rate: 41.5, cc: 'USD' },
  { r030: 978, txt: 'Євро', rate: 44.8, cc: 'EUR' },
  { r030: 985, txt: 'Злотий', rate: 10.3, cc: 'PLN' },
  { r030: 826, txt: 'Фунт стерлінгів', rate: 52.6, cc: 'GBP' }
]

export const fakeRatesTransport: RatesTransport = async (source, _signal, day) =>
  day !== undefined && source === 'nbu'
    ? { status: 200, body: FAKE_NBU_DAY }
    : source === 'monobank' && day === undefined
      ? { status: 200, body: FAKE_MONOBANK }
      : { status: 503, body: null }
