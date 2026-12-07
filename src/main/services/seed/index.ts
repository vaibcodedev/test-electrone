/**
 * The test data sets of «Тестовий режим»: which steps each one runs and at what scale.
 * `states` takes in the barely filled (sparse.ts) and the at-the-limit (extreme*.ts) records the screenshot
 * scripts use, so one set shows every state; `many` is `demo` plus big generated lists.
 */
import type { SeedSet } from '@shared/domain/sandbox'
import { DEMO_MONEY_STEPS } from './demo-money'
import { DEMO_STEPS } from './demo'
import { EXTREME_MONEY_STEPS } from './extreme-money'
import { EXTREME_STEPS } from './extreme'
import { CRM_STEPS } from './gen-crm'
import { FREELANCE_STEPS } from './gen-freelance'
import { JOBS_STEPS } from './gen-jobs'
import { KNOWLEDGE_STEPS } from './gen-knowledge'
import { MEDIA_STEPS } from './gen-media'
import { MONEY_STEPS } from './gen-money'
import { PLAN_STEPS } from './gen-plan'
import { RECORD_STEPS } from './gen-records'
import { WORKSPACE_STEPS } from './gen-workspace'
import { SPARSE_STEPS } from './sparse'
import type { SeedScale, SeedStep } from './types'

export type { SeedContext, SeedScale, SeedStep, BackdateTarget } from './types'
export { mockPng } from './png'

/** Generated sections in dependency order (projects before checklist runs, everything before records). */
const GENERATED: readonly SeedStep[] = [
  ...WORKSPACE_STEPS,
  ...CRM_STEPS,
  ...PLAN_STEPS,
  ...KNOWLEDGE_STEPS,
  ...MEDIA_STEPS,
  ...FREELANCE_STEPS,
  ...JOBS_STEPS,
  ...MONEY_STEPS,
  ...RECORD_STEPS
]

export const DEMO: readonly SeedStep[] = [...DEMO_STEPS, ...DEMO_MONEY_STEPS]

/** Moderate numbers: every state once or twice. */
export const STATES_SCALE: SeedScale = { kind: 'states', list: 14, side: 8, nested: 6 }
/** Over a page (100) in the paged lists, 40+ in every other list and block. */
export const MANY_SCALE: SeedScale = { kind: 'many', list: 130, side: 40, nested: 40 }

export interface SeedPlan {
  steps: readonly SeedStep[]
  scale: SeedScale
}

/** What a set writes. `many` lays its lists over `demo` (added by the service when it isn't there yet). */
export const SEED_PLANS: Record<Exclude<SeedSet, 'empty'>, SeedPlan> = {
  demo: { steps: DEMO, scale: STATES_SCALE },
  states: {
    steps: [...SPARSE_STEPS, ...EXTREME_STEPS, ...EXTREME_MONEY_STEPS, ...GENERATED],
    scale: STATES_SCALE
  },
  many: { steps: GENERATED, scale: MANY_SCALE }
}
