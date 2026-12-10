// Builds the phone app (src/mobile) from the canonical project path — same reason as scripts/electron-vite.mjs:
// with mixed `c:\` / `C:\` casing Vite bundles React twice.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const cwd = realpathSync.native(process.cwd())
const bin = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const r = spawnSync(
  process.execPath,
  [realpathSync.native(bin), ...process.argv.slice(2), '--config', 'src/mobile/vite.config.mts'],
  { cwd, stdio: 'inherit' }
)
process.exit(r.status ?? 1)
