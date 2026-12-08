import { useId, useMemo, useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { expenseInputSchema, type LivingRow, EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { useApiMutation } from '@/api/query'
import { MAX } from '@shared/domain/limits'
import { rangesOf } from '@/lib/form/limits'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { SubmitButton } from '@/components/common/form/submit-button'
import { Input } from '@/components/ui/input'
import { Choice } from '@/components/common/form/choice'
import { defaultDayIn } from '@/lib/format/month'

const AMOUNT_RANGE = rangesOf(expenseInputSchema).amount

/**
 * Quick purchase: amount + category (only the limited ones), the name is optional — the category name by default.
 * Enter saves an ordinary expense in the limit's currency; amount and name clear, the category stays.
 */
export function QuickSpend({
  month,
  rows
}: {
  month: string
  rows: readonly LivingRow[]
}): ReactElement {
  const id = useId()
  // One option per limit: a category limited in UAH and in USD offers both («Продукти · USD»).
  const options = useMemo(() => {
    const twice = new Set(
      rows
        .filter((r, i) => rows.findIndex((x) => x.category === r.category) !== i)
        .map((r) => r.category)
    )
    return rows.map((r) => ({
      value: r.limitId,
      label: twice.has(r.category)
        ? `${EXPENSE_CATEGORY_LABEL[r.category]} · ${r.currency}`
        : EXPENSE_CATEGORY_LABEL[r.category]
    }))
  }, [rows])
  const [picked, setPicked] = useState<string | null>(null)
  const limit = rows.find((r) => r.limitId === picked) ?? rows[0]
  const { category, currency } = limit
  const [amount, setAmount] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  // A remount of the amount field clears it after a save (NumberField keeps its own text while focused).
  const [round, setRound] = useState(0)
  const create = useApiMutation('finance', 'createExpense', { successMessage: 'Витрату записано' })
  const { attach, reason, submit } = useFormGate(true, create.isPending)
  const zero = amount !== null && amount <= 0
  return (
    <form
      ref={attach}
      aria-label="Записати витрату на життя"
      className="flex flex-wrap items-end gap-3 px-3"
      onSubmit={(e) =>
        submit(e, () => {
          if (create.isPending || amount === null || amount <= 0) return
          create.mutate(
            {
              title: title.trim() || EXPENSE_CATEGORY_LABEL[category],
              amount,
              currency,
              category,
              at: defaultDayIn(month)
            },
            {
              onSuccess: () => {
                setAmount(null)
                setTitle('')
                setRound((n) => n + 1)
              }
            }
          )
        })
      }
    >
      <div className="w-36">
        <NumberField
          key={round}
          id={`${id}-amount`}
          label="Сума"
          unit={currency}
          required
          live
          {...AMOUNT_RANGE}
          value={amount}
          onCommit={setAmount}
          error={zero ? 'Більше 0' : undefined}
        />
      </div>
      <Field label="Категорія" htmlFor={`${id}-category`} className="w-44">
        <Choice
          id={`${id}-category`}
          value={limit.limitId}
          onChange={(v) => v && setPicked(v)}
          options={options}
        />
      </Field>
      <Field label="На що (необов’язково)" htmlFor={`${id}-title`} className="min-w-40 flex-1">
        <Input
          id={`${id}-title`}
          value={title}
          maxLength={MAX.title}
          placeholder={EXPENSE_CATEGORY_LABEL[category]}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <SubmitButton
        variant="subtle"
        reason={reason ?? (zero ? 'Сума має бути більше 0' : undefined)}
        disabled={create.isPending || zero}
      >
        <Plus /> Записати
      </SubmitButton>
    </form>
  )
}
