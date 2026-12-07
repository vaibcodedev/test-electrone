import type { ReactElement, ReactNode } from 'react'
import type { ProjectSummary } from '@shared/domain/crm'
import { fmtHours, fmtMoney, fmtMoneyCompact, fmtPercent } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import {
  budgetShareLabel,
  NOT_TRACKED,
  otherPaid,
  paidShareLabel,
  PRICE_MISSING,
  RETAINER_MISSING,
  retainerMonthsLabel
} from '../../../model/labels'
import { Meter } from '../../meter'

const muted = (text: string): ReactNode => <span className="text-muted-foreground">{text}</span>

/** «400 EUR + 50 USD»: per currency, never converted. */
const join = (entries: [string, number][], fmt: (v: number, c: string) => string): string =>
  entries.map(([c, v]) => fmt(v, c)).join(' + ')

/**
 * Middle zone: one money/time line, a thin bar under it, and «чекаємо» only when something is owed.
 * Missing amounts use the project header's words (labels.ts): a zero never passes for data. Sums from
 * 100 тис. are compact («100 млн USD»): a row never cuts a number in the middle; `full` is the whole line
 * for the tooltip.
 */
export function ProjectMoney({ p }: { p: ProjectSummary }): ReactElement {
  const fm = (v: number): string => fmtMoney(v, p.currency)
  const m = (v: number): ReactNode => <span title={fm(v)}>{fmtMoneyCompact(v, p.currency)}</span>
  let line: ReactNode
  let full: string
  let bar: ReactNode = null
  // Payments in other currencies are not part of «X з ціни» (counted in the project's currency): said after it.
  const others = otherPaid(p)
  const allPaid = moneyEntries(p.paid)
  if (p.billing === 'fixed') {
    if (p.fixedPrice > 0) {
      line = (
        <>
          {m(p.paidAmount)} <span className="text-muted-foreground">з {m(p.fixedPrice)}</span>
          {others.length > 0 && muted(` · також ${join(others, fmtMoneyCompact)}`)}
        </>
      )
      full =
        `${fm(p.paidAmount)} з ${fm(p.fixedPrice)}` +
        (others.length ? ` · також ${join(others, fmtMoney)} (не входить у відсоток)` : '')
      bar = (
        <Meter
          value={p.paidAmount}
          max={p.fixedPrice}
          label={paidShareLabel(p)}
          className="mt-1.5"
        />
      )
    } else if (allPaid.length) {
      line = (
        <>
          оплачено {join(allPaid, fmtMoneyCompact)}
          {muted(` · ${PRICE_MISSING}`)}
        </>
      )
      full = `оплачено ${join(allPaid, fmtMoney)} · ${PRICE_MISSING}`
    } else {
      full = PRICE_MISSING
      line = muted(full)
    }
  } else if (p.billing === 'hourly') {
    const tracked = p.trackedMinutes > 0
    const budget = p.budgetHours > 0 ? fmtHours(p.budgetHours * 60) : ''
    const head = tracked ? fmtHours(p.trackedMinutes) : NOT_TRACKED
    const tail =
      (budget ? (tracked ? ` з ${budget}` : ` · бюджет ${budget}`) : '') +
      (p.rate === 0 ? ' · ставку не вказано' : '')
    line = (
      <>
        {tracked ? head : muted(head)}
        {tail && muted(tail)}
      </>
    )
    full = head + tail
    if (tracked && budget) {
      bar = (
        <Meter
          value={p.trackedMinutes / 60}
          max={p.budgetHours}
          label={budgetShareLabel(p)}
          className="mt-1.5"
        />
      )
    }
  } else if (p.billing === 'retainer') {
    if (p.fixedPrice > 0) {
      const tail = `/міс${p.retainerMonths > 0 ? ` · ${retainerMonthsLabel(p.retainerMonths)}` : ''}`
      line = (
        <>
          {m(p.fixedPrice)}
          {muted(tail)}
        </>
      )
      full = fm(p.fixedPrice) + tail
    } else {
      full = RETAINER_MISSING
      line = muted(full)
    }
  } else {
    full = p.trackedMinutes > 0 ? `${fmtHours(p.trackedMinutes)} відстежено` : NOT_TRACKED
    line = muted(full)
  }
  // The share after the platform's fee goes into the same native tooltip: inside a clickable card a focusable
  // Tooltip trigger is not allowed (docs/design-system.md → Числа в тексті).
  const net = moneyEntries(p.netPaid)
  const fee =
    p.billing !== 'none' && p.effectiveFeePercent > 0 && net.length
      ? `\nНа руки після комісії ${fmtPercent(p.effectiveFeePercent)}: ${join(net, fmtMoney)}`
      : ''
  return (
    <div className="min-w-0">
      <div className="truncate text-body tabular-nums" title={full + fee}>
        {line}
      </div>
      {bar}
      {/* Waiting for money is the usual state, not a problem: only an overpayment is warn. */}
      {p.billing === 'fixed' && p.fixedPrice > 0 && p.paidAmount > p.fixedPrice ? (
        <div className="mt-1 truncate text-caption text-warn">
          переплата {m(p.paidAmount - p.fixedPrice)}
        </div>
      ) : (
        p.billing !== 'none' &&
        p.outstandingAmount > 0 && (
          <div className="mt-1 truncate text-caption text-muted-foreground">
            чекаємо <span className="text-foreground tabular-nums">{m(p.outstandingAmount)}</span>
          </div>
        )
      )}
    </div>
  )
}
