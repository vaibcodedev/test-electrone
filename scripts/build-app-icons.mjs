// App icons from the one master drawing, build/icon.svg: node scripts/build-app-icons.mjs
// Writes build/icon.png (512), resources/icon.png (1024: window, tray, notifications), build/icon.ico (16…256),
// build/icon.icns (128…1024) and extension/icons/icon-{16,32,48,128}.png. The PNGs are drawn by Electron itself
// (scripts/render-svg.mjs), so no image library is needed; ICO and ICNS are plain containers around the PNGs.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024]
const work = mkdtempSync(join(tmpdir(), 'vault-icons-'))

try {
  execFileSync(require('electron'), [resolve('scripts/render-svg.mjs')], {
    env: {
      ...process.env,
      R_SVG: resolve('build/icon.svg'),
      R_SIZES: SIZES.join(','),
      R_OUT: work
    },
    stdio: 'inherit',
    timeout: 120_000
  })
  const png = (size) => readFileSync(join(work, `${size}.png`))
  const put = (file, data) => {
    mkdirSync(resolve(file, '..'), { recursive: true })
    writeFileSync(resolve(file), data)
  }

  put('build/icon.png', png(512))
  put('resources/icon.png', png(1024))
  for (const size of [16, 32, 48, 128]) put(`extension/icons/icon-${size}.png`, png(size))

  // ICO: a header and one directory entry per size, the PNG files follow as they are (Vista and later).
  const icoSizes = [16, 24, 32, 48, 64, 128, 256]
  const head = Buffer.alloc(6 + 16 * icoSizes.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(icoSizes.length, 4)
  let offset = head.length
  icoSizes.forEach((size, i) => {
    const data = png(size)
    const at = 6 + 16 * i
    head[at] = size === 256 ? 0 : size
    head[at + 1] = size === 256 ? 0 : size
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  put('build/icon.ico', Buffer.concat([head, ...icoSizes.map(png)]))

  // ICNS: 'icns', the total length, then (type, length, PNG) per size.
  const icnsTypes = { 128: 'ic07', 256: 'ic08', 512: 'ic09', 1024: 'ic10' }
  const parts = Object.entries(icnsTypes).map(([size, type]) => {
    const data = png(Number(size))
    const entry = Buffer.alloc(8)
    entry.write(type, 0, 'ascii')
    entry.writeUInt32BE(data.length + 8, 4)
    return Buffer.concat([entry, data])
  })
  const icns = Buffer.alloc(8)
  icns.write('icns', 0, 'ascii')
  icns.writeUInt32BE(8 + parts.reduce((n, p) => n + p.length, 0), 4)
  put('build/icon.icns', Buffer.concat([icns, ...parts]))
  console.log('icons written')
} finally {
  rmSync(work, { recursive: true, force: true })
}
