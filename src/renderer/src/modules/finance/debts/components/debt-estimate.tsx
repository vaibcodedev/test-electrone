import { useId, useMemo, useState, type ReactElement } from 'react'
import { debtInputSchema, type Debt } from '@shared/domain/debts'
import { payoff, paymentToCloseBy, termsOf } from '@shared/domain/debt-estimates'
import { rangesOf } from '@/lib/form/limits'
import { fmtMoney, plural } from '@/lib/format/format'
import { Field } from '@/components/common/form/field'
import { SectionLabel } from '@/components/common/data/section-label'
import { EditableScope } from '@/components/common/record/editable-scope'
import { NumberField } from '@/components/common/form/number-field'
import { DatePicker } from '@/components/common/form/date-picker'
import { monthLabel, monthKey } from '../../model/month'
import { CURRENCY_SIGN } from '../model/debt-currency'

const R = rangesOf(debtInputSchema)

const payments = (n: number): string => `${n} ${plural(n, ['платіж', 'платежі', 'платежів'])}`

/**
 * «Розрахунок ≈»: when the debt closes with a monthly payment and the overpayment; the payment that closes it by a
 * date. Works while reading (EditableScope + data-view-live): it changes nothing in the record.
 */
export function DebtEstimate({ debt }: { debt: Debt }): ReactElement | null {
  const id = useId()
  const [payment, setPayment] = useState<number | null>(debt.required ?? null)
  const [by, setBy] = useState<number | null>(debt.dueAt)
  const terms = useMemo(() => termsOf(debt), [debt])
  const [now] = useState(() => Date.now())
  const money = (n: number): string => fmtMoney(n, debt.currency)
  const est = payment ? payoff(terms, payment, now) : null
  const close = by ? paymentToCloseBy(terms, by, now) : null
  return (
    <section className="flex flex-col gap-3" data-view-live>
      <SectionLabel>Розрахунок ≈</SectionLabel>
      <EditableScope>
        <div className="grid grid-cols-1 items-start gap-3 @lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <NumberField
              id={`${id}-pay`}
              label="Якщо платити на місяць"
              live
              {...R.minPayment}
              unit={CURRENCY_SIGN[debt.currency]}
              value={payment}
              onCommit={setPayment}
            />
            <p className="text-caption text-muted-foreground" role="status">
              {!est
                ? 'Впишіть суму — покажемо, коли борг закриється.'
                : est.kind === 'paid'
                  ? 'Борг уже закрито.'
                  : est.kind === 'never'
                    ? 'Такий платіж не покриває відсотків і комісій — борг не закриється.'
                    : `Закриєте ≈ ${monthLabel(monthKey(est.closesAt)).toLowerCase()} (${payments(est.months)})` +
                      (est.overpay > 0
                        ? `, переплата ≈ ${money(est.overpay)}`
                        : ', без переплати') +
                      '.'}
            </p>
            {est && est.kind !== 'paid' && est.belowRequired && (
              <p className="text-caption font-medium text-warn">
                {`Менше за обов’язковий платіж ${money(debt.required ?? 0)} — банк може нарахувати штраф.`}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Field label="Щоб закрити до" htmlFor={`${id}-by`}>
              <DatePicker
                id={`${id}-by`}
                value={by}
                min={now}
                onChange={setBy}
                placeholder="Вибрати дату"
              />
            </Field>
            <p className="text-caption text-muted-foreground" role="status">
              {!close
                ? 'Оберіть дату — покажемо, скільки платити щомісяця.'
                : close.kind === 'paid'
                  ? 'Борг уже закрито.'
                  : close.kind === 'now'
                    ? `До цієї дати платежів не буде — треба погасити ${money(close.payment)} одразу.`
                    : `≈ ${money(close.payment)} на місяць (${payments(close.months)})` +
                      (close.overpay > 0 ? `, переплата ≈ ${money(close.overpay)}` : '') +
                      '.'}
            </p>
          </div>
        </div>
      </EditableScope>
      <p className="text-meta text-muted-foreground">
        Розрахунок приблизний: банки рахують по-різному (щоденні відсотки, дата виписки). Звіряйте
        залишок із банком.
      </p>
    </section>
  )
}
