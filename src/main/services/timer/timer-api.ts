import { z } from 'zod'
import type { TimerApi } from '@shared/api'
import {
  timeListQuerySchema,
  timeRecordInputSchema,
  timeRecordPatchSchema,
  timerStartSchema,
  timerTargetSchema
} from '@shared/domain/time'
import { idSchema } from '@shared/domain/common'
import type { TimerService } from './timer-service'

/** The `timer` namespace: every argument is checked here, the rules are TimerService's. */
export function timerApi(timer: TimerService): TimerApi {
  return {
    running: async () => timer.running(),
    start: async (args) => {
      const { type, id, description } = timerStartSchema.parse(args)
      return timer.start({ type, id }, description)
    },
    stop: async () => timer.stop(),
    list: async (query) => timer.list(timeListQuerySchema.parse(query)),
    summary: async (target) => timer.summary(timerTargetSchema.parse(target)),
    create: async (input) => timer.create(timeRecordInputSchema.parse(input)),
    update: async (args) => {
      const { id, patch } = z.object({ id: idSchema, patch: timeRecordPatchSchema }).parse(args)
      return timer.update(id, patch)
    },
    remove: async (id) => timer.remove(idSchema.parse(id)),
    idleAnswer: async (args) =>
      timer.answerIdle(z.object({ discard: z.boolean() }).parse(args).discard)
  }
}
