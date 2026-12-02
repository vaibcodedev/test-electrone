import type { Debt } from '@shared/domain/debts'
import { defineRecordMenu } from '@/components/common/record-menu'
import { useOpenItem, useTrashItem } from '@/components/common/record-menu'

/** A debt's right click and «⋯»: open, pins (from `entity`), to the trash with its history. */
export const debtMenu = defineRecordMenu<Debt, { onOpen: () => void }>({
  title: (d) => d.title,
  entity: (d) => ({ type: 'debt', id: d.id }),
  useGroups(d, { onOpen }) {
    const ref = { type: 'debt' as const, id: d.id }
    return {
      open: [useOpenItem(ref, onOpen)],
      danger: [useTrashItem('debts', ref, 'Борг переміщено в кошик')]
    }
  }
})
