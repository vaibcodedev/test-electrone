import { type ReactElement } from 'react'
import { type PlanContext } from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/api/query'
import { SectionLabel } from '@/components/common/data/section-label'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { monthLabel } from '@/lib/format/month'
import { money, monthGen } from '../../model/labels'
import { useSetAssumptions } from '../../hooks/use-set-assumptions'
import { InHandPopover } from './in-hand-popover'
import { Line } from './line'
import { IncomeDetail } from './income-detail'
import { Edit } from './edit'
import { IncomeEdit } from './income-edit'
import { joinMoney, joinAmounts } from '../../model/how-counted'
import { Suggest } from './suggest'
import { OtherEdit } from './other-edit'
import { MarginEdit } from './margin-edit'
import { Rates } from './rates'
import { DebtsLine } from './debts-line'
import { BalancesNote } from './balances-note'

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
    title: EXPENSE_CATEGORY_LABEL[l.category],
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
                  text={`${EXPENSE_CATEGORY_LABEL[s.category]}: останні 3 місяці ${s.months.map((m) => money(m.amount, s.currency)).join(', ')} при ліміті ${money(s.limit, s.currency)}.`}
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
                  text={`За історією зазвичай ${money(s.typical, s.currency)} на місяць (${s.categories.map((c) => EXPENSE_CATEGORY_LABEL[c.category].toLowerCase()).join(', ')}).`}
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
        <DebtsLine value={b.debts} base={base} rows={debtRows} owed={ctx.owed} />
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
      <BalancesNote balances={balances} />
      {!!f.rates.length && <Rates f={f} settings={settings} r={r} />}
    </section>
  )
}
