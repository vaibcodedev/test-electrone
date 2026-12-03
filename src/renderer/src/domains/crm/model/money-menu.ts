import { CircleDot, Pencil, Trash2 } from 'lucide-react'
import { PAYMENT_STATUSES, type Payment } from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'
import { fmtMoney } from '@/lib/format/format'
import { defineRecordMenu } from '@/components/common/record-menu'
import { choiceSubmenu } from '@/components/common/record-menu'
import { PAYMENT_STATUS_LABEL } from './labels'

/**
 * A project payment's right click (a table row): the pencil, the status select and the trash of the row.
 * Not an entity of the registry: no pins, no link; deleted for good, so it asks.
 */
export const paymentMenu = defineRecordMenu<Payment, { stage: boolean; onEdit: () => void }>({
  title: (p) => p.note || fmtMoney(p.amount, p.currency),
  useGroups(p, { stage, onEdit }) {
    const update = useApiMutation('payments', 'update')
    const remove = useApiMutation('payments', 'remove')
    return {
      open: [{ label: 'Змінити', icon: Pencil, run: onEdit }],
      state: [
        choiceSubmenu(
          'Статус',
          CircleDot,
          PAYMENT_STATUSES,
          p.status,
          (s) => PAYMENT_STATUS_LABEL[s],
          (status) => update.mutate({ id: p.id, patch: { status } })
        )
      ],
      danger: [
        {
          label: 'Видалити',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: `Видалити ${stage ? 'етап' : 'оплату'} ${fmtMoney(p.amount, p.currency)}?`,
            description: 'Відновити не можна.',
            confirmLabel: 'Видалити'
          },
          run: () => remove.mutate(p.id)
        }
      ]
    }
  }
})
