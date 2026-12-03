/** «Підсумки тижня → Час за дошками й проєктами»: how the week's minutes of every owner are grouped. */
import { describe, expect, it } from 'vitest'
import { groupTimeBy, type TimeNames } from '@main/services/weekly-review-time'

const names: TimeNames = {
  boardOf: new Map([
    ['c1', { id: 'b1', title: 'Сайт' }],
    ['c2', { id: 'b1', title: 'Сайт' }],
    ['c3', { id: 'b2', title: 'Особисте' }]
  ]),
  titles: new Map([
    ['project:p1', 'Магазин'],
    ['devProject:d1', 'vault']
  ])
}

describe('groupTimeBy', () => {
  it('cards count for their board, projects for themselves, every run for «Чек-листи»', () => {
    expect(
      groupTimeBy(
        [
          { type: 'card', id: 'c1', minutes: 30 },
          { type: 'card', id: 'c2', minutes: 45 },
          { type: 'card', id: 'c3', minutes: 10 },
          { type: 'project', id: 'p1', minutes: 120 },
          { type: 'devProject', id: 'd1', minutes: 50 },
          { type: 'checklist', id: 'r1', minutes: 15 },
          { type: 'checklist', id: 'r2', minutes: 20 }
        ],
        names
      )
    ).toEqual([
      { key: 'project:p1', label: 'Магазин', minutes: 120 },
      { key: 'board:b1', label: 'Сайт', minutes: 75 },
      { key: 'devProject:d1', label: 'vault', minutes: 50 },
      { key: 'checklists', label: 'Чек-листи', minutes: 35 },
      { key: 'board:b2', label: 'Особисте', minutes: 10 }
    ])
  })

  it('an owner without a name or board goes to «Інше»; empty groups are left out', () => {
    expect(
      groupTimeBy(
        [
          { type: 'card', id: 'lost', minutes: 5 },
          { type: 'project', id: 'gone', minutes: 7 },
          { type: 'card', id: 'c1', minutes: 0 }
        ],
        names
      )
    ).toEqual([{ key: 'other', label: 'Інше', minutes: 12 }])
  })

  it('equal minutes: by name', () => {
    expect(
      groupTimeBy(
        [
          { type: 'card', id: 'c3', minutes: 10 },
          { type: 'card', id: 'c1', minutes: 10 }
        ],
        names
      ).map((g) => g.label)
    ).toEqual(['Особисте', 'Сайт'])
  })
})
