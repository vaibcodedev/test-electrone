/**
 * Pretend banks for e2e and screenshots of an unpackaged build (VAULT_NO_NOTIFY): not a single request leaves the
 * computer. monobank answers in its real shape (a selling and a buying price for USD and EUR, a cross rate for PLN
 * and GBP); the NBU is never needed.
 */
import type { RatesTransport } from './transport'

export const FAKE_MONOBANK = [
  { currencyCodeA: 840, currencyCodeB: 980, date: 1_797_000_000, rateBuy: 41.2, rateSell: 41.6 },
  { currencyCodeA: 978, currencyCodeB: 980, date: 1_797_000_000, rateBuy: 44.5, rateSell: 45.1 },
  { currencyCodeA: 978, currencyCodeB: 840, date: 1_797_000_000, rateBuy: 1.075, rateSell: 1.085 },
  { currencyCodeA: 826, currencyCodeB: 980, date: 1_797_000_000, rateCross: 52.8 },
  { currencyCodeA: 985, currencyCodeB: 980, date: 1_797_000_000, rateCross: 10.4 }
]

export const fakeRatesTransport: RatesTransport = async (source) =>
  source === 'monobank' ? { status: 200, body: FAKE_MONOBANK } : { status: 503, body: null }
