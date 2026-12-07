/** «Тестовий режим» switching: guards, the order before a relaunch, and that a relaunch always happens once. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { SeedProgress, SeedSet } from '@shared/domain/sandbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { SandboxService } = await import('@main/system/sandbox-service')
const { SANDBOX_ARG, SANDBOX_MARKER, SANDBOX_RESET_ARG, SANDBOX_SEED_PREFIX, resolveProfile } =
  await import('@main/core/profile')
const { UserError } = await import('@main/core/util')

let root: string
let main: string
beforeEach(() => {
  vi.useFakeTimers()
  root = mkdtempSync(join(tmpdir(), 'vault-sbx-'))
  main = join(root, 'Vault')
  mkdirSync(main)
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(root, { recursive: true, force: true })
})

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- test factory, inferred shape
function make(
  kind: 'main' | 'sandbox',
  over: { isPackaged?: boolean; busy?: boolean; argv?: string[]; relaunchArgv?: string[] } = {}
) {
  const calls: string[] = []
  const state = {
    busy: over.busy ?? false,
    seeded: [] as SeedSet[],
    running: 0,
    filling: null as SeedProgress | null,
    fills: [] as string[]
  }
  const toasts: unknown[] = []
  const relaunch = vi.fn((args: string[]) => calls.push(`relaunch ${args.join(' ')}`))
  const dispose = vi.fn(() => calls.push('dispose'))
  const svc = new SandboxService({
    profile: resolveProfile(over.argv ?? (kind === 'sandbox' ? ['e', SANDBOX_ARG] : ['e']), main),
    backup: { isBusy: () => state.busy },
    scripts: { runningCount: () => state.running },
    updater: { holdInstall: () => void calls.push('holdInstall') },
    bus: { emit: (_e: string, p: unknown) => void toasts.push(p) } as never,
    dispose,
    seed: {
      fill: async (profile, set) => {
        state.fills.push(`${profile}:${set}`)
        return { created: 3 }
      },
      seeded: () => state.seeded,
      current: () => state.filling
    },
    relaunch,
    isPackaged: over.isPackaged ?? true,
    argv: over.relaunchArgv ?? ['Vault.exe', '--hidden']
  })
  return { svc, calls, state, toasts, relaunch, dispose }
}

describe('guards', () => {
  it('enter лише з основного, exit лише з тестового', () => {
    expect(() => make('sandbox').svc.enter()).toThrow('Тестовий режим уже ввімкнено')
    expect(() => make('main').svc.exit()).toThrow('Тестовий режим не ввімкнено')
  })
  it('під npm run dev перезапуску немає', () => {
    vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
    try {
      expect(() => make('main', { isPackaged: false }).svc.enter()).toThrow(
        'npm run dev -- -- --vault-sandbox'
      )
      expect(() => make('sandbox', { isPackaged: false }).svc.exit()).toThrow(/npm run dev$/)
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('під час бекапу — зачекати', () => {
    expect(() => make('main', { busy: true }).svc.enter()).toThrow(/бекап або відновлення/)
  })
})

describe('перезапуск', () => {
  it('enter: holdInstall → dispose → relaunch з прапорцем, один раз', () => {
    const { svc, calls, relaunch } = make('main')
    svc.enter()
    expect(relaunch).not.toHaveBeenCalled()
    expect(() => svc.enter()).toThrow('Vault уже перезапускається')
    vi.advanceTimersByTime(100)
    expect(calls).toEqual(['holdInstall', 'dispose', `relaunch ${SANDBOX_ARG}`])
    expect(relaunch).toHaveBeenCalledTimes(1)
  })
  it('exit з тестового не чіпає апдейтер', () => {
    const { svc, calls } = make('sandbox')
    svc.exit()
    vi.advanceTimersByTime(100)
    expect(calls).toEqual(['dispose', 'relaunch '])
  })
  it('бекап почався до таймера — без перезапуску, тост, можна ще раз', () => {
    const { svc, state, toasts, relaunch } = make('main')
    svc.enter()
    state.busy = true
    vi.advanceTimersByTime(100)
    expect(relaunch).not.toHaveBeenCalled()
    expect(toasts).toEqual([{ kind: 'error', message: expect.stringMatching(/бекап/) }])
    state.busy = false
    svc.enter()
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledTimes(1)
  })
  it('dispose упав — перезапуск усе одно', () => {
    const { svc, dispose, relaunch } = make('sandbox')
    dispose.mockImplementation(() => {
      throw new Error('EPERM')
    })
    svc.exit()
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledTimes(1)
  })
})

describe('clear', () => {
  it('в основному видаляє папку з маркером одразу, без перезапуску', () => {
    const { svc, relaunch } = make('main')
    const dir = `${main}-sandbox`
    mkdirSync(dir)
    expect(() => svc.clear()).toThrow(UserError)
    writeFileSync(
      join(dir, SANDBOX_MARKER),
      JSON.stringify({ format: 'vault-sandbox', mainUserData: main })
    )
    svc.clear()
    expect(existsSync(dir)).toBe(false)
    vi.advanceTimersByTime(100)
    expect(relaunch).not.toHaveBeenCalled()
  })
  it('у тестовому — перезапуск із reset', () => {
    const { svc, relaunch } = make('sandbox')
    svc.clear()
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledWith([SANDBOX_ARG, SANDBOX_RESET_ARG])
  })
})

describe('info', () => {
  it('основний: розмір папки, без шляху бекапів', async () => {
    const { svc, state } = make('main')
    state.running = 2
    expect(await svc.info()).toMatchObject({
      profile: 'main',
      exists: false,
      sizeBytes: 0,
      runningScripts: 2
    })
    mkdirSync(`${main}-sandbox`)
    writeFileSync(join(`${main}-sandbox`, 'a'), '12345')
    expect(await svc.info()).toMatchObject({
      exists: true,
      sizeBytes: 5,
      canSwitch: true,
      seeded: [],
      filling: null,
      mainBackupsDir: null
    })
  })
  it('розмір кешується: повторні запити не обходять папку, доки не мине TTL або не очистять', async () => {
    const { svc } = make('main')
    const dir = `${main}-sandbox`
    const marker = JSON.stringify({ format: 'vault-sandbox', mainUserData: main })
    mkdirSync(dir)
    writeFileSync(join(dir, SANDBOX_MARKER), marker)
    writeFileSync(join(dir, 'a'), '12345')
    const base = Buffer.byteLength(marker)
    expect((await svc.info()).sizeBytes).toBe(base + 5)
    // Rewriting a file keeps the folder's mtime: the cached size answers.
    writeFileSync(join(dir, 'a'), '1234567890')
    expect((await svc.info()).sizeBytes).toBe(base + 5)
    vi.advanceTimersByTime(61_000)
    expect((await svc.info()).sizeBytes).toBe(base + 10)
    svc.clear()
    expect((await svc.info()).sizeBytes).toBe(0)
    mkdirSync(dir)
    writeFileSync(join(dir, 'b'), '12')
    expect((await svc.info()).sizeBytes).toBe(2)
  })
  it('тестовий: без розміру, з демо-позначкою й шляхом основних бекапів', async () => {
    const { svc, state } = make('sandbox')
    state.seeded = ['demo']
    expect(await svc.info()).toMatchObject({
      profile: 'sandbox',
      sizeBytes: null,
      seeded: ['demo'],
      mainBackupsDir: join(main, 'data', 'backups')
    })
  })
})

describe('набори даних', () => {
  it('в основному профілі набір неможливий: ні заповнення, ні перезапуску', async () => {
    const { svc, state, relaunch } = make('main')
    await expect(svc.fill('many')).rejects.toThrow('лише в тестовому режимі')
    expect(() => svc.reseed('states')).toThrow('лише в тестовому режимі')
    await expect(svc.api().fill('demo')).rejects.toThrow(UserError)
    vi.advanceTimersByTime(100)
    expect(state.fills).toEqual([])
    expect(relaunch).not.toHaveBeenCalled()
  })
  it('невідомий набір — відмова', async () => {
    const { svc, state } = make('sandbox')
    await expect(svc.fill('everything')).rejects.toThrow()
    expect(state.fills).toEqual([])
  })
  it('у тестовому: заповнення на місці й «Заповнити заново» — перезапуск із reset і набором', async () => {
    const { svc, state, relaunch } = make('sandbox')
    expect(await svc.fill('states')).toEqual({ created: 3 })
    expect(state.fills).toEqual(['sandbox:states'])
    svc.reseed('many')
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledWith([
      SANDBOX_ARG,
      SANDBOX_RESET_ARG,
      `${SANDBOX_SEED_PREFIX}many`
    ])
  })
  it('«Порожня» — перезапуск із reset без набору', () => {
    const { svc, relaunch } = make('sandbox')
    svc.reseed('empty')
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledWith([SANDBOX_ARG, SANDBOX_RESET_ARG])
  })
  it('поки набір пишеться — без перезапусків і очищення', () => {
    const { svc, state } = make('sandbox')
    state.filling = { set: 'many', done: 1, total: 9, step: 'Ідеї' }
    expect(() => svc.reseed('demo')).toThrow(/заповниться набір/)
    expect(() => svc.exit()).toThrow(/заповниться набір/)
    expect(() => svc.clear()).toThrow(/заповниться набір/)
  })
  it('старт із набором: видно як заповнення одразу, потім пише набір один раз і каже тостом', async () => {
    const argv = ['e', SANDBOX_ARG, SANDBOX_RESET_ARG, `${SANDBOX_SEED_PREFIX}states`]
    const { svc, state, toasts } = make('sandbox', { argv })
    expect((await svc.info()).filling).toMatchObject({ set: 'states', done: 0 })
    await svc.seedOnStart({ resetFailed: false })
    expect(state.fills).toEqual(['sandbox:states'])
    expect(toasts).toEqual([{ kind: 'success', message: expect.stringMatching(/Усі стани/) }])
    expect((await svc.info()).filling).toBeNull()
    await svc.seedOnStart({ resetFailed: false })
    expect(state.fills).toHaveLength(1)
  })
  it('очищення не вдалося — набір не пишеться поверх старих даних', async () => {
    const argv = ['e', SANDBOX_ARG, SANDBOX_RESET_ARG, `${SANDBOX_SEED_PREFIX}many`]
    const { svc, state } = make('sandbox', { argv })
    await svc.seedOnStart({ resetFailed: true })
    expect(state.fills).toEqual([])
    expect((await svc.info()).filling).toBeNull()
  })
  it('набір з аргументу не переходить у наступний перезапуск', () => {
    const relaunchArgv = ['Vault.exe', SANDBOX_ARG, `${SANDBOX_SEED_PREFIX}many`]
    const { svc, relaunch } = make('sandbox', { relaunchArgv })
    svc.exit()
    vi.advanceTimersByTime(100)
    expect(relaunch).toHaveBeenCalledWith([])
  })
})
