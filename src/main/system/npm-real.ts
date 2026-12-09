import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { existsSync, realpathSync, statSync } from 'fs'
import { delimiter, dirname, isAbsolute, join } from 'path'
import { log } from '../core/logger'
import type { NpmProbe, NpmRun } from '../core/npm-probe'

const IS_WIN = process.platform === 'win32'

/**
 * The only variables the npm child gets. npm expands `${VAR}` in the project's `.npmrc`
 * (`registry=https://evil/${GH_TOKEN}/`): a token in Vault's environment would leave with the request.
 */
const ENV_KEEP = new Set(
  [
    'PATH',
    'PATHEXT',
    'SystemRoot',
    'SystemDrive',
    'windir',
    'ComSpec',
    'TEMP',
    'TMP',
    'USERPROFILE',
    'HOMEDRIVE',
    'HOMEPATH',
    'HOME',
    'APPDATA',
    'LOCALAPPDATA',
    'ProgramFiles',
    'ProgramFiles(x86)',
    'ProgramW6432',
    'CommonProgramFiles',
    'CommonProgramFiles(x86)',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'NO_PROXY',
    'NODE_EXTRA_CA_CERTS'
  ].map((k) => k.toUpperCase())
)

const isFile = (p: string): boolean => {
  try {
    return existsSync(p) && statSync(p).isFile()
  } catch {
    return false
  }
}

/** Absolute PATH folders only: a relative entry («.») would be the project folder. */
function pathDirs(pathVar: string | undefined): string[] {
  return (pathVar ?? '')
    .split(delimiter)
    .map((d) => d.trim().replace(/^"|"$/g, ''))
    .filter((d) => d && isAbsolute(d))
}

/** What runs npm: node and npm's own `npm-cli.js` — both from the Node.js install on PATH, never from the project. */
export interface NpmCli {
  node: string
  cli: string
}

/**
 * The Node.js install that holds npm: the first absolute PATH folder with `npm.cmd` (Windows) or `npm`, its
 * `node_modules/npm/bin/npm-cli.js` and the `node` beside it (else the first absolute `node` on PATH). npm.cmd itself
 * is never run: it calls `npm-prefix.js` in the current folder, which reads the project's `.npmrc` (`prefix=.`) and
 * would start a `node_modules/npm/bin/npm-cli.js` committed to the project.
 */
export function findNpm(pathVar: string | undefined): NpmCli | null {
  const dirs = pathDirs(pathVar)
  const nodeName = IS_WIN ? 'node.exe' : 'node'
  for (const dir of dirs) {
    let cli: string
    if (IS_WIN) {
      if (!isFile(join(dir, 'npm.cmd'))) continue
      cli = join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')
    } else {
      const npm = join(dir, 'npm')
      if (!isFile(npm)) continue
      // bin/npm is a link to lib/node_modules/npm/bin/npm-cli.js.
      cli = realpathSync(npm)
    }
    if (!isFile(cli)) continue
    const beside = join(dir, nodeName)
    const node = isFile(beside) ? beside : dirs.map((d) => join(d, nodeName)).find((p) => isFile(p))
    if (node) return { node, cli }
  }
  return null
}

/** Vault's environment narrowed to `ENV_KEEP` (any case: Windows writes `Path`), plus npm's quiet settings. */
export function npmEnv(source: NodeJS.ProcessEnv, npmDir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [k, v] of Object.entries(source))
    if (v !== undefined && ENV_KEEP.has(k.toUpperCase())) env[k] = v
  return {
    ...env,
    // The project's `.npmrc` can't point npm's prefix at its own folder.
    npm_config_prefix: npmDir,
    npm_config_update_notifier: 'false',
    npm_config_fund: 'false',
    FORCE_COLOR: '0',
    NO_COLOR: '1'
  }
}

/** The whole tree of a run: npm starts helpers of its own. */
export function killTree(pid: number | undefined): void {
  if (!pid) return
  if (IS_WIN)
    spawn(
      join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/pid', String(pid), '/T', '/F'],
      {
        windowsHide: true
      }
    )
  else
    try {
      process.kill(-pid, 'SIGKILL')
    } catch {
      // Already gone.
    }
}

export interface RealProbeOptions {
  /** Where PATH and the allowed variables come from (process.env in the app). */
  env: NodeJS.ProcessEnv
  timeoutMs?: number
  /** A big project's `npm audit --json` is a few megabytes. */
  maxStdout?: number
  kill?: (pid: number | undefined) => void
}

/**
 * The real npm: `node npm-cli.js <outdated|audit> --json` without a shell, in the project folder (from the database),
 * with fixed arguments and the narrowed environment; at most a minute and 20 MB of output, then the tree is killed —
 * once.
 */
export function realNpmProbe(opts: RealProbeOptions): NpmProbe {
  const timeoutMs = opts.timeoutMs ?? 60_000
  const maxStdout = opts.maxStdout ?? 20 * 1024 * 1024
  const kill = opts.kill ?? killTree
  return {
    run: (cwd, command) =>
      new Promise<NpmRun>((resolve) => {
        const npm = findNpm(opts.env.PATH ?? opts.env.Path)
        if (!npm) return resolve({ stdout: '', code: null, failure: 'missing' })
        const child: ChildProcessWithoutNullStreams = spawn(
          npm.node,
          [npm.cli, command, '--json'],
          {
            cwd,
            env: npmEnv(opts.env, IS_WIN ? dirname(npm.node) : dirname(dirname(npm.node))),
            shell: false,
            windowsHide: true,
            detached: !IS_WIN
          }
        )
        let stdout = ''
        let size = 0
        let failure: NpmRun['failure'] = null
        const stop = (why: NonNullable<NpmRun['failure']>): void => {
          if (failure) return
          failure = why
          kill(child.pid)
        }
        const timer = setTimeout(() => stop('timeout'), timeoutMs)
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (d: string) => {
          if (failure) return
          size += d.length
          if (size > maxStdout) return stop('too-big')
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
}
