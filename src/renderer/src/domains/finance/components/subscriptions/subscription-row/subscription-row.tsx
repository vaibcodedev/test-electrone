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
import { MoneyValue } from '@/components/common/data/money-value'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TableCell, TableRow } from '@/components/ui/table'
import { MarkAmountAction } from '../../mark-amount-action'
import { monthName } from '@/lib/format/month'
import { RecordMenu, rowMenu } from '@/components/common/record-menu'
import { removeSubText } from '../../../model/constants'
import { ClientPaysBadge } from '../client-pays-badge'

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
  // The paid expense may have been edited to another currency: its own, as in «Регулярні доходи».
  const paidCurrency = r.paidCurrency ?? r.currency
  const differs =
    r.paidAmount !== null && (r.paidAmount !== r.amount || paidCurrency !== r.currency)
  // Beside the amount (wide card) or under it (narrow): one element, drawn where the card has room for it.
  const actions = (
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
        currency={paidCurrency}
        initial={r.paidAmount ?? r.amount}
        range={AMOUNT_RANGE}
        onSubmit={(amount) => setPaidAmount.mutateAsync({ id: r.id, month, paid: true, amount })}
      />
      <IconAction label="Змінити" onClick={onEdit}>
        <Pencil />
      </IconAction>
      <Confirm
        title={`Видалити платіж «${r.title}»?`}
        description={removeSubText(r)}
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
  )
  return (
    <RecordMenu
      asChild
      def={rowMenu}
      record={r}
      ctx={{
        onEdit,
        onRemove,
        removeConfirm: {
          title: `Видалити платіж «${r.title}»?`,
          description: removeSubText(r),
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
          {/* The name first: the badges go under it when both don't fit (at any width — in one row «можна
              скоротити» left the name «Х…»); a narrow card also puts the date there. */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 truncate @max-lg:basis-full" title={r.title}>
              {r.title}
            </span>
            {r.period === 'yearly' && <Badge variant="soft">раз на рік</Badge>}
            {!r.active && <Badge variant="outline">вимкнений</Badge>}
            {!r.essential && <OptionalBadge />}
            {!r.ownExpense && <ClientPaysBadge />}
            <span className="text-caption font-normal text-muted-foreground tabular-nums @lg:hidden">
              {fmtDayFull(r.dueAt)}
            </span>
          </div>
        </TableCell>
        <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums @lg:table-cell">
          {fmtDayFull(r.dueAt)}
        </TableCell>
        <TableCell className="hidden text-muted-foreground @2xl:table-cell">
          {EXPENSE_CATEGORY_LABEL[r.category]}
        </TableCell>
        <TableCell className="text-right tabular-nums @lg:whitespace-nowrap">
          {/* Narrow card: a big sum shortened (exact in the tooltip), the currency may wrap. */}
          <span className="@max-lg:hidden">{fmtMoney(r.amount, r.currency)}</span>
          <span className="@lg:hidden">
            <MoneyValue amount={r.amount} currency={r.currency} />
          </span>
          {differs && (
            <div className="text-caption text-muted-foreground">
              сплачено {fmtMoney(r.paidAmount ?? 0, paidCurrency)}
            </div>
          )}
          {/* Narrow card: the actions under the amount instead of a column the name had to give way to. */}
          <div className="@lg:hidden">{actions}</div>
        </TableCell>
        <TableCell className="hidden @lg:table-cell">{actions}</TableCell>
      </TableRow>
    </RecordMenu>
  )
}
