import { CircleAlert, CircleCheck, Clock, type LucideIcon } from 'lucide-react'
import type { AfterUpdateState } from '@shared/domain/whats-new'

/** How a step after an update looks: its badge and icon (`working` shows a spinner instead of an icon). */
export const STEP_LOOK: Record<
  AfterUpdateState,
  { label: string; badge: 'success' | 'info' | 'soft' | 'warn'; icon: LucideIcon | null }
> = {
  done: { label: 'Готово', badge: 'success', icon: CircleCheck },
  working: { label: 'Vault робить сам', badge: 'info', icon: null },
  waiting: { label: 'Чекає на вас', badge: 'soft', icon: Clock },
  action: { label: 'Потрібна ваша дія', badge: 'warn', icon: CircleAlert }
}

/** «2026-12-11» → the local midnight of that day (not UTC). */
export function noteDay(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1).getTime()
}
