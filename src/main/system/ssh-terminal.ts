/**
 * «Відкрити в терміналі» for a server access: a visible terminal window running ssh. The person types the password
 * there — no secret is ever put on a command line, in the environment, a file, the log or the clipboard.
 *
 * Every user-typed part (host, login, port, key file) is checked against an allow-list first. Then no shell ever
 * re-parses them: the ssh call is a small PowerShell script where each argument is a single-quoted literal (splatted
 * as an array, so `--` and dashes reach ssh untouched), and the script itself travels base64-encoded
 * (`-EncodedCommand`): the command lines of wt.exe and powershell.exe hold only fixed words, absolute system paths
 * and base64 — no `;` (wt's command separator), no quotes, nothing cmd.exe or wt could split.
 *
 * Windows Terminal (wt.exe) opens it in a tab; without it a hidden PowerShell asks Windows (Start-Process) to open a
 * new console window. On a failed ssh the script waits for Enter, so the error stays readable.
 */

import { log } from '../core/logger'
import { UserError } from '../core/util'
import {
  encodePs,
  errCode,
  findSsh,
  isRegularFile,
  pathEntryExists,
  powershellPath,
  sessionArgs,
  sessionScript,
  spawnProcess,
  startProcessScript,
  wtPath
} from './ssh-process'
import { checkSshTarget, sshArgs, type SshTargetInput } from './ssh-target'

/** The narrow part Credentials needs: open a terminal for a checked target. */
export interface SshLauncher {
  open(target: SshTargetInput): Promise<void>
}

/** One process start. `waitExit` — wait for its exit code (the hidden helper); otherwise «started» is enough. */
export interface SpawnRequest {
  file: string
  args: string[]
  hidden: boolean
  waitExit: boolean
}

/** Resolves with the exit code (`waitExit`) or null; rejects when the process could not start. */
export type Spawner = (req: SpawnRequest) => Promise<number | null>

export interface SshTerminalDeps {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  /** A regular file exists at this absolute path (false when the disk does not answer in time). */
  isFile(path: string): Promise<boolean>
  /** Something exists at this path, links included (wt.exe is an app execution alias, not a regular file). */
  exists(path: string): Promise<boolean>
  spawn: Spawner
}

export class SshTerminal implements SshLauncher {
  private readonly deps: SshTerminalDeps

  constructor(deps: Partial<SshTerminalDeps> = {}) {
    this.deps = {
      platform: deps.platform ?? process.platform,
      env: deps.env ?? process.env,
      isFile: deps.isFile ?? ((p) => isRegularFile(p)),
      exists: deps.exists ?? ((p) => pathEntryExists(p)),
      spawn: deps.spawn ?? spawnProcess
    }
  }

  async open(input: SshTargetInput): Promise<void> {
    const { platform, env, isFile, exists } = this.deps
    if (platform !== 'win32')
      throw new UserError(
        'Відкрити в терміналі поки можна лише у Windows. Скопіюйте команду SSH і запустіть її у своєму терміналі.'
      )
    const target = await checkSshTarget(input, isFile)
    const ssh = await findSsh(env, isFile)
    if (!ssh)
      throw new UserError(
        'Не знайдено клієнт OpenSSH (ssh.exe). Встановіть його: Параметри Windows › Додаткові компоненти › «Клієнт OpenSSH» — і спробуйте ще раз.'
      )
    const powershell = powershellPath(env)
    if (!(await isFile(powershell)))
      throw new UserError(
        'Не знайдено Windows PowerShell — без нього Vault не може відкрити термінал.'
      )
    const session = sessionArgs(sessionScript(ssh, sshArgs(target)))

    const wt = wtPath(env)
    if (wt && (await exists(wt))) {
      try {
        // `--` ends wt's own options; everything after it is fixed words, system paths and base64.
        await this.deps.spawn({
          file: wt,
          args: ['new-tab', '--', powershell, ...session],
          hidden: false,
          waitExit: false
        })
        log.info('[ssh] terminal opened in Windows Terminal')
        return
      } catch (e) {
        log.warn(`[ssh] wt.exe did not start (${errCode(e)}), falling back to PowerShell`)
      }
    }

    let code: number | null
    try {
      code = await this.deps.spawn({
        file: powershell,
        args: [
          '-NoLogo',
          '-NoProfile',
          '-NonInteractive',
          '-EncodedCommand',
          encodePs(startProcessScript(powershell, session))
        ],
        hidden: true,
        waitExit: true
      })
    } catch (e) {
      log.error(`[ssh] powershell.exe did not start: ${errCode(e)}`)
      throw new UserError('Не вдалося відкрити термінал. Подробиці — у журналі.')
    }
    if (code === null) {
      // Unconfirmed is not success: the window may still appear, but the person must not be told it did.
      log.warn('[ssh] the PowerShell helper did not finish in time')
      throw new UserError(
        'Термінал не відповів вчасно. Якщо вікно так і не з’явилося, спробуйте ще раз.'
      )
    }
    if (code !== 0) {
      log.error(`[ssh] Start-Process failed, exit code ${code}`)
      throw new UserError('Не вдалося відкрити термінал. Подробиці — у журналі.')
    }
    log.info('[ssh] terminal opened in a PowerShell window')
  }
}

export {
  psLiteral,
  encodePs,
  sessionScript,
  sessionArgs,
  startProcessScript,
  powershellPath,
  wtPath,
  findSsh,
  FS_TIMEOUT_MS,
  withTimeout,
  isRegularFile,
  pathEntryExists,
  spawnProcess
} from './ssh-process'
export { SSH_ERRORS, isSafeWindowsPath, checkSshTarget, sshArgs } from './ssh-target'
export type { SshTargetInput, SshTarget } from './ssh-target'
