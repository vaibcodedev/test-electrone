import { useId, useState, type ReactElement } from 'react'
import {
  debtEntryInputSchema,
  debtLedger,
  r2,
  repayOverBalance,
  type Debt,
  type DebtEntryKind,
  type DebtEntryRow
} from '@shared/domain/debts'
import type { Currency } from '@shared/domain/crm'
import { useApiMutation } from '@/lib/query'
import { limitsOf, rangesOf } from '@/lib/limits'
import { fmtMoney } from '@/lib/format'
import { Field } from '@/components/common/page'
import { FormDialog } from '@/components/common/form-dialog'
import { NumberField, useInvalidFields } from '@/components/common/number-field'
import { DatePicker } from '@/components/common/date-picker'
import { CurrencySelect } from '@/components/common/currency-select'
import { Choice } from '@/components/common/choice'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { monthKey, monthLabel, shiftMonth } from '../month'
import { CURRENCY_SIGN } from './debt-terms'
import { entryTitle } from './labels'

const L = limitsOf(debtEntryInputSchema)
const R = rangesOf(debtEntryInputSchema)

const noonToday = (): number => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime()
}

/** A debt with a monthly payment: its repayments count for a month (stage 4 compares them with the plan). */
const hasMonthly = (d: Debt): boolean =>
  d.kind === 'card' || d.kind === 'installment' || d.minPayment !== null

type Overpay = 'close' | 'keep'

/**
 * Add or change one history entry. A repayment is in the debt's currency and may say how much of another currency was
 * spent buying it; a repayment bigger than the balance asks what it is (close with the balance, or an overpayment).
 * «Звірити залишок» takes the bank's figure and says what the difference will be.
 */
