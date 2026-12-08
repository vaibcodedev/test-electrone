import { net, protocol } from 'electron'
import { is } from '@electron-toolkit/utils'
import { join, normalize, relative } from 'path'
import { pathToFileURL } from 'url'
import type { FileStorage } from '../services/file-storage'
import { thumbnailOf } from './thumbnails'

/**
 * Custom schemes:
 *  - vault-file://f/<relative path>  → serves user files from the data folder (never arbitrary disk paths)
 *  - vault-file://t/<relative path>  → the same file's tile-sized thumbnail (system/thumbnails.ts), else the file
 *  - app://renderer/<path>           → serves the built renderer in production (instead of file://),
 *    which lets the sandboxed component-preview iframe load its scripts via CORS.
 */
export const FILE_SCHEME = 'vault-file'
export const APP_SCHEME = 'app'

/** Must run before app 'ready'. */
export function registerSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: FILE_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true
      }
    },
    {
      scheme: APP_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        codeCache: true
      }
    }
  ])
}

/** Our own page: app://renderer, or the dev server while developing. */
function appOrigin(): string {
  const dev = process.env['ELECTRON_RENDERER_URL']
  return is.dev && dev ? new URL(dev).origin : 'app://renderer'
}

/**
 * Who may read these schemes from another origin. User files — only our page (the palette of a picture reads its
 * pixels through a canvas). The built app — only the sandboxed component preview: an iframe with `allow-scripts` has
 * the opaque origin "null", and our own pages load it same-origin. Not "*": any other document had read access.
 */
const FILE_CORS = (): Record<string, string> => ({ 'Access-Control-Allow-Origin': appOrigin() })
const APP_CORS = { 'Access-Control-Allow-Origin': 'null' }

async function withHeaders(res: Response, extra: Record<string, string>): Promise<Response> {
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(extra)) headers.set(k, v)
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
}

export function handleFileProtocol(storage: FileStorage, thumbsDir: string): void {
  protocol.handle(FILE_SCHEME, async (request) => {
    try {
      const { host, pathname } = new URL(request.url)
      const stored = storage.resolve(decodeURIComponent(pathname.replace(/^\/+/, '')))
      const thumb = host === 't' ? await thumbnailOf(stored, thumbsDir).catch(() => null) : null
      const abs = thumb ?? stored
      // Range is passed on so long videos (designs, up to 300 MB) can seek instead of loading from the start.
      const range = request.headers.get('range')
      const res = await net.fetch(
        pathToFileURL(abs).toString(),
        range ? { headers: { Range: range } } : undefined
      )
      // User files are data, never code: anything except PDF (Chromium's viewer needs scripts) gets a CSP
      // sandbox, so an imported .html/.svg can't run scripts in the vault-file:// origin.
      const isPdf = /\.pdf$/i.test(abs)
      return withHeaders(res, {
        ...FILE_CORS(),
        'Cache-Control': 'max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        ...(isPdf
          ? {}
          : {
              'Content-Security-Policy':
                "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; media-src 'self'"
            })
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

export function handleAppProtocol(rendererDir: string): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const { host, pathname } = new URL(request.url)
    if (host !== 'renderer') return new Response('Not found', { status: 404 })
    const target = normalize(join(rendererDir, decodeURIComponent(pathname)))
    if (relative(rendererDir, target).startsWith('..'))
      return new Response('Forbidden', { status: 403 })
    try {
      const res = await net.fetch(pathToFileURL(target).toString())
      return withHeaders(res, APP_CORS)
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}
