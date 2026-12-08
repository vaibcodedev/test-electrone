import { type ReactElement } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import {
  PAYMENT_STATUSES,
  type Currency,
  type Payment,
  type PaymentStatus
} from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'
import { fmtDay, fmtMoney } from '@/lib/format/format'
import { TableCell, TableRow } from '@/components/ui/table'
import { Choice } from '@/components/common/form/choice'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { EditableScope } from '@/components/common/record/editable-scope'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { cn } from '@/lib/utils'
import { PAYMENT_STATUS_LABEL } from '../../../model/labels'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { paymentMenu } from '../../../model/money-menu'
import { RecordMenu } from '@/components/common/record-menu'
import { PaymentForm } from '../payment-form'

const STATUS_TONE: Record<PaymentStatus, string> = {
  expected: '',
  invoiced: 'text-info',
  paid: 'text-success',
  cancelled: 'text-muted-foreground line-through'
}

export function PaymentRow({
  payment,
  stage,
  currency,
  remaining,
  showNote
}: {
  payment: Payment
  stage: boolean
  currency: Currency
  remaining?: number
  /** Some row has a note; otherwise the column isn't drawn (an empty column under «Етап»). */
  showNote: boolean
}): ReactElement {
  const [editing, setEditing] = useInlineForm(stage ? 'етап' : 'оплату')
  const mode = useDetailMode()
  // From the menu in view mode too: the inline form belongs to edit mode.
  const edit = (): void => {
    mode.setEditing(true)
    setEditing(true)
  }
  const update = useApiMutation('payments', 'update')
  const remove = useApiMutation('payments', 'remove')
  if (editing)
    return (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={showNote ? 5 : 4} className="whitespace-normal">
          <PaymentForm
            projectId={payment.projectId}
            currency={currency}
            stage={stage}
            remaining={remaining}
            initial={payment}
            onDone={() => setEditing(false)}
          />
        </TableCell>
      </TableRow>
    )
  const what = stage ? 'етап' : 'оплату'
  const dateText =
    payment.status === 'paid' && payment.paidAt
      ? `оплачено ${fmtDay(payment.paidAt)}`
      : payment.dueAt
        ? `${payment.overdue ? 'прострочено, термін ' : 'до '}${fmtDay(payment.dueAt)}`
        : 'без терміну'
  const dateTone = payment.overdue ? 'text-destructive' : 'text-muted-foreground'
  return (
    // A table row: right click (Shift+F10) only, its buttons are in sight.
    <RecordMenu asChild def={paymentMenu} record={payment} ctx={{ stage, onEdit: edit }}>
      <TableRow className={cn('group', payment.overdue && 'bg-destructive/5')}>
        {/* Narrow card: the stage and the date go under the amount instead of columns of their own — beside the
            status they pushed it past the card's edge (960 with the AI chat). The amount itself may wrap. */}
        <TableCell className="font-display text-heading tabular-nums @max-md:whitespace-normal">
          {fmtMoney(payment.amount, payment.currency)}
          {showNote && payment.note && (
            <span
              className="line-clamp-2 font-sans text-caption wrap-anywhere text-foreground @md:hidden"
              title={payment.note}
            >
              {payment.note}
            </span>
          )}
          <span className={cn('block font-sans text-caption @md:hidden', dateTone)}>
            {dateText}
          </span>
        </TableCell>
        {showNote && (
          <TableCell
            className="hidden max-w-0 truncate @md:table-cell"
            title={payment.note || undefined}
          >
            {payment.note}
          </TableCell>
        )}
        <TableCell className={cn('hidden whitespace-normal text-caption @md:table-cell', dateTone)}>
          {dateText}
        </TableCell>
        <TableCell className="@md:w-42.5">
          {/* Marking a stage paid is a quick action (docs/design-system.md §8): it works in view mode too. */}
          <EditableScope>
            <Choice
              size="sm"
              aria-label={stage ? 'Статус етапу' : 'Статус оплати'}
              className={cn(
                // Narrow card: «Рахунок виставлено» truncates (full in the list) instead of leaving the card's edge.
                // -ml-3.25 (padding + border): the status text starts under the «Статус» header.
                '-ml-3.25 max-w-32 border-transparent bg-transparent shadow-none hover:bg-foreground/6 @md:max-w-none dark:bg-transparent',
                STATUS_TONE[payment.status]
              )}
              value={payment.status}
              onChange={(s) =>
                s && s !== payment.status && update.mutate({ id: payment.id, patch: { status: s } })
              }
              options={PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABEL[s] }))}
            />
          </EditableScope>
        </TableCell>
        <TableCell className="hidden w-16 @md:table-cell">
          <span
            data-edit-only
            className="flex justify-end opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
          >
            <IconAction
              label={stage ? 'Змінити етап' : 'Змінити оплату'}
              onClick={() => setEditing(true)}
            >
              <Pencil />
            </IconAction>
            <Confirm
              title={`Видалити ${what} ${fmtMoney(payment.amount, payment.currency)}?`}
              description="Відновити не можна."
              onConfirm={() => remove.mutate(payment.id)}
            >
              <IconAction label={`Видалити ${what}`} className="hover:text-destructive">
                <Trash2 />
              </IconAction>
            </Confirm>
          </span>
        </TableCell>
      </TableRow>
    </RecordMenu>
  )
}
