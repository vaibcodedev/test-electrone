import { app, Menu, nativeImage, Tray } from 'electron'
import { showNotification } from '../core/notify'
import { log } from '../core/logger'
import type { ConfigStore } from '../core/config-store'
import type { ProfileKind } from '@shared/domain/sandbox'
import { FORGOTTEN_TIMER_MS, type TimerTarget } from '@shared/domain/time'
import type { WindowManager } from './window-manager'

/** The running timer as the tray shows it: whose (title), since when, where «Відкрити» leads. */
export interface TrayRun {
  title: string
  startedAt: number
  route: string
}

/** A record the tray offers to start the timer on. */
export interface TrayChoice extends TimerTarget {
  title: string
}

/**
 * What the tray needs from the app-wide timer: «Почати таймер» offers the records timed last (a card, a local
 * project, a run of a checklist…) and the active CRM projects.
 */
export interface TrayTimer {
  running(): TrayRun | null
  choices(): { recent: TrayChoice[]; projects: TrayChoice[] }
  start(target: TimerTarget): unknown
  stop(): unknown
  /** Subscribe to timer changes; returns unsubscribe. */
  onChange(cb: () => void): () => void
}

/** 0:03:12 — with seconds, so a freshly started timer visibly runs (minutes alone stayed «0:00»). */
const elapsed = (from: number): string => {
  const sec = Math.max(0, Math.floor((Date.now() - from) / 1000))
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${Math.floor(sec / 3600)}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`
}

/**
 * A record title in the tray: Windows cuts a tooltip at 127 characters — a long title pushed the running time out
 * of it — and a menu row grows as wide as its text.
 */
export function trayTitle(title: string): string {
  const chars = Array.from(title)
  return chars.length > 60 ? `${chars.slice(0, 59).join('').trimEnd()}…` : title
}

/** System tray icon with quick actions. */
export class TrayController {
  private tray: Tray | null = null
  private ticker: NodeJS.Timeout | null = null

  constructor(
    private readonly windows: WindowManager,
    private readonly config: ConfigStore,
    private readonly iconPath: string,
    private readonly onToggleAutostart: (enabled: boolean) => void,
    private readonly profile: ProfileKind = 'main',
    private readonly timer?: TrayTimer
  ) {
    config.onSettingsChange(() => this.refresh())
    // Timer started/stopped anywhere (window, tray) → menu and tooltip follow; tick once a minute while running.
    let pending: NodeJS.Timeout | null = null
    timer?.onChange(() => {
      if (pending) clearTimeout(pending)
      pending = setTimeout(() => this.refresh(), 300)
    })
    // Tooltip follows every 5 s while running; the menu itself is rebuilt each time it opens (see create()).
    this.ticker = setInterval(() => {
      const run = this.timer?.running()
      if (!run) return
      this.refresh()
      this.warnIfForgotten(run)
    }, 5_000)
  }

  /** Start time of the run we already warned about (one notification per forgotten run). */
  private warnedFor = 0

  /** A timer running 12+ hours is most likely forgotten: say so once, click opens its record. */
  private warnIfForgotten(run: TrayRun): void {
    if (Date.now() - run.startedAt < FORGOTTEN_TIMER_MS || this.warnedFor === run.startedAt) return
    this.warnedFor = run.startedAt
    showNotification(
      {
        title: 'Таймер іде вже понад 12 годин',
        body: `${run.title} · ${elapsed(run.startedAt)}. Можливо, його забули зупинити — відкрийте запис і виправте час.`
      },
      () => this.windows.showMain(run.route)
    )
  }

  private timerItems(): Electron.MenuItemConstructorOptions[] {
    if (!this.timer) return []
    const run = this.timer.running()
    if (run) {
      return [
        { label: `⏱  ${trayTitle(run.title)} · ${elapsed(run.startedAt)}`, enabled: false },
        { label: 'Зупинити таймер', click: () => void this.timer!.stop() },
        { label: 'Відкрити запис', click: () => this.windows.showMain(run.route) }
      ]
    }
    const { recent, projects } = this.timer.choices()
    const item = (c: TrayChoice): Electron.MenuItemConstructorOptions => ({
      label: trayTitle(c.title),
      click: () => {
        // The record may have gone to the trash since the menu was built: logged, the menu rebuilds.
        try {
          this.timer!.start({ type: c.type, id: c.id })
        } catch (e) {
          log.warn('[tray] timer start refused', c.type, e)
        }
      }
    })
    // A project timed lately is listed once, among the recent ones.
    const more = projects.filter((p) => !recent.some((r) => r.type === p.type && r.id === p.id))
    const submenu: Electron.MenuItemConstructorOptions[] = [
      ...(recent.length ? [{ label: 'Нещодавні', enabled: false }, ...recent.map(item)] : []),
      ...(recent.length && more.length ? [{ type: 'separator' as const }] : []),
      ...(more.length ? [{ label: 'Активні проєкти', enabled: false }, ...more.map(item)] : [])
    ]
    return [
      {
        label: 'Почати таймер',
        enabled: submenu.length > 0,
        submenu: submenu.length ? submenu : [{ label: 'Ще немає записів часу', enabled: false }]
      }
    ]
  }

  create(): void {
    const image = nativeImage.createFromPath(this.iconPath).resize({ width: 16, height: 16 })
    this.tray = new Tray(image)
    this.tray.setToolTip(this.name)
    this.tray.on('click', () => this.windows.toggleMain())
    // Windows shows a snapshot of the context menu: build it at the moment of opening, so the time is current.
    // Windows only: Linux trays have no right-click event (they get setContextMenu in refresh, like macOS).
    if (process.platform === 'win32')
      this.tray.on('right-click', () => this.tray?.popUpContextMenu(this.menu()))
    this.refresh()
  }

  refresh(): void {
    if (!this.tray) return
    const run = this.timer?.running()
    const short = this.profile === 'sandbox' ? 'Vault · тест' : 'Vault'
    this.tray.setToolTip(
      run ? `${short} · ⏱ ${trayTitle(run.title)} ${elapsed(run.startedAt)}` : this.name
    )
    if (process.platform !== 'win32') this.tray.setContextMenu(this.menu())
  }

  private get name(): string {
    return this.profile === 'sandbox' ? 'Vault · тестовий режим' : 'Vault'
  }

  /**
   * «Тестовий режим» items. They only open the settings section: the confirm and saving pending edits happen in
   * the window, so the tray never relaunches by itself.
   */
  private profileItems(): Electron.MenuItemConstructorOptions[] {
    const open = (): void => this.windows.showMain('/settings#sandbox')
    if (this.profile === 'sandbox') {
      return [
        { label: 'Тестовий режим: основні дані не змінюються', enabled: false },
        { label: 'Налаштування тестового режиму…', click: open },
        { type: 'separator' }
      ]
    }
    return []
  }

  private menu(): Menu {
    const s = this.config.settings
    const accel = s.quickAddShortcut.replace('CommandOrControl', 'Ctrl')
    const sandbox = this.profile === 'sandbox'
    return Menu.buildFromTemplate([
      ...this.profileItems(),
      { label: 'Відкрити Vault', click: () => this.windows.showMain() },
      { label: `Швидко додати    ${accel}`, click: () => this.windows.showQuickAdd() },
      { label: 'Пошук', click: () => this.windows.showMain('/?search=1') },
      ...(sandbox
        ? []
        : [{ label: 'Тестовий режим…', click: () => this.windows.showMain('/settings#sandbox') }]),
      { type: 'separator' },
      ...this.timerItems(),
      ...(this.timer ? [{ type: 'separator' as const }] : []),
      // Autostart is one login item per OS and belongs to the real Vault: not offered in the sandbox.
      ...(sandbox
        ? []
        : [
            {
              label: 'Запускати разом із Windows',
              type: 'checkbox' as const,
              checked: s.launchAtLogin,
              click: (item: Electron.MenuItem) => this.onToggleAutostart(item.checked)
            },
            { type: 'separator' as const }
          ]),
      { label: 'Вийти', click: () => app.quit() }
    ])
  }

  destroy(): void {
    if (this.ticker) clearInterval(this.ticker)
    this.ticker = null
    this.tray?.destroy()
    this.tray = null
  }
}
