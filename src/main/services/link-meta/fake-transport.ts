/**
 * A pretend internet for e2e and screenshots (VAULT_FAKE_LINK_META=1, unpackaged builds only): every host
 * resolves to a public documentation-free address and answers with a small page about itself, so «Підтягувати
 * дані сайтів» is exercised end to end without a single real request. Hosts starting with «noimage.» have no
 * preview picture, «broken.» answer 500, «slow.» never answer (the 8 s timeout), «svgicon.» offer only an SVG icon
 * (no /favicon.ico: drawn into a PNG), «noicon.» have no icon at all.
 */
import { nativeImage } from 'electron'
import { PALETTE } from '@shared/colors'
import type { LinkResponse, LinkTransport } from './safe-fetch'

const hash = (text: string): number =>
  [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** A 600×315 gradient in the host's colour (the og:image ratio). */
function picture(host: string, width = 600, height = 315): Buffer {
  const [r, g, b] = PALETTE[hash(host) % PALETTE.length]
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16))
  const bitmap = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2
      const i = (y * width + x) * 4
      // BGRA
      bitmap[i] = Math.round(b * (1 - t * 0.5))
      bitmap[i + 1] = Math.round(g * (1 - t * 0.5))
      bitmap[i + 2] = Math.round(r * (1 - t * 0.5))
      bitmap[i + 3] = 255
    }
  return nativeImage.createFromBitmap(bitmap, { width, height }).toPNG()
}

/** An SVG icon in the host's colour, with a script that must never run. */
function svgIcon(host: string): string {
  const colour = PALETTE[hash(host) % PALETTE.length]
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><script>alert(1)</script>
<rect width="32" height="32" rx="8" fill="${colour}"/><circle cx="16" cy="16" r="7" fill="#fff"/></svg>`
}

const notFound: LinkResponse = { status: 404, headers: {}, body: Buffer.alloc(0) }

function iconLink(host: string): string {
  if (host.startsWith('noicon.')) return ''
  if (host.startsWith('svgicon.')) return '<link rel="icon" type="image/svg+xml" href="/icon.svg">'
  return '<link rel="icon" sizes="64x64" href="/icon.png">'
}

function page(host: string): string {
  const image = host.startsWith('noimage.')
    ? ''
    : '<meta property="og:image" content="/preview.png">'
  return `<!doctype html><html><head><meta charset="utf-8">
<title>Сторінка ${host}</title>
<meta property="og:title" content="Сторінка ${host}">
<meta property="og:description" content="Опис сайту ${host} &mdash; з його власних метатегів.">
<meta property="og:site_name" content="${host}">
${image}
${iconLink(host)}
</head><body><p>${host}</p></body></html>`
}

export const fakeTransport: LinkTransport = {
  resolve: async () => ['93.184.215.14'],
  get: async (url): Promise<LinkResponse> => {
    const host = url.hostname
    if (host.startsWith('broken.')) return { status: 500, headers: {}, body: Buffer.alloc(0) }
    if (host.startsWith('slow.')) return new Promise<LinkResponse>(() => undefined)
    if (url.pathname === '/preview.png')
      return { status: 200, headers: { 'content-type': 'image/png' }, body: picture(host) }
    if (url.pathname === '/icon.svg' && host.startsWith('svgicon.'))
      return {
        status: 200,
        headers: { 'content-type': 'image/svg+xml' },
        body: Buffer.from(svgIcon(host), 'utf8')
      }
    if (/^(svgicon|noicon)\./.test(host) && ['/icon.png', '/favicon.ico'].includes(url.pathname))
      return notFound
    if (url.pathname === '/icon.png' || url.pathname === '/favicon.ico')
      return {
        status: 200,
        headers: { 'content-type': 'image/png' },
        body: picture(`${host}/icon`, 64, 64)
      }
    return {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: Buffer.from(page(host), 'utf8')
    }
  }
}
