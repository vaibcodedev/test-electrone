import { useId, type ReactElement, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Pencil } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import {
  addMonths,
  INCOME_MODES,
  planSettingsSchema,
  type IncomeMode,
  type PlanContext,
  type PlanSettings
} from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/lib/query'
import { rangesOf } from '@/lib/limits'
import { fmtDay, fmtPercent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Segmented } from '@/components/common/page'
import { NumberField } from '@/components/common/number-field'
import { IconAction } from '@/components/common/icon-action'
import { EditableScope } from '@/components/common/detail-mode-context'
import { SectionLabel } from '@/components/common/section-label'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CATEGORY_LABEL, fmtRate } from '../money'
import { monthLabel } from '../month'
import { approx, CURRENCY_SIGN, INCOME_MODE_LABEL, money, monthGen } from './labels'

const R = rangesOf(planSettingsSchema)

/** Settings are shared by every plan: changing one changes every answer, so it says so. */
function useSetAssumptions(): ReturnType<typeof useApiMutation<'plans', 'setAssumptions'>> {
  return useApiMutation('plans', 'setAssumptions', { successMessage: 'Збережено для всіх планів' })
}

/**
 * «Змінити» next to a line: the assumption edited in place, in a popover (forms there are always editable). `trigger` —
 * another button than the pencil (a link in a sentence).
 */
function Edit({
  label,
  children,
  trigger
}: {
  label: string
  children: ReactNode
  trigger?: ReactElement
}): ReactElement {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {trigger ?? (
          <IconAction label={label}>
            <Pencil />
          </IconAction>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-3 p-4">
        {children}
        <p className="text-caption text-muted-foreground">Діє для всіх планів.</p>
      </PopoverContent>
    </Popover>
  )
}

/** One line of the sum: sign, what it is, the amount and how it was made up under it. */
function Line({
  sign,
  label,
  value,
  base,
  detail,
  edit,
  total
}: {
  sign: '+' | '−' | '='
  label: string
  value: number
  base: Currency
  detail?: ReactNode
  edit?: ReactNode
  total?: boolean
}): ReactElement {
  return (
    <li
      className={cn(
        'grid grid-cols-[1.25rem_minmax(0,1fr)_auto_1.75rem] items-baseline gap-x-2 py-2',
        total && 'border-t border-foreground/12'
      )}
    >
      <span aria-hidden className="text-body text-muted-foreground tabular-nums">
        {sign}
      </span>
      <span className={cn('text-body', total ? 'font-semibold' : 'font-medium')}>{label}</span>
      <span className={cn('text-right text-body tabular-nums', total && 'font-semibold')}>
        {money(sign === '=' ? value : Math.abs(value), base)}
      </span>
      <span className="self-center">{edit}</span>
      {detail && (
        <div className="col-start-2 col-end-4 mt-0.5 text-caption leading-relaxed text-muted-foreground wrap-anywhere">
          {detail}
        </div>
      )}
    </li>
  )
}

const joinMoney = (rows: { title: string; amount: number; currency: Currency }[]): string =>
  rows.map((r) => `${r.title} ${money(r.amount, r.currency)}`).join(', ')

/** The non-regular income: how it is forecast, from what. */
function IncomeDetail({ f, current }: { f: PlanForecast; current: boolean }): ReactElement {
  const i = f.income
  const other = Object.entries(i.other) as [Currency, number][]
  const otherText = other
    .map(([c, v]) =>
      c === f.base
        ? money(v, c)
        : `${money(v, c)} (${approx(v * (f.rates.find((r) => r.currency === c)?.sell ?? 0), f.base)})`
    )
    .join(' + ')
  return (
    <>
      {!!i.regular.length && <span className="block">Регулярний: {joinMoney(i.regular)}.</span>}
      {current && f.missedIncome.length > 0 && (
        <span className="block">
          Не враховано: {joinMoney(f.missedIncome)} — день уже минув, а «Отримано» не позначено.
          Якщо гроші прийшли, позначте їх у «Доходах»: що з них піде на решту місяця — у «Гроші на
          витрати до кінця місяця», а що відклали на ціль — кнопкою «Відкласти» в плані.
        </span>
      )}
      <span className="block">
        {i.used === 'own'
          ? i.ownMissing
            ? 'Свою суму не вказано: рахується лише регулярний дохід.'
            : `Інший дохід — своя сума: ${otherText}.`
          : `Інший дохід — ${INCOME_MODE_LABEL[i.used].toLowerCase()}: ${otherText || 'нуль'} (оплати за контрактами й разові доходи, без регулярних).`}
        {i.mode !== 'own' &&
          i.used === 'own' &&
          ` Повних місяців історії ${i.historyMonths} з 3 потрібних — тому своя сума.`}
      </span>
      {!!i.fees.length && i.used !== 'own' && (
        <span className="block">
          Оплати за контрактами — мінус середня комісія виведення за рік:{' '}
          {i.fees.map((x) => `${x.currency} ${fmtPercent(x.share * 100)}`).join(', ')}.
        </span>
      )}
    </>
  )
}

function IncomeEdit({ f, settings }: { f: PlanForecast; settings: PlanSettings }): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const short = f.income.historyMonths < 3
  return (
    <>
      <span className="text-body font-medium">Прогноз доходу</span>
      <Segmented
        className="w-fit data-[variant=segment]:flex-wrap"
        size="xs"
        label="Як рахувати дохід"
        value={settings.incomeMode}
        onChange={(incomeMode: IncomeMode) => save.mutate({ incomeMode })}
        options={INCOME_MODES.map((m) => ({ value: m, label: INCOME_MODE_LABEL[m] }))}
      />
      {short && settings.incomeMode !== 'own' && (
        <p className="text-caption text-muted-foreground">
          Повних місяців історії менше трьох — поки рахується своя сума.
        </p>
      )}
      <NumberField
        id={`${id}-own`}
        label="Своя сума на місяць, крім регулярного доходу"
        {...R.incomeOwn}
        unit={CURRENCY_SIGN[f.base]}
        value={settings.incomeOwn}
        onCommit={(incomeOwn) => save.mutate({ incomeOwn })}
      />
    </>
  )
}

