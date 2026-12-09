// Runs electron-vite from the canonical project path.
// On Windows a terminal can start in `c:\…` while Node resolves packages to `C:\…`; with mixed drive-letter
// casing the bundler treats one file as two modules (two React copies → blank window on startup).
// For `dev` it also restarts electron-vite when the app asks for it («Тестовий режим» in Налаштування): see
// scripts/dev-relaunch.mjs.
import { spawnSync } from 'node:child_process'
import { realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV_RELAUNCH_ENV, DEV_RELAUNCH_EXIT, readHandoff, withPassArgs } from './dev-relaunch.mjs'

const cwd = realpathSync.native(process.cwd())
const bin = fileURLToPath(
  new URL('../node_modules/electron-vite/bin/electron-vite.js', import.meta.url)
)
let args = process.argv.slice(2)
const dev = args[0] === 'dev'
const handoff = join(tmpdir(), `vault-dev-relaunch-${process.pid}.json`)

for (;;) {
  rmSync(handoff, { force: true })
  const r = spawnSync(process.execPath, [realpathSync.native(bin), ...args], {
    cwd,
    stdio: 'inherit',
    env: dev ? { ...process.env, [DEV_RELAUNCH_ENV]: handoff } : process.env
  })
  const pass = dev && r.status === DEV_RELAUNCH_EXIT ? readHandoff(handoff) : null
  rmSync(handoff, { force: true })
  if (!pass) process.exit(r.status ?? 1)
  args = withPassArgs(args, pass)
}
