// Runs the Storybook CLI from the canonical project path (same reason as scripts/electron-vite.mjs):
// with mixed `c:\` / `C:\` casing Vite treats one file as two modules and story imports / fonts 404.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const cwd = realpathSync.native(process.cwd())
const bin = fileURLToPath(
  new URL('../node_modules/storybook/dist/bin/dispatcher.js', import.meta.url)
)
const r = spawnSync(process.execPath, [realpathSync.native(bin), ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit'
})
process.exit(r.status ?? 1)
