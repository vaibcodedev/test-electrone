import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { existsSync, readFileSync, statSync } from 'fs'
import { isAbsolute, join } from 'path'
import { app } from 'electron'
import { log } from '../core/logger'
import type { NpmCommand, NpmProbe, NpmRun } from '../core/npm-probe'

const IS_WIN = process.platform === 'win32'
const TIMEOUT_MS = 60_000
/** A big project's `npm audit --json` is a few megabytes. */
const MAX_STDOUT = 20 * 1024 * 1024
/** Characters cmd.exe would read inside the quoted npm path. */
const CMD_UNSAFE = /["%^&|<>!\r\n]/

/**
 * npm.cmd from PATH — absolute folders only, never the project's own folder: cmd.exe would run an `npm.cmd` lying
 * in the current directory first, and a cloned repository could ship one.
 */
export function findNpmCmd(pathVar: string | undefined): string | null {
  for (const dir of (pathVar ?? '').split(';')) {
    const d = dir.trim().replace(/^"|"$/g, '')
    if (!d || !isAbsolute(d)) continue
    const file = join(d, 'npm.cmd')
    try {
      if (existsSync(file) && statSync(file).isFile() && !CMD_UNSAFE.test(file)) return file
    } catch {
      // An unreadable PATH entry: the next one.
    }
  }
  return null
}

function killTree(pid: number | undefined): void {
  if (!pid) return
  if (IS_WIN) spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true })
  else
    try {
      process.kill(-pid, 'SIGKILL')
    } catch {
      // Already gone.
    }
}

/**
 * The real npm: `npm <command> --json`, fixed arguments, in the project folder, at most a minute and 20 MB of output.
 * Windows can't start npm.cmd without a shell (Node refuses .cmd since CVE-2024-27980), so cmd.exe gets one fixed
 * command line: the absolute npm.cmd and the two words — nothing from the renderer or the project goes into it.
 */
const realProbe: NpmProbe = {
  run: (cwd, command) =>
    new Promise<NpmRun>((resolve) => {
      const args = [command, '--json']
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        // cmd.exe: never look for programs in the current (project) folder.
        NoDefaultCurrentDirectoryInExePath: '1',
        npm_config_update_notifier: 'false',
        npm_config_fund: 'false',
        FORCE_COLOR: '0',
        NO_COLOR: '1'
      }
      const npm = IS_WIN ? findNpmCmd(process.env.PATH) : 'npm'
      if (!npm) return resolve({ stdout: '', code: null, failure: 'missing' })
      const child: ChildProcessWithoutNullStreams = IS_WIN
        ? spawn(
            process.env.ComSpec || 'cmd.exe',
            ['/d', '/s', '/c', `""${npm}" ${args.join(' ')}"`],
            {
              cwd,
              env,
              windowsHide: true,
              windowsVerbatimArguments: true
            }
          )
        : spawn(npm, args, { cwd, env, detached: true })
      let stdout = ''
      let size = 0
      let failure: NpmRun['failure'] = null
      const stop = (why: NonNullable<NpmRun['failure']>): void => {
        failure ??= why
        killTree(child.pid)
      }
      const timer = setTimeout(() => stop('timeout'), TIMEOUT_MS)
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (d: string) => {
        size += d.length
        if (size > MAX_STDOUT) return stop('too-big')
        stdout += d
      })
      // stderr holds npm's warnings and its log path: read and dropped.
      child.stderr.resume()
      child.on('error', (e: NodeJS.ErrnoException) => {
        clearTimeout(timer)
        log.warn(`[deps] npm ${command} did not start: ${e.code ?? 'error'}`)
        resolve({ stdout: '', code: null, failure: e.code === 'ENOENT' ? 'missing' : failure })
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolve({ stdout: failure ? '' : stdout, code, failure })
      })
    })
}

const FAKE: Record<NpmCommand, unknown> = {
  outdated: {
    react: { current: '18.3.1', wanted: '18.3.1', latest: '19.2.0' },
    vite: { current: '7.0.4', wanted: '7.1.3', latest: '7.1.3' },
    zod: { current: '4.0.1', wanted: '4.0.5', latest: '4.0.5' }
  },
  audit: {
    auditReportVersion: 2,
    vulnerabilities: {},
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 1, high: 1, critical: 1, total: 3 } }
  }
}

/** `"vaultFakeNpm": "clean"`: nothing outdated, nothing vulnerable. */
const CLEAN: Record<NpmCommand, unknown> = {
  outdated: {},
  audit: {
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 } }
  }
}

/**
 * Automated runs (e2e, screenshots) never start npm: no network, the same answer every time. A project whose
 * package.json says `"vaultFakeNpm": "offline"` gets npm's «no network» error, `"clean"` — nothing to update.
 */
const fakeProbe: NpmProbe = {
  run: async (cwd, command) => {
    log.info(`[deps] npm ${command} skipped in a test run`)
    let mode = ''
    try {
      const pkg = readFileSync(join(cwd, 'package.json'), 'utf8')
      mode = /"vaultFakeNpm"\s*:\s*"(\w+)"/.exec(pkg)?.[1] ?? ''
    } catch {
      // No package.json: the caller has refused already.
    }
    const data =
      mode === 'offline'
        ? { error: { code: 'ENOTFOUND', summary: 'request failed' } }
        : (mode === 'clean' ? CLEAN : FAKE)[command]
    return { stdout: JSON.stringify(data), code: 1, failure: null }
  }
}

/** The same condition as other automated-run fakes: an unpackaged build started with VAULT_NO_NOTIFY. */
export const createNpmProbe = (): NpmProbe =>
  !app.isPackaged && process.env['VAULT_NO_NOTIFY'] === '1' ? fakeProbe : realProbe
