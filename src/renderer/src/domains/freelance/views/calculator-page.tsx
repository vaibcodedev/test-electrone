import { type ReactElement, useEffect, useState } from 'react'
import { NumberField } from '@/components/common/form/number-field'
import { calculateRate, RATE_PERCENT_MAX, type RateCalcInput } from '@shared/domain/finance'
import { useApi } from '@/api/query'
import type { Currency } from '@shared/domain/crm'
import { fmtMoney, fmtMoneyWrap, plural } from '@/lib/format/format'
import { Slider } from '@/components/ui/slider'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { loadRateCalc, RATE_CALC_KEY } from '@/lib/platform/rate-calc-storage'

const load = loadRateCalc

/** «Регулярні платежі … USD на місяць» and what is not in it: the other currencies (never converted). */
function subsHint(usd: string | null, other: string[]): string | undefined {
  const notCounted = other.length ? `+ ${other.join(', ')} — не враховано (інша валюта)` : ''
  if (usd === null)
    return notCounted ? `Регулярні платежі в розділі «Фінанси»: ${notCounted}` : undefined
  return `Регулярні платежі в розділі «Фінанси»: ${usd} на місяць${notCounted ? `; ${notCounted}` : ''}`
}

/** Stored numbers may come from an older version: anything broken shows as an empty field. */
const shown = (n: number): number | null => (Number.isFinite(n) ? n : null)

