import { useId, type ReactElement } from 'react'
import {
  addMonths,
  DEBT_ORDERS,
  latestDeadline,
  PLAN_KINDS,
  planCurrency,
  planInputSchema,
  type DebtOrder,
  type PlanInput,
  type PlanKind
} from '@shared/domain/plans'
import type { Currency } from '@shared/domain/crm'
import { rangesOf } from '@/lib/limits'
import { useApi } from '@/lib/query'
import { Field, Segmented } from '@/components/common/page'
import { NumberField } from '@/components/common/number-field'
import { CurrencySelect } from '@/components/common/currency-select'
import { Choice } from '@/components/common/choice'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { currentMonth, monthName } from '../month'
import {
  CURRENCY_SIGN,
  KIND_HINT,
  KIND_LABEL,
  ORDER_HINT,
  ORDER_LABEL,
  money,
  monthGen,
  monthText
} from './labels'
import { MonthField } from './month-field'

const R = rangesOf(planInputSchema)

/** What the plan form edits (the dialog's state or a stored plan). */
export type PlanFieldsValue = Required<
  Pick<
    PlanInput,
    | 'kind'
    | 'amount'
    | 'currency'
    | 'deadline'
    | 'startMonth'
    | 'saved'
    | 'savedCurrency'
    | 'cushionMonths'
    | 'debtIds'
    | 'debtOrder'
  >
>

/** What a current, partly spent month means for a plan — said next to the choice. */
export const CURRENT_MONTH_HINT =
  'З поточного місяця рахується лише те, що ще попереду: дохід, що не надійшов, неоплачені платежі, невитрачена частина лімітів. Гроші, що вже є: відкладені на цю ціль — в «Уже відкладено» чи кнопкою «Відкласти», на решту місяця — у «Гроші на витрати до кінця місяця» (у «Як пораховано»).'

/** «Уже відкладено» under each kind: what it is and where it goes. */
const SAVED_HINT: Record<PlanKind, string> = {
  save: 'Скільки є саме на цю ціль зараз, з усіма внесками. Далі — кнопка «Відкласти» в плані. Залишки зі «Скільки є зараз» самі не додаються',
  cushion:
    'Скільки є саме на цю ціль зараз, з усіма внесками. Далі — кнопка «Відкласти» в плані. Залишки зі «Скільки є зараз» самі не додаються',
  payoff:
    'Гроші, які є саме на ці борги зараз: підуть у них у перший місяць плану, за обраним порядком, іншим планам не дістануться. Платежі в ці борги після цього беруться з них'
}

/**
 * The plan's question: the kind, then only that kind's fields. The same fields for «Новий план» (`live`: commits while
 * typing) and for the record in «Редагувати» (each commit is a save).
 */
