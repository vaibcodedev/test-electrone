import type { ReactNode } from 'react'
import { reducedMotion } from '@/lib/motion/motion'

/** How long a switch A → B keeps A on screen while B loads; a record that never arrives (deleted) lets go. */
export const HOLD_MS = 1000
export const NOTHING_HELD = { node: null as ReactNode, open: null as string | null }
/** The closing pane's exit motion (`--animate-pane-out`, 0.16s); nothing to wait for when motion is reduced. */
export const exitMs = (): number => (reducedMotion() ? 0 : 160)
/** Every parent is a flex box: auto lets the group stretch / grow into it, negative margins included. */
export const FILL = { width: 'auto', height: 'auto' } as const
