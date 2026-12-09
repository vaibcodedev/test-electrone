import { app, BrowserWindow, session, type NativeImage, type Session } from 'electron'
import { log } from '../core/logger'
import type { SvgRasterizer } from '../services/link-meta'

/**
 * A site's SVG icon drawn into a PNG, where the SVG can do nothing: an offscreen window (never shown, not even off
 * screen) with javascript off, sandbox, no node, contextIsolation, in its own in-memory session that cancels every
 * request but the one local document. The SVG is shown only as <img src="data:image/svg+xml…">: an SVG used as an
 * image never runs its scripts nor loads anything. One at a time, ≤ 512 KB in, ≤ 3 s, the window is destroyed in
 * `finally`. Failure — no icon; the log gets a short reason only (the caller logs the host).
 */
export const SVG_RASTER = { maxBytes: 512 * 1024, size: 128, timeoutMs: 3000 }

const PARTITION = 'vault-svg-raster'
/** The one document the window may load (base64: the SVG's text never becomes markup of the page). */
const DOC_PREFIX = 'data:text/html;base64,'

class Refused extends Error {}

function lockedSession(): Session {
  // No «persist:» prefix: in memory only, no cache on disk, nothing shared with Vault's own pages.
  const ses = session.fromPartition(PARTITION, { cache: false })
  ses.webRequest.onBeforeRequest((details, callback) =>
    callback({
      cancel: !(details.resourceType === 'mainFrame' && details.url.startsWith(DOC_PREFIX))
    })
  )
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
  return ses
}

function page(svg: Uint8Array): string {
  const { size } = SVG_RASTER
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  // alt="": a broken SVG draws nothing (no «broken image» sign), and an empty frame is refused below.
  const html = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>html,body{margin:0;background:transparent;overflow:hidden}img{display:block;width:${size}px;height:${size}px;object-fit:contain}</style>
</head><body><img alt="" src="${src}"></body></html>`
  return DOC_PREFIX + Buffer.from(html, 'utf8').toString('base64')
}

/** Nothing drawn: every pixel transparent. */
function blank(image: NativeImage): boolean {
  const bitmap = image.toBitmap()
  for (let i = 3; i < bitmap.length; i += 4) if (bitmap[i] !== 0) return false
  return true
}

export class ElectronSvgRasterizer implements SvgRasterizer {
  private ses: Session | null = null
  private chain: Promise<unknown> = Promise.resolve()

  toPng(svg: Uint8Array): Promise<Buffer | null> {
    const job = this.chain.then(() => this.draw(svg))
    this.chain = job.catch(() => undefined)
    return job
  }

  private async draw(svg: Uint8Array): Promise<Buffer | null> {
    if (svg.byteLength > SVG_RASTER.maxBytes) return this.refuse('size')
    if (!app.isReady()) return this.refuse('not ready')
    this.ses ??= lockedSession()
    const { size, timeoutMs } = SVG_RASTER
    const win = new BrowserWindow({
      show: false,
      width: size,
      height: size,
      useContentSize: true,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      skipTaskbar: true,
      focusable: false,
      webPreferences: {
        offscreen: true,
        session: this.ses,
        sandbox: true,
        javascript: false,
        nodeIntegration: false,
        nodeIntegrationInSubFrames: false,
        contextIsolation: true,
        webSecurity: true,
        webgl: false,
        plugins: false,
        spellcheck: false,
        disableDialogs: true,
        navigateOnDragDrop: false,
        backgroundThrottling: false
      }
    })
    let timer: NodeJS.Timeout | undefined
    try {
      const contents = win.webContents
      contents.setWindowOpenHandler(() => ({ action: 'deny' }))
      contents.on('will-navigate', (event) => event.preventDefault())
      let wanted = false
      const painted = new Promise<NativeImage>((resolve) =>
        contents.on('paint', (_event, _dirty, image) => {
          if (wanted && !image.isEmpty()) resolve(image)
        })
      )
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Refused('timeout')), timeoutMs)
      })
      const loading = win.loadURL(page(svg))
      // Lost to the timeout: its rejection (the window is destroyed) is expected.
      loading.catch(() => undefined)
      // did-finish-load waits for the <img>: the next frame has the picture.
      await Promise.race([loading, timeout])
      wanted = true
      contents.invalidate()
      const frame = await Promise.race([painted, timeout])
      const image =
        frame.getSize().width === size && frame.getSize().height === size
          ? frame
          : frame.resize({ width: size, height: size, quality: 'best' })
      if (blank(image)) return this.refuse('empty')
      return image.toPNG()
    } catch (e) {
      return this.refuse(e instanceof Refused ? e.message : 'load')
    } finally {
      clearTimeout(timer)
      win.destroy()
    }
  }

  private refuse(reason: string): null {
    log.warn(`[svg-raster] not drawn (${reason})`)
    return null
  }
}