export function PlanFields({
  value: v,
  onChange,
  live,
  report,
  base = 'UAH',
  savedUnknown
}: {
  value: PlanFieldsValue
  /** Why «Уже відкладено» can't be shown now (a rate is missing): the field is locked with this reason. */
  savedUnknown?: string
  /** The currency plans count in: a cushion of N months is in it. */
  base?: Currency
  onChange: (patch: Partial<PlanFieldsValue>) => void
  live?: boolean
  report?: (key: string) => (invalid: boolean) => void
}): ReactElement {
  const id = useId()
  const now = currentMonth()
  const next = addMonths(now, 1)
  const byMonths = v.kind === 'cushion' && v.cushionMonths !== null
  // «Уже відкладено» keeps its currency; while it is empty it follows the target's (a kind or a currency switch).
  const change = (patch: Partial<PlanFieldsValue>): void => {
    const after = { ...v, ...patch }
    const target = planCurrency(after, base)
    onChange(
      !(after.saved > 0) && patch.savedCurrency === undefined && after.savedCurrency !== target
        ? { ...patch, savedCurrency: target }
        : patch
    )
  }
  const savedCurrency = v.savedCurrency ?? planCurrency(v, base)
  const startOptions = [
    { value: now, label: `Цей місяць (${monthName(now)})` },
    { value: next, label: `З ${monthGen(next)}` }
  ]
  // A start further ahead (set earlier) stays a choice of its own; an older one counts as the current month.
  const start = v.startMonth < now ? now : v.startMonth
  if (start > next) startOptions.push({ value: start, label: `З ${monthText(start)}` })
  return (
    <div className="flex flex-col gap-4">
      <Field label="Що плануєте" hint={KIND_HINT[v.kind]}>
        <Segmented
          className="w-fit data-[variant=segment]:flex-wrap"
          size="xs"
          label="Тип плану"
          value={v.kind}
          onChange={(kind: PlanKind) => change({ kind })}
          options={PLAN_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
        />
      </Field>

      {v.kind === 'cushion' && (
        <Field label="Розмір подушки">
          <Segmented
            className="w-fit"
            size="xs"
            label="Розмір подушки"
            value={byMonths ? 'months' : 'amount'}
            onChange={(m: 'months' | 'amount') =>
              change(
                m === 'months' ? { cushionMonths: v.cushionMonths ?? 3 } : { cushionMonths: null }
              )
            }
            options={[
              { value: 'amount', label: 'Сума' },
              { value: 'months', label: 'Місяці обов’язкових витрат' }
            ]}
          />
        </Field>
      )}

      {(v.kind === 'save' || (v.kind === 'cushion' && !byMonths)) && (
        <div className="grid grid-cols-[minmax(0,1fr)_120px] items-start gap-3">
          <NumberField
            id={`${id}-amount`}
            label="Сума"
            live={live}
            required
            {...R.amount}
            unit={CURRENCY_SIGN[v.currency]}
            value={v.amount}
            onCommit={(amount) => change({ amount })}
            onValidityChange={report?.('amount')}
          />
          <Field label="Валюта" htmlFor={`${id}-currency`}>
            <CurrencySelect
              id={`${id}-currency`}
              value={v.currency}
              onChange={(currency) => change({ currency })}
            />
          </Field>
        </div>
      )}

      {byMonths && (
        <NumberField
          id={`${id}-months`}
          label="Скільки місяців"
          live={live}
          integer
          {...R.cushionMonths}
          unit="міс."
          value={v.cushionMonths}
          hint="Регулярні платежі, ліміти на життя, інші витрати й платежі за боргами за перший місяць плану"
          onCommit={(cushionMonths) => cushionMonths !== null && change({ cushionMonths })}
          onValidityChange={report?.('months')}
        />
      )}

      {v.kind === 'payoff' && <DebtPicker value={v} onChange={onChange} />}

      <Field label="Починаю з" hint={start === now ? CURRENT_MONTH_HINT : undefined}>
        <Segmented
          className="w-fit data-[variant=segment]:flex-wrap"
          size="xs"
          label="Перший місяць"
          value={start}
          onChange={(startMonth: string) =>
            change(
              startMonth > v.deadline ? { startMonth, deadline: startMonth } : { startMonth }
            )
          }
          options={startOptions}
        />
      </Field>

      <Field label="До якого місяця (включно)" htmlFor={`${id}-deadline`}>
        <MonthField
          id={`${id}-deadline`}
          label="Термін"
          value={v.deadline}
          min={start}
          max={latestDeadline(now)}
          onChange={(deadline) => change({ deadline })}
        />
      </Field>

      <div className="grid grid-cols-[minmax(0,1fr)_120px] items-start gap-3">
        <NumberField
          id={`${id}-saved`}
          label="Уже відкладено"
          live={live}
          {...R.saved}
          unit={CURRENCY_SIGN[savedCurrency]}
          value={v.saved}
          disabled={savedUnknown !== undefined}
          hint={
            savedUnknown ??
            (savedCurrency !== planCurrency(v, base)
              ? `${SAVED_HINT[v.kind]}. У ${savedCurrency}: план рахує їх за курсом`
              : SAVED_HINT[v.kind])
          }
          onCommit={(saved) => change({ saved: saved ?? 0 })}
          onValidityChange={report?.('saved')}
        />
        <Field label="Валюта" htmlFor={`${id}-saved-currency`}>
          {savedUnknown !== undefined ? (
            <span className="text-body">{savedCurrency}</span>
          ) : (
            <CurrencySelect
              id={`${id}-saved-currency`}
              value={savedCurrency}
              // The amount shown goes with it: a currency alone would read the stored figure in another currency.
              onChange={(c) => change({ savedCurrency: c, saved: v.saved })}
            />
          )}
        </Field>
      </div>
    </div>
  )
}

/** Payoff: every open «Я винен» or the chosen ones, and the order extra money goes in. */
function DebtPicker({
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
            <div key={d.id} className="flex items-center gap-3">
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
