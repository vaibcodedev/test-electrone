import { app } from 'electron'
import { existsSync, statSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { SandboxApi } from '@shared/api'
import { z } from 'zod'
import {
  SEED_SET_META,
  SEED_SETS,
  type ProfileKind,
  type SandboxInfo,
  type SeedSet
} from '@shared/domain/sandbox'
import type { EventBus } from '../core/event-bus'
import { log } from '../core/logger'
import {
  canRelaunch,
  DEV_RELAUNCH_ENV,
  DEV_RELAUNCH_EXIT,
  devPassArgs,
  dirSize,
  relaunchArgs,
  removeSandbox,
  type Profile
} from '../core/profile'
import { UserError } from '../core/util'
import type { SeedService } from '../services/seed-service'

export type Relaunch = (args: string[]) => void

/**
 * The real relaunch: the lock goes first (the new instance must get it), then a new process with `args`,
 * then this one exits without before-quit/will-quit (dispose() has already closed everything).
 */
export const electronRelaunch: Relaunch = (args) => {
  app.releaseSingleInstanceLock()
  const handoff = process.env[DEV_RELAUNCH_ENV]
  if (!app.isPackaged && handoff) {
    // npm run dev: the script around electron-vite starts it again with these flags (scripts/dev-relaunch.mjs).
    writeFileSync(handoff, JSON.stringify({ args: devPassArgs(args) }))
    app.exit(DEV_RELAUNCH_EXIT)
    return
  }
  app.relaunch({ args })
  app.exit(0)
}

/** Time for the RPC answer to reach the window before the process goes away. */
const RELAUNCH_DELAY_MS = 50
const seedSetSchema = z.enum(SEED_SETS)
const FILLING_MESSAGE = 'Зачекайте, поки заповниться набір даних'
const BUSY_MESSAGE = 'Зачекайте, поки завершиться бекап або відновлення, і спробуйте ще раз'
/**
 * The test folder's size stays valid this long unless the folder's mtime changes first. From the main profile
 * the folder only changes by «Очистити» (which drops the cache) or by a sandbox run, so a long TTL is safe.
 */
const SIZE_TTL_MS = 60_000

export interface SandboxDeps {
  profile: Profile
  backup: { isBusy(): boolean }
  scripts: { runningCount(): number }
  updater: { holdInstall(): void }
  bus: EventBus
  /** Container.dispose(): idempotent, each step on its own. */
  dispose: () => void
  seed: Pick<SeedService, 'fill' | 'seeded' | 'current'>
  /** Injected in tests; electronRelaunch otherwise. */
  relaunch?: Relaunch
  /** app.isPackaged; injected in tests. */
  isPackaged?: boolean
  argv?: readonly string[]
}

/** «Тестовий режим»: switching profiles (a relaunch), clearing the test folder, data sets. */
export class SandboxService {
  private switching = false
  /** Started with a set to write that has not run yet: shown as filling, so the window polls from its first look. */
  private pendingSeed: SeedSet | null
  private size: { bytes: number; at: number; mtime: number } | null = null
  private sizing: Promise<number> | null = null

  constructor(private readonly deps: SandboxDeps) {
    this.pendingSeed = deps.profile.kind === 'sandbox' ? deps.profile.seed : null
  }

  private get kind(): ProfileKind {
    return this.deps.profile.kind
  }

  private get canSwitch(): boolean {
    return canRelaunch(this.deps.isPackaged ?? app.isPackaged)
  }

  async info(): Promise<SandboxInfo> {
    const { profile, seed, scripts } = this.deps
    const dir = profile.sandboxUserData
    const exists = existsSync(dir)
    const main = this.kind === 'main'
    return {
      profile: this.kind,
      dir,
      exists,
      // Main only, async and cached: every mutation refetches active queries, and the folder holds
      // thousands of Chromium cache files — walking them on every toggle in Налаштування loads the CPU.
      sizeBytes: main ? (exists ? await this.sandboxSize(dir) : 0) : null,
      canSwitch: this.canSwitch,
      seeded: main ? [] : seed.seeded(),
      filling: main ? null : (seed.current() ?? this.pendingProgress()),
      runningScripts: scripts.runningCount(),
      mainBackupsDir: main ? null : join(profile.mainUserData, 'data', 'backups')
    }
  }

  private pendingProgress(): SandboxInfo['filling'] {
    const set = this.pendingSeed
    return set ? { set, done: 0, total: 1, step: 'Підготовка' } : null
  }

  /** dirSize with a TTL + mtime fingerprint and one shared walk for concurrent requests. */
  private sandboxSize(dir: string): Promise<number> {
    let mtime: number
    try {
      mtime = statSync(dir).mtimeMs
    } catch {
      return Promise.resolve(0)
    }
    const c = this.size
    if (c && c.mtime === mtime && Date.now() - c.at < SIZE_TTL_MS) return Promise.resolve(c.bytes)
    if (this.sizing) return this.sizing
    const job = dirSize(dir)
      .then((bytes) => {
        if (this.sizing === job) this.size = { bytes, at: Date.now(), mtime }
        return bytes
      })
      .finally(() => {
        if (this.sizing === job) this.sizing = null
      })
    this.sizing = job
    return job
  }

  private dropSize(): void {
    this.size = null
    this.sizing = null
  }

  private guard(target: ProfileKind): void {
    if (!this.canSwitch) {
      throw new UserError(
        target === 'sandbox'
          ? 'Перезапуск не працює, коли electron-vite запущено не через npm run dev — закрийте Vault і запустіть npm run dev -- -- --vault-sandbox'
          : 'Перезапуск не працює, коли electron-vite запущено не через npm run dev — закрийте Vault і запустіть npm run dev'
      )
    }
    if (this.switching) throw new UserError('Vault уже перезапускається')
    if (this.deps.backup.isBusy()) throw new UserError(BUSY_MESSAGE)
    if (this.deps.seed.current() || this.pendingSeed) throw new UserError(FILLING_MESSAGE)
  }

  enter(): void {
    if (this.kind === 'sandbox') throw new UserError('Тестовий режим уже ввімкнено')
    this.guard('sandbox')
    this.switchTo('sandbox')
  }

  exit(): void {
    if (this.kind === 'main') throw new UserError('Тестовий режим не ввімкнено')
    this.guard('main')
    this.switchTo('main')
  }

  /** Main: removes the test folder now. Sandbox: relaunches into itself with the reset flag. */
  clear(): void {
    if (this.kind === 'main') {
      if (this.switching) throw new UserError('Vault уже перезапускається')
      try {
        removeSandbox(this.deps.profile)
      } finally {
        this.dropSize()
      }
      return
    }
    this.guard('sandbox')
    this.switchTo('sandbox', { reset: true })
  }

  /** Sandbox only: writes a set into the open test database (no relaunch: works under npm run dev too). */
  async fill(arg: unknown): Promise<{ created: number }> {
    if (this.kind !== 'sandbox')
      throw new UserError('Набори даних додаються лише в тестовому режимі')
    return this.deps.seed.fill(this.kind, seedSetSchema.parse(arg))
  }

  /** Sandbox only: «Заповнити заново» — wipe the test data and relaunch into it with `set` written on the start. */
  reseed(arg: unknown): void {
    if (this.kind !== 'sandbox')
      throw new UserError('Набори даних додаються лише в тестовому режимі')
    const set = seedSetSchema.parse(arg)
    this.guard('sandbox')
    this.switchTo('sandbox', { reset: true, seed: set })
  }

  /**
   * After a start with SANDBOX_SEED_PREFIX: writes the set once the window is up (index.ts calls it). Not after a
   * failed wipe — the old data is still there. The result comes as a toast.
   */
  async seedOnStart(opts: { resetFailed: boolean }): Promise<void> {
    const set = this.pendingSeed
    if (this.kind !== 'sandbox' || !set) return
    if (opts.resetFailed || this.deps.seed.seeded().includes(set)) {
      this.pendingSeed = null
      return
    }
    try {
      const started = this.deps.seed.fill(this.kind, set)
      this.pendingSeed = null
      const { created } = await started
      this.deps.bus.emit('toast', {
        kind: 'success',
        message: `Набір «${SEED_SET_META[set].label}» додано, записів: ${created}`
      })
    } catch (e) {
      log.error('[sandbox] seed on start', e)
      this.deps.bus.emit('toast', {
        kind: 'error',
        message:
          e instanceof UserError ? e.message : 'Не вдалося заповнити набір — подробиці в журналі'
      })
    }
  }

  private switchTo(target: ProfileKind, opts: { reset?: boolean; seed?: SeedSet } = {}): void {
    this.switching = true
    const args = relaunchArgs(this.deps.argv ?? process.argv, target, opts)
    setTimeout(() => {
      // An automatic backup may have started during the delay: it must finish before the database closes.
      if (this.deps.backup.isBusy()) {
        this.switching = false
        this.deps.bus.emit('toast', { kind: 'error', message: BUSY_MESSAGE })
        return
      }
      log.info(
        `[sandbox] relaunch → ${target}${opts.reset ? ' (reset)' : ''}${opts.seed ? ` seed ${opts.seed}` : ''}`
      )
      if (this.kind === 'main') this.deps.updater.holdInstall()
      try {
        this.deps.dispose()
      } catch (e) {
        log.error('[sandbox] dispose', e)
      }
      ;(this.deps.relaunch ?? electronRelaunch)(args)
    }, RELAUNCH_DELAY_MS)
  }

  api(): SandboxApi {
    return {
      info: () => this.info(),
      enter: async () => this.enter(),
      exit: async () => this.exit(),
      clear: async () => this.clear(),
      fill: (set) => this.fill(set),
      reseed: async (set) => this.reseed(set)
    }
  }
}