export function CalculatorPage(): ReactElement {
  const [{ input: initial, saved }] = useState(load)
  const [input, setInput] = useState<RateCalcInput>(initial)
  const [fixedHours, setFixedHours] = useState(20)
  const { data: overview } = useApi('finance', 'overview')
  const set = <K extends keyof RateCalcInput>(key: K, value: RateCalcInput[K]): void =>
    setInput((s) => ({ ...s, [key]: value }))

  // Prefill expenses with monthly subscriptions (USD) the first time: each new sum from the server fills the field
  // only while it is empty, so a typed or saved value is never overwritten. Adjusted while rendering (not in an
  // effect): the field shows the sum in the same frame.
  const subsUsd = overview?.monthlySubscriptions.USD
  // Payments in other currencies are never converted: the hint says they are not in the sum.
  const subsOther = Object.entries(overview?.monthlySubscriptions ?? {})
    .filter(([c, v]) => c !== 'USD' && (v ?? 0) > 0)
    .map(([c, v]) => fmtMoney(Math.round(v ?? 0), c as Currency))
  // null: nothing seen yet, so the sum already in the cache on the first render counts as new.
  const [seenSubs, setSeenSubs] = useState<number | undefined | null>(null)
  if (!Object.is(subsUsd, seenSubs)) {
    setSeenSubs(subsUsd)
    if (!saved && subsUsd !== undefined && !input.monthlyExpenses)
      setInput({ ...input, monthlyExpenses: Math.round(subsUsd) })
  }

  useEffect(() => {
    try {
      localStorage.setItem(RATE_CALC_KEY, JSON.stringify(input))
    } catch {
      /* storage unavailable (private window, blocked, full): the calculator still works for this session */
    }
  }, [input])

  const r = calculateRate(input)
  // A narrow column breaks a long sum before «USD», not inside the number.
  const usd = (n: number): string => fmtMoneyWrap(n, 'USD')
  const billableHours = Math.round(r.billableHoursPerMonth)
  const fixedBase = r.hourlyRate * fixedHours

  return (
    <Page>
      <PageHeader
        title="Калькулятор ставки"
        subtitle="Скільки брати за годину, щоб після комісій і податків лишалася потрібна сума."
      />
      {/* By the page's own width: with the AI chat open the two columns squeezed every label into a word per line. */}
      <PageBody className="@container">
        <div className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Вхідні дані</CardTitle>
                <CardDescription>Зберігаються на цьому комп’ютері.</CardDescription>
              </CardHeader>
              <CardContent className="@container/inputs flex flex-col gap-4">
                <NumberField
                  id="rc-target"
                  label="Хочу на руки за місяць"
                  unit="USD"
                  value={shown(input.targetNet)}
                  onCommit={(n) => set('targetNet', n ?? 0)}
                  min={0}
                  max={10_000_000}
                />
                {/* items-end: a label of two lines must not push its input below the neighbour's. */}
                <div className="grid grid-cols-2 items-end gap-3">
                  <NumberField
                    id="rc-hours"
                    label="Годин на тиждень"
                    unit="год"
                    value={shown(input.hoursPerWeek)}
                    onCommit={(n) => set('hoursPerWeek', n ?? 1)}
                    min={1}
                    max={100}
                    integer
                  />
                  <NumberField
                    id="rc-vac"
                    label="Тижнів відпочинку на рік"
                    unit="тиж."
                    value={shown(input.vacationWeeks)}
                    onCommit={(n) => set('vacationWeeks', n ?? 0)}
                    min={0}
                    max={30}
                    integer
                  />
                </div>
                <Field className="gap-3">
                  <FieldLabel>Оплачуваний час: {input.billableShare}%</FieldLabel>
                  <Slider
                    min={5}
                    max={100}
                    step={5}
                    value={[input.billableShare]}
                    onValueChange={([v]) => set('billableShare', v)}
                    aria-label="Частка оплачуваного часу"
                  />
                  <FieldDescription className="text-caption">
                    Решта — відгуки, дзвінки, правки без оплати, навчання.
                  </FieldDescription>
                </Field>
                <div className="grid grid-cols-2 items-end gap-3 @md/inputs:grid-cols-3">
                  <NumberField
                    id="rc-fee"
                    label="Комісія платформи"
                    unit="%"
                    value={shown(input.feePercent)}
                    onCommit={(n) => set('feePercent', n ?? 0)}
                    min={0}
                    max={RATE_PERCENT_MAX}
                  />
                  <NumberField
                    id="rc-wd"
                    label="Комісія за виплату"
                    unit="%"
                    value={shown(input.withdrawalFeePercent)}
                    onCommit={(n) => set('withdrawalFeePercent', n ?? 0)}
                    min={0}
                    max={RATE_PERCENT_MAX}
                  />
                  <NumberField
                    id="rc-tax"
                    label="Податок"
                    unit="%"
                    value={shown(input.taxPercent)}
                    onCommit={(n) => set('taxPercent', n ?? 0)}
                    min={0}
                    max={RATE_PERCENT_MAX}
                  />
                </div>
                <NumberField
                  id="rc-exp"
                  label="Витрати на місяць"
                  unit="USD"
                  hint={subsHint(subsUsd === undefined ? null : usd(subsUsd), subsOther)}
                  value={shown(input.monthlyExpenses)}
                  onCommit={(n) => set('monthlyExpenses', n ?? 0)}
                  min={0}
                  max={10_000_000}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Проєкт за фіксовану ціну</CardTitle>
                <CardDescription>Скільки просити за проєкт за оцінкою в годинах.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-end gap-4">
                <div className="w-32">
                  <NumberField
                    id="rc-fixed"
                    label="Оцінка часу"
                    unit="год"
                    value={shown(fixedHours)}
                    onCommit={(n) => setFixedHours(n ?? 1)}
                    min={1}
                    max={10_000}
                    integer
                  />
                </div>
                <div className="pb-1">
                  <div className="font-display text-headline leading-none tabular-nums">
                    {usd(fixedBase)}
                  </div>
                  {/* Each sum stays whole: the range used to break right after the dash. */}
                  <div className="mt-1 text-caption text-muted-foreground">
                    <div>Із запасом 15–20% на правки:</div>
                    <span className="whitespace-nowrap">{usd(fixedBase * 1.15)}</span> –{' '}
                    <span className="whitespace-nowrap">{usd(fixedBase * 1.2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col gap-4">
            <Card className="bg-ink text-ink-foreground">
              <CardHeader>
                {/* A stat label (muted over the number), not a card title: CardTitle is never grey. */}
                <CardDescription className="text-body font-medium text-ink-muted">
                  Ставка за годину
                </CardDescription>
              </CardHeader>
              <CardContent className="@container/rate flex flex-col gap-2">
                <div className="font-display text-stat leading-none tabular-nums wrap-anywhere @md/rate:text-display">
                  {usd(r.hourlyRate)}
                </div>
                <div className="text-body text-ink-muted">
                  {usd(r.grossNeeded)} на місяць до всіх відрахувань · {billableHours}{' '}
                  {plural(billableHours, [
                    'оплачувана година',
                    'оплачувані години',
                    'оплачуваних годин'
                  ])}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Із чого складається</CardTitle>
              </CardHeader>
              <CardContent>
                <ItemGroup className="gap-1">
                  {r.breakdown.map((b) => (
                    <Item key={b.label} size="xs" variant="muted" className="bg-card">
                      <ItemContent>
                        <ItemTitle className="font-normal">{b.label}</ItemTitle>
                      </ItemContent>
                      {/* A sum beside its label never breaks before the currency («24,00 / USD»). */}
                      <span className="shrink-0 text-body whitespace-nowrap tabular-nums">
                        {usd(b.amount)}
                      </span>
                    </Item>
                  ))}
                  <Separator className="my-1" />
                  <Item size="xs">
                    <ItemContent>
                      <ItemTitle>Треба заробити</ItemTitle>
                    </ItemContent>
                    <span className="shrink-0 text-body font-medium whitespace-nowrap tabular-nums">
                      {usd(r.grossNeeded)}
                    </span>
                  </Item>
                </ItemGroup>
              </CardContent>
            </Card>
          </div>
        </div>
      </PageBody>
    </Page>
  )
}
