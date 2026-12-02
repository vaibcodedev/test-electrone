import { useId, type ReactElement } from 'react'
import {
  DEBT_KIND_FIELDS,
  DEBT_KINDS,
  OWED_KINDS,
  debtInputSchema,
  type Debt,
  type DebtDirection,
  type DebtInput,
  type DebtKind,
  type RatePeriod
} from '@shared/domain/debts'
import type { Currency } from '@shared/domain/crm'
import { rangesOf, requiredOf } from '@/lib/limits'
import { fmtDay, fmtMoney, fmtNumber } from '@/lib/format'
import { Field, Segmented } from '@/components/common/page'
import { NumberField } from '@/components/common/number-field'
import { DatePicker } from '@/components/common/date-picker'
import { CurrencySelect } from '@/components/common/currency-select'
import { InfoList, InfoRow } from '@/components/common/info-list'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { DIRECTION_LABEL, KIND_HINT, KIND_LABEL, RATE_PERIOD_LABEL } from './labels'

const R = rangesOf(debtInputSchema)
const REQ = requiredOf(debtInputSchema)

/** What the terms form edits: the debt's own fields (the dialog's state or a stored debt). */
export type DebtTermsValue = Pick<
  Required<DebtInput>,
  | 'direction'
  | 'kind'
  | 'currency'
  | 'startAt'
  | 'dueAt'
  | 'minPayment'
  | 'minPercent'
  | 'payDay'
  | 'rate'
  | 'ratePeriod'
  | 'graceUntil'
  | 'paymentsLeft'
  | 'monthlyFee'
  | 'feeStopsEarly'
  | 'startPaid'
> & { startBalance: number | null }

/** yyyy-mm of a local day. */
const monthOfDay = (ts: number): string => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** A debt with a monthly payment (a card, an installment, a minimum set): its payment may already be in the balance. */
const hasMonthly = (v: Pick<DebtTermsValue, 'kind' | 'minPayment'>): boolean =>
  v.kind === 'card' || v.kind === 'installment' || v.minPayment !== null

const MIN_PAYMENT_LABEL: Record<DebtKind, string> = {
  plain: 'Платити на місяць',
  card: 'Мін. платіж',
  installment: 'Щомісячний платіж',
  other: 'Мін. платіж на місяць'
}

export const CURRENCY_SIGN: Record<Currency, string> = {
  UAH: '₴',
  USD: '$',
  EUR: '€',
  PLN: 'zł',
  GBP: '£'
}

/**
 * The terms of a debt: who owes whom, kind, currency, balance now and the fields of the chosen kind only. The same
 * fields for the «Новий борг» dialog (`live`: commits while typing) and for the record in «Редагувати» (each commit is
 * a save). `isNew` — the direction and the balance on a date are asked only while creating. `firstEntryAt` — the debt
 * has history: its direction and currency are shown, not changed (past months would be rewritten), and «Станом на»
 * can't move past the first entry.
 */
