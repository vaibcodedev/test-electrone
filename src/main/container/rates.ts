import { app, net } from 'electron'
import { RatesService } from '../services/rates'
import { netRatesTransport } from '../services/rates/net-transport'
import { fakeRatesTransport } from '../services/rates/fake-transport'
import type { Container } from './index'

/**
 * «Курси валют» for this process. «Тестовий режим» — off (its data never asks the bank). Automated runs of an
 * unpackaged build (VAULT_NO_NOTIFY / VAULT_FAKE_LINK_META) — a pretend bank, no schedule: not a single real request.
 * Otherwise Electron's net to monobank (the NBU when it does not answer).
 */
export function createRates(c: Container): RatesService {
  const automated =
    !app.isPackaged &&
    (process.env.VAULT_NO_NOTIFY === '1' || process.env.VAULT_FAKE_LINK_META === '1')
  const mode = c.profile.kind !== 'main' ? 'off' : automated ? 'quiet' : 'live'
  const rates = new RatesService({
    store: c.exchangeRates,
    transport:
      mode === 'live' ? netRatesTransport((url, init) => net.fetch(url, init)) : fakeRatesTransport,
    mode,
    enabled: () => c.config.settings.autoRates,
    // Plans, forms and the phone's copy count with the new rates.
    changed: () => c.bus.dataChanged(['finplan'])
  })
  c.config.onSettingsChange(() => rates.settingsChanged())
  return rates
}
