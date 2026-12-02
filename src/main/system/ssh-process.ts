/** Starting the terminal: PowerShell scripts, Windows paths, finding ssh, spawning a helper. */

import { spawn } from 'child_process'
import { lstat, stat } from 'fs/promises'
import { win32 } from 'path'
import { isSafeWindowsPath } from './ssh-target'
import type { Spawner } from './ssh-terminal'

/* ───────────── The PowerShell script ───────────── */

/**
 * A PowerShell single-quoted literal: nothing inside is expanded. PowerShell also takes the typographic single
 * quotes as quote marks, so every one of them is doubled (the allow-lists already keep them out).
 */
export function psLiteral(value: string): string {
  return `'${value.replace(/['\u2018\u2019\u201A\u201B]/g, '$&$&')}'`
}

/** `-EncodedCommand` takes base64 of UTF-16LE. */
export function encodePs(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}

/**
 * Runs ssh with the arguments as literals. ssh exits with the remote shell's status after a normal session, and
 * with 255 on its own errors (no connection, refused key, wrong host key): only 255 or a failed start keep the window
 * open until Enter, so the message can be read.
 */
export function sessionScript(sshPath: string, args: string[]): string {
  return [
    "$Host.UI.RawUI.WindowTitle = 'Vault · SSH'",
    `$sshArgs = @(${args.map(psLiteral).join(', ')})`,
    '$failed = $false',
    'try {',
    `  & ${psLiteral(sshPath)} @sshArgs`,
    '  if ($LASTEXITCODE -eq 255) { $failed = $true }',
    '} catch {',
    '  Write-Host $_.Exception.Message -ForegroundColor Red',
    '  $failed = $true',
    '}',
    'if ($failed) {',
    "  Write-Host ''",
    "  Write-Host 'Не вдалося підключитися — причину видно вище.' -ForegroundColor Yellow",
    "  Read-Host 'Натисніть Enter, щоб закрити вікно' | Out-Null",
    '}'
  ].join('\n')
}

/** powershell.exe arguments that run the session script in the window it is started in. */
export function sessionArgs(script: string): string[] {
  return ['-NoLogo', '-NoProfile', '-EncodedCommand', encodePs(script)]
}

/** The hidden helper's script: asks Windows to open powershell.exe with the session in a new console window. */
export function startProcessScript(powershell: string, session: string[]): string {
  return [
    "$ErrorActionPreference = 'Stop'",
    'try {',
    `  Start-Process -FilePath ${psLiteral(powershell)} -ArgumentList @(${session.map(psLiteral).join(', ')})`,
    '  exit 0',
    '} catch {',
    '  exit 1',
    '}'
  ].join('\n')
}

/* ───────────── Finding the programs ───────────── */

function systemRoot(env: NodeJS.ProcessEnv): string {
  const root = env.SystemRoot ?? env.SYSTEMROOT ?? env.windir ?? ''
  return isSafeWindowsPath(root) ? root : 'C:\\Windows'
}

export function powershellPath(env: NodeJS.ProcessEnv): string {
  return win32.join(systemRoot(env), 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

/** wt.exe's app execution alias, when LOCALAPPDATA is a plain path. */
export function wtPath(env: NodeJS.ProcessEnv): string | null {
  const local = env.LOCALAPPDATA ?? ''
  return isSafeWindowsPath(local) ? win32.join(local, 'Microsoft', 'WindowsApps', 'wt.exe') : null
}

/**
 * OpenSSH from Windows first, then ssh.exe on PATH (Git, Scoop…); only plain absolute paths. All are checked at
 * once, so a dead network drive on PATH costs one timeout, not one per entry.
 */
export async function findSsh(
  env: NodeJS.ProcessEnv,
  isFile: (p: string) => Promise<boolean>
): Promise<string | null> {
  const pathVar = env.PATH ?? env.Path ?? ''
  const candidates = [
    win32.join(systemRoot(env), 'System32', 'OpenSSH', 'ssh.exe'),
    ...pathVar
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => win32.join(d, 'ssh.exe'))
  ].filter(isSafeWindowsPath)
  const found = await Promise.all(candidates.map((p) => isFile(p)))
  return candidates[found.indexOf(true)] ?? null
}

/* ───────────── Disk checks ───────────── */

/** How long a file check may take: a dead mapped drive must not hold «Відкрити в терміналі» for long. */
export const FS_TIMEOUT_MS = 1500

/** `work`, or `fallback` when it fails or takes longer than `ms`. */
export function withTimeout<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms)
    timer.unref?.()
    work.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      () => {
        clearTimeout(timer)
        resolve(fallback)
      }
    )
  })
}

/** A regular file is there (async: the main process never waits on a slow disk). */
export const isRegularFile = (p: string, ms = FS_TIMEOUT_MS): Promise<boolean> =>
  withTimeout(
    stat(p).then((s) => s.isFile()),
    ms,
    false
  )

/**
 * Something is at the path, the link itself counts. wt.exe in WindowsApps is an app execution alias: `stat` and
 * `existsSync` fail on it (EACCES), `lstat` reads it.
 */
export const pathEntryExists = (p: string, ms = FS_TIMEOUT_MS): Promise<boolean> =>
  withTimeout(
    lstat(p).then(() => true),
    ms,
    false
  )

/* ───────────── Launching ───────────── */

/** Exit code of the hidden helper, or null when it took too long to tell. */
const HELPER_TIMEOUT_MS = 20_000

/** No shell, the arguments as an array (Node quotes each one for CreateProcess). */
export const spawnProcess: Spawner = (req) =>
  new Promise((resolve, reject) => {
    const child = spawn(req.file, req.args, {
      shell: false,
      windowsVerbatimArguments: false,
      detached: !req.waitExit,
      stdio: 'ignore',
      windowsHide: req.hidden
    })
    child.once('error', reject)
    if (!req.waitExit) {
      child.once('spawn', () => {
        child.unref()
        resolve(null)
      })
      return
    }
    const timer = setTimeout(() => {
      child.unref()
      resolve(null)
    }, HELPER_TIMEOUT_MS)
    timer.unref?.()
    child.once('exit', (code) => {
      clearTimeout(timer)
      resolve(code ?? 1)
    })
  })

export const errCode = (e: unknown): string =>
  (e as NodeJS.ErrnoException)?.code ?? (e as Error)?.message ?? String(e)
