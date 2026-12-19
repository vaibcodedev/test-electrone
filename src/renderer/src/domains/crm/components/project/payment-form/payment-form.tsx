import { useId, useRef, useState, type ReactElement } from 'react'
import {
  PAYMENT_STATUSES,
  paymentInputSchema,
  type Currency,
  type Payment,
  type PaymentStatus
} from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf } from '@/lib/form/limits'
import { fmtMoney } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FieldRow } from '@/components/common/form/field-row'
import { Field } from '@/components/common/form/field'
import { Choice } from '@/components/common/form/choice'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { DatePicker } from '@/components/common/form/date-picker'
import { NumberField } from '@/components/common/form/number-field'
import { SubmitButton } from '@/components/common/form/submit-button'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import { NO_CHANGES } from '@/lib/form/edit-session'
import { PAYMENT_STATUS_LABEL } from '../../../model/labels'
import { escapeCloses } from '@/hooks/form/use-inline-form'

const NOTE_MAX = limitsOf(paymentInputSchema).note

const AMOUNT_MAX = rangesOf(paymentInputSchema).amount?.max

export function PaymentForm({
  projectId,
  currency,
  stage,
  remaining,
  initial,
  onDone
}: {
  projectId: string
  currency: Currency
  stage: boolean
  /** Unallocated part of a fixed price (stages only); the amount can't exceed it in the project currency. */
  remaining?: number
  /** Editing an existing payment instead of adding one. */
  initial?: Payment
  onDone: () => void
}): ReactElement {
  const uid = useId()
  // A new first stage starts with what is left to allocate.
  const [amount, setAmount] = useState<number | null>(
    () => initial?.amount ?? (stage && remaining ? remaining : null)
  )
  // Enter commits the field and submits the form in one event: onSubmit reads the committed value from
  // here, the state would still hold the old one.
  const amountRef = useRef(amount)
  const [amountBad, setAmountBad] = useState(false)
  const [cur, setCur] = useState<Currency>(initial?.currency ?? currency)
  const [status, setStatus] = useState<PaymentStatus>(initial?.status ?? 'expected')
  const [due, setDue] = useState<number | null>(initial?.dueAt ?? null)
  // The day the money came (counted in its month); today until the person picks another one.
  const [now] = useState(() => Date.now())
  const [paidAt, setPaidAt] = useState<number | null>(
    () => initial?.paidAt ?? (initial?.status === 'paid' ? now : null)
  )
  const paid = status === 'paid'
  const [note, setNote] = useState(initial?.note ?? '')
  const what = stage ? 'Етап' : 'Оплату'
  const create = useApiMutation('payments', 'create', {
    successMessage: `${what} додано`,
    onSuccess: onDone
  })
  const update = useApiMutation('payments', 'update', {
    successMessage: `${what} оновлено`,
    onSuccess: onDone
  })
  const pending = create.isPending || update.isPending
  // The payment being edited frees its own amount.
  const left =
    remaining === undefined
      ? undefined
      : remaining +
        (initial && initial.currency === currency && initial.status !== 'cancelled'
          ? initial.amount
          : 0)
  const fixedCurrency = stage && remaining !== undefined
  const limited = stage && left !== undefined && cur === currency
  // Nothing left to allocate: a range «Від 0 до 0» would reject any amount, and main refuses a new stage —
  // the button is off and the field says how to fix it.
  const full = limited && left === 0
  const blocked = full && !initial
  // Editing: «Зберегти» waits for a change.
  const unchanged =
    !!initial &&
    amount === initial.amount &&
    cur === initial.currency &&
    status === initial.status &&
    due === initial.dueAt &&
    (!paid || paidAt === initial.paidAt) &&
    note === initial.note
  // An empty sum (required) or a field showing an error: the button is off and Enter adds nothing.
  const { attach, reason: gateReason, attempted, submit } = useFormGate(true, pending)
  return (
    <Card className="p-4">
      <form
        ref={attach}
        className="flex flex-col gap-3"
        onKeyDown={escapeCloses(onDone)}
        onSubmit={(e) =>
          submit(e, () => {
            const value = amountRef.current
            if (amountBad || pending || blocked || unchanged || !value) return
            // Not paid: the date isn't sent — the stage keeps the one it had, for when it is paid again.
            const values = {
              amount: value,
              currency: cur,
              status,
              dueAt: due,
              note,
              ...(paid ? { paidAt: paidAt ?? Date.now() } : {})
            }
            if (initial) update.mutate({ id: initial.id, patch: values })
            else create.mutate({ projectId, ...values })
          })
        }
      >
        <FormAttemptContext.Provider value={attempted}>
          <FieldRow columns="money">
            <NumberField
              id={`${uid}-amount`}
              autoFocus
              label="Сума"
              value={amount}
              min={0}
              max={limited && !full ? left : AMOUNT_MAX}
              currency={cur}
              placeholder="Напр.: 500"
              // The form's own state: the button turns on with the first digit, not only after leaving the field.
              live
              required
              hint={
                limited && !full
                  ? `Можна розподілити ще ${fmtMoney(left ?? 0, currency)}`
                  : undefined
              }
              error={
                blocked ? 'Усю вартість уже розподілено — збільште вартість проєкту' : undefined
              }
              onCommit={(v) => {
                amountRef.current = v
                setAmount(v)
              }}
              onValidityChange={setAmountBad}
            />
            {/* A stage of a fixed price is in the project's currency (main refuses another one). */}
            <Field
              label="Валюта"
              htmlFor={`${uid}-currency`}
              hint={fixedCurrency ? 'Як у проєкту' : undefined}
            >
              <CurrencySelect
                id={`${uid}-currency`}
                value={cur}
                onChange={setCur}
                allowed={fixedCurrency ? [currency] : undefined}
              />
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label="Статус" htmlFor={`${uid}-status`}>
              <Choice
                id={`${uid}-status`}
                value={status}
                onChange={(v) => {
                  if (!v) return
                  setStatus(v)
                  if (v === 'paid' && paidAt === null) setPaidAt(Date.now())
                }}
                options={PAYMENT_STATUSES.map((s) => ({
                  value: s,
                  label: PAYMENT_STATUS_LABEL[s]
                }))}
              />
            </Field>
            <Field label="Термін" optional>
              <DatePicker value={due} onChange={setDue} placeholder="Без терміну" />
            </Field>
          </FieldRow>
          <FieldRow>
            {paid && (
              <Field label="Дата оплати" htmlFor={`${uid}-paid`}>
                <DatePicker
                  id={`${uid}-paid`}
                  value={paidAt}
                  onChange={(v) => v !== null && setPaidAt(v)}
                  clearable={false}
                  max={now}
                />
              </Field>
            )}
            <Field label={stage ? 'Етап' : 'Коментар'} htmlFor={`${uid}-note`} optional>
              <Input
                id={`${uid}-note`}
                value={note}
                maxLength={NOTE_MAX}
                onChange={(e) => setNote(e.target.value)}
                placeholder={stage ? 'Напр.: Передоплата 50%' : 'Напр.: за листопад'}
              />
            </Field>
          </FieldRow>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onDone}>
              Скасувати
            </Button>
            <SubmitButton
              variant="subtle"
              reason={gateReason ?? (unchanged ? NO_CHANGES : undefined)}
              disabled={amountBad || blocked}
              pending={pending}
            >
              {initial ? 'Зберегти' : 'Додати'}
            </SubmitButton>
          </div>
        </FormAttemptContext.Provider>
      </form>
    </Card>
  )
}
