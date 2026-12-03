import { useId, type ReactElement, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { type Plan, type PlanContext } from '@shared/domain/plans'
import type { PlanForecast, PlanOptions, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/api/query'
import { plural } from '@/lib/format/format'
import { SectionLabel } from '@/components/common/data/section-label'
import { EditableScope } from '@/components/common/record/editable-scope'
import { NumberField } from '@/components/common/form/number-field'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { approx, money, monthText } from '../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { hoursFor } from '../../hooks/use-forecast'

function Option({ children, action }: { children: ReactNode; action?: ReactNode }): ReactElement {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-surface px-4 py-3">
      <div className="min-w-0 flex-1 text-body leading-relaxed wrap-anywhere">{children}</div>
      {action}
    </li>
  )
}

/**
 * The dollar's selling rate for «≈ N годин» when no plan uses dollars (so «Курси валют» doesn't list it): kept with the
 * plans' rates, editable in view mode too (an assumption, not a field of the plan).
 */
function UsdRate({ settings }: { settings: PlanContext['settings'] }): ReactElement {
  const id = useId()
  const save = useApiMutation('plans', 'setAssumptions', { successMessage: 'Курс збережено' })
  const cur = settings.rates.find((x) => x.currency === 'USD')
  return (
    <EditableScope>
      <div className="mt-2 max-w-60">
        <NumberField
          id={`${id}-usd`}
          label="Продаж USD"
          step={0.0001}
          precision={4}
          min={0.0001}
          max={1000}
          unit={CURRENCY_SIGN[settings.baseCurrency]}
          value={cur?.sell ?? null}
          placeholder="Вкажіть курс"
          onCommit={(sell) =>
            save.mutate({
              rates: [
                ...settings.rates.filter((x) => x.currency !== 'USD'),
                { currency: 'USD', sell, buy: cur?.buy ?? null }
              ]
            })
          }
        />
      </div>
    </EditableScope>
  )
}

/** What would make it fit, computed: each applies to the plan only on its button. */
export function Options({
  p,
  r,
  f,
  ctx,
  o,
  pending
}: {
  p: Plan
  r: PlanResult
  f: PlanForecast
  ctx: PlanContext
  o: PlanOptions | null
  pending: boolean
}): ReactElement | null {
  const navigate = useNavigate()
  const update = useApiMutation('plans', 'update', { successMessage: 'План змінено' })
  if (r.status !== 'short' && r.status !== 'past') return null
  if (pending)
    return (
      <section className="flex flex-col gap-2" aria-busy="true">
        <SectionLabel>Що можна зробити</SectionLabel>
        <p className="text-body text-muted-foreground" role="status">
          Рахую варіанти: кожен перевіряється повним перерахунком…
        </p>
        <Skeleton className="h-14 rounded-2xl" />
      </section>
    )
  const cur = r.currency
  const earnMore = o?.earnMore ?? null
  const hours = earnMore ? hoursFor(earnMore, f, ctx) : null
  // Every offered change was re-counted with the plan: applying it gives «Встигаєте».
  const deadline = o?.deadline ?? null
  const amount = o?.amount ?? null
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Що можна зробити</SectionLabel>
      <ul className="flex flex-col gap-1.5">
        <Option
          action={
            deadline && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => update.mutate({ id: p.id, patch: { deadline } })}
              >
                Перенести термін
              </Button>
            )
          }
        >
          {deadline
            ? `Та сама ${p.kind === 'payoff' ? 'мета' : 'сума'} — до ${monthText(deadline)}.`
            : 'Із цими цифрами ціль не досягається навіть за 20 років — потрібні інші доходи чи витрати.'}
        </Option>
        {amount !== null && (
          <Option
            action={
              <Button
                variant="subtle"
                size="sm"
                onClick={() => update.mutate({ id: p.id, patch: { amount } })}
              >
                Зменшити суму
              </Button>
            }
          >
            {`До ${monthText(r.deadline)} реально зібрати ${money(amount, cur)}.`}
          </Option>
        )}
        {p.kind === 'payoff' &&
          r.debts.map((d) => (
            <Option key={d.id}>
              {d.leftAtDeadline <= 0.005
                ? `«${d.title}» закриється${d.closesAt ? ` не пізніше ${monthText(d.closesAt)}` : ''}.`
                : `«${d.title}»: до терміну лишиться ${approx(d.leftAtDeadline, d.currency)}${d.closesAt ? `, закриється не пізніше ${monthText(d.closesAt)}` : ''}.`}
            </Option>
          ))}
        {!!r.cuts.length && (
          <Option
            action={
              <Button variant="subtle" size="sm" onClick={() => navigate('/finance/expenses')}>
                До витрат
              </Button>
            }
          >
            {`Необов’язкові платежі: ${r.cuts.map((c) => `${c.title} ${money(c.monthly, f.base)}`).join(', ')} — разом ${money(r.cutsTotal, f.base)} на місяць.`}
            {o?.cutsEnough === true && ' Якщо скасувати їх усі, план встигає — перераховано.'}
            {o?.cutsEnough === false && ' Самих лише скорочень не вистачить.'}
          </Option>
        )}
        {earnMore !== null && hours && (
          <Option
            action={
              hours.kind === 'calc' && (
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => navigate('/freelance/calculator')}
                >
                  Калькулятор ставки
                </Button>
              )
            }
          >
            {`Заробляти більше на ${approx(earnMore, f.base)} на місяць.`}
            {hours.kind === 'hours'
              ? ` Це ≈ ${hours.hours} ${plural(hours.hours, ['година', 'години', 'годин'])} на місяць за ставкою з калькулятора (${money(hours.hourly, 'USD')}/год, після комісій і податків).`
              : hours.kind === 'calc'
                ? ' Скільки це годин — порахує «Калькулятор ставки», якщо його заповнити.'
                : ` Ставка з калькулятора — ${money(hours.hourly, 'USD')}/год; щоб перевести її в години, потрібен курс продажу долара:`}
            {hours.kind === 'rate' && <UsdRate settings={ctx.settings} />}
          </Option>
        )}
      </ul>
    </section>
  )
}
