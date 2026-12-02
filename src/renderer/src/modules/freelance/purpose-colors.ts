import { PALETTE } from '@shared/colors'
import type { TemplatePurpose } from '@shared/domain/freelance'

/** «Для чого» colours: swatches of the shared palette, never lime (the screen's one accent). */
export const PURPOSE_COLOR: Record<TemplatePurpose, string> = {
  freelance: PALETTE[1],
  jobs: PALETTE[2],
  any: PALETTE[7]
}