function OtherEdit({ f, settings }: { f: PlanForecast; settings: PlanSettings }): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const currencies = [
    ...new Set<Currency>([
      f.base,
      ...settings.otherSpending.map((o) => o.currency),
      ...f.other.suggestions.map((s) => s.currency)
    ])
  ]
  const set = (currency: Currency, amount: number | null): void =>
    save.mutate({
      otherSpending: [
        ...settings.otherSpending.filter((o) => o.currency !== currency),
        ...(amount ? [{ currency, amount }] : [])
      ]
    })
  return (
    <>
      <span className="text-body font-medium">Інші витрати на місяць</span>
      <p className="text-caption text-muted-foreground">
        Те, чого не покривають регулярні платежі, ліміти на життя й борги: конекти, техніка,
        подарунки.
      </p>
      {currencies.map((c) => (
        <NumberField
          key={c}
          id={`${id}-${c}`}
          label={c}
          {...R.margin}
          unit={CURRENCY_SIGN[c]}
          value={settings.otherSpending.find((o) => o.currency === c)?.amount ?? null}
          onCommit={(n) => set(c, n)}
        />
      ))}
    </>
  )
}

function MarginEdit({ f, settings }: { f: PlanForecast; settings: PlanSettings }): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  return (
    <NumberField
      id={`${id}-margin`}
      label="Запас на місяць"
      hint="На дрібні непередбачені витрати: береться лише з грошей, що пішли б планам, тож нестачі не створює. У поточному місяці — частка за дні, що лишились"
      {...R.margin}
      unit={CURRENCY_SIGN[f.base]}
      value={settings.margin}
      onCommit={(margin) => save.mutate({ margin: margin ?? 0 })}
    />
  )
}

