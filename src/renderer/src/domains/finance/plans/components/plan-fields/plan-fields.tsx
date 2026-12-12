import { useId, type ReactElement } from 'react'
import {
  addMonths,
  latestDeadline,
  PLAN_KINDS,
  planCurrency,
  planInputSchema,
  type PlanKind
} from '@shared/domain/plans'
import type { Currency } from '@shared/domain/crm'
import { rangesOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { NumberField } from '@/components/common/form/number-field'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { currentMonth, monthName } from '@/lib/format/month'
import { KIND_HINT, KIND_LABEL, monthGen, monthText } from '../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { MonthField } from '../month-field'
import { type PlanFieldsValue } from '../../model/types'
import { DebtPicker } from '../debt-picker'

const R = rangesOf(planInputSchema)

/** What a current, partly spent month means for a plan — said next to the choice. */
export const CURRENT_MONTH_HINT =
  'З поточного місяця рахується лише те, що ще попереду: дохід, що не надійшов, неоплачені платежі, невитрачена частина лімітів. Гроші, що вже є: відкладені на цю ціль — в «Уже відкладено» чи кнопкою «Відкласти», на решту місяця — у «Гроші на витрати до кінця місяця» (у «Як пораховано»).'

/** The same field for a payoff plan is money already there for the debts, not something «відкладено». */
export const SAVED_LABEL_PAYOFF = 'Уже є на ці борги'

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

      <Field label="Починаючи з" hint={start === now ? CURRENT_MONTH_HINT : undefined}>
        <Segmented
          className="w-fit data-[variant=segment]:flex-wrap"
          size="xs"
          label="Перший місяць"
          value={start}
          onChange={(startMonth: string) =>
            change(startMonth > v.deadline ? { startMonth, deadline: startMonth } : { startMonth })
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
          label={v.kind === 'payoff' ? SAVED_LABEL_PAYOFF : 'Уже відкладено'}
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
