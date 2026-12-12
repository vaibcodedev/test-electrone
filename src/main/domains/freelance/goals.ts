import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { GoalsApi } from '@shared/api'
import { afterFee, type Currency } from '@shared/domain/crm'
import {
  goalInputSchema,
  goalPatchSchema,
  type Goal,
  type GoalMetric,
  type GoalPeriod,
  type GoalProgress
} from '@shared/domain/freelance'
import { goals, payments, platforms, projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import { addDays, newId, now, NotFoundError, startOfMonth, startOfWeek } from '../../core/util'
import { idArg, updateArgs, type ModuleContext } from '../context'
import type { ProposalStats } from './stats'

/** Weekly/monthly goals (proposals, replies, contracts, rates, net income) with their progress. */
export class Goals {
  constructor(
    private readonly m: ModuleContext,
    private readonly proposalStats: ProposalStats
  ) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  private periodRange(period: GoalPeriod, at = now()): [number, number] {
    if (period === 'week') return [startOfWeek(at), addDays(startOfWeek(at), 7) - 1]
    const start = startOfMonth(at)
    const d = new Date(start)
    return [start, new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - 1]
  }

  /**
   * Net paid (after the fee fixed when each stage was paid) in range, in the goal's own currency only: amounts in other
   * currencies are never converted or added. Like Фінанси, a project in the trash counts until it is deleted for good.
   */
  private netIncome(
    from: number,
    to: number,
    platformId: string | null,
    currency: Currency
  ): number {
    const rows = this.db
      .select({
        amount: payments.amount,
        paidFee: payments.feePercent,
        fee: projects.feePercent,
        platformFee: platforms.defaultFeePercent
      })
      .from(payments)
      .innerJoin(projects, eq(projects.id, payments.projectId))
      .leftJoin(platforms, eq(platforms.id, projects.platformId))
      .where(
        and(
          eq(payments.status, 'paid'),
          eq(payments.currency, currency),
          gte(payments.paidAt, from),
          lte(payments.paidAt, to),
          platformId ? eq(projects.platformId, platformId) : undefined
        )
      )
      .all()
    let sum = 0
    for (const r of rows) sum += afterFee(r.amount, r.paidFee ?? r.fee ?? r.platformFee ?? 0).net
    return Math.round(sum * 100) / 100
  }

  private metricValue(g: Goal, from: number, to: number): number {
    const { metric, platformId } = g
    if (metric === 'net_income') return this.netIncome(from, to, platformId, g.currency)
    const f = this.proposalStats.stats({ from, to, platformId: platformId ?? undefined }).totals
    const value = {
      proposals: f.sent,
      replies: f.replied,
      contracts: f.hired,
      reply_rate: f.replyRate,
      hire_rate: f.hireRate
    }[metric]
    return value
  }

  api(): GoalsApi {
    const toGoal = (r: typeof goals.$inferSelect): Goal => ({
      ...r,
      metric: r.metric as GoalMetric,
      period: r.period as GoalPeriod,
      currency: r.currency as Currency
    })
    return {
      list: async () =>
        this.db.select().from(goals).orderBy(asc(goals.createdAt)).all().map(toGoal),
      progress: async (args) => {
        const { platformId } = z.object({ platformId: idArg.optional() }).parse(args ?? {})
        return this.db
          .select()
          .from(goals)
          .where(eq(goals.active, true))
          .all()
          .map(toGoal)
          .filter((g) => !platformId || g.platformId === null || g.platformId === platformId)
          .map((g): GoalProgress => {
            const [periodStart, periodEnd] = this.periodRange(g.period)
            const current = this.metricValue(g, periodStart, periodEnd)
            return {
              ...g,
              current,
              ratio: g.target ? Math.min(1, current / g.target) : 0,
              periodStart,
              periodEnd
            }
          })
      },
      create: async (input) => {
        const data = goalInputSchema.parse(input)
        const row = this.db
          .insert(goals)
          .values({ ...data, id: newId(), createdAt: now() })
          .returning()
          .get()
        return toGoal(row)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(goalPatchSchema).parse(args)
        const row = this.db.update(goals).set(patch).where(eq(goals.id, id)).returning().get()
        if (!row) throw new NotFoundError('Ціль', id)
        return toGoal(row)
      },
      remove: async (id) => {
        this.db
          .delete(goals)
          .where(eq(goals.id, idArg.parse(id)))
          .run()
      }
    }
  }
}