/**
 * «Скільки є зараз» less every plan's «Уже відкладено», per currency: what may be left for the rest of the month. Offered
 * on a click only — the person knows what of it is really for this month.
 */
function fromBalances(ctx: PlanContext, f: PlanForecast): { currency: Currency; amount: number }[] {
  const by = new Map<Currency, number>()
  for (const b of ctx.balances) by.set(b.currency, (by.get(b.currency) ?? 0) + b.amount)
  // What each plan has put aside now (its «Уже відкладено» with the contributions), in its own currency.
  // Unknown without a rate: the stored figure then (more is left out, never less).
  for (const r of f.plans) {
    const put = r.savedField ?? ctx.plans.find((p) => p.id === r.id)?.saved ?? 0
    if (put > 0 && by.has(r.savedCurrency))
      by.set(r.savedCurrency, (by.get(r.savedCurrency) ?? 0) - put)
  }
  return [...by]
    .map(([currency, v]) => ({ currency, amount: Math.max(0, Math.floor(v)) }))
    .filter((x) => x.amount > 0)
}

const joinAmounts = (rows: { currency: Currency; amount: number }[]): string =>
  rows.map((h) => money(h.amount, h.currency)).join(' + ')

function InHandEdit({ f, ctx }: { f: PlanForecast; ctx: PlanContext }): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  // What is left of them: what was put aside or paid beyond the required since is gone — editing one currency must
  // not bring it back in another.
  const set = f.inHandLeft
  const fill = fromBalances(ctx, f)
  const currencies = [
    ...new Set<Currency>([f.base, ...set.map((h) => h.currency), ...fill.map((h) => h.currency)])
  ]
  const change = (currency: Currency, amount: number | null): void =>
    save.mutate({
      inHand: [
        ...set.filter((h) => h.currency !== currency),
        ...(amount ? [{ currency, amount }] : [])
      ]
    })
  return (
    <>
      <span className="text-body font-medium">Гроші на витрати до кінця місяця</span>
      <p className="text-caption leading-relaxed text-muted-foreground">
        {`Скільки з уже отриманого піде на решту ${monthGen(ctx.month)}: неоплачені платежі, ліміти, платежі за боргами. Ці гроші покривають лише нестачу цього місяця й планам не дістаються. Відкладене на ціль сюди не вписуйте — двічі ті самі гроші не рахуються. Внески в плани й платежі в борги понад обов’язкові, записані після цього, віднімаються самі (з якої б кишені не були): тут — скільки лишилось. З ${monthGen(addMonths(ctx.month, 1))} поле очиститься.`}
      </p>
      {currencies.map((c) => (
        <NumberField
          key={c}
          id={`${id}-${c}`}
          label={c}
          {...R.margin}
          unit={CURRENCY_SIGN[c]}
          value={set.find((h) => h.currency === c)?.amount ?? null}
          onCommit={(n) => change(c, n)}
        />
      ))}
      {!!fill.length && (
        <div className="flex flex-col items-start gap-1">
          <Button variant="outline" size="xs" onClick={() => save.mutate({ inHand: fill })}>
            {`Узяти зі «Скільки є зараз»: ${joinAmounts(fill)}`}
          </Button>
          <span className="text-caption text-muted-foreground">
            Залишки мінус «Уже відкладено» всіх планів. Лишіть тільки те, що справді піде на цей
            місяць.
          </span>
        </div>
      )}
      {!fill.length && !!ctx.balances.length && (
        <p className="text-caption text-muted-foreground">
          Усе зі «Скільки є зараз» уже вписано в «Уже відкладено» планів.
        </p>
      )}
    </>
  )
}

/** «Гроші на витрати до кінця місяця» edited in place: the pencil of its line, or `trigger` (a link in a sentence). */
export function InHandPopover({
  f,
  ctx,
  trigger
}: {
  f: PlanForecast
  ctx: PlanContext
  trigger?: ReactElement
}): ReactElement {
  return (
    <Edit label="Змінити гроші на витрати до кінця місяця" trigger={trigger}>
      <InHandEdit f={f} ctx={ctx} />
    </Edit>
  )
}

