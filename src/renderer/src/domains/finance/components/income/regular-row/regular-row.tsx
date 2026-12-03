import type { ReactElement } from 'react'
import { HandCoins, Pencil, Trash2 } from 'lucide-react'
import {
  incomeInputSchema,
  scheduleLabel,
  type RegularIncomeMonthRow,
  INCOME_KIND_LABEL
} from '@shared/domain/finance'
import { rangesOf } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { TableCell, TableRow } from '@/components/ui/table'
import { RecordMenu, rowMenu } from '@/components/common/record-menu'
import { MarkAmountAction } from '../../mark-amount-action'
import { monthName, monthRange } from '@/lib/format/month'

const AMOUNT_RANGE = rangesOf(incomeInputSchema).amount

const REMOVE_REGULAR_TEXT =
  'Регулярний дохід буде видалено без можливості відновлення. Уже отримані суми залишаться в історії.'

export function RegularRow({
  row: r,
  month,
  onEdit
}: {
  row: RegularIncomeMonthRow
  month: string
  onEdit: () => void
}): ReactElement {
  const setReceived = useApiMutation('finance', 'setRegularIncomeReceived')
  const setAmount = useApiMutation('finance', 'setRegularIncomeReceived', {
    successMessage: 'Дохід позначено отриманим'
  })
  const remove = useApiMutation('finance', 'removeRegularIncome', {
    successMessage: 'Регулярний дохід видалено'
  })
  const received = !!r.incomeId
  // One occurrence: the month of a monthly income, the day of a weekly or daily one.
  const toggle = (on: boolean): void => setReceived.mutate({ id: r.id, key: r.key, received: on })
  const occurrence = r.period === 'month' ? monthName(month) : fmtDayFull(r.dueAt)
  // The received record may have been edited: its own currency, and its date when moved out of this month.
  const gotCurrency = r.receivedCurrency ?? r.currency
  const differs =
    r.receivedAmount !== null && (r.receivedAmount !== r.amount || gotCurrency !== r.currency)
  const [from, to] = monthRange(month)
  const movedTo =
    r.receivedAt !== null && (r.receivedAt < from || r.receivedAt > to) ? r.receivedAt : null
  return (
    <RecordMenu
      asChild
      def={rowMenu}
      record={r}
      ctx={{
        onEdit,
        onRemove: () => remove.mutate(r.id),
        removeConfirm: {
          title: `Видалити регулярний дохід «${r.title}»?`,
          description: REMOVE_REGULAR_TEXT,
          confirmLabel: 'Видалити'
        },
        paid: { on: received, toggle: () => toggle(!received), label: 'Отримано' }
      }}
    >
      <TableRow data-state={received ? 'selected' : undefined}>
        <TableCell>
          <Checkbox
            checked={received}
            aria-label={
              received
                ? `Зняти позначку «Отримано» з «${r.title}»`
                : `Позначити «${r.title}» отриманим`
            }
            onCheckedChange={(v) => toggle(v === true)}
          />
        </TableCell>
        <TableCell className="w-full max-w-0 font-medium">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate" title={r.title}>
              {r.title}
            </span>
            {r.period !== 'month' && <Badge variant="outline">{scheduleLabel(r)}</Badge>}
            {!r.active && <Badge variant="outline">вимкнений</Badge>}
          </div>
        </TableCell>
        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
          {fmtDayFull(r.dueAt)}
        </TableCell>
        <TableCell className="hidden text-muted-foreground @2xl:table-cell">
          {INCOME_KIND_LABEL[r.kind]}
        </TableCell>
        <TableCell className="text-right whitespace-nowrap tabular-nums">
          {fmtMoney(r.amount, r.currency)}
          {(differs || movedTo !== null) && r.receivedAmount !== null && (
            <div className="text-caption text-muted-foreground">
              отримано {fmtMoney(r.receivedAmount, gotCurrency)}
              {movedTo !== null && ` · ${fmtDayFull(movedTo)}`}
            </div>
          )}
        </TableCell>
        <TableCell>
          <div className="flex justify-end">
            <MarkAmountAction
              label="Отримано іншою сумою"
              icon={<HandCoins />}
              fieldLabel={`Скільки надійшло за ${occurrence}`}
              submitLabel="Позначити отриманим"
              currency={gotCurrency}
              initial={r.receivedAmount ?? r.amount}
              range={AMOUNT_RANGE}
              onSubmit={(amount) =>
                setAmount.mutateAsync({ id: r.id, key: r.key, received: true, amount })
              }
            />
            <IconAction label="Змінити" onClick={onEdit}>
              <Pencil />
            </IconAction>
            <Confirm
              title={`Видалити регулярний дохід «${r.title}»?`}
              description={REMOVE_REGULAR_TEXT}
              onConfirm={() => remove.mutate(r.id)}
            >
              <IconAction
                label="Видалити регулярний дохід"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </IconAction>
            </Confirm>
          </div>
        </TableCell>
      </TableRow>
    </RecordMenu>
  )
}
