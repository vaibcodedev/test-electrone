/**
 * «Телефон»: builds what Vault uploads to the person's own Cloudflare (part of `npm run build`, shipped by the
 * installer as resources/phone):
 *   out/phone/pwa/          — the phone app (src/mobile)
 *   out/phone/worker/       — the Worker bundled into one ES module (cloud/src)
 *   out/phone/migrations/   — the D1 migrations (cloud/migrations)
 *   out/phone/bundle.json   — { version }: a hash of all of it; Vault compares it with what it deployed to offer
 *                             «Оновити сховище».
 * Vite runs from the canonical project path (see scripts/electron-vite.mjs: `c:\` / `C:\` casing).
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = realpathSync.native(process.cwd())
const vite = realpathSync.native(
  fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
)
const OUT = join(cwd, 'out', 'phone')

function build(config) {
  const r = spawnSync(process.execPath, [vite, 'build', '--config', config], {
    cwd,
    stdio: 'inherit'
  })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

function files(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
}

build('src/mobile/vite.config.mts')
build('cloud/vite.config.mts')

const migrations = join(OUT, 'migrations')
rmSync(migrations, { recursive: true, force: true })
mkdirSync(migrations, { recursive: true })
for (const name of readdirSync(join(cwd, 'cloud', 'migrations')).filter((n) => n.endsWith('.sql')))
  copyFileSync(join(cwd, 'cloud', 'migrations', name), join(migrations, name))

const hash = createHash('sha256')
for (const file of files(OUT)
  .filter((f) => !f.endsWith('bundle.json'))
  .sort()) {
  hash.update(relative(OUT, file).replaceAll('\\', '/'))
  // Line endings of a checkout must not change the version.
  hash.update(readFileSync(file).toString('binary').replaceAll('\r\n', '\n'))
}
writeFileSync(
  join(OUT, 'bundle.json'),
  `${JSON.stringify({ version: hash.digest('hex').slice(0, 16) }, null, 2)}\n`
)
console.log('✓ out/phone: застосунок для телефона, Worker і міграції зібрано')
