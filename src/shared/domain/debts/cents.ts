// Money rounding shared by the finance code.

/* ───────────── Ledger: the one source of the balance ───────────── */

export const r2 = (n: number): number => Math.round(n * 100) / 100

/** Below a cent the balance is 0: float sums of kopecks never leave «0,00 залишилось» open. */
export const CENT = 0.005
