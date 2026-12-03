import { type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { fmtPercent } from '@/lib/format/format'
import { approx, INCOME_MODE_LABEL, money } from '../../../model/labels'
import { joinMoney } from '../../../model/how-counted'

/** The non-regular income: how it is forecast, from what. */
export function IncomeDetail({ f, current }: { f: PlanForecast; current: boolean }): ReactElement {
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
