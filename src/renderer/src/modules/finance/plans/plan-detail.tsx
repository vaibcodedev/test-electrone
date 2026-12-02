import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowDown, ArrowUp, CircleAlert } from 'lucide-react'
import {
  planInputSchema,
  planProblem,
  type Plan,
  type PlanContext,
  type PlanPatch
} from '@shared/domain/plans'
import type { PlanForecast, PlanOptions, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/lib/query'
import { limitsOf } from '@/lib/limits'
import { plural } from '@/lib/format'
import { DetailPane, EntityAside, SectionLabel } from '@/components/common/master-detail'
import { EditableScope, useReadOnly } from '@/components/common/detail-mode-context'
import { ProgressLine } from '@/components/common/progress-line'
import { IconAction } from '@/components/common/icon-action'
import { NumberField } from '@/components/common/number-field'
import { toastTrashed } from '@/components/common/trash-toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AutoMarkdown, AutoTitle, EditorStack } from '../../claude/editor-kit'
import { monthLabel } from '../month'
import { HowCounted, InHandPopover, Rates } from './how-counted'
import { approx, CURRENCY_SIGN, KIND_LABEL, money, monthText, STATUS } from './labels'
import { PlanExplain } from './plan-ai'
import { PlanFact } from './plan-fact'
import { PlanFields, type PlanFieldsValue } from './plan-fields'
import { Schedule } from './schedule'
import { hoursFor } from './use-forecast'

const L = limitsOf(planInputSchema)

const months = (n: number): string => `${n} ${plural(n, ['місяць', 'місяці', 'місяців'])}`

/** A payoff plan's «Уже відкладено» in the verdict: where it goes and what of it the debts don't need. */
function savedText(r: PlanResult): string {
  if (r.kind !== 'payoff' || r.saved <= 0) return ''
  return (
    (r.savedUsed > 0
      ? `Уже відкладені ${money(r.savedUsed, r.currency)} ідуть у борги в перший місяць плану. `
      : '') +
    (r.savedExcess > 0
      ? `${money(r.savedExcess, r.currency)} з відкладеного боргам не потрібні — іншим планам вони не йдуть. `
      : '')
  )
}

/** The answer in one sentence and one number: the first thing the plan shows. */
function verdict(
  p: Plan,
  r: PlanResult,
  f: PlanForecast,
  o: PlanOptions | null
): { title: string; big?: string; caption?: string } {
  const earnMore = o?.earnMore ?? null
  const cur = r.currency
  const until = monthText(r.deadline)
  const available = r.breakdown?.available ?? 0
  const availNative =
    cur === f.base ? available : available / (f.rates.find((x) => x.currency === cur)?.buy ?? 1)
  switch (r.status) {
    case 'needs-rate':
      return {
        title: `Вкажіть курс ${f.missingRates.join(', ')}`,
        caption:
          'Без курсу план не рахується: перерахунок один до одного був би неправдою. Курси — нижче.'
      }
    case 'needs-terms':
      return {
        title: 'Вкажіть платіж розстрочки',
        caption: `${f.missingTerms.map((d) => `«${d.title}»`).join(', ')}: немає ні щомісячного платежу, ні кількості платежів, тож невідомо, скільки віддавати щомісяця. Вгадувати план не буде — вкажіть одне з двох у боргу, і все порахується.`
      }
    case 'invalid':
      return { title: 'План не порахувати', caption: r.problem ?? undefined }
    case 'nothing':
      return {
        title: 'Платити нічого',
        caption:
          'Обрані борги вже закриті або в кошику. Змініть борги плану в «Редагувати».' +
          (r.saved > 0
            ? ` Уже відкладені ${money(r.saved, cur)} план нікуди не спрямовує й іншим планам не віддає.`
            : '')
      }
    case 'done':
      return {
        title: 'Ціль уже досягнута',
        big: money(r.saved, cur),
        caption: `Відкладено ${money(r.saved, cur)} з ${money(r.target, cur)}.`
      }
    case 'fits': {
      if (p.kind === 'payoff') {
        const last = r.debts
          .map((d) => d.closesAt)
          .filter((m): m is string => !!m)
          .sort()
          .at(-1)
        return {
          title: `Закриєте борги до ${until}`,
          big:
            r.monthly > 0
              ? `+${money(r.monthly, cur)} на місяць`
              : r.savedUsed > 0
                ? 'Досить уже відкладеного'
                : 'Мінімальних платежів досить',
          caption:
            (r.monthly > 0 ? 'Понад обов’язкові платежі. ' : '') +
            savedText(r) +
            (last
              ? `Останній борг закриється ${monthText(last) === until ? 'в останній місяць плану' : `не пізніше ${monthText(last)}`}.`
              : '')
        }
      }
      const even = Math.abs(r.firstMonth - r.monthly) < 1
      return {
        title: `Встигаєте до ${until}`,
        big: `${money(r.monthly, cur)} на місяць`,
        caption: even
          ? `Відкладайте стільки щомісяця з ${monthText(r.start)}: ${months(r.months)}.`
          : `Перший місяць — ${money(r.firstMonth, cur)}, далі за графіком нижче.`
      }
    }
    case 'short':
      if (p.kind === 'payoff') {
        const closed = r.debts.filter((d) => d.leftAtDeadline <= 0.005).map((d) => d.title)
        const left = r.debts.filter((d) => d.leftAtDeadline > 0.005)
        return {
          title: `Не встигаєте закрити всі борги до ${until}`,
          big: earnMore ? `бракує ${approx(earnMore, f.base)} на місяць` : undefined,
          caption: [
            savedText(r).trim(),
            closed.length
              ? `Закриються: ${closed.join(', ')}.`
              : 'До терміну жоден борг не закриється повністю.',
            left.length
              ? `Лишиться: ${left.map((d) => `${d.title} ${approx(d.leftAtDeadline, d.currency)}`).join(', ')}.`
              : 'На папері борги закриваються обов’язковими платежами, але доходу не вистачає навіть на них.'
          ]
            .filter(Boolean)
            .join(' ')
        }
      }
      return {
        title: `Не встигаєте до ${until}`,
        big: `бракує ${money(earnMore ?? Math.max(0, r.monthly - availNative), earnMore ? f.base : cur)} на місяць`,
        caption: `Треба ${money(r.monthly, cur)} на місяць, а для плану вільно ${money(availNative, cur)}. До ${until} набереться ${money(r.byDeadline, cur)} з ${money(r.target, cur)}.`
      }
    case 'past':
      return {
        title: `Термін — ${until} — уже минув`,
        big: o?.deadline ? `до ${monthText(o.deadline)}` : undefined,
        caption: o?.deadline
          ? 'Із цими цифрами ціль буде досягнута тоді. Перенесіть термін нижче.'
          : 'Із цими цифрами за 20 років не набирається.'
      }
  }
}

function Verdict({
  p,
  r,
  f,
  ctx,
  o,
  blocker
}: {
  p: Plan
  r: PlanResult
  f: PlanForecast
  ctx: PlanContext
  o: PlanOptions | null
  /** A plan above it that doesn't fit either: after its deadline it takes everything free until it is reached. */
  blocker: string | null
}): ReactElement {
  const navigate = useNavigate()
  const v = verdict(p, r, f, o)
  const showProgress =
    p.kind !== 'payoff' && r.target > 0 && (r.status === 'fits' || r.status === 'short')
  return (
    <div
      className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-ink-foreground"
      data-plan-verdict={r.status}
    >
      <span className="text-lead font-medium text-balance">{v.title}</span>
      {v.big && (
        <span className="font-display text-headline leading-tight tabular-nums wrap-anywhere">
          {v.big}
        </span>
      )}
      {v.caption && (
        <p className="text-body leading-relaxed text-ink-muted wrap-anywhere">{v.caption}</p>
      )}
      {r.status === 'needs-terms' && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {f.missingTerms.map((d) => (
            <Button
              key={d.id}
              variant="link"
              className="text-body whitespace-normal text-ink-foreground"
              onClick={() => navigate(`/finance/debts?open=${d.id}`)}
            >
              {`Відкрити «${d.title}»`}
            </Button>
          ))}
        </div>
      )}
      {showProgress && (
        <ProgressLine
          tone="ink"
          continuous
          value={Math.min(r.byDeadline, r.target)}
          total={r.target}
          label={`До терміну: ${money(Math.min(r.byDeadline, r.target), r.currency)} з ${money(r.target, r.currency)}`}
        />
      )}
      {f.deficit &&
        (f.deficit.month === ctx.month && !f.inHand.length ? (
          // The current month is short of what is still to come in, and money in hand wasn't said: it may well be there.
          <p className="flex items-start gap-2 text-caption text-ink-foreground">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {`${monthLabel(f.deficit.month)}: до кінця місяця треба оплатити й витратити на ${money(f.deficit.amount, f.base)} більше, ніж ще надійде. Якщо ці гроші вже є, вкажіть `}
              <InHandPopover
                f={f}
                ctx={ctx}
                trigger={
                  <Button
                    variant="link"
                    className="text-caption whitespace-normal text-ink-foreground"
                  >
                    гроші на витрати до кінця місяця
                  </Button>
                }
              />
              {' — інакше нестачу покриють наступні місяці, а плани отримають лише решту.'}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2 text-caption text-ink-foreground">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {`${monthLabel(f.deficit.month)}: обов’язкові витрати більші за дохід на ${money(f.deficit.amount, f.base)}. Гроші на неї відкладаються заздалегідь або покриваються наступними місяцями — плани отримують лише решту.`}
          </p>
        ))}
      {blocker && (
        <p className="flex items-start gap-2 text-caption text-ink-foreground wrap-anywhere">
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {`План «${blocker}» вище за пріоритетом теж не встигає: після свого терміну він забирає всі вільні гроші, поки не набере своє. Змініть його або пріоритет.`}
        </p>
      )}
      {f.growing.length > 0 && (
        <p className="flex items-start gap-2 text-caption text-ink-foreground wrap-anywhere">
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {`Борг росте: ${f.growing.map((d) => `«${d.title}»`).join(', ')} — обов’язковий платіж не покриває відсотки.`}
        </p>
      )}
    </div>
  )
}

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
function Options({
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

const FIELDS: (keyof PlanFieldsValue)[] = [
  'kind',
  'amount',
  'currency',
  'deadline',
  'startMonth',
  'saved',
  'savedCurrency',
  'cushionMonths',
  'debtIds',
  'debtOrder'
]

/**
 * In «Редагувати»: the plan's question as a draft — saved whole once it makes sense, so switching «Закрити борги» to
 * «Відкласти суму» waits for the sum instead of being refused. While it doesn't, the reason is shown and marked invalid:
 * «Зберегти» waits too. «Уже відкладено» shows what is there now (contributions added, a payoff plan's payments
 * taken): a changed figure is a new statement as of today.
 */
function Fields({
  p,
  r,
  base
}: {
  p: Plan
  r: PlanResult
  base: PlanFieldsValue['currency']
}): ReactElement | null {
  const readOnly = useReadOnly()
  const update = useApiMutation('plans', 'update')
  // Unknown without a rate: the stored figure is not what is left (payments may come off it), so it isn't offered.
  const record = {
    ...Object.fromEntries(FIELDS.map((k) => [k, p[k]])),
    saved: r.savedField ?? p.saved,
    savedCurrency: r.savedCurrency
  } as PlanFieldsValue
  const key = JSON.stringify(record)
  // The draft starts from the record and starts again whenever the record changes (an applied option, «Скасувати»,
  // a save) or editing starts: a stale draft would send old values back with the next change.
  const [s, setS] = useState({ key, editing: !readOnly, start: record, draft: record })
  if (s.key !== key || s.editing !== !readOnly)
    setS({ key, editing: !readOnly, start: record, draft: record })
  if (readOnly) return null
  const problem = planProblem(s.draft)
  return (
    <section className="flex flex-col gap-3">
      <SectionLabel>План</SectionLabel>
      <PlanFields
        value={s.draft}
        base={base}
        savedUnknown={
          r.savedField === null
            ? 'Скільки лишилось, видно, коли є курси (вище): без них поле не змінюється'
            : undefined
        }
        onChange={(patch) => {
          const next = { ...s.draft, ...patch }
          setS({ ...s, draft: next })
          if (planProblem(next)) return
          // Only what changed from where this draft started.
          const changed = Object.fromEntries(
            FIELDS.filter((k) => JSON.stringify(next[k]) !== JSON.stringify(s.start[k])).map(
              (k) => [k, next[k]]
            )
          ) as PlanPatch
          // The currency of «Уже відкладено» goes with the amount shown, never alone.
          if (changed.savedCurrency !== undefined) changed.saved = next.saved ?? 0
          if (Object.keys(changed).length) update.mutate({ id: p.id, patch: changed })
        }}
      />
      {problem && (
        <p role="alert" data-invalid="true" className="text-caption text-destructive">
          {problem}
        </p>
      )}
    </section>
  )
}
export function PlanDetail({
  plan: p,
  result: r,
  forecast: f,
  ctx,
  options,
  optionsPending,
  onClose,
  onUp,
  onDown
}: {
  plan: Plan
  result: PlanResult
  forecast: PlanForecast
  ctx: PlanContext
  /** What would make it fit, verified (only for a plan that doesn't). */
  options: PlanOptions | null
  /** The options are still being counted (in a worker). */
  optionsPending: boolean
  onClose: () => void
  onUp?: () => void
  onDown?: () => void
}): ReactElement {
  const entity = { type: 'finplan' as const, id: p.id }
  const update = useApiMutation('plans', 'update')
  const remove = useApiMutation('plans', 'remove', {
    onSuccess: () => toastTrashed('План переміщено в кошик', entity)
  })
  const save = (patch: PlanPatch): void => update.mutate({ id: p.id, patch })
  const status = STATUS[r.status]
  const late = (s: string): boolean => s === 'short' || s === 'past'
  const above = ctx.plans.slice(
    0,
    Math.max(
      0,
      ctx.plans.findIndex((x) => x.id === p.id)
    )
  )
  const blocker = late(r.status)
    ? (above.find((x) => late(f.plans.find((y) => y.id === x.id)?.status ?? ''))?.title ?? null)
    : null
  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(p.id)}
      emptyHint={false}
      headerExtra={
        <>
          <Badge variant="outline">{KIND_LABEL[p.kind]}</Badge>
          <Badge variant={status.variant}>{status.label}</Badge>
          <IconAction size="icon-sm" label="Підняти пріоритет" disabled={!onUp} onClick={onUp}>
            <ArrowUp />
          </IconAction>
          <IconAction size="icon-sm" label="Опустити пріоритет" disabled={!onDown} onClick={onDown}>
            <ArrowDown />
          </IconAction>
        </>
      }
      aside={<EntityAside entity={entity} createdAt={p.createdAt} updatedAt={p.updatedAt} />}
    >
      <EditorStack className="@container">
        <AutoTitle
          value={p.title}
          onSave={(title) => save({ title })}
          maxLength={L.title}
          placeholder="Назва плану"
        />
        <Verdict p={p} r={r} f={f} ctx={ctx} o={options} blocker={blocker} />
        <PlanFact p={p} r={r} f={f} ctx={ctx} />
        <Fields p={p} r={r} base={ctx.settings.baseCurrency} />
        <Options p={p} r={r} f={f} ctx={ctx} o={options} pending={optionsPending} />
        <PlanExplain r={r} />
        {r.status === 'needs-rate' && <Rates f={f} settings={ctx.settings} />}
        {r.status !== 'needs-rate' && r.status !== 'needs-terms' && r.status !== 'invalid' && (
          <>
            <HowCounted f={f} r={r} ctx={ctx} />
            <Schedule f={f} r={r} ctx={ctx} />
          </>
        )}
        <AutoMarkdown
          label="Нотатка"
          value={p.note}
          onSave={(note) => save({ note })}
          placeholder="Навіщо ця ціль, домовленості"
          maxLength={L.note}
          minHeight="80px"
        />
      </EditorStack>
    </DetailPane>
  )
}
