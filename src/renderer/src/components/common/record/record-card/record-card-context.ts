import { createContext, useContext, type HTMLAttributes } from 'react'
import type { RecordCardAccent, RecordCardDensity, RecordCardLayout } from './record-card-model'

export interface RecordCardState {
  layout: RecordCardLayout
  accent: RecordCardAccent
  density: RecordCardDensity
  /** No fill, a hairline: what sits inside can't lean on the card's paper. */
  archived: boolean
  /** The record open beside the list: `aria-current` on the title control and a visible mark. */
  selected: boolean
}

export const RecordCardContext = createContext<RecordCardState>({
  layout: 'stack',
  accent: 'paper',
  density: 'default',
  archived: false,
  selected: false
})

/** The card around a slot: layout and surface decide type, clamps and tones. */
export function useRecordCard(): RecordCardState {
  return useContext(RecordCardContext)
}

/**
 * Drag handle of a sortable card (SortableRecordCard): dnd-kit's listeners and its screen reader hints go on the
 * title control, the card's only focusable element — no second tab stop and no button around a link.
 */
export type CardDragHandle = HTMLAttributes<HTMLElement>

export const CardDragContext = createContext<CardDragHandle | null>(null)
