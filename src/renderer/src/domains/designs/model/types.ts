/** idle — nothing tried in this pane yet; busy — extracting; failed — tried and got no colours. */
export type PaletteState = 'idle' | 'busy' | 'failed'

/** Neighbours in the gallery for ← / → (DesignDialog); null at either end. */
export interface DesignNav {
  prev: string | null
  next: string | null
  go: (id: string | null) => void
}