/** Suggestions from history: offered, applied only by the click. */
function Suggest({
  text,
  action,
  onClick
}: {
  text: string
  action: string
  onClick: () => void
}): ReactElement {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>{text}</span>
      <Button variant="outline" size="xs" onClick={onClick}>
        {action}
      </Button>
    </span>
  )
}

/**
 * «Як пораховано»: the plan's first month line by line — every number traceable to where it comes from, the
 * assumptions editable right next to it.
 */
export function HowCounted({
  f,
  r,
  ctx
}: {
  f: PlanForecast
  r: PlanResult
  ctx: PlanContext
}): ReactElement | null {
  const navigate = useNavigate()
  const save = useSetAssumptions()
  const updateLimit = useApiMutation('finance', 'updateLivingLimit', {
    successMessage: 'Ліміт оновлено'
  })
  const b = r.breakdown
  if (!b) return null
  const base = f.base
  const row = f.months.find((m) => m.month === b.month)
  const settings = ctx.settings
  const yearly = f.regular.filter((s) => s.period === 'yearly')
  const debtRows = (row?.debtPayments ?? [])
    .filter((p) => p.required > 0)
    .map((p) => {
      const d = ctx.debts.find((x) => x.id === p.id)!
      return { title: d.title, amount: p.required, currency: d.currency }
    })
  const living = ctx.livingLimits.map((l) => ({
    title: CATEGORY_LABEL[l.category],
    amount: l.amount,
    currency: l.currency
  }))
  const otherSet = f.other.set
  const otherSuggest = f.other.suggestions.filter(
    (s) => !otherSet.some((o) => o.currency === s.currency && Math.abs(o.amount - s.suggested) < 1)
  )
  const balances = ctx.balances
  const current = b.month === ctx.month
  // The current month is short and nothing in hand was said: the plan's first month pays for it.
  const thisMonth = f.months[0]
  const handMissing =
    !f.inHand.length && !!thisMonth && thisMonth.month === ctx.month && thisMonth.free < -0.5
  const inHandEdit = <InHandPopover f={f} ctx={ctx} />
  const payoffSaved = r.kind === 'payoff' && r.saved > 0
  const anyForeign = r.debts.some((d) => d.currency !== base)
  const marginAll =
    b.margin > 0 &&
    b.margin < settings.margin - 0.5 &&
    b.free - b.covered - b.reserve <= b.margin + 0.5
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>Як пораховано: {monthLabel(b.month)}</SectionLabel>
      {current && (
        <p className="text-caption leading-relaxed text-muted-foreground">
          Поточний місяць: враховано лише те, що ще попереду — дохід, що не надійшов (решта прогнозу
          — за днями, що лишились), неоплачені регулярні платежі, невитрачена частина лімітів,
          несплачені обов’язкові платежі. Гроші, що вже надійшли й лишились: на решту місяця —
          «Гроші на витрати до кінця місяця» нижче, відкладені на ціль — «Відкласти» в плані (уже
          відкладене цього місяця план не просить удруге).
        </p>
      )}
      <ul className="flex flex-col">
        <Line
          sign="+"
          label="Дохід, прогноз"
          value={b.income}
          base={base}
          detail={<IncomeDetail f={f} current={b.month === ctx.month} />}
          edit={
            <Edit label="Змінити прогноз доходу">
              <IncomeEdit f={f} settings={settings} />
            </Edit>
          }
        />
        <Line
          sign="−"
          label="Регулярні платежі"
          value={b.regular}
          base={base}
          detail={
            f.regular.length ? (
              <>
                {joinMoney(
                  f.regular.map((s) => ({
                    title: s.title,
                    amount: s.monthly,
                    currency: s.currency
                  }))
                )}
                .
                {!!yearly.length &&
                  ' Річні — по 1/12 щомісяця: гроші відкладаються, і в місяць оплати їх не бракує.'}
              </>
            ) : (
              'Регулярних платежів немає.'
            )
          }
        />
        <Line
          sign="−"
          label="На життя"
          value={b.living}
          base={base}
          detail={
            <>
              {living.length
                ? `Ліміти: ${joinMoney(living)}. Покупки в цих категоріях уже всередині ліміту — вдруге не віднімаються.`
                : 'Лімітів на життя немає — без них план думає, що на їжу й транспорт нічого не йде.'}
              {f.living.suggestions.map((s) => (
                <Suggest
                  key={s.limitId}
                  text={`${CATEGORY_LABEL[s.category]}: останні 3 місяці ${s.months.map((m) => money(m.amount, s.currency)).join(', ')} при ліміті ${money(s.limit, s.currency)}.`}
                  action={`Оновити ліміт до ${money(s.suggested, s.currency)}`}
                  onClick={() =>
                    updateLimit.mutate({ id: s.limitId, patch: { amount: s.suggested } })
                  }
                />
              ))}
            </>
          }
        />
        <Line
          sign="−"
          label="Інші витрати"
          value={b.other}
          base={base}
          detail={
            <>
              {otherSet.length
                ? `Ви вказали: ${otherSet.map((o) => money(o.amount, o.currency)).join(' + ')} на місяць.`
                : 'Не враховано.'}
              {otherSuggest.map((s) => (
                <Suggest
                  key={s.currency}
                  text={`За історією зазвичай ${money(s.typical, s.currency)} на місяць (${s.categories.map((c) => CATEGORY_LABEL[c.category].toLowerCase()).join(', ')}).`}
                  action={`Врахувати ${money(s.suggested, s.currency)}`}
                  onClick={() =>
                    save.mutate({
                      otherSpending: [
                        ...settings.otherSpending.filter((o) => o.currency !== s.currency),
                        { currency: s.currency, amount: s.suggested }
                      ]
                    })
                  }
                />
              ))}
            </>
          }
          edit={
            <Edit label="Змінити інші витрати">
              <OtherEdit f={f} settings={settings} />
            </Edit>
          }
        />
        <Line
          sign="−"
          label="Обов’язкові платежі за боргами"
          value={b.debts}
          base={base}
          detail={
            <>
              {debtRows.length
                ? `${joinMoney(debtRows)}. Відсотки вже всередині платежів — окремо не віднімаються. Коли борг закривається, платіж звільняється — див. графік.`
                : 'Цього місяця обов’язкових платежів немає.'}
              {!!ctx.owed.length && (
                <span className="block">
                  Вам винні{' '}
                  {joinMoney(
                    ctx.owed.map((o) => ({
                      title: o.title,
                      amount: o.balance,
                      currency: o.currency
                    }))
                  )}{' '}
                  — доходом не рахується, поки не повернуть.
                </span>
              )}
            </>
          }
          edit={
            <IconAction label="Відкрити борги" onClick={() => navigate('/finance/debts')}>
              <Pencil />
            </IconAction>
          }
        />
        {current && (
          <Line
            sign="+"
            label="Гроші на витрати до кінця місяця"
            value={b.inHand}
            base={base}
            detail={
              f.inHand.length
                ? `Ви вказали ${joinAmounts(f.inHand)}.${joinAmounts(f.inHandLeft) !== joinAmounts(f.inHand) ? ` Після цього відкладено на плани чи внесено в борги понад обов’язкове — лишилось ${joinAmounts(f.inHandLeft) || 'нічого'}.` : ''} ${b.inHand > 0 ? `Враховано ${money(b.inHand, base)} — стільки бракувало цьому місяцю; решта планам не дістається.` : 'Цьому місяцю вистачає й без них — планам вони не дістаються.'}`
                : handMissing
                  ? 'Не вказано — тому місяць у мінусі, і нестачу покривають наступні місяці. Якщо гроші на решту місяця вже є, вкажіть їх.'
                  : 'Не вказано. Знадобиться, якщо витрати до кінця місяця більші за те, що ще надійде, а гроші на них уже є.'
            }
            edit={inHandEdit}
          />
        )}
        {b.exchange < 0 && (
          <Line
            sign="−"
            label="Обмін валют"
            value={-b.exchange}
            base={base}
            detail="Валюту купуєте за курсом купівлі, а продаєте за курсом продажу: різниця — втрата на обміні."
          />
        )}
        <Line
          sign="="
          label="Вільно"
          value={b.free}
          base={base}
          total
          detail={
            b.free < 0
              ? current && handMissing
                ? 'Те, що ще треба оплатити й витратити цього місяця, більше за те, що ще надійде. Якщо гроші на це вже є, вкажіть «Гроші на витрати до кінця місяця» вище; інакше нестачу покриють наступні місяці раніше за будь-який план.'
                : 'Обов’язкові витрати більші за дохід: нестача переходить на наступні місяці й покривається раніше за будь-який план.'
              : undefined
          }
        />
        {b.covered > 0 && (
          <Line
            sign="−"
            label="Нестача попередніх місяців"
            value={b.covered}
            base={base}
            detail={
              handMissing
                ? `Те, чого бракувало раніше, покривається першим — план отримує лише решту. Серед цього — нестача ${monthGen(ctx.month)}: витрати до кінця місяця більші за те, що ще надійде. Якщо гроші на них уже є, вкажіть «Гроші на витрати до кінця місяця».`
                : 'Те, чого бракувало раніше, покривається першим — план отримує лише решту.'
            }
            edit={handMissing ? inHandEdit : undefined}
          />
        )}
        {b.reserve > 0 && (
          <Line
            sign="−"
            label="На нестачу наступних місяців"
            value={b.reserve}
            base={base}
            detail="Попереду місяць, коли обов’язкових витрат більше за дохід: гроші на нього відкладаються заздалегідь."
          />
        )}
        <Line
          sign="−"
          label="Запас"
          value={b.margin}
          base={base}
          detail={
            settings.margin
              ? `Резерв на непередбачене: береться лише з того, що пішло б планам, тож нестачі не створює.${current ? ' У поточному місяці — частка за дні, що лишились.' : ''}${marginAll ? ' Узято все, що лишилось.' : ''}`
              : 'Без запасу будь-яка непередбачена витрата зсуне план.'
          }
          edit={
            <Edit label="Змінити запас">
              <MarginEdit f={f} settings={settings} />
            </Edit>
          }
        />
        {b.higher > 0 && (
          <Line sign="−" label="Планам вище за пріоритетом" value={b.higher} base={base} />
        )}
        <Line sign="=" label="Доступно цьому плану" value={b.available} base={base} total />
        {payoffSaved && (
          <Line
            sign="+"
            label="Уже відкладено на ці борги"
            value={r.savedUsed}
            base={base}
            detail={
              <>
                {r.savedUsed > 0 &&
                  `Іде в борги одразу, у перший місяць плану, за обраним порядком${anyForeign ? ' (борги у валюті — за курсом купівлі)' : ''}. Це не гроші місяця: іншим планам не дістаються.`}
                {r.savedExcess > 0 && (
                  <span className="block">
                    {`Боргам плану не потрібні ${money(r.savedExcess, base)} з відкладеного ${money(r.saved, base)}: вони нікуди не йдуть. Зменште «Уже відкладено» або впишіть їх в інший план.`}
                  </span>
                )}
              </>
            }
          />
        )}
      </ul>
      {!!balances.length && (
        <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
          Скільки є зараз:{' '}
          {joinMoney(
            balances.map((x) => ({ title: x.name, amount: x.amount, currency: x.currency }))
          )}
          . Залишки до плану самі не додаються: скільки з них на цю ціль — вкажіть в «Уже
          відкладено», на решту цього місяця — у «Гроші на витрати до кінця місяця».
        </p>
      )}
      {!!f.rates.length && <Rates f={f} settings={settings} r={r} />}
    </section>
  )
}

