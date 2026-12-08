/** The decisions of WindowManager that need no Electron: sizes, what is remembered, what closing does. */
import type { Rectangle } from 'electron'
import type { WindowState } from '../core/config-store'

type Size = Pick<Rectangle, 'width' | 'height'>

const MIN: Size = { width: 960, height: 640 }
export const QUICK_ADD_SIZE: Size = { width: 620, height: 360 }

/**
 * Windows rounds a window to whole physical pixels: at 125–175% it reads back a few pixels off what was asked for.
 * Saved as is, the main window grew after every start.
 */
const SCALE_DRIFT = 8

/** The minimum of the main window: never more than the screen has (175% on 1920×1080 leaves 589 of height). */
export function minSizeFor(workArea: Size): Size {
  return {
    width: Math.min(MIN.width, workArea.width),
    height: Math.min(MIN.height, workArea.height)
  }
}

/**
 * Size and position the main window opens with. A saved window taller than the screen is cut to it and moved to the
 * top, so its bottom controls stay on screen. Without `onScreen` the saved position is dropped (the OS centres).
 */
export function openingBounds(
  saved: WindowState,
  workArea: Rectangle,
  onScreen: boolean
): Size & { x?: number; y?: number } {
  const min = minSizeFor(workArea)
  const width = Math.max(saved.width, min.width)
  const wanted = Math.max(saved.height, min.height)
  const height = Math.min(wanted, workArea.height)
  if (!onScreen || saved.x === undefined || saved.y === undefined) return { width, height }
  return { x: saved.x, y: height < wanted ? workArea.y : saved.y, width, height }
}

/** What to remember: a maximised window keeps its normal bounds; a difference of a few pixels is not a resize. */
export function stateToSave(
  stored: WindowState,
  bounds: Rectangle,
  maximized: boolean
): WindowState {
  if (maximized) return { ...stored, maximized }
  const keep = (was: number, now: number): number =>
    Math.abs(now - was) <= SCALE_DRIFT ? was : now
  return {
    x: bounds.x,
    y: bounds.y,
    width: keep(stored.width, bounds.width),
    height: keep(stored.height, bounds.height),
    maximized
  }
}

/**
 * Where the quick-add popup opens. Position and size are set together: at a fractional scale a move alone
 * (setPosition) resized the popup, and it grew with every opening.
 */
export function quickAddBounds(workArea: Rectangle): Rectangle {
  return {
    x: Math.round(workArea.x + (workArea.width - QUICK_ADD_SIZE.width) / 2),
    y: Math.round(workArea.y + workArea.height * 0.22),
    ...QUICK_ADD_SIZE
  }
}

/**
 * What closing the main window does. `quit` is explicit: the hidden quick-add popup is a window too, so
 * «window-all-closed» never came once it had been opened. On macOS the app stays without windows.
 */
export function mainCloseAction(s: {
  closeToTray: boolean
  quitting: boolean
  platform: NodeJS.Platform
}): 'hide' | 'quit' | 'close' {
  if (s.quitting) return 'close'
  if (s.closeToTray) return 'hide'
  return s.platform === 'darwin' ? 'close' : 'quit'
}
