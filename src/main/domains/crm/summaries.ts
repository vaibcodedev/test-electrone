import { and, count, inArray, isNull } from 'drizzle-orm'
import {
  afterFee,
  type Client,
  type ClientSummary,
  type Currency,
  type Project,
  type ProjectSummary
} from '@shared/domain/crm'
import { clients, credentials, payments, platforms, projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { ModuleContext } from '../context'
import { addMoney, monthsBilled, round2, toPayment, type Money, type ProjectRepo } from './shared'
import type { CrmTimer } from './time'

/** Money math per project (earned, paid, outstanding, effective rate) and its roll-up per client. */
export class CrmSummaries {
  constructor(
    private readonly m: ModuleContext,
    private readonly projectRepo: ProjectRepo,
    private readonly timer: Pick<CrmTimer, 'recordsOf'>
  ) {}

  private get db(): Orm {
    return this.m.db.orm
  }

  projects(list: Project[]): ProjectSummary[] {
    if (!list.length) return []
    const ids = list.map((p) => p.id)
    const times = this.timer.recordsOf('project', ids)
    const pays = this.db.select().from(payments).where(inArray(payments.projectId, ids)).all()
    const clientIds = [...new Set(list.map((p) => p.clientId).filter((x): x is string => !!x))]
    const clientNames = new Map(
      clientIds.length
        ? this.db
            .select({ id: clients.id, name: clients.name })
            .from(clients)
            // A client in the trash is gone from the project too (as from the client list).
            .where(and(inArray(clients.id, clientIds), isNull(clients.deletedAt)))
            .all()
            .map((c) => [c.id, c.name])
        : []
    )
    const platformRows = this.db
      .select({ id: platforms.id, name: platforms.name, fee: platforms.defaultFeePercent })
      .from(platforms)
      .all()
    const platformById = new Map(platformRows.map((x) => [x.id, x]))
    const ownCredentials = new Map(
      this.db
        .select({ projectId: credentials.projectId, n: count() })
        .from(credentials)
        .where(inArray(credentials.projectId, ids))
        .groupBy(credentials.projectId)
        .all()
        .map((r) => [r.projectId, r.n])
    )
    return list.map((p) => {
      const platform = p.platformId ? platformById.get(p.platformId) : undefined
      const effectiveFeePercent = p.feePercent ?? platform?.fee ?? 0
      const mine = times.filter((t) => t.entityId === p.id)
      const trackedMinutes = mine.reduce((s, t) => s + t.minutes, 0)
      const billableMinutes = mine.filter((t) => t.billable).reduce((s, t) => s + t.minutes, 0)
      // Payments in every currency, never converted: the project-currency part drives the progress, «Залишилося
      // отримати» and the rate; the rest is shown beside it (`paid`), so «Оплачено» is never «ще немає оплат».
      const allPays = pays.filter((x) => x.projectId === p.id).map(toPayment)
      const myPays = allPays.filter((x) => x.currency === p.currency)
      const overdue = allPays.filter((x) => x.overdue)
      const paid: Money = {}
      const netPaid: Money = {}
      const overdueBy: Money = {}
      for (const x of allPays) {
        if (x.status === 'paid') {
          addMoney(paid, x.currency, x.amount)
          // The fee fixed when it was paid; an older stage without one — the fee now.
          addMoney(netPaid, x.currency, afterFee(x.amount, x.feePercent ?? effectiveFeePercent).net)
        }
        if (x.overdue) addMoney(overdueBy, x.currency, x.amount)
      }
      const paidAmount = round2(paid[p.currency] ?? 0)
      const openAmount = myPays
        .filter((x) => x.status === 'expected' || x.status === 'invoiced')
        .reduce((s, x) => s + x.amount, 0)
      const retainerMonths =
        p.billing === 'retainer'
          ? monthsBilled(p.startAt ?? p.createdAt, p.dueAt, p.status, Date.now(), p.updatedAt, p)
          : 0
      const earnedAmount = round2(
        p.billing === 'hourly'
          ? (billableMinutes / 60) * p.rate
          : p.billing === 'fixed'
            ? p.fixedPrice
            : p.billing === 'retainer'
              ? p.fixedPrice * retainerMonths
              : 0
      )
      // A cancelled fixed project won't get the rest of its price, and a potential one («lead») owes nothing yet: only
      // their open stages are still awaited.
      const outstandingAmount =
        p.billing === 'none'
          ? 0
          : p.status === 'lead' || (p.billing === 'fixed' && p.status === 'cancelled')
            ? round2(openAmount)
            : Math.max(0, round2(earnedAmount - paidAmount), round2(openAmount))
      // A fixed project in progress: its price is not earned yet (more hours will come) — the rate is from what was paid.
      const rateBase = p.billing === 'fixed' && p.status !== 'done' ? paidAmount : earnedAmount
      const effectiveRate =
        trackedMinutes >= 30 && rateBase > 0 ? round2(rateBase / (trackedMinutes / 60)) : null
      return {
        ...p,
        clientName: p.clientId ? (clientNames.get(p.clientId) ?? null) : null,
        credentialCount: ownCredentials.get(p.id) ?? 0,
        platformName: platform?.name ?? null,
        effectiveFeePercent,
        netPaid,
        trackedMinutes,
        earnedAmount,
        effectiveRate,
        retainerMonths,
        paidAmount,
        paid,
        outstandingAmount,
        overduePayments: overdue.length,
        overdue: overdueBy
      }
    })
  }

  clients(list: Client[]): ClientSummary[] {
    if (!list.length) return []
    const ids = list.map((c) => c.id)
    const projectsOf = this.projects(this.projectRepo.listWhere([inArray(projects.clientId, ids)]))
    const ownCredentials = new Map(
      this.db
        .select({ clientId: credentials.clientId, n: count() })
        .from(credentials)
        .where(inArray(credentials.clientId, ids))
        .groupBy(credentials.clientId)
        .all()
        .map((r) => [r.clientId, r.n])
    )
    return list.map((c) => {
      const mine = projectsOf.filter((p) => p.clientId === c.id)
      // Per currency over all the client's projects — the same sums as the project pages and the CRM overview.
      const paid: Money = {}
      const outstanding: Money = {}
      const overdue: Money = {}
      for (const p of mine) {
        for (const [cur, v] of Object.entries(p.paid) as [Currency, number][])
          addMoney(paid, cur, v)
        for (const [cur, v] of Object.entries(p.overdue) as [Currency, number][])
          addMoney(overdue, cur, v)
        if (p.outstandingAmount > 0) addMoney(outstanding, p.currency, p.outstandingAmount)
      }
      return {
        ...c,
        projectCount: mine.length,
        activeProjectCount: mine.filter((p) => p.status === 'active').length,
        trackedMinutes: mine.reduce((s, p) => s + p.trackedMinutes, 0),
        paid,
        outstanding,
        overduePayments: mine.reduce((s, p) => s + p.overduePayments, 0),
        overdue,
        credentialCount: ownCredentials.get(c.id) ?? 0
      }
    })
  }
}
