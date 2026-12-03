import { type ReactElement } from 'react'
import { useInPlaceApi } from '@/api/query'
import { EntryDialog } from '../../../../debts/components/entry-dialog'

/**
 * «Внести платіж» from a payoff plan: the debt's own «Внести платіж» form — the repayment lives in its history (Борги),
 * never in a second record. Changing one: the same form with the entry. Opens once the debt and its history are here.
 */
export function PaymentDialog({
  debtId,
  entryId,
  open,
  onOpenChange
}: {
  debtId: string
  entryId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement | null {
  const debt = useInPlaceApi('debts', 'get', debtId)
  const history = useInPlaceApi('debts', 'history', debtId)
  if (!debt.data || !history.data) return null
  const entry = entryId ? (history.data.find((h) => h.id === entryId) ?? null) : null
  return (
    <EntryDialog
      open={open}
      onOpenChange={onOpenChange}
      debt={debt.data}
      history={history.data}
      entry={entry}
      kind="repay"
    />
  )
}
