import { useId, useState, type ReactElement } from 'react'
import {
  debtEntryInputSchema,
  dayStart,
  r2,
  type Debt,
  type DebtEntryKind,
  type DebtEntryRow
} from '@shared/domain/debts'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf } from '@/lib/form/limits'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { DatePicker } from '@/components/common/form/date-picker'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { Choice } from '@/components/common/form/choice'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { monthKey, monthLabel, shiftMonth } from '@/lib/format/month'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { entryAmountLabel, entryDescription, entryTitle } from '../../model/labels'
import { hasMonthly } from '../../model/entry'
import { useEntryDraft } from '../../hooks/use-entry-draft'
import { OverpayFields } from '../overpay-fields'

const L = limitsOf(debtEntryInputSchema)
const R = rangesOf(debtEntryInputSchema)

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
  const add = useApiMutation('debts', 'addEntry', { successMessage: 'Запис додано' })
  const update = useApiMutation('debts', 'updateEntry', { successMessage: 'Запис збережено' })
  const pending = add.isPending || update.isPending

  const {
    kind,
    repay,
    owe,
    at,
    setAt,
    amount,
    setAmount,
    charge,
    setCharge,
    spent,
    setSpent,
    spentCurrency,
    setSpentCurrency,
    forMonth,
    setForMonth,
    note,
    setNote,
    overpay,
    setOverpay,
    news,
    over,
    laterOver,
    before,
    rise,
    asksCharge
  } = useEntryDraft(debt, history, entry, kindProp)
  const [today] = useState(() => Date.now())
  const money = (n: number): string => fmtMoney(n, debt.currency)
  const unit = CURRENCY_SIGN[debt.currency]

  const months = [-1, 0, 1].map((n) => shiftMonth(monthKey(at), n))

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        entry ? `${entryTitle(kind, debt.direction)} — змінити` : entryTitle(kind, debt.direction)
      }
      description={entryDescription(kind, owe)}
      submitLabel={entry ? 'Зберегти' : 'Додати'}
      invalid={
        amount === null ||
        (kind !== 'reconcile' && !(amount > 0)) ||
        (news !== null && overpay === null) ||
        (asksCharge && charge === null) ||
        fields.invalid
      }
      invalidReason={
        news !== null && overpay === null
          ? 'Оберіть, що робити з переплатою'
          : asksCharge && charge === null
            ? 'Укажіть, скільки з різниці — відсотки (можна 0)'
            : undefined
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
          // A rise of a «Мені винні» debt is no expense either way: 0 says so.
          charge: repay
            ? charge
            : kind === 'reconcile'
              ? owe
                ? asksCharge
                  ? charge
                  : null
                : 0
              : null,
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
          label={entryAmountLabel(kind, owe)}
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
            min={dayStart(debt.startAt)}
            // A repayment is money already paid: not later than today (main refuses it too).
            max={repay ? today : undefined}
            clearable={false}
            onChange={(v) => {
              if (!v) return
              setAt(v)
              if (!entry) setForMonth(monthKey(v))
            }}
          />
        </Field>
      </div>
      <p className="-mt-2 text-caption text-muted-foreground">
        {`Не раніше ${fmtDayFull(debt.startAt)}: залишок «Станом на» вже враховує все, що було до того.`}
      </p>
      {kind === 'reconcile' && amount !== null && (
        <p className="text-caption text-muted-foreground" role="status">
          {`За історією зараз ${money(before)}. `}
          {amount > before + 0.005
            ? owe
              ? `Різниця +${money(amount - before)}.`
              : `Різниця ${money(amount - before)} — не дохід.`
            : amount < before - 0.005
              ? `Різниця ${money(before - amount)} — виправлення залишку, не дохід і не витрата.`
              : 'Збігається з банком.'}
        </p>
      )}
      {asksCharge && (
        <div className="flex flex-col gap-2">
          <NumberField
            id={`${id}-rise-charge`}
            label="З різниці — відсотки й комісії"
            required
            live
            min={0}
            max={rise}
            unit={unit}
            value={charge}
            onCommit={setCharge}
            onValidityChange={fields.report('rise-charge')}
            hint="Лише ця частина стане витратою місяця. Решта — покупки чи інше зростання боргу: покупки записуйте у «Витрати»."
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="soft" size="xs" onClick={() => setCharge(rise)}>
              {`Усе — відсотки (${money(rise)})`}
            </Button>
            <Button type="button" variant="soft" size="xs" onClick={() => setCharge(0)}>
              Усе — покупки, без відсотків
            </Button>
          </div>
        </div>
      )}
      <OverpayFields
        id={id}
        owe={owe}
        over={over}
        laterOver={laterOver}
        closeAmount={over !== null ? r2((amount ?? 0) - over) : 0}
        value={overpay}
        onChange={setOverpay}
        money={money}
      />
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
