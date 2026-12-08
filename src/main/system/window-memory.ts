import { screen, type BrowserWindow } from 'electron'
import type { ConfigStore } from '../core/config-store'
import { minSizeFor, stateToSave } from './window-rules'

/**
 * Remembers the main window's place and keeps its minimum within the screen it is on.
 * Returns the immediate save (for 'close'); `maximizePending` — maximised, but not shown yet.
 */
export function rememberWindow(
  win: BrowserWindow,
  config: ConfigStore,
  initialMin: { width: number; height: number },
  maximizePending: () => boolean
): () => void {
  let min = initialMin
  const fitMinimum = (): void => {
    if (win.isDestroyed()) return
    const next = minSizeFor(screen.getDisplayMatching(win.getBounds()).workArea)
    if (next.width === min.width && next.height === min.height) return
    min = next
    win.setMinimumSize(min.width, min.height)
  }
  const save = (): void => {
    if (win.isDestroyed() || win.isMinimized()) return
    config.windowState = stateToSave(
      config.windowState,
      win.getNormalBounds(),
      maximizePending() || win.isMaximized()
    )
  }
  let saveTimer: NodeJS.Timeout | null = null
  const debounced = (): void => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      fitMinimum()
      save()
    }, 400)
  }
  win.on('resize', debounced)
  win.on('move', debounced)
  win.on('maximize', save)
  win.on('unmaximize', save)
  screen.on('display-metrics-changed', fitMinimum)
  win.on('closed', () => screen.removeListener('display-metrics-changed', fitMinimum))
  return save
}
