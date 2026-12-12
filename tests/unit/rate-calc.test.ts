/** «Калькулятор ставки»: a fee or tax is capped under 100 % — the rate never jumps ×100 from a floor. */
import { describe, expect, it } from 'vitest'
import { calculateRate, rateCalcSchema, RATE_PERCENT_MAX } from '@shared/domain/finance'

const base = {
  targetNet: 3000,
  hoursPerWeek: 40,
  billableShare: 100,
  feePercent: 0,
  withdrawalFeePercent: 0,
  taxPercent: 0,
  monthlyExpenses: 0,
  vacationWeeks: 4
}

describe('calculateRate', () => {
  it('a fee of 50 % doubles what is needed', () => {
    expect(calculateRate({ ...base, feePercent: 50 }).grossNeeded).toBe(6000)
  })

  it('refuses 100 % and counts a stored 100 % as 99', () => {
    expect(rateCalcSchema.safeParse({ ...base, feePercent: 100 }).success).toBe(false)
    expect(rateCalcSchema.safeParse({ ...base, feePercent: RATE_PERCENT_MAX }).success).toBe(true)
    expect(calculateRate({ ...base, feePercent: 100 }).grossNeeded).toBe(
      calculateRate({ ...base, feePercent: 99 }).grossNeeded
    )
  })
})
