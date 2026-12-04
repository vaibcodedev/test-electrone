/** Chips «Фриланс» / «Вакансії» of the templates page: shown only when they filter. */
import { describe, expect, it } from 'vitest'
import { directionOptions } from '@/domains/freelance/model/direction-options'

const of = (
  ...purposes: ('freelance' | 'jobs' | 'any')[]
): { purpose: (typeof purposes)[number] }[] => purposes.map((purpose) => ({ purpose }))

describe('directionOptions', () => {
  it('counts «Будь-де» in both directions', () => {
    expect(directionOptions(of('freelance', 'jobs', 'any'), undefined)).toEqual([
      { value: 'freelance', count: 2 },
      { value: 'jobs', count: 2 }
    ])
  })

  it('leaves out a direction that would show every template', () => {
    expect(directionOptions(of('freelance', 'freelance', 'any'), undefined)).toEqual([
      { value: 'jobs', count: 1 }
    ])
  })

  it('offers nothing when no direction filters', () => {
    expect(directionOptions(of('any', 'any'), undefined)).toEqual([])
    expect(directionOptions(of('freelance'), undefined)).toEqual([])
  })

  it('keeps the chosen one even when it filters nothing', () => {
    expect(directionOptions(of('any'), 'jobs')).toEqual([{ value: 'jobs', count: 1 }])
  })
})
