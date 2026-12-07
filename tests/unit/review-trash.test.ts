import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeeklyReviewService } from '@main/services/weekly-review-service'
import { weeklyReviews } from '@main/db/schema'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

describe('a frozen week and the trash', () => {
  let v: Vault
  beforeEach(() => {
    v = openVault()
  })
  afterEach(() => v.close())

  it('drops records deleted since from «Висить» and «Зроблено», keeps rows with their own page', async () => {
    const item = (id: string): object => ({ type: 'application', id, title: id })
    const payment = { type: 'event', id: 'sub', title: 'Хостинг', route: '/finance/expenses' }
    v.db.orm
      .insert(weeklyReviews)
      .values({
        id: 'w1',
        weekStart: '2026-01-05',
        snapshot: {
          pending: [
            { title: 'Вакансії', items: [item('gone')] },
            { title: 'Платежі', items: [payment] }
          ],
          done: [item('gone')],
          sections: [],
          upcoming: []
        },
        summary: '',
        plan: '',
        createdAt: 1,
        updatedAt: 1
      })
      .run()
    const review = new WeeklyReviewService(v.db, {
      registry: { liveIds: () => new Set<string>() }
    } as never)

    const { snapshot } = await review.get('2026-01-05')

    expect(snapshot.pending.map((g) => g.title)).toEqual(['Платежі'])
    expect(snapshot.done).toEqual([])
  })
})