export function EntryDialog({
  open,
  onOpenChange,
  debt,
  history,
  entry,
  kind: kindProp
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  debt: Debt
  history: readonly DebtEntryRow[]
  /** Editing: the entry; adding: null. */
  entry: DebtEntryRow | null
  kind: DebtEntryKind
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const kind = entry?.kind ?? kindProp
  const repay = kind === 'repay'
  const [at, setAt] = useState<number>(entry?.at ?? noonToday())
  const [amount, setAmount] = useState<number | null>(
    entry?.amount ?? (repay && debt.required ? debt.required : kind === 'reconcile' ? null : null)
  )
  const [charge, setCharge] = useState<number | null>(
    entry ? entry.charge : repay && debt.kind === 'installment' ? debt.monthlyFee : null
  )
  const [spent, setSpent] = useState<number | null>(entry?.spent ?? null)
  const [spentCurrency, setSpentCurrency] = useState<Currency>(
    entry?.spentCurrency ?? (debt.currency === 'UAH' ? 'USD' : 'UAH')
  )
  const [forMonth, setForMonth] = useState<string>(entry?.forMonth ?? monthKey(at))
  const [note, setNote] = useState(entry?.note ?? '')
  const [overpay, setOverpay] = useState<Overpay | null>(null)

  const add = useApiMutation('debts', 'addEntry', { successMessage: 'Запис додано' })
  const update = useApiMutation('debts', 'updateEntry', { successMessage: 'Запис збережено' })
  const pending = add.isPending || update.isPending

  // The history as it would be with this entry: the balance before it and a repayment over the balance.
  const draftId = entry?.id ?? '__new__'
  const draft = {
    id: draftId,
    kind,
    at,
    amount: amount ?? 0,
    charge: repay ? charge : null,
    createdAt: entry?.createdAt ?? Number.MAX_SAFE_INTEGER
  }
  const others = history.filter((h) => h.id !== draftId)
  const over =
    repay && amount ? repayOverBalance(debt.startBalance, [...others, draft], draftId) : null
  const ledger = debtLedger(debt.startBalance, [...others, draft])
  const mine = ledger.rows.find((r) => r.id === draftId)
  const before = mine ? r2(mine.balanceAfter - mine.delta) : debt.balance
  const money = (n: number): string => fmtMoney(n, debt.currency)
  const unit = CURRENCY_SIGN[debt.currency]
  const owe = debt.direction === 'owe'

  const amountLabel: Record<DebtEntryKind, string> = {
    repay: owe ? 'Сума платежу' : 'Скільки повернули',
    borrow: owe ? 'Скільки позичив' : 'Скільки позичив ще',
    interest: 'Нараховано',
    fee: 'Комісія',
    reconcile: owe ? 'Залишок у банку зараз' : 'Залишок за домовленістю'
  }
  const months = [-1, 0, 1].map((n) => shiftMonth(monthKey(at), n))

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        entry ? `${entryTitle(kind, debt.direction)} — змінити` : entryTitle(kind, debt.direction)
      }
      description={
        kind === 'reconcile'
          ? 'Впишіть залишок, який показує банк. Різниця вгору запишеться як відсотки й комісії, вниз — як виправлення.'
          : repay
            ? owe
              ? 'Погашення боргу — не витрата. Витратою стане лише частина з відсотками й комісією.'
              : 'Повернені вам гроші — не дохід: це ваші гроші.'
            : kind === 'borrow'
              ? owe
                ? 'Позичене — не дохід. Покупку кредиткою запишіть і у «Витрати», якщо хочете бачити, на що пішли гроші.'
                : 'Позичене комусь — не витрата: це ваші гроші, які мають повернутися.'
              : owe
                ? 'Відсотки й комісії рахуються як витрата місяця — один раз.'
                : undefined
      }
      submitLabel={entry ? 'Зберегти' : 'Додати'}
      invalid={
        amount === null ||
        (kind !== 'reconcile' && !(amount > 0)) ||
        (over !== null && overpay === null) ||
        fields.invalid
      }
      invalidReason={
        over !== null && overpay === null ? 'Оберіть, що робити з переплатою' : undefined
      }
      pending={pending}
      values={entry ? { at, amount, charge, spent, spentCurrency, forMonth, note } : undefined}
      onSubmit={async () => {
        if (pending || amount === null) return
        // «Закрити борг»: the payment is cut to the balance before it.
        const sum = over !== null && overpay === 'close' ? r2(amount - over) : amount
        const data = {
          kind,
          at,
          amount: sum,
          charge: repay ? charge : null,
          spent: repay && spent ? spent : null,
          spentCurrency: repay && spent ? spentCurrency : null,
          forMonth: repay && hasMonthly(debt) ? forMonth : null,
          note
        }
        if (entry)
          await update.mutateAsync({ id: entry.id, patch: data, overpay: overpay === 'keep' })
        else await add.mutateAsync({ ...data, debtId: debt.id, overpay: overpay === 'keep' })
        onOpenChange(false)
      }}
    >
      <div className="grid grid-cols-2 items-start gap-3">
        <NumberField
          id={`${id}-amount`}
          label={amountLabel[kind]}
          required
          live
          autoFocus
          {...R.amount}
          unit={unit}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            setOverpay(null)
          }}
          onValidityChange={fields.report('amount')}
        />
        <Field label="Дата" htmlFor={`${id}-at`}>
          <DatePicker
            id={`${id}-at`}
            value={at}
            clearable={false}
            onChange={(v) => {
              if (!v) return
              setAt(v)
              if (!entry) setForMonth(monthKey(v))
            }}
          />
        </Field>
      </div>
      {kind === 'reconcile' && amount !== null && (
        <p className="text-caption text-muted-foreground" role="status">
          {`За історією зараз ${money(before)}. `}
          {amount > before + 0.005
            ? owe
              ? `Різниця ${money(amount - before)} запишеться як відсотки й комісії — витрата місяця.`
              : `Різниця ${money(amount - before)} — нараховане понад борг.`
            : amount < before - 0.005
              ? `Різниця ${money(before - amount)} — виправлення залишку, не дохід і не витрата.`
              : 'Збігається з банком.'}
        </p>
      )}
      {over !== null && (
        <Field label={`Платіж більший за залишок на ${money(over)}`}>
          <RadioGroup value={overpay ?? ''} onValueChange={(v) => setOverpay(v as Overpay)}>
            <div className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-close`} value="close" />
              <Label htmlFor={`${id}-close`} className="text-body text-foreground">
                {`Закрити борг: записати ${money(r2((amount ?? 0) - over))}`}
              </Label>
            </div>
            <div className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-keep`} value="keep" />
              <Label htmlFor={`${id}-keep`} className="text-body text-foreground">
                {owe
                  ? `Залишити переплату ${money(over)} — тепер винні вам`
                  : `Залишити переплату ${money(over)} — тепер винен я`}
              </Label>
            </div>
          </RadioGroup>
        </Field>
      )}
      {repay && (
        <>
          <div className="grid grid-cols-2 items-start gap-3">
            {owe && (
              <NumberField
                id={`${id}-charge`}
                label="З них відсотки й комісія"
                live
                {...R.charge}
                max={amount ?? R.charge?.max}
                unit={unit}
                placeholder="не обов’язково"
                value={charge}
                onCommit={setCharge}
                onValidityChange={fields.report('charge')}
              />
            )}
            {hasMonthly(debt) && (
              <Field label="За який місяць" htmlFor={`${id}-month`}>
                <Choice
                  id={`${id}-month`}
                  value={forMonth}
                  onChange={(m) => m && setForMonth(m)}
                  options={months.map((m) => ({ value: m, label: monthLabel(m) }))}
                />
              </Field>
            )}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_120px] items-start gap-3">
            <NumberField
              id={`${id}-spent`}
              label="Витратили в іншій валюті"
              hint="Якщо купували валюту для платежу"
              live
              {...R.spent}
              placeholder="не обов’язково"
              unit={CURRENCY_SIGN[spentCurrency]}
              value={spent}
              onCommit={setSpent}
              onValidityChange={fields.report('spent')}
            />
            <Field label="Валюта" htmlFor={`${id}-spent-currency`}>
              <CurrencySelect
                id={`${id}-spent-currency`}
                value={spentCurrency}
                onChange={setSpentCurrency}
              />
            </Field>
          </div>
        </>
      )}
      <Field label="Нотатка (необов’язково)" htmlFor={`${id}-note`}>
        <Input
          id={`${id}-note`}
          value={note}
          maxLength={L.note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}
