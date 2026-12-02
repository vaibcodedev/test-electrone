/** Gallery rows, labels and colour distance. */

import { type DesignKind } from '@shared/domain/designs'
import { designs, moodboards, uiComponents } from '../../db/schema'

export type ComponentRow = typeof uiComponents.$inferSelect

export type DesignRow = typeof designs.$inferSelect

export type MoodboardRow = typeof moodboards.$inferSelect

export const DESIGN_KIND_LABEL: Record<DesignKind, string> = {
  site: 'Сайт',
  landing: 'Лендинг',
  shop: 'Магазин',
  app: 'Застосунок',
  dashboard: 'Дашборд',
  other: 'Інше'
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Perceptual-ish distance; ~60 means "same color family". */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  const rm = (r1 + r2) / 2
  return Math.sqrt(
    (2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2
  )
}
