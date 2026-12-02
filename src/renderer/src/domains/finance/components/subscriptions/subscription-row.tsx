import type { ReactElement } from 'react'
import { ExternalLink, HandCoins, KeyRound, Pencil, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { ENTITY_META } from '@shared/entity-types'
import {
  expenseInputSchema,
  type SubscriptionMonthRow,
  EXPENSE_CATEGORY_LABEL
} from '@shared/domain/finance'
import { openUrl } from '@/lib/platform/open-url'
import { rangesOf } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TableCell, TableRow } from '@/components/ui/table'
import { MarkAmountAction } from '../mark-amount-action'
import { monthName } from '@/lib/format/month'
import { RecordMenu } from '@/components/common/record-menu'
import { financeRowMenu } from '../../model/menu'
import { REMOVE_SUB_TEXT } from '../../model/constants'
import { ClientPaysBadge } from './client-pays-badge'

const AMOUNT_RANGE = rangesOf(expenseInputSchema).amount

/** A regular payment the client pays: on the list and in the calendar, but in none of my sums. */
/** A regular payment that is not «обов’язковий»: the first candidate when money is short. */
function OptionalBadge(): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" tabIndex={0}>
          можна скоротити
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        Не обов’язковий платіж: його можна скасувати, якщо грошей не вистачає.
      </TooltipContent>
    </Tooltip>
  )
}

export function SubscriptionRow({
  row: r,
  month,
  onEdit,
  onRemove
}: {
  row: SubscriptionMonthRow
  month: string
  onEdit: () => void
  onRemove: () => void
}): ReactElement {
  const setPaid = useApiMutation('finance', 'setSubscriptionPaid')
  const setPaidAmount = useApiMutation('finance', 'setSubscriptionPaid', {
    successMessage: 'Платіж позначено оплаченим'
  })
  const navigate = useNavigate()
  const paid = !!r.expenseId
  const owner = r.credential?.owner
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={r}
      ctx={{
        onEdit,
        onRemove,
        removeConfirm: {
          title: `Видалити платіж «${r.title}»?`,
          description: REMOVE_SUB_TEXT,
          confirmLabel: 'Видалити'
        },
        paid: { on: paid, toggle: () => setPaid.mutate({ id: r.id, month, paid: !paid }) },
        url: r.url || undefined
      }}
    >
      <TableRow data-state={paid ? 'selected' : undefined}>
        <TableCell>
          <Checkbox
            checked={paid}
            aria-label={
              paid ? `Зняти позначку оплати з «${r.title}»` : `Позначити «${r.title}» оплаченим`
            }
            onCheckedChange={(v) => setPaid.mutate({ id: r.id, month, paid: v === true })}
          />
        </TableCell>
        <TableCell className="w-full max-w-0 font-medium">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate" title={r.title}>
              {r.title}
            </span>
            {r.period === 'yearly' && <Badge variant="soft">раз на рік</Badge>}
            {!r.active && <Badge variant="outline">вимкнений</Badge>}
            {!r.essential && <OptionalBadge />}
            {!r.ownExpense && <ClientPaysBadge />}
          </div>
        </TableCell>
        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
          {fmtDayFull(r.dueAt)}
        </TableCell>
        <TableCell className="text-muted-foreground">
          {EXPENSE_CATEGORY_LABEL[r.category]}
        </TableCell>
        <TableCell className="text-right tabular-nums">
          {fmtMoney(r.amount, r.currency)}
          {r.paidAmount !== null && r.paidAmount !== r.amount && (
            <div className="text-caption text-muted-foreground">
              сплачено {fmtMoney(r.paidAmount, r.currency)}
            </div>
          )}
        </TableCell>
        <TableCell>
          <div className="flex justify-end">
            {r.url && (
              <IconAction label="Відкрити сайт" onClick={() => void openUrl(r.url)}>
                <ExternalLink />
              </IconAction>
            )}
            {r.credential && owner && (
              <IconAction
                label={`Доступ «${r.credential.label}»`}
                onClick={() => navigate(ENTITY_META[owner.type].route(owner.id))}
              >
                <KeyRound />
              </IconAction>
            )}
            <MarkAmountAction
              label="Оплачено іншою сумою"
              icon={<HandCoins />}
              fieldLabel={`Скільки списали за ${monthName(month)}`}
              submitLabel="Позначити оплаченим"
              currency={r.currency}
              initial={r.paidAmount ?? r.amount}
              range={AMOUNT_RANGE}
              onSubmit={(amount) =>
                setPaidAmount.mutateAsync({ id: r.id, month, paid: true, amount })
              }
            />
            <IconAction label="Змінити" onClick={onEdit}>
              <Pencil />
            </IconAction>
            <Confirm
              title={`Видалити платіж «${r.title}»?`}
              description={REMOVE_SUB_TEXT}
              onConfirm={onRemove}
            >
              <IconAction
                label="Видалити платіж"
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
