/** How the bank rates Vault takes itself are named to the person. */

import { RATE_SOURCE_LABEL, type RateSource } from '@shared/domain/exchange-rates'
import { fmtDayTime } from '@/lib/format/format'

/** «monobank, оновлено сьогодні о 12:30». */
export const rateSourceLine = (source: RateSource, at: number): string =>
  `${RATE_SOURCE_LABEL[source]}, оновлено ${fmtDayTime(at)}`

/** The settings card with the switch and «Оновити зараз». */
export const RATES_SETTINGS_ROUTE = '/settings#rates'
