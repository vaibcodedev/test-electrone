/** Building blocks of the snapshot schemas (sections.ts, sections-finance.ts). */
import { z } from 'zod'

export const str = z.string()
export const num = z.number()
export const ts = z.number().int()
export const id = z.string().max(100)
/** Money per currency, e.g. `{ UAH: 1200, USD: 50 }`. */
export const money = z.record(z.string(), z.number())

export const record = {
  id,
  updatedAt: ts,
  /** Tag names. */
  tags: z.array(str)
}
