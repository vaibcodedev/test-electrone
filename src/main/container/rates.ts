import { app, net } from 'electron'
import { RatesService } from '../services/rates'
import { netRatesTransport } from '../services/rates/net-transport'
import { fakeRatesTransport } from '../services/rates/fake-transport'
import { DayRatesService } from '../services/rates/days'
import type { EntityType } from '@shared/entity-types'
import type { Container } from './index'

/**
 * «Курси валют» for this process. «Тестовий режим» — off (its data never asks the bank). Automated runs of an
 * unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META) — a pretend bank, no schedule: not a single real request.
 * Otherwise Electron's net to monobank (the NBU when it does not answer); past days — the NBU of that date.
 */
export function createRates(c: Container): RatesService {
  const automated =
    !app.isPackaged &&
    (process.env.VAULT_NO_NOTIFY === '1' || process.env.VAULT_FAKE_LINK_META === '1')
  const mode = c.profile.kind !== 'main' ? 'off' : automated ? 'quiet' : 'live'
  const transport =
    mode === 'live' ? netRatesTransport((url, init) => net.fetch(url, init)) : fakeRatesTransport
  // The rate of each record's day: the base currency of every sum (convert.ts).
  const days = new DayRatesService({
    latest: () => c.exchangeRates.all(),
    days: c.rateDays,
    transport,
    mode,
    enabled: () => c.config.settings.autoRates,
    needed: () => c.finance.recordRates.neededDays(c.finance.book()),
    stamp: () => c.finance.recordRates.stamp(c.finance.book()),
    changed: () => c.bus.dataChanged(['project', 'finplan'])
  })
  // Any change (a record, the base currency, new latest rates): the records get the kept rates before a page asks.
  // Money lives in these types (finance and CRM — `project`, connects — `proposal`, debts, the plans' base currency).
  const money = new Set<EntityType>(['project', 'proposal', 'debt', 'finplan', 'client'])
  c.bus.onDataChanged(({ types }) => {
    if (types === 'all' || types.some((t) => money.has(t))) days.afterChange()
  })
  const rates = new RatesService({
    store: c.exchangeRates,
    transport,
    days,
    mode,
    enabled: () => c.config.settings.autoRates,
    // Plans, forms and the phone's copy count with the new rates.
    changed: () => c.bus.dataChanged(['finplan'])
  })
  c.config.onSettingsChange(() => rates.settingsChanged())
  return rates
}
