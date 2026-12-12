import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm'
import { CARD_ON_LIVE_BOARD } from '../domains/boards'
import type { EntitySummary } from '@shared/domain/common'
import type { WeekMetric, WeekSection, WeekSnapshot, WeeklyReview } from '@shared/domain/review'
import { calendarItemRoute } from '@shared/domain/calendar'
import type { TimeByEntry } from '@shared/domain/time'
import { isOverdue } from '@shared/due'
import { fmtMoney } from '@shared/money'
import { boards, cards, weeklyReviews } from '../db/schema'
import { addDays, dayKey, startOfDay, startOfWeek } from '../core/util'
import { WeeklyReviewNumbers } from './weekly-review-numbers'
import { groupTimeBy } from './weekly-review-time'

/** The snapshot of a week and the review as the renderer gets it. */
export abstract class WeeklyReviewSnapshot extends WeeklyReviewNumbers {
  async snapshot(weekStart: number): Promise<WeekSnapshot> {
    const from = startOfWeek(weekStart)
    const to = addDays(from, 7) - 1
    const [cur, prev] = await Promise.all([
      this.numbers(from, to),
      this.numbers(addDays(from, -7), from - 1)
    ])
    const metric = (
      key: string,
      label: string,
      unit: WeekMetric['unit'] = 'count',
      better: WeekMetric['better'] = 'up'
    ): WeekMetric => ({
      key,
      label,
      value: cur[key],
      previous: prev[key],
      unit,
      better
    })
    const sections: WeekSection[] = [
      {
        id: 'work',
        title: 'Робота',
        metrics: [
          metric('cardsDone', 'Завдань закрито'),
          metric('checksDone', 'Пунктів чек-листів'),
          metric('minutes', 'Відпрацьовано', 'minutes'),
          metric('ideas', 'Нових ідей'),
          metric('notes', 'Нотаток')
        ]
      },
      {
        id: 'freelance',
        title: 'Фриланс',
        metrics: [
          metric('proposals', 'Відгуків'),
          metric('proposalReplies', 'Відповідей'),
          metric('contracts', 'Контрактів'),
          metric('credits', 'Конектів витрачено', 'count', 'down')
        ]
      },
      {
        id: 'jobs',
        title: 'Пошук роботи',
        metrics: [
          metric('applications', 'Відгуків на вакансії'),
          metric('appReplies', 'Відповідей'),
          metric('interviews', 'Співбесід'),
          metric('offers', 'Оферів')
        ]
      },
      {
        id: 'learning',
        title: 'Навчання',
        metrics: [
          metric('words', 'Повторень слів'),
          metric('questions', 'Питань відпрацьовано'),
          metric('bookmarksDone', 'Матеріалів опрацьовано')
        ]
      },
      { id: 'code', title: 'Код', metrics: [metric('commits', 'Комітів у локальних проєктах')] }
    ]

    const summaries = <T extends EntitySummary>(refs: T[]): T[] => refs.slice(0, 12)
    const doneCards = this.db
      .select({ id: cards.id, title: cards.title })
      .from(cards)
      .where(
        and(
          isNull(cards.deletedAt),
          CARD_ON_LIVE_BOARD,
          gte(cards.completedAt, from),
          lte(cards.completedAt, to)
        )
      )
      .all()
      .map((c): EntitySummary => ({ type: 'card', id: c.id, title: c.title }))
    const staleProposals = (await this.mods.freelance.proposalsApi().stale({ days: 3 })).map(
      (p): EntitySummary => ({
        type: 'proposal',
        id: p.id,
        title: p.jobTitle,
        subtitle: p.clientName || undefined
      })
    )
    const followUps = (await this.mods.jobs.api().followUps()).map((a): EntitySummary => ({
      type: 'application',
      id: a.id,
      title: a.title,
      subtitle: a.company || undefined
    }))
    const overdue = this.mods.boards
      .due({ from: 0, to: Date.now() })
      .filter((c) => isOverdue(c.dueAt, c.columnIsDone))
      .map((c): EntitySummary => ({
        type: 'card',
        id: c.id,
        title: c.title,
        subtitle: c.boardTitle
      }))
    // Regular payments due within the reviewed week (it may span two months), not the current month.
    const dueUntil = Math.min(to, Date.now())
    const months = [...new Set([dayKey(from).slice(0, 7), dayKey(to).slice(0, 7)])]
    const unpaid = months
      .flatMap((m) => this.mods.finance.subscriptionMonth(m))
      .filter((s) => !s.expenseId && s.dueAt >= from && s.dueAt <= dueUntil)
      // A regular payment is no entity of its own: the row opens the month on «Витрати», where it is marked paid.
      .map((s) => ({
        type: 'event' as const,
        id: s.id,
        title: `${s.title} · ${fmtMoney(s.amount, s.currency)}`,
        subtitle: 'Платіж не позначено',
        // Not «Подія»: the row borrows the event type only for its icon.
        kind: 'Регулярний платіж',
        route: `/finance/expenses?month=${dayKey(s.dueAt).slice(0, 7)}`
      }))
    // A week reviewed after it ended: what hangs is today's state (said with the date), and its «next week»
    // starts no earlier than today — nothing in the past is shown as coming.
    const built = Date.now()
    const ended = addDays(from, 7) <= built
    const nextFrom = Math.max(to + 1, startOfDay(built))
    const nextTo = addDays(from, 14) - 1
    const upcoming = (nextFrom <= nextTo ? this.mods.calendar.feed(nextFrom, nextTo) : [])
      .slice(0, 12)
      .map((i) => ({
        title: i.title,
        at: i.startAt,
        route: calendarItemRoute(i),
        allDay: i.allDay
      }))
    return {
      weekStart: dayKey(from),
      from,
      to,
      sections,
      money: this.money(from, to),
      pending: [
        { title: 'Відгуки без відповіді', items: summaries(staleProposals) },
        { title: 'Вакансії: нагадати про себе', items: summaries(followUps) },
        { title: 'Прострочені завдання', items: summaries(overdue) },
        { title: 'Неоплачені регулярні платежі', items: summaries(unpaid) }
      ].filter((g) => g.items.length),
      done: summaries(doneCards),
      upcoming,
      ...(ended ? { asOf: built } : {}),
      timeBy: this.timeBy(from, to)
    }
  }

  /** «Час за дошками й проєктами»: the week's minutes of every live owner, grouped (groupTimeBy). */
  protected timeBy(from: number, to: number): TimeByEntry[] {
    const owners = this.mods.time.minutesByOwner(from, to)
    const cardIds = owners.filter((o) => o.type === 'card').map((o) => o.id)
    const boardOf = new Map<string, { id: string; title: string }>()
    for (let i = 0; i < cardIds.length; i += 500)
      for (const r of this.db
        .select({ cardId: cards.id, id: boards.id, title: boards.title })
        .from(cards)
        .innerJoin(boards, eq(boards.id, cards.boardId))
        .where(inArray(cards.id, cardIds.slice(i, i + 500)))
        .all())
        boardOf.set(r.cardId, { id: r.id, title: r.title })
    const named = owners.filter((o) => o.type === 'project' || o.type === 'devProject')
    return groupTimeBy(owners, { boardOf, titles: this.mods.time.titlesOf(named) })
  }

  protected toReview(r: typeof weeklyReviews.$inferSelect, snapshot: WeekSnapshot): WeeklyReview {
    return {
      id: r.id,
      weekStart: r.weekStart,
      snapshot,
      summary: r.summary,
      plan: r.plan,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }
  }
}
