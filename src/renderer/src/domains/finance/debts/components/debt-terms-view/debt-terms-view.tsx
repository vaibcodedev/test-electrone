import { type ReactElement } from 'react'
import { DEBT_KIND_FIELDS, type Debt } from '@shared/domain/debts'
import { fmtDay, fmtMoney, fmtNumber } from '@/lib/format/format'
import { InfoList, InfoRow } from '@/components/common/data/info-list'
import { KIND_LABEL, RATE_PERIOD_LABEL, MIN_PAYMENT_LABEL } from '../../model/labels'

/** The terms in view mode: only what is filled and belongs to the kind. */
export function DebtTermsView({ debt: d }: { debt: Debt }): ReactElement {
  const shows = (f: keyof Debt): boolean =>
    (DEBT_KIND_FIELDS[d.kind] as readonly string[]).includes(f)
  const money = (n: number): string => fmtMoney(n, d.currency)
  return (
    <InfoList>
      <InfoRow label="Вид">{KIND_LABEL[d.kind]}</InfoRow>
      <InfoRow label="Залишок на початку">{`${money(d.startBalance)} · ${fmtDay(d.startAt)}`}</InfoRow>
      {shows('rate') && d.rate !== null && d.rate > 0 && (
        <InfoRow label="Ставка">{`${fmtNumber(d.rate)}% ${RATE_PERIOD_LABEL[d.ratePeriod]}`}</InfoRow>
      )}
      {shows('minPayment') && d.minPayment !== null && (
        <InfoRow label={MIN_PAYMENT_LABEL[d.kind]}>{money(d.minPayment)}</InfoRow>
      )}
      {shows('minPercent') && d.minPercent !== null && (
        <InfoRow label="Мін. платіж, % боргу">{`${fmtNumber(d.minPercent)}%`}</InfoRow>
      )}
      {shows('payDay') && d.payDay !== null && (
        <InfoRow label="День платежу">{`${d.payDay}-го числа`}</InfoRow>
      )}
      {shows('paymentsLeft') && d.paymentsLeft !== null && (
        <InfoRow label="Платежів на початку">{fmtNumber(d.paymentsLeft)}</InfoRow>
      )}
      {shows('monthlyFee') && d.monthlyFee !== null && (
        <InfoRow label="Комісія на місяць">{money(d.monthlyFee)}</InfoRow>
      )}
      {shows('feeStopsEarly') && d.monthlyFee !== null && (
        <InfoRow label="Достроково">
          {d.feeStopsEarly ? 'комісія зникає' : 'комісія лишається'}
        </InfoRow>
      )}
      {shows('graceUntil') && d.graceUntil !== null && (
        <InfoRow label="Пільговий період до">{fmtDay(d.graceUntil)}</InfoRow>
      )}
      {shows('dueAt') && d.dueAt !== null && (
        <InfoRow label="Повернути до">{fmtDay(d.dueAt)}</InfoRow>
      )}
    </InfoList>
  )
}
