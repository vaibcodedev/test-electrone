import { log } from '../core/logger'
import { fieldMax } from '@shared/domain/limits'
import { UserError } from '../core/util'
import { app } from 'electron'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import type { AddressInfo } from 'net'
import { randomBytes, timingSafeEqual } from 'crypto'
import { join } from 'path'
import type { Api } from '@shared/api'
import {
  captureSchema,
  type CaptureClient,
  type CaptureInfo,
  type PairAnswer,
  type PairRequestView
} from '@shared/domain/dev'
import type { ConfigStore } from '../core/config-store'
import type { EventBus } from '../core/event-bus'
import { isExtensionOrigin, PairingBroker, type PairRequest } from './extension-pairing'

export const MAX_BODY = 30 * 1024 * 1024

/** captureSchema.screenshot.max: checked before parsing, so the popup learns that the picture is the problem. */
export const SCREENSHOT_MAX = fieldMax(captureSchema.shape.screenshot)

export const TOO_LARGE = 'Скриншот завеликий — виділіть меншу область або збережіть без скриншота.'

export const BAD_KEY =
  'Ключ не підходить. Скопіюйте новий у Vault: Налаштування → «Розширення для Chrome».'

const PAIR_FORBIDDEN = 'Під’єднатися до Vault може лише розширення браузера.'

const PAIR_RATE = 'Забагато запитів на під’єднання. Зачекайте хвилину й спробуйте ще раз.'

const PAIR_GONE = 'Запит уже не дійсний. Натисніть «Під’єднати до Vault» у розширенні ще раз.'

/** Pairing protocol version in /ping and in the 401 reply: a popup that sees it offers «Під’єднати до Vault». */
export const PAIR_PROTOCOL = 1

/** What the extension may send (CORS): its key, and its version for «Завершіть оновлення» (extension-seen.ts). */
const ALLOW_HEADERS =
  'Content-Type, X-Vault-Key, X-Vault-Extension, X-Vault-Extension-Reloaded, X-Vault-Extension-Instance'

/** Paired extensions remembered for Settings (Chrome, Edge, a second profile…). */
const CLIENTS_MAX = 10

/** A request refused by size (413), not by content. */
export class TooLargeError extends UserError {}

/** The extension shipped with Vault: resources/extension when installed, the repo's extension/ in development. */
export function bundledExtensionDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'extension')
    : join(app.getAppPath(), 'extension')
}

/** What the bridge needs to know about the extension folder (ExtensionFolder implements it). */
export interface ExtensionFolderInfo {
  readonly dir: string
  readonly version: string | null
  readonly extensionId: string | null
}

export interface CaptureServerOptions {
  pairing?: PairingBroker
  folder?: ExtensionFolderInfo
  /** The extension reported another version about itself («Завершіть оновлення» follows it). */
  onExtensionSeen?: () => void
}

/** The server itself: key, pairing, listening, CORS, reading a request. */
export abstract class CaptureHttp {
  private server: Server | null = null
  private listening = false
  private readonly pairing: PairingBroker
  protected readonly folder: ExtensionFolderInfo
  protected readonly onExtensionSeen: () => void

  constructor(
    protected readonly config: ConfigStore,
    protected readonly api: () => Api,
    protected readonly bus: EventBus,
    protected readonly openRoute: (route: string) => void,
    protected readonly icon: string,
    opts: CaptureServerOptions = {}
  ) {
    this.pairing = opts.pairing ?? new PairingBroker()
    this.onExtensionSeen = opts.onExtensionSeen ?? ((): void => undefined)
    // Lazily: the bundled path asks Electron, which a unit test without a folder does not have.
    this.folder = opts.folder ?? {
      get dir() {
        return bundledExtensionDir()
      },
      version: null,
      extensionId: null
    }
    config.onSettingsChange(() => this.restart())
  }

  token(): string {
    let t = this.config.secret('captureKey')
    if (!t) {
      t = randomBytes(24).toString('base64url')
      this.config.setSecret('captureKey', t)
    }
    return t
  }

  /** A new key disconnects every extension holding the old one («Відключити»): the paired list goes too. */
  regenerate(): string {
    this.config.setSecret('captureKey', null)
    this.config.captureClients = []
    return this.token()
  }

  get extensionDir(): string {
    return this.folder.dir
  }

  info(): CaptureInfo {
    const s = this.config.settings
    return {
      enabled: s.captureEnabled,
      port: s.capturePort,
      token: this.token(),
      extensionDir: this.folder.dir,
      extensionVersion: this.folder.version,
      running: this.listening,
      clients: this.config.captureClients.map((c): CaptureClient => ({
        ...c,
        vault: this.isVaultExtension(c.origin)
      }))
    }
  }

  /** The request waiting for «Дозволити» / «Відхилити», as the dialog shows it. */
  pendingPair(): PairRequestView | null {
    return this.view(this.pairing.pending())
  }

  /** The dialog follows every change: a new request, a replaced one, an answer, expiry. */
  onPairChange(listener: (pending: PairRequestView | null) => void): () => void {
    return this.pairing.onChange((r) => listener(this.view(r)))
  }

  /** The person's answer in Vault. A request replaced or expired under the dialog is refused, never approved. */
  answerPair({ id, allow }: PairAnswer): void {
    const pending = this.pairing.pending()
    if (!pending || pending.id !== id || !this.pairing.answer(id, allow))
      throw new UserError(PAIR_GONE)
    log.info(`[capture] pairing ${allow ? 'allowed' : 'denied'} for ${pending.origin}`)
    if (allow) this.remember(pending.origin)
  }

