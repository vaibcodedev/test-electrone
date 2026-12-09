import type { Outside } from '../../core/outside'
import { UserError } from '../../core/util'

const IS_WIN = process.platform === 'win32'

export type OpenTarget = 'vscode' | 'cursor' | 'terminal' | 'folder'

/**
 * Characters a path may have to go to an editor or a terminal through a shell: letters and digits of any script,
 * space and `._-()[]{}':\/@+,=~`. Anything else (`" % & ; ^ | < > $ !` and the backtick) could be read by cmd.exe,
 * and `wt` splits its arguments at `;` — a folder named `x;calc` would start a program.
 */
const PATH_SAFE = /^[\p{L}\p{M}\p{N} ._\-()[\]{}':\\/@+,=~]+$/u

export const UNSAFE_PATH_MESSAGE =
  'У назві теки є символ, який не можна передати в термінал чи редактор (наприклад ; % & ^ ") — перейменуйте теку, щоб відкрити її звідси.'

/** No trailing separator: `"D:\"` would end the quoted argument with an escaped quote — a drive root is `D:\.`. */
export function launchPath(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '')
  return /^[A-Za-z]:$/.test(trimmed) ? `${trimmed}\\.` : trimmed || path
}

/**
 * «Відкрити в редакторі», «Термінал тут», «Папка» for a project folder — an existing folder whose path comes from the
 * database. Everything goes through the Outside port: an automated run starts nothing, it only reports the request.
 * A program that is not there says so in a toast (`fail`).
 */
export function openFolderIn(
  outside: Outside,
  path: string,
  target: OpenTarget,
  fail: (message: string) => void
): void {
  if (target === 'folder') {
    void outside.openPath(path)
    return
  }
  // Editors and terminals start through a shell.
  if (!PATH_SAFE.test(path)) throw new UserError(UNSAFE_PATH_MESSAGE)
  const quoted = `"${launchPath(path)}"`
  const launch = (command: string, onFail?: () => void): void =>
    outside.runDetached(command, onFail)
  if (target === 'vscode')
    launch(`code ${quoted}`, () =>
      fail(
        "Команду code не знайдено. У VS Code: Ctrl+Shift+P → «Shell Command: Install 'code' command in PATH»."
      )
    )
  else if (target === 'cursor')
    launch(`cursor ${quoted}`, () =>
      fail(
        "Команду cursor не знайдено. У Cursor: Ctrl+Shift+P → «Install 'cursor' command in PATH»."
      )
    )
  else if (IS_WIN)
    // Windows Terminal when it is installed, otherwise PowerShell in its own window, both in the project folder.
    launch(`wt -d ${quoted}`, () =>
      launch(`start "" /D ${quoted} powershell.exe -NoExit`, () =>
        fail('Не вдалося відкрити термінал: не знайдено ні Windows Terminal, ні PowerShell.')
      )
    )
  else if (process.platform === 'darwin') launch(`open -a Terminal ${quoted}`)
  else launch(`x-terminal-emulator --working-directory ${quoted}`)
}
