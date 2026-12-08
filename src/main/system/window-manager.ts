import { app, BrowserWindow, nativeTheme, screen, type Rectangle } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { ConfigStore } from '../core/config-store'
import type { Outside } from '../core/outside'
import type { EventBus } from '../core/event-bus'
import { PROFILE_ARG_PREFIX, type ProfileKind } from '@shared/domain/sandbox'
import type { TextMenuController } from './text-menu'
import { keepOutOfSight } from './test-windows'
import {
  mainCloseAction,
  minSizeFor,
  openingBounds,
  QUICK_ADD_SIZE,
  quickAddBounds
} from './window-rules'
import { rememberWindow } from './window-memory'

const OVERLAY = {
  light: { color: '#d9ddd3', symbolColor: '#1a1c17' },
  dark: { color: '#0d0e0c', symbolColor: '#e9ebe4' }
}

/** «Тестовий режим»: the sand frame of globals.css (`[data-profile='sandbox']`), so the window buttons match. */
const OVERLAY_SANDBOX = {
  light: { color: '#e6dbc0', symbolColor: '#1a1c17' },
  dark: { color: '#120e06', symbolColor: '#e9ebe4' }
}

/** Loads a renderer route in a window (dev server in dev, app:// in production). */
function loadRoute(win: BrowserWindow, route: string): void {
  const hash = route.startsWith('/') ? route : `/${route}`
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/index.html#${hash}`)
  } else {
    void win.loadURL(`app://renderer/index.html#${hash}`)
  }
}

function isVisibleOnSomeDisplay(b: Rectangle): boolean {
  return screen.getAllDisplays().some(({ workArea: d }) => {
    const overlapX = Math.min(b.x + b.width, d.x + d.width) - Math.max(b.x, d.x)
    const overlapY = Math.min(b.y + b.height, d.y + d.height) - Math.max(b.y, d.y)
    return overlapX > 120 && overlapY > 80
  })
}

/** Creates and owns the main window and the quick-add popup. */
export class WindowManager {
  main: BrowserWindow | null = null
  quickAdd: BrowserWindow | null = null
  quitting = false
  /** The main window started hidden and was closed maximised last time: maximised when first shown. */
  private maximizeOnShow: BrowserWindow | null = null

  constructor(
    private readonly config: ConfigStore,
    private readonly bus: EventBus,
    private readonly icon: string,
    private readonly profile: ProfileKind,
    private readonly textMenu: TextMenuController,
    private readonly outside: Outside
  ) {
    app.on('before-quit', () => {
      this.quitting = true
    })
    nativeTheme.on('updated', () => {
      this.shownTheme = null
      this.applyOverlay()
    })
  }

  /**
   * UI is Ukrainian: spellcheck Ukrainian + English (Windows/Linux; macOS detects the language itself).
   * Unknown codes throw, so only languages the runtime actually has are passed.
   */
  private setSpellcheck(win: BrowserWindow): void {
    if (process.platform === 'darwin') return
    const ses = win.webContents.session
    const langs = ['uk', 'en-US'].filter((l) => ses.availableSpellCheckerLanguages.includes(l))
    if (langs.length) ses.setSpellCheckerLanguages(langs)
  }

