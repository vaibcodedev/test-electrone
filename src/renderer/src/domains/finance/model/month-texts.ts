import { capitalize } from '@/lib/format/format'
import { isPastMonth, monthName } from '@/lib/format/month'

/** Empty list or card of a month: «Оплат за листопад поки немає» / «За жовтень оплат не було». */
export function noneInMonth(month: string, what: string): string {
  const name = monthName(month)
  return isPastMonth(month)
    ? `За ${name} ${what} не було`
    : `${capitalize(what)} за ${name} поки немає`
}

/** Stat tile without money (the month is in the page header): «ще немає оплат» / «оплат не було». */
export function noneInTile(month: string, what: string): string {
  return isPastMonth(month) ? `${what} не було` : `ще немає ${what}`
}

/** Regular payments exist, but none bills in this month (a yearly one, or before it started). */
export const noSubscriptionsDue = (month: string): string =>
  `За ${monthName(month)} регулярних списань немає`
