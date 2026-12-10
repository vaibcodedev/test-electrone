/**
 * The Worker as one ES module (out/phone/worker/worker.js): Vault uploads it to the person's Cloudflare through the
 * REST API, so it has to be bundled here, the way `wrangler deploy` would. Run through scripts/build-phone.mjs.
 */
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  root: resolve('cloud'),
  publicDir: false,
  build: {
    outDir: resolve('out/phone/worker'),
    emptyOutDir: true,
    target: 'es2022',
    minify: false,
    lib: {
      entry: resolve('cloud/src/worker.ts'),
      formats: ['es'],
      fileName: () => 'worker.js'
    }
  }
})
