/**
 * What Vault uploads to the person's Cloudflare, built by `npm run build` (scripts/build-phone.mjs) into out/phone and
 * shipped by the installer as resources/phone: the phone app, the Worker as one ES module, the D1 migrations and
 * bundle.json with the version of all of it.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'

export interface BundleAsset {
  /** «/index.html», «/assets/app.js». */
  path: string
  data: Uint8Array
  type: string
}

export interface PhoneBundle {
  version: string
  worker: string
  /** In order: «0001_init.sql» and so on. */
  migrations: { name: string; sql: string }[]
  assets: BundleAsset[]
}

export interface BundleSource {
  /** null — not built (a dev checkout before `npm run build`). */
  version(): string | null
  load(): Promise<PhoneBundle>
}

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  png: 'image/png',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  txt: 'text/plain; charset=utf-8'
}

/** As Cloudflare's direct upload expects; `application/null` — no Content-Type when served. */
export const contentType = (path: string): string =>
  TYPES[extname(path).slice(1).toLowerCase()] ?? 'application/null'

/** The manifest hash: 32 hex characters of SHA-256 over the base64 content and the extension (Cloudflare's example). */
export function assetHash(path: string, data: Uint8Array): string {
  return createHash('sha256')
    .update(Buffer.from(data).toString('base64'))
    .update(extname(path).slice(1))
    .digest('hex')
    .slice(0, 32)
}

/** The bundle in a folder (resources/phone, or out/phone in development). */
export function folderBundle(dir: string): BundleSource {
  let version: string | null | undefined
  const readVersion = (): string | null => {
    if (version === undefined) {
      try {
        const raw = readFileSync(join(dir, 'bundle.json'), 'utf8')
        const v = (JSON.parse(raw) as { version?: unknown }).version
        version = typeof v === 'string' && v ? v : null
      } catch {
        version = null
      }
    }
    return version
  }
  return {
    version: readVersion,
    load: async () => {
      const v = readVersion()
      const pwa = join(dir, 'pwa')
      if (!v || !existsSync(pwa)) throw new Error('phone bundle is missing')
      const assets: BundleAsset[] = []
      for (const f of readdirSync(pwa, { recursive: true, withFileTypes: true })) {
        if (!f.isFile()) continue
        const abs = join(f.parentPath, f.name)
        const path = `/${relative(pwa, abs).replaceAll('\\', '/')}`
        assets.push({ path, data: await readFile(abs), type: contentType(path) })
      }
      const mDir = join(dir, 'migrations')
      const migrations = await Promise.all(
        readdirSync(mDir)
          .filter((n) => n.endsWith('.sql'))
          .sort()
          .map(async (name) => ({ name, sql: await readFile(join(mDir, name), 'utf8') }))
      )
      const worker = await readFile(join(dir, 'worker', 'worker.js'), 'utf8')
      return { version: v, worker, migrations, assets }
    }
  }
}
