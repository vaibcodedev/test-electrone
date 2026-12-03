import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Pencil } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import type { PlanContext } from '@shared/domain/plans'
import { IconAction } from '@/components/common/actions/icon-action'
import { joinMoney } from '../../../model/how-counted'
import { Line } from '../line'

/** «Обов’язкові платежі за боргами» of the month; the pencil opens the debts. */
export function DebtsLine({
  value,
  base,
  rows,
  owed
}: {
  value: number
  base: Currency
  rows: { title: string; amount: number; currency: Currency }[]
  owed: PlanContext['owed']
}): ReactElement {
  const navigate = useNavigate()
  return (
    <Line
      sign="−"
      label="Обов’язкові платежі за боргами"
      value={value}
      base={base}
      detail={
        <>
          {rows.length
            ? `${joinMoney(rows)}. Відсотки вже всередині платежів — окремо не віднімаються. Коли борг закривається, платіж звільняється — див. графік.`
            : 'Цього місяця обов’язкових платежів немає.'}
          {!!owed.length && (
            <span className="block">
              Вам винні{' '}
              {joinMoney(
                owed.map((o) => ({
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
  )
}
