/**
 * The phone app (a PWA): built into out/phone/pwa, which the Worker serves under a strict CSP (cloud/src/http.ts) —
 * no inline scripts or styles, nothing from other hosts, no data: fonts. Run through scripts/build-phone.mjs (part of `npm run build`).
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { aliases } from '../../aliases.mjs'

const root = resolve('src/mobile')
const publicDir = join(root, 'public')

/**
 * Font subsets the interface never needs offline (Ukrainian and English text, digits, the hryvnia sign live in
 * latin / cyrillic and their -ext). The browser asks for them only when a record holds such characters; sw.js keeps
 * them after that first use.
 */
const RARE_FONT = /-(greek|vietnamese|math|symbols)-[\w-]+\.woff2$/

/** sw.js with the list of the build's files; its version changes with any of them. */
function serviceWorker(): Plugin {
  return {
    name: 'vault-phone-sw',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle): void {
      const copied = readdirSync(publicDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name))
      const hash = createHash('sha256')
      for (const file of copied) hash.update(readFileSync(file))
      for (const [name, item] of Object.entries(bundle))
        hash.update(name).update(item.type === 'chunk' ? item.code : item.source)
      const files = [
        ...Object.keys(bundle),
        ...copied.map((f) => f.slice(publicDir.length + 1).replaceAll('\\', '/'))
      ]
        .filter((name) => !RARE_FONT.test(name))
        // The assets server redirects /index.html to /: a redirected answer can't serve a navigation.
        .map((name) => (name === 'index.html' ? '/' : `/${name}`))
      const source = readFileSync(join(root, 'sw.js'), 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace("['__FILES__']", JSON.stringify(files.sort()))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    }
  }
}

export default defineConfig({
  root,
  publicDir,
  resolve: { alias: aliases('@', '@shared'), dedupe: ['react', 'react-dom'] },
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: {
    outDir: resolve('out/phone/pwa'),
    emptyOutDir: true,
    // Inlined assets would be data: addresses, which the CSP refuses for fonts.
    assetsInlineLimit: 0,
    // The app and the QR reader (loaded only for pairing); the service worker keeps both for offline starts.
    chunkSizeWarningLimit: 900,
    modulePreload: { polyfill: false }
  }
})
