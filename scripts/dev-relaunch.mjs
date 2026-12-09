// `npm run dev` restarts itself for «Тестовий режим» (docs: .claude/rules/testing-scripts.md): electron-vite owns the
// Electron process, so the app cannot app.relaunch() — it writes the arguments of the next start to a file named by
// DEV_RELAUNCH_ENV and exits with DEV_RELAUNCH_EXIT; scripts/electron-vite.mjs starts electron-vite again with them.
import { readFileSync } from 'node:fs'

export const DEV_RELAUNCH_ENV = 'VAULT_DEV_RELAUNCH_FILE'
export const DEV_RELAUNCH_EXIT = 75

/** `dev [electron-vite flags] -- [flags for Electron]` → the same with `pass` as the flags for Electron. */
export function withPassArgs(args, pass) {
  const at = args.indexOf('--')
  const own = at === -1 ? args : args.slice(0, at)
  return pass.length ? [...own, '--', ...pass] : own
}

/** The arguments the app left, or null (no file, or not what we wrote). */
export function readHandoff(file) {
  try {
    const { args } = JSON.parse(readFileSync(file, 'utf8'))
    return Array.isArray(args) && args.every((a) => typeof a === 'string') ? args : null
  } catch {
    return null
  }
}
