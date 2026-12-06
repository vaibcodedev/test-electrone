/** The headline of the home «Сьогодні» tile counts the same tasks as its «зроблено/усього» badge. */
import { describe, expect, it } from 'vitest'
import { headline } from '@/domains/dashboard/model/today'

describe('headline', () => {
  it('counts the late tasks with today’s: 3 today and 1 late are the badge’s 4', () => {
    expect(headline(3, 1, 4)).toBe('4 завдання на сьогодні')
  })

  it('done tasks are not counted', () => {
    expect(headline(1, 0, 5)).toBe('1 завдання на сьогодні')
  })

  it('only late ones left', () => {
    expect(headline(0, 2, 3)).toBe('2 завдання прострочено')
  })

  it('nothing open', () => {
    expect(headline(0, 0, 2)).toBe('Усе зроблено')
    expect(headline(0, 0, 0)).toBe('Вільний день')
  })
})
