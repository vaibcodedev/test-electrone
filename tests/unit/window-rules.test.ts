/** Window sizes at fractional scale, what is remembered, what closing the main window does, tray titles. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  type Handler = (e: { preventDefault: () => void }) => void
  class FakeWindow {
    static made: FakeWindow[] = []
    handlers = new Map<string, Handler[]>()
    calls: string[] = []
    maximized = false
    webContents = {
      session: { availableSpellCheckerLanguages: [], setSpellCheckerLanguages: () => undefined },
      setWindowOpenHandler: () => undefined,
      on: () => undefined,
      once: () => undefined,
      isLoading: () => false,
      send: () => undefined
    }
    constructor(readonly options: Record<string, unknown>) {
      FakeWindow.made.push(this)
    }
    on(name: string, fn: Handler): this {
      this.handlers.set(name, [...(this.handlers.get(name) ?? []), fn])
      return this
    }
    once = this.on
    emit(name: string): boolean {
      let prevented = false
      for (const fn of this.handlers.get(name) ?? [])
        fn({ preventDefault: () => (prevented = true) })
      return prevented
    }
    /** What the title-bar ✕ does: 'close', then 'closed' unless prevented. */
    close(): void {
      if (!this.emit('close')) this.emit('closed')
    }
    maximize(): void {
      this.calls.push('maximize')
      this.maximized = true
    }
    show(): void {
      this.calls.push('show')
    }
    hide(): void {
      this.calls.push('hide')
    }
    focus = (): void => undefined
    setBounds = (): void => undefined
    loadURL(): Promise<void> {
      return Promise.resolve()
    }
    isDestroyed = (): boolean => false
    isMinimized = (): boolean => false
    isMaximized = (): boolean => this.maximized
    getNormalBounds = (): object => ({ x: 10, y: 10, width: 1200, height: 800 })
  }
  const workArea = { x: 0, y: 0, width: 1536, height: 824 }
  return {
    FakeWindow,
    quit: vi.fn(),
    screen: {
      getAllDisplays: () => [{ workArea }],
      getCursorScreenPoint: () => ({ x: 0, y: 0 }),
      getDisplayNearestPoint: () => ({ workArea }),
      getPrimaryDisplay: () => ({ workArea }),
      getDisplayMatching: () => ({ workArea }),
      on: () => undefined,
      removeListener: () => undefined
    }
  }
})

vi.mock('electron', () => ({
  app: { on: () => undefined, quit: h.quit, isPackaged: true },
  BrowserWindow: h.FakeWindow,
  Menu: {},
  nativeImage: {},
  Tray: class {},
  Notification: class {},
  nativeTheme: { on: () => undefined, shouldUseDarkColors: false },
  screen: h.screen
}))
vi.mock('@electron-toolkit/utils', () => ({ is: { dev: false } }))
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { WindowManager } = await import('@main/system/window-manager')
const { trayTitle } = await import('@main/system/tray')
const { mainCloseAction, minSizeFor, openingBounds, quickAddBounds, stateToSave } =
  await import('@main/system/window-rules')

/** 1920×1080 at 175%. */
const SMALL = { x: 0, y: 0, width: 1098, height: 589 }
const BIG = { x: 0, y: 0, width: 1920, height: 1030 }
const stored = { x: 60, y: 40, width: 1001, height: 651, maximized: false }

