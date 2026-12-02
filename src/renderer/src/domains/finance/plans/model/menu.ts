import { ArrowDown, ArrowUp } from 'lucide-react'
import type { Plan } from '@shared/domain/plans'
import { defineRecordMenu } from '@/components/common/record-menu'
import { useOpenItem, useTrashItem } from '@/components/common/record-menu'

export interface PlanMenuActions {
  onOpen: () => void
  /** Move one place up (−1) or down (+1) in priority; absent — it is already first / last. */
  onUp?: () => void
  onDown?: () => void
}

/** A plan's right click and «⋯»: open, priority up / down, pins (from `entity`), to the trash. */
export const planMenu = defineRecordMenu<Plan, PlanMenuActions>({
  title: (p) => p.title,
  entity: (p) => ({ type: 'finplan', id: p.id }),
  useGroups(p, { onOpen, onUp, onDown }) {
    const ref = { type: 'finplan' as const, id: p.id }
    return {
      open: [useOpenItem(ref, onOpen)],
      state: [
        !!onUp && { label: 'Підняти пріоритет', icon: ArrowUp, run: onUp },
        !!onDown && { label: 'Опустити пріоритет', icon: ArrowDown, run: onDown }
      ],
      danger: [useTrashItem('plans', ref, 'План переміщено в кошик')]
    }
  }
})