/** The rates of foreign currencies in use: where each comes from, editable; the risk of a rate 2 units higher. */
export function Rates({
  f,
  settings,
  r
}: {
  f: PlanForecast
  settings: PlanSettings
  r?: PlanResult
}): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  const sign = CURRENCY_SIGN[f.base]
  const set = (currency: Currency, patch: { sell?: number | null; buy?: number | null }): void => {
    const cur = settings.rates.find((x) => x.currency === currency) ?? {
      currency,
      sell: null,
      buy: null
    }
    save.mutate({
      rates: [...settings.rates.filter((x) => x.currency !== currency), { ...cur, ...patch }]
    })
  }
  return (
    // Editable in the record's view mode too: rates are assumptions of every plan, not fields of this one.
    <EditableScope>
      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
        <span className="text-body font-medium">Курси валют</span>
        <ul className="flex flex-col gap-3">
          {f.rates.map((x) => {
            const risk = r?.fx.find((v) => v.currency === x.currency)
            return (
              <li key={x.currency} className="flex flex-col gap-2">
                <div className="grid grid-cols-2 items-start gap-3">
                  <NumberField
                    id={`${id}-${x.currency}-sell`}
                    label={`Продаж ${x.currency}`}
                    step={0.0001}
                    precision={4}
                    min={0.0001}
                    max={1000}
                    unit={sign}
                    value={x.sell}
                    placeholder="Вкажіть курс"
                    hint={
                      x.sellFrom === 'withdrawal' && x.withdrawalAt
                        ? `З виплати ${fmtDay(x.withdrawalAt)}`
                        : x.sellFrom === 'set'
                          ? 'Ваш курс'
                          : 'Дохід у валюті → гривні'
                    }
                    onCommit={(sell) => set(x.currency, { sell })}
                  />
                  <NumberField
                    id={`${id}-${x.currency}-buy`}
                    label={`Купівля ${x.currency}`}
                    step={0.0001}
                    precision={4}
                    min={0.0001}
                    max={1000}
                    unit={sign}
                    value={x.buy}
                    placeholder="Вкажіть курс"
                    hint={
                      x.buy !== null
                        ? 'Ваш курс'
                        : x.needsBuy
                          ? 'Потрібен: є борг, платіж чи ціль у цій валюті'
                          : 'Знадобиться, якщо купуватимете валюту'
                    }
                    onCommit={(buy) => set(x.currency, { buy })}
                  />
                </div>
                {x.needsBuy && x.buy === null && x.sell !== null && (
                  // One click instead of typing — but said: the buying rate is usually higher.
                  <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => set(x.currency, { buy: x.sell })}
                    >
                      Як курс продажу ({fmtRate(x.sell)})
                    </Button>
                    Курс купівлі зазвичай вищий — тоді борги й платежі у валюті обійдуться дорожче.
                  </div>
                )}
                {risk && (
                  <p className="text-caption text-muted-foreground">
                    {risk.net > 0
                      ? `До терміну плану купуєте ≈ ${money(risk.net, x.currency)}: якщо курс зросте на 2 ${sign}, знадобиться ще ${approx(risk.net * 2, f.base)}.`
                      : `До терміну плану продаєте ≈ ${money(-risk.net, x.currency)}: якщо курс зросте на 2 ${sign}, отримаєте на ${approx(-risk.net * 2, f.base)} більше.`}
                  </p>
                )}
                {x.sell !== null && x.buy !== null && x.buy < x.sell && (
                  <p className="text-caption text-warn">
                    Курс купівлі нижчий за курс продажу ({fmtRate(x.buy)} &lt; {fmtRate(x.sell)}) —
                    перевірте.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        <p className="text-caption text-muted-foreground">
          Курси задаєте ви, з інтернету вони не беруться. Усі перерахунки — приблизні (≈). Діють для
          всіх планів.
        </p>
      </div>
    </EditableScope>
  )
}
