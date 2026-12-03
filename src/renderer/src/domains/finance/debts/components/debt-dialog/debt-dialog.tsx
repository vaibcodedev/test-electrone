import { useId, useState, type ReactElement } from 'react'
import { DEBT_KIND_FIELDS, debtInputSchema, type Debt } from '@shared/domain/debts'
import { useApiMutation } from '@/api/query'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DebtTermsFields } from '../debt-terms-fields'
import { type DebtTermsValue } from '../../model/types'

const L = limitsOf(debtInputSchema)
const REQ = requiredOf(debtInputSchema)

const today = (): number => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime()
}

/**
 * «Новий борг»: who, the balance now, the kind's fields only. The simplest case — money from a friend — is the default:
 * a name, a sum and «Створити». Opened fresh every time (the page gives it a new key).
 */
export function DebtDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (debt: Debt) => void
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [terms, setTerms] = useState<DebtTermsValue>({
    direction: 'owe',
    kind: 'plain',
    currency: 'UAH',
    startBalance: null,
    startAt: today(),
    dueAt: null,
    minPayment: null,
    minPercent: null,
    payDay: null,
    rate: null,
    ratePeriod: 'year',
    graceUntil: null,
    paymentsLeft: null,
    monthlyFee: null,
    feeStopsEarly: false,
    startPaid: false
  })
  const create = useApiMutation('debts', 'create', {
    successMessage: 'Борг створено',
    // Everything is entered already: the record opens to read, not in «Редагувати».
    openInEdit: false,
    onSuccess: onCreated
  })

  // Only the chosen kind's fields go to the server: a rate typed for a card and then switched to «Без відсотків» is
  // not kept silently.
  const kept = DEBT_KIND_FIELDS[terms.kind] as readonly string[]
  const pick = <K extends keyof DebtTermsValue>(
    k: K,
    empty: DebtTermsValue[K]
  ): DebtTermsValue[K] => (kept.includes(k) ? terms[k] : empty)

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Новий борг"
      description="Вкажіть залишок зараз — минулі платежі вносити не треба. Позичені гроші не рахуються доходом, а погашення — витратою; витрата — лише відсотки й комісії."
      submitLabel="Створити борг"
      invalid={!(terms.startBalance !== null && terms.startBalance > 0) || fields.invalid}
      invalidReason={
        terms.startBalance !== null && !(terms.startBalance > 0)
          ? 'Залишок має бути більшим за 0'
          : undefined
      }
      pending={create.isPending}
      onSubmit={async () => {
        if (create.isPending || terms.startBalance === null) return
        await create.mutateAsync({
          title: title.trim(),
          note,
          direction: terms.direction,
          kind: terms.kind,
          currency: terms.currency,
          startBalance: terms.startBalance,
          startAt: terms.startAt,
          dueAt: pick('dueAt', null),
          minPayment: pick('minPayment', null),
          minPercent: pick('minPercent', null),
          payDay: pick('payDay', null),
          rate: pick('rate', null),
          ratePeriod: terms.ratePeriod,
          graceUntil: pick('graceUntil', null),
          paymentsLeft: pick('paymentsLeft', null),
          monthlyFee: pick('monthlyFee', null),
          feeStopsEarly: pick('feeStopsEarly', false),
          startPaid: terms.direction === 'owe' && terms.startPaid
        })
        onOpenChange(false)
      }}
    >
      <Field
        label={terms.direction === 'owe' ? 'Кому винен' : 'Хто винен'}
        required={REQ.title}
        htmlFor={`${id}-title`}
      >
        <Input
          id={`${id}-title`}
          autoFocus
          value={title}
          maxLength={L.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={terms.direction === 'owe' ? 'Напр.: Монобанк, кредитка' : 'Напр.: Олег'}
        />
      </Field>
      <DebtTermsFields
        isNew
        live
        value={terms}
        onChange={(p) => setTerms((t) => ({ ...t, ...p }))}
        report={fields.report}
      />
      <Field label="Нотатка (необов’язково)" htmlFor={`${id}-note`}>
        <Textarea
          id={`${id}-note`}
          value={note}
          maxLength={L.note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-14"
        />
      </Field>
    </FormDialog>
  )
}
