import { type ReactElement } from 'react'
import { type PlanContext } from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { SectionLabel } from '@/components/common/data/section-label'
import { monthLabel } from '@/lib/format/month'
import { useHowCountedActions } from '../../hooks/use-how-counted-actions'
import {
  coveredText,
  freeText,
  howCountedFacts,
  inHandText,
  marginText,
  regularText,
  savedExcessText,
  savedUsedText
} from '../../model/how-counted-text'
import { InHandPopover } from './in-hand-popover'
import { Line } from './line'
import { IncomeDetail } from './income-detail'
import { Edit } from './edit'
import { IncomeEdit } from './income-edit'
import { MarginEdit } from './margin-edit'
import { Rates } from './rates'
import { DebtsLine } from './debts-line'
import { BalancesNote } from './balances-note'
import { LivingLine } from './living-line'
import { OtherLine } from './other-line'

/**
 * «Як пораховано»: the plan's first month line by line — every number traceable to where it comes from, the
 * assumptions editable right next to it. The figures and the wording come from the model (how-counted-text).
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
  const settings = ctx.settings
  const actions = useHowCountedActions(settings)
  const x = howCountedFacts(f, r, ctx)
  if (!x) return null
  const { b, base, current, handMissing } = x
  const inHandEdit = <InHandPopover f={f} ctx={ctx} />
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
          detail={<IncomeDetail f={f} current={current} />}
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
          detail={regularText(f)}
        />
        <LivingLine
          value={b.living}
          base={base}
          living={x.living}
          suggestions={f.living.suggestions}
          onUpdateLimit={actions.updateLimit}
        />
        <OtherLine
          value={b.other}
          f={f}
          settings={settings}
          suggestions={x.otherSuggest}
          onCount={actions.countOther}
        />
        <DebtsLine value={b.debts} base={base} rows={x.debtRows} owed={ctx.owed} />
        {current && (
          <Line
            sign="+"
            label="Гроші на витрати до кінця місяця"
            value={b.inHand}
            base={base}
            detail={inHandText(f, x)}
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
        <Line sign="=" label="Вільно" value={b.free} base={base} total detail={freeText(x)} />
        {b.covered > 0 && (
          <Line
            sign="−"
            label="Нестача попередніх місяців"
            value={b.covered}
            base={base}
            detail={coveredText(x, ctx.month)}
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
          detail={marginText(settings.margin, x)}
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
        {x.payoffSaved && (
          <Line
            sign="+"
            label="Уже відкладено на ці борги"
            value={r.savedUsed}
            base={base}
            detail={
              <>
                {savedUsedText(r, x)}
                {r.savedExcess > 0 && <span className="block">{savedExcessText(r, base)}</span>}
              </>
            }
          />
        )}
      </ul>
      <BalancesNote balances={ctx.balances} />
      {!!f.rates.length && <Rates f={f} settings={settings} r={r} />}
    </section>
  )
}
