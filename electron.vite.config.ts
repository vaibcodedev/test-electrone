import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { aliases } from './aliases.mjs'

/** The CSP allows the dev server's HMR origins only while developing: the packaged window talks to itself alone. */
const stripDevCsp: Plugin = {
  name: 'vault-strip-dev-csp',
  apply: 'build',
  transformIndexHtml: (html, ctx) =>
    ctx.filename.endsWith('index.html')
      ? html.replace(' ws://localhost:* http://localhost:*', '')
      : html
}

export default defineConfig({
  main: {
    resolve: {
      alias: aliases('@shared', '@main')
    }
  },
  preload: {
    resolve: {
      alias: aliases('@shared')
    },
    build: {
      // Sandboxed preload must be a single self-contained bundle.
      externalizeDeps: false
    }
  },
  renderer: {
    resolve: {
      alias: aliases('@', '@shared')
    },
    plugins: [react(), tailwindcss(), stripDevCsp],
    // Workers (finance plan options) as ES modules: they import the shared engine like the page does.
    worker: { format: 'es' },
    server: {
      // The component preview iframe is sandboxed (opaque origin) and needs CORS in dev.
      cors: true
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          preview: resolve('src/renderer/preview.html')
        },
        output: {
          // React must live in exactly one chunk: when Rolldown spread react / react-dom across shared
          // chunks, hooks hit a null dispatcher at startup (blank window, "reading 'useContext'").
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /[\/]node_modules[\/](react|react-dom|scheduler)[\/]/,
                priority: 20
              }
            ]
          }
        }
      }
    }
  }
})