describe('window sizes', () => {
  it('мінімум не більший за робочу область', () => {
    expect(minSizeFor(BIG)).toEqual({ width: 960, height: 640 })
    expect(minSizeFor(SMALL)).toEqual({ width: 960, height: 589 })
  })

  it('вікно, вище за екран, обрізається й стає вгорі', () => {
    expect(openingBounds({ ...stored, height: 860 }, SMALL, true)).toEqual({
      x: 60,
      y: 0,
      width: 1001,
      height: 589
    })
    expect(openingBounds(stored, BIG, true)).toEqual({ x: 60, y: 40, width: 1001, height: 651 })
    expect(openingBounds(stored, BIG, false)).toEqual({ width: 1001, height: 651 })
  })

  it('різниця від округлення масштабу не накопичується між запусками', () => {
    let state = stored
    for (let i = 0; i < 8; i++)
      state = {
        ...state,
        ...stateToSave(state, { x: 60, y: 40, width: state.width + 6, height: 643 }, false)
      }
    expect(state).toEqual(stored)
  })

  it('справжня зміна розміру зберігається, кожна сторона окремо', () => {
    expect(stateToSave(stored, { x: 5, y: 6, width: 1400, height: 656 }, false)).toEqual({
      x: 5,
      y: 6,
      width: 1400,
      height: 651,
      maximized: false
    })
    expect(stateToSave(stored, { x: 60, y: 40, width: 992, height: 660 }, false)).toMatchObject({
      width: 992,
      height: 660
    })
  })

  it('розгорнуте вікно лишає звичайні межі', () => {
    expect(stateToSave(stored, { x: 0, y: 0, width: 1536, height: 824 }, true)).toEqual({
      ...stored,
      maximized: true
    })
  })

  it('швидке додавання щоразу того самого розміру, по центру', () => {
    expect(quickAddBounds({ x: 1536, y: 0, width: 1920, height: 1030 })).toEqual({
      x: 2186,
      y: 227,
      width: 620,
      height: 360
    })
  })
})

describe('closing the main window', () => {
  it('у трей, вихід або просто закриття', () => {
    const at = (
      closeToTray: boolean,
      quitting: boolean,
      platform: NodeJS.Platform = 'win32'
    ): string => mainCloseAction({ closeToTray, quitting, platform })
    expect(at(true, false)).toBe('hide')
    expect(at(false, false)).toBe('quit')
    expect(at(true, true)).toBe('close')
    expect(at(false, false, 'darwin')).toBe('close')
  })
})

describe('WindowManager', () => {
  const config = {
    windowState: { width: 1360, height: 800, maximized: false },
    settings: { closeToTray: false }
  }
  const make = (): InstanceType<typeof WindowManager> =>
    new WindowManager(
      config as never,
      { emit: () => undefined } as never,
      '',
      'main',
      { attach: () => undefined } as never,
      {} as never
    )

  beforeEach(() => {
    h.quit.mockClear()
    h.FakeWindow.made = []
    config.windowState = { width: 1360, height: 800, maximized: false }
    config.settings.closeToTray = false
  })

  it('без «у трей» закриття вікна завершує Vault, хоч схована форма й жива', () => {
    const windows = make()
    windows.createMain({ show: true })
    windows.showQuickAdd()
    h.FakeWindow.made[0].close()
    expect(h.quit).toHaveBeenCalledTimes(1)
  })

  it('з «у трей» вікно ховається', () => {
    config.settings.closeToTray = true
    make().createMain({ show: true })
    h.FakeWindow.made[0].close()
    expect(h.quit).not.toHaveBeenCalled()
    expect(h.FakeWindow.made[0].calls).toContain('hide')
  })

  it('вікно, знищене самим застосунком (перезапуск профілю), не завершує його', () => {
    make().createMain({ show: true })
    h.FakeWindow.made[0].emit('closed')
    expect(h.quit).not.toHaveBeenCalled()
  })

  it('запуск у трей: розгортається при першому показі, а не одразу', () => {
    config.windowState = { width: 1360, height: 800, maximized: true }
    const windows = make()
    windows.createMain({ show: false })
    const win = h.FakeWindow.made[0]
    expect(win.calls).toEqual([])
    // Quit from the tray before the window was ever opened: it stays «maximised».
    win.emit('maximize')
    expect(config.windowState.maximized).toBe(true)
    windows.showMain()
    windows.showMain()
    expect(win.calls).toEqual(['maximize', 'show', 'show'])
  })
})

describe('tray', () => {
  it('довга назва скорочується, щоб час лишався в підказці', () => {
    expect(trayTitle('Сайт')).toBe('Сайт')
    const short = trayTitle('дуже довга назва '.repeat(10))
    expect(Array.from(short).length).toBeLessThanOrEqual(60)
    expect(short.endsWith('…')).toBe(true)
    expect(`Vault · тест · ⏱ ${short} 100:00:00`.length).toBeLessThan(127)
  })
})
