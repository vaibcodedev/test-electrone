import { useId, type ReactElement } from 'react'
import { DEBT_ORDERS, type DebtOrder } from '@shared/domain/plans'
import { useApi } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { Choice } from '@/components/common/form/choice'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ORDER_HINT, ORDER_LABEL, money } from '../../model/labels'
import { type PlanFieldsValue } from '../../model/types'

/** Payoff: every open «Я винен» or the chosen ones, and the order extra money goes in. */
export function DebtPicker({
  value: v,
  onChange
}: {
  value: PlanFieldsValue
  onChange: (patch: Partial<PlanFieldsValue>) => void
}): ReactElement {
  const id = useId()
  const { data: debts } = useApi('debts', 'list', { direction: 'owe' })
  const chosen = v.debtIds
  const toggle = (debtId: string, on: boolean): void => {
    const set = new Set(chosen ?? [])
    if (on) set.add(debtId)
    else set.delete(debtId)
    onChange({ debtIds: [...set] })
  }
  return (
    <>
      <Field
        label="Які борги"
        hint={
          !debts?.length
            ? 'Відкритих боргів «Я винен» поки немає — додайте їх у «Боргах»'
            : undefined
        }
      >
        <Segmented
          className="w-fit"
          size="xs"
          label="Які борги"
          value={chosen === null ? 'all' : 'some'}
          onChange={(m: 'all' | 'some') =>
            onChange({ debtIds: m === 'all' ? null : (debts ?? []).map((d) => d.id) })
          }
          options={[
            { value: 'all', label: 'Усі «Я винен»' },
            { value: 'some', label: 'Вибрані' }
          ]}
        />
      </Field>
      {chosen !== null && !!debts?.length && (
        <div className="flex flex-col gap-2" role="group" aria-label="Борги плану">
          {debts.map((d) => (
            <div key={d.id} className="flex min-h-8 items-center gap-3">
              <Checkbox
                id={`${id}-${d.id}`}
                checked={chosen.includes(d.id)}
                onCheckedChange={(on) => toggle(d.id, on === true)}
              />
              <Label
                htmlFor={`${id}-${d.id}`}
                className="flex min-w-0 flex-1 items-baseline justify-between gap-3 text-body font-normal text-foreground"
              >
                <span className="truncate">{d.title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {money(d.balance, d.currency)}
                </span>
              </Label>
            </div>
          ))}
        </div>
      )}
      <Field
        label="Куди спершу йдуть гроші понад мінімум"
        htmlFor={`${id}-order`}
        hint={ORDER_HINT[v.debtOrder]}
      >
        <Choice
          id={`${id}-order`}
          value={v.debtOrder}
          onChange={(o) => o && onChange({ debtOrder: o })}
          options={DEBT_ORDERS.map((o: DebtOrder) => ({ value: o, label: ORDER_LABEL[o] }))}
        />
      </Field>
    </>
  )
}