  private view(r: PairRequest | null): PairRequestView | null {
    return r
      ? {
          id: r.id,
          origin: r.origin,
          vault: this.isVaultExtension(r.origin),
          expiresAt: r.expiresAt
        }
      : null
  }

  private isVaultExtension(origin: string): boolean {
    const id = this.folder.extensionId
    return !!id && origin === `chrome-extension://${id}`
  }

  private remember(origin: string): void {
    const rest = this.config.captureClients.filter((c) => c.origin !== origin)
    this.config.captureClients = [{ origin, approvedAt: Date.now() }, ...rest].slice(0, CLIENTS_MAX)
  }

  /** The port start() last tried: a server that failed to listen has no address, yet that port was tried. */
  private port: number | null = null

  start(): void {
    const s = this.config.settings
    if (!s.captureEnabled || this.server) return
    this.port = s.capturePort
    this.server = createServer((req, res) => void this.handle(req, res))
    this.server.on('error', (e: NodeJS.ErrnoException) => {
      this.listening = false
      // Usually another Vault (the installed one next to `npm run dev`) already listens there: the extension
      // talks to it. Expected, so a warning, not an error with a stack.
      if (e.code === 'EADDRINUSE')
        log.warn(
          `[capture] port ${s.capturePort} is taken (another Vault?) — capture is off in this one`
        )
      else log.error('[capture]', e)
    })
    this.server.listen(s.capturePort, '127.0.0.1', () => {
      this.listening = true
    })
  }

  stop(): void {
    this.server?.close()
    this.server = null
    this.port = null
    this.listening = false
    this.pairing.dispose()
  }

  /** Any settings change lands here: only turning capture on/off or a new port touches the server. */
  private restart(): void {
    const s = this.config.settings
    if (!s.captureEnabled) return this.stop()
    if (!this.server || this.port !== s.capturePort) {
      this.stop()
      this.start()
    }
  }

  protected cors(req: IncomingMessage, res: ServerResponse): void {
    const origin = req.headers.origin ?? ''
    if (origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://')) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Headers', ALLOW_HEADERS)
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      res.setHeader('Vary', 'Origin')
    }
  }

  protected json(res: ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(body))
  }

  protected authorized(req: IncomingMessage): boolean {
    const given = Buffer.from(String(req.headers['x-vault-key'] ?? ''))
    const expected = Buffer.from(this.token())
    return given.length === expected.length && timingSafeEqual(given, expected)
  }

  /** Host is this server itself: a page that rebinds its own domain to 127.0.0.1 sends another Host. */
  private ownHost(req: IncomingMessage): boolean {
    const port = (this.server?.address() as AddressInfo | null)?.port
    const host = req.headers.host ?? ''
    return !!port && (host === `127.0.0.1:${port}` || host === `localhost:${port}`)
  }

  /**
   * POST /pair — an extension asks for access without a key: one waiting request, the window comes up with
   * «Дозволити розширенню доступ?». POST /pair/<id> — its poll: waiting / approved (+ the key, once) / denied /
   * expired; POST /pair/<id>/cancel — «Скасувати». POST, not GET: Chrome adds the Origin header to an extension's GET only for hosts it may not
   * access, and 127.0.0.1 is in its host_permissions. Only extension origins on our own Host get an answer;
   * the key is never logged.
   */
  protected handlePair(req: IncomingMessage, res: ServerResponse, path: string): void {
    const origin = req.headers.origin
    if (!this.ownHost(req) || !isExtensionOrigin(origin))
      return this.json(res, 403, { ok: false, error: PAIR_FORBIDDEN })
    if (req.method === 'POST' && path === '/pair') {
      const opened = this.pairing.open(origin)
      if (!opened.ok) return this.json(res, 429, { ok: false, error: PAIR_RATE })
      log.info(`[capture] pairing requested by ${origin}`)
      return this.json(res, 200, { ok: true, id: opened.id, expiresIn: opened.expiresIn })
    }
    const m = path.match(/^\/pair\/([\w-]{1,64})$/)
    if (req.method === 'POST' && m) {
      const poll = this.pairing.poll(m[1], origin)
      if (poll.state === 'approved')
        return this.json(res, 200, { ok: true, state: 'approved', key: this.token() })
      return this.json(res, 200, { ok: true, ...poll })
    }
    // «Скасувати» in the popup: the question in Vault goes away with it.
    const cancel = path.match(/^\/pair\/([\w-]{1,64})\/cancel$/)
    if (req.method === 'POST' && cancel)
      return this.json(res, 200, { ok: this.pairing.cancel(cancel[1], origin) })
    return this.json(res, 404, { ok: false, error: 'Невідомий запит' })
  }

  protected readBody(req: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      let size = 0
      const chunks: Buffer[] = []
      // Over the limit: keep draining without storing, so the popup gets a 413 instead of a torn connection.
      req.on('data', (c: Buffer) => {
        size += c.length
        if (size <= MAX_BODY) chunks.push(c)
      })
      req.on('end', () =>
        size > MAX_BODY
          ? reject(new TooLargeError(TOO_LARGE))
          : resolve(Buffer.concat(chunks).toString('utf8'))
      )
      req.on('error', reject)
    })
  }

  // Implemented by a later part of the class.
  protected abstract handle(req: IncomingMessage, res: ServerResponse): Promise<void>
}
