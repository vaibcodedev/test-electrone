import type { ProjectStatus } from '@shared/domain/crm'

/** Badge variants a status may take: lime stays the screen accent (docs/design-system.md → Бейджи). */
export type StatusTone = 'soft' | 'info' | 'warn' | 'success'

/** Project status badge colours (CRM and the freelance platform page). */
export const PROJECT_STATUS_BADGE: Record<ProjectStatus, StatusTone> = {
  lead: 'soft',
  active: 'info',
  paused: 'warn',
  done: 'success',
  cancelled: 'soft'
}
