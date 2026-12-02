import type { RateCalcInput } from '@shared/domain/finance'

/** «Калькулятор ставки» keeps its inputs on this computer; finance plans read them for «≈ N годин». */
export const RATE_CALC_KEY = 'vault-rate-calc'

export const RATE_CALC_DEFAULTS: RateCalcInput = {
  targetNet: 3000,
  hoursPerWeek: 40,
  billableShare: 65,
  feePercent: 10,
  withdrawalFeePercent: 2,
  taxPercent: 5,
  monthlyExpenses: 0,
  vacationWeeks: 4
}

/** The saved inputs (`saved: false` — the defaults: the calculator was never filled). */
export function loadRateCalc(): { input: RateCalcInput; saved: boolean } {
  try {
    const raw = localStorage.getItem(RATE_CALC_KEY)
    if (raw)
      return {
        input: { ...RATE_CALC_DEFAULTS, ...(JSON.parse(raw) as Partial<RateCalcInput>) },
        saved: true
      }
  } catch {
    /* ignore broken storage */
  }
  return { input: RATE_CALC_DEFAULTS, saved: false }
}