  private secure(win: BrowserWindow): void {
    keepOutOfSight(win)
    this.setSpellcheck(win)
    // Right click on text: Vault's own menu (components/common/text-menu), spelling included.
    this.textMenu.attach(win.webContents)
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) void this.outside.openExternal(url)
      return { action: 'deny' }
    })
    win.webContents.on('will-navigate', (event, url) => {
      const allowed =
        url.startsWith('app://renderer/') ||
        (is.dev && url.startsWith(process.env['ELECTRON_RENDERER_URL'] ?? '\0'))
      if (!allowed) {
        event.preventDefault()
        if (/^https?:\/\//i.test(url)) void this.outside.openExternal(url)
      }
    })
    win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  }

  private webPreferences(): Electron.WebPreferences {
    return {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
      // The preload reads it into window.vault.profile (sandboxed preloads still get process.argv).
      additionalArguments: [`${PROFILE_ARG_PREFIX}${this.profile}`]
    }
  }

  /** Last theme the renderer reported; it wins over nativeTheme because it is what the user actually sees. */
  private shownTheme: 'light' | 'dark' | null = null

  applyOverlay(theme?: 'light' | 'dark'): void {
    if (theme) this.shownTheme = theme
    if (!this.main || this.main.isDestroyed() || process.platform === 'darwin') return
    const dark =
      (this.shownTheme ?? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light')) === 'dark'
    const palette = dark ? this.overlay.dark : this.overlay.light
    try {
      this.main.setTitleBarOverlay({ ...palette, height: 44 })
    } catch {
      /* overlay not enabled */
    }
    this.main.setBackgroundColor(palette.color)
  }

  private get overlay(): typeof OVERLAY {
    return this.profile === 'sandbox' ? OVERLAY_SANDBOX : OVERLAY
  }

  createMain(opts: { show: boolean }): BrowserWindow {
    const saved = this.config.windowState
    const onScreen =
      saved.x !== undefined && saved.y !== undefined && isVisibleOnSomeDisplay(saved as Rectangle)
    const { workArea } = onScreen
      ? screen.getDisplayMatching(saved as Rectangle)
      : screen.getPrimaryDisplay()
    const min = minSizeFor(workArea)
    const palette = nativeTheme.shouldUseDarkColors ? this.overlay.dark : this.overlay.light
    const win = new BrowserWindow({
      ...openingBounds(saved, workArea, onScreen),
      minWidth: min.width,
      minHeight: min.height,
      show: false,
      title: this.profile === 'sandbox' ? 'Vault — тестовий режим' : 'Vault',
      icon: this.icon,
      backgroundColor: palette.color,
      titleBarStyle: 'hidden',
      titleBarOverlay: process.platform === 'darwin' ? undefined : { ...palette, height: 44 },
      autoHideMenuBar: true,
      webPreferences: this.webPreferences()
    })
    this.main = win
    this.secure(win)
    // maximize() shows a hidden window, so a start in the tray leaves it for the first showMain.
    this.maximizeOnShow = saved.maximized && !opts.show ? win : null
    if (saved.maximized && opts.show) win.maximize()

    win.once('ready-to-show', () => {
      if (opts.show) win.show()
    })

    const saveState = rememberWindow(win, this.config, min, () => this.maximizeOnShow === win)

    let quitOnClosed = false
    win.on('close', (e) => {
      saveState()
      const action = mainCloseAction({
        closeToTray: this.config.settings.closeToTray,
        quitting: this.quitting,
        platform: process.platform
      })
      if (action === 'hide') {
        e.preventDefault()
        win.hide()
      }
      // Only a close the person asked for: destroy() and app.exit() (a profile relaunch) send no 'close'.
      quitOnClosed = action === 'quit'
    })
    win.on('closed', () => {
      this.main = null
      if (quitOnClosed) app.quit()
    })

    loadRoute(win, '/')
    return win
  }

  showMain(route?: string): void {
    const win = this.main && !this.main.isDestroyed() ? this.main : this.createMain({ show: true })
    if (win.isMinimized()) win.restore()
    if (this.maximizeOnShow === win) {
      this.maximizeOnShow = null
      win.maximize()
    }
    win.show()
    win.focus()
    if (route) {
      const send = (): void => this.bus.emit('navigate', { route })
      if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send)
      else send()
    }
  }

  toggleMain(): void {
    if (this.main && this.main.isVisible() && this.main.isFocused()) this.main.hide()
    else this.showMain()
  }

  private createQuickAdd(): BrowserWindow {
    const win = new BrowserWindow({
      ...QUICK_ADD_SIZE,
      show: false,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      transparent: true,
      backgroundColor: '#00000000',
      title: 'Швидко додати',
      webPreferences: this.webPreferences()
    })
    this.secure(win)
    win.on('blur', () => {
      if (!is.dev || !win.webContents.isDevToolsOpened()) win.hide()
    })
    win.on('closed', () => {
      this.quickAdd = null
    })
    // A hidden window keeps its last frame and is shown before `quick-add:open` arrives: the form is reset as it
    // hides, so the next opening doesn't flash the previous text and target.
    win.on('hide', () => {
      if (!win.isDestroyed()) win.webContents.send('quick-add:hidden', {})
    })
    loadRoute(win, '/quick-add')
    return win
  }

  /** Shows the quick-add popup on the display under the cursor. Works while the main window is hidden. */
  showQuickAdd(target?: string): void {
    const win =
      this.quickAdd && !this.quickAdd.isDestroyed()
        ? this.quickAdd
        : (this.quickAdd = this.createQuickAdd())
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    win.setBounds(quickAddBounds(workArea))
    const reveal = (): void => {
      win.show()
      win.focus()
      win.webContents.send('quick-add:open', { target })
    }
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', reveal)
    else reveal()
  }

  hideQuickAdd(): void {
    this.quickAdd?.hide()
  }
}