export function DebtTermsFields({
  value: v,
  onChange,
  live,
  report,
  isNew,
  firstEntryAt = null
}: {
  value: DebtTermsValue
  onChange: (patch: Partial<DebtTermsValue>) => void
  live?: boolean
  report?: (key: string) => (invalid: boolean) => void
  isNew?: boolean
  firstEntryAt?: number | null
}): ReactElement {
  const locked = firstEntryAt !== null
  const LOCKED_HINT = 'Не змінюється, коли є історія: створіть новий борг'
  const id = useId()
  const shows = (f: keyof DebtTermsValue): boolean =>
    (DEBT_KIND_FIELDS[v.kind] as readonly string[]).includes(f)
  const kinds = v.direction === 'owed' ? OWED_KINDS : DEBT_KINDS
  const unit = CURRENCY_SIGN[v.currency]
  const num = (
    key: keyof DebtTermsValue,
    label: string,
    extra: Partial<Parameters<typeof NumberField>[0]> = {}
  ): ReactElement => (
    <NumberField
      id={`${id}-${key}`}
      label={label}
      live={live}
      {...(R[key as keyof typeof R] ?? {})}
      value={v[key] as number | null}
      onCommit={(n) => onChange({ [key]: n } as Partial<DebtTermsValue>)}
      onValidityChange={report?.(key)}
      {...extra}
    />
  )
  return (
    <div className="flex flex-col gap-4">
      {locked ? (
        <Field label="Хто кому" hint={LOCKED_HINT}>
          <span className="text-body">{DIRECTION_LABEL[v.direction]}</span>
        </Field>
      ) : (
        <Field label="Хто кому">
          <Segmented
            className="w-fit"
            label="Хто кому"
            value={v.direction}
            onChange={(direction: DebtDirection) =>
              onChange({
                direction,
                // A card or an installment can't be owed to me: the simplest kind instead.
                ...(direction === 'owed' && !(OWED_KINDS as readonly string[]).includes(v.kind)
                  ? { kind: 'plain' as const }
                  : {})
              })
            }
            options={[
              { value: 'owe', label: DIRECTION_LABEL.owe },
              { value: 'owed', label: DIRECTION_LABEL.owed }
            ]}
          />
        </Field>
      )}
      <Field label="Вид" hint={KIND_HINT[v.kind]}>
        <Segmented
          className="w-fit data-[variant=segment]:flex-wrap"
          size="xs"
          label="Вид боргу"
          value={v.kind}
          onChange={(kind: DebtKind) => onChange({ kind })}
          options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
        />
      </Field>
      <div className="grid grid-cols-[minmax(0,1fr)_120px] items-start gap-3">
        {num('startBalance', isNew ? 'Залишок зараз' : 'Залишок на початку', {
          required: REQ.startBalance,
          unit,
          hint: isNew ? 'Скільки винні зараз — без минулих платежів' : undefined
        })}
        {locked ? (
          <Field label="Валюта">
            <span className="text-body">{v.currency}</span>
          </Field>
        ) : (
          <Field label="Валюта" htmlFor={`${id}-currency`}>
            <CurrencySelect
              id={`${id}-currency`}
              value={v.currency}
              onChange={(currency) => onChange({ currency })}
            />
          </Field>
        )}
      </div>
      <Field
        label="Станом на"
        htmlFor={`${id}-start`}
        hint={
          locked ? `Не пізніше ${fmtDay(firstEntryAt)}: це дата першого запису історії` : undefined
        }
      >
        <DatePicker
          id={`${id}-start`}
          value={v.startAt}
          clearable={false}
          onChange={(startAt) => startAt && onChange({ startAt })}
        />
      </Field>
      {(shows('rate') || shows('ratePeriod')) && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          {num('rate', 'Ставка', {
            unit: '%',
            placeholder: v.kind === 'other' ? 'без відсотків' : undefined
          })}
          <Segmented
            className="mb-0.5 w-fit"
            label="Ставка за"
            value={v.ratePeriod}
            onChange={(ratePeriod: RatePeriod) => onChange({ ratePeriod })}
            options={[
              { value: 'month', label: RATE_PERIOD_LABEL.month },
              { value: 'year', label: RATE_PERIOD_LABEL.year }
            ]}
          />
        </div>
      )}
      <div className="grid grid-cols-2 items-start gap-3">
        {shows('minPayment') &&
          num('minPayment', MIN_PAYMENT_LABEL[v.kind], {
            unit,
            placeholder: v.kind === 'plain' ? 'не обов’язково' : undefined
          })}
        {shows('minPercent') && num('minPercent', 'Мін. платіж, % боргу', { unit: '%' })}
        {shows('payDay') && num('payDay', 'День платежу', { integer: true, placeholder: '1–31' })}
        {shows('paymentsLeft') && num('paymentsLeft', 'Залишилось платежів', { integer: true })}
        {shows('monthlyFee') && num('monthlyFee', 'Комісія на місяць', { unit })}
      </div>
      {shows('graceUntil') && (
        <Field label="Пільговий період до" htmlFor={`${id}-grace`}>
          <DatePicker
            id={`${id}-grace`}
            value={v.graceUntil}
            onChange={(graceUntil) => onChange({ graceUntil })}
            placeholder="Без пільгового періоду"
          />
        </Field>
      )}
      {shows('dueAt') && (
        <Field label="Повернути до" htmlFor={`${id}-due`}>
          <DatePicker
            id={`${id}-due`}
            value={v.dueAt}
            min={v.startAt}
            onChange={(dueAt) => onChange({ dueAt })}
            placeholder="Без терміну"
          />
        </Field>
      )}
      {shows('feeStopsEarly') && (
        <div className="flex items-center gap-3">
          <Switch
            id={`${id}-fee-stops`}
            checked={v.feeStopsEarly}
            onCheckedChange={(feeStopsEarly) => onChange({ feeStopsEarly })}
          />
          <Label htmlFor={`${id}-fee-stops`} className="text-body text-foreground">
            Дострокове погашення прибирає комісію
          </Label>
        </div>
      )}
      {v.kind === 'installment' && v.minPayment === null && v.paymentsLeft === null && (
        <p className="text-caption text-muted-foreground">
          Вкажіть щомісячний платіж або скільки платежів залишилось — без цього фінплани не
          рахуються: невідомо, скільки віддавати щомісяця.
        </p>
      )}
      {v.direction === 'owe' &&
        hasMonthly(v) &&
        monthOfDay(v.startAt) === monthOfDay(Date.now()) && (
          <div className="flex items-start gap-3">
            <Switch
              id={`${id}-start-paid`}
              checked={v.startPaid}
              onCheckedChange={(startPaid) => onChange({ startPaid })}
            />
            <Label
              htmlFor={`${id}-start-paid`}
              className="flex flex-col items-start gap-0.5 text-body font-normal text-foreground"
            >
              Платіж цього місяця вже сплачено — він у залишку
              <span className="text-caption text-muted-foreground">
                Тоді цього місяця платіж не проситиметься вдруге. Не сплачено — лишіть вимкненим.
              </span>
            </Label>
          </div>
        )}
    </div>
  )
}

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
