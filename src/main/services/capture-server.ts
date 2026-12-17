import { log } from '../core/logger'
import { ZodError } from 'zod'
import { UserError } from '../core/util'
import { showNotification } from '../core/notify'
import { formatError } from '../ipc/rpc-utils'
import { configureZod } from '@shared/zod-locale'
import { app } from 'electron'
import { type IncomingMessage, type ServerResponse } from 'http'
import { ACCEPTED_CAPTURE_TARGETS, captureSchema } from '@shared/domain/dev'
import { type FileSource } from '@shared/domain/designs'
import { ENTITY_META, currentEntityType, type EntityType } from '@shared/entity-types'
import {
  BOOKMARK_NOTES_MAX,
  COMPONENT_DESC_MAX,
  DESIGN_NOTES_MAX,
  JOB_DESC_MAX,
  JOB_NOTES_MAX,
  LIBRARY_NOTES_MAX,
  captureIssue,
  captureTitle,
  clip,
  problemFrom,
  guessBookmarkKind,
  libraryFrom,
  savedLibrary,
  noteFrom,
  snippetFrom,
  type Capture
} from './capture-convert'
import {
  BAD_KEY,
  CaptureHttp,
  MAX_BODY,
  PAIR_PROTOCOL,
  SCREENSHOT_MAX,
  TOO_LARGE,
  TooLargeError
} from './capture-http'
import { noteExtension } from './extension-seen'
import { boardOfPage, existingVacancy } from './capture-vacancy'

configureZod()

/**
 * Local bridge for the Vault Chrome extension.
 * - listens on 127.0.0.1 only (never the network);
 * - every request must carry the secret key shown in Settings (X-Vault-Key), compared in constant time;
 * - the one exception is pairing (/pair): an extension origin asks, the person clicks «Дозволити» in Vault,
 *   and only then the extension gets the key (rules in PairingBroker);
 * - only chrome-extension:// origins get CORS headers.
 */
export class CaptureServer extends CaptureHttp {
  protected async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    this.cors(req, res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }
    const path = (req.url ?? '').split('?')[0]
    if (path === '/pair' || path.startsWith('/pair/')) return this.handlePair(req, res, path)
    // `app` + `pair`: a popup without a key learns that Vault is here and can pair; old popups read `error` only.
    if (!this.authorized(req))
      return this.json(res, 401, { ok: false, error: BAD_KEY, app: 'vault', pair: PAIR_PROTOCOL })
    const ping = req.method === 'GET' && path === '/ping'
    // Only a note of which extension was heard from: a failure to write it never costs the request its answer.
    try {
      noteExtension(this.config, req.headers, this.folder.version, ping, this.onExtensionSeen)
    } catch (e) {
      log.warn('[capture] extension seen', e instanceof Error ? e.message : String(e))
    }
    try {
      if (req.method === 'GET' && req.url === '/ping')
        // `targets`: what this Vault saves — a newer popup asks for an update instead of a refusal; old ones ignore it.
        // Older names stay in the list (`fix` of «Проблема»): a popup before 0.4 saves them as before.
        // `extension`: the version in the extension folder — an older extension reloads itself to pick it up.
        return this.json(res, 200, {
          ok: true,
          app: 'vault',
          version: app.getVersion(),
          targets: ACCEPTED_CAPTURE_TARGETS,
          extension: this.folder.version,
          pair: PAIR_PROTOCOL
        })
      if (req.method === 'POST' && req.url === '/capture') {
        if (Number(req.headers['content-length']) > MAX_BODY) throw new TooLargeError(TOO_LARGE)
        const body = JSON.parse(await this.readBody(req)) as { screenshot?: unknown } | null
        if (typeof body?.screenshot === 'string' && body.screenshot.length > SCREENSHOT_MAX)
          throw new TooLargeError(TOO_LARGE)
        const input = captureSchema.safeParse(body)
        if (!input.success)
          return this.json(res, 400, { ok: false, error: captureIssue(input.error) })
        const saved = await this.capture(input.data)
        const meta = ENTITY_META[saved.type]
        // The same page in «Закладки» already: nothing new, the popup says so (old popups show `warning`).
        if (saved.existing) return this.json(res, 200, { ok: true, ...saved, section: meta.plural })
        this.bus.dataChanged('all')
        showNotification(
          { title: 'Збережено у Vault', body: `${meta.label}: ${saved.title}`, icon: this.icon },
          () => this.openRoute(meta.route(saved.id))
        )
        // `section` tells the popup where to look («Збережено в розділі «Галерея»»); old popups ignore it.
        return this.json(res, 200, { ok: true, ...saved, section: meta.plural })
      }
      if (req.method === 'POST' && req.url === '/open') {
        const { type, id } = (JSON.parse(await this.readBody(req)) ?? {}) as {
          type?: unknown
          id?: unknown
        }
        // An older type name (`fix`) reads as today's: a record saved before the update still opens.
        const known = typeof type === 'string' ? currentEntityType(type) : null
        if (!known || typeof id !== 'string' || !id)
          return this.json(res, 400, { ok: false, error: 'Невідомий запис' })
        this.openRoute(ENTITY_META[known].route(id))
        return this.json(res, 200, { ok: true })
      }
      return this.json(res, 404, { ok: false, error: 'Невідомий запит' })
    } catch (e) {
      if (e instanceof TooLargeError) return this.json(res, 413, { ok: false, error: e.message })
      // Same wording as the app (zod issues → «Назва: занадто довго…»), never a raw JSON dump in the popup.
      if (e instanceof ZodError || e instanceof UserError)
        return this.json(res, 400, { ok: false, error: formatError(e).error })
      if (e instanceof SyntaxError)
        return this.json(res, 400, { ok: false, error: 'Некоректний запит від розширення' })
      log.error('[capture]', e)
      return this.json(res, 500, {
        ok: false,
        error:
          'Не вдалося зберегти у Vault — подробиці в журналі: Налаштування → Дані → «Відкрити журнал».'
      })
    }
  }

  private screenshotSource(dataUrl: string | null, name: string): FileSource | null {
    if (!dataUrl) return null
    const m = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/)
    if (!m) return null
    const ext = m[1] === 'image/jpeg' ? 'jpg' : m[1].split('/')[1]
    return {
      kind: 'bytes',
      name: `${name}.${ext}`,
      mime: m[1],
      data: new Uint8Array(Buffer.from(m[2], 'base64'))
    }
  }

  private async tagIds(names: string[]): Promise<string[]> {
    const ids: string[] = []
    for (const name of names) ids.push((await this.api().tags.create({ name })).id)
    return ids
  }

  private async capture(input: Capture): Promise<{
    type: EntityType
    id: string
    title: string
    warning?: string
    existing?: boolean
  }> {
    const api = this.api()
    const shot = this.screenshotSource(input.screenshot, 'screenshot')
    // Before the tags are created: a page saved already leaves no orphan tags behind.
    const bookmark = input.target === 'bookmark' ? await api.bookmarks.findByUrl(input.url) : null
    if (bookmark) {
      const { id, title } = bookmark
      const warning = 'Ця сторінка вже є в закладках — нову не створено.'
      return { type: 'bookmark', id, title, existing: true, warning }
    }
    const library =
      input.target === 'library'
        ? savedLibrary(await api.libraries.list({}), input.url, input.title)
        : null
    if (library) {
      const warning = 'Ця бібліотека вже є в «Бібліотеках» — нову не створено.'
      return { type: 'library', id: library.id, title: library.name, existing: true, warning }
    }
    // The same vacancy page saved again (a second click, a reload): the one already in «Вакансії», not a duplicate.
    const vacancy = input.target === 'application' ? await api.jobs.findByUrl(input.url) : null
    if (vacancy) return existingVacancy(vacancy)
    // Refusals come before the tags are created: a rejected capture leaves no orphan tags.
    if (input.target === 'design' && !shot) throw new UserError('Для дизайну потрібен скриншот')
    if (input.target === 'snippet') snippetFrom(input, [])
    const tagIds = await this.tagIds(input.tags)
    // Clip to the target section's limits: a long page title or a Ctrl+A selection must not fail the save.
    const title = captureTitle(input)
    // The record exists by now: a failed picture is a warning, not an error, or «Зберегти» again makes a duplicate.
    let warning: string | undefined
    const withShot = async (add: (source: FileSource) => Promise<unknown>): Promise<void> => {
      if (!shot) return
      try {
        await add(shot)
      } catch (e) {
        log.error('[capture] screenshot', e)
        warning = 'Запис збережено, але скриншот додати не вдалося.'
      }
    }
    const attach = (type: EntityType, id: string): Promise<void> =>
      withShot((source) => api.files.add({ ref: { type, id }, source }))
    switch (input.target) {
      case 'design': {
        if (!shot) throw new UserError('Для дизайну потрібен скриншот') // narrows `shot`
        const d = await api.designs.importImage({
          source: shot,
          input: { title, sourceUrl: input.url, notes: clip(input.note, DESIGN_NOTES_MAX), tagIds }
        })
        return { type: 'design', id: d.id, title: d.title || title }
      }
      case 'bookmark': {
        const notes = clip(
          [input.note, input.selection].filter(Boolean).join('\n\n'),
          BOOKMARK_NOTES_MAX
        )
        const { bookmark: b } = await api.bookmarks.createFromUrl({
          url: input.url,
          title,
          description: input.pageDescription,
          siteName: input.siteName,
          imageUrl: input.pageImage,
          kind: input.kind ?? guessBookmarkKind(input.url),
          notes,
          tagIds
        })
        await attach('bookmark', b.id)
        return { type: 'bookmark', id: b.id, title: b.title, warning }
      }
      case 'library': {
        const lib = await libraryFrom(input.url, input.title)
        const l = await api.libraries.create({
          ...lib,
          notes: clip(input.note, LIBRARY_NOTES_MAX),
          status: 'want',
          tagIds
        })
        await attach('library', l.id)
        return { type: 'library', id: l.id, title: l.name, warning }
      }
      case 'component': {
        const c = await api.components.create({
          title,
          sourceUrl: input.url,
          description: clip(input.note, COMPONENT_DESC_MAX),
          code: input.selection,
          language: input.selection.trim().startsWith('<') ? 'html' : 'tsx',
          tagIds
        })
        await withShot((source) => api.components.setCover({ id: c.id, source }))
        return { type: 'component', id: c.id, title: c.title, warning }
      }
      case 'application': {
        const board = await boardOfPage(() => api.jobs.boards(), input.url)
        const a = await api.jobs.create({
          title,
          url: input.url,
          companyName: input.company,
          description: clip(input.selection, JOB_DESC_MAX),
          notes: clip(input.note, JOB_NOTES_MAX),
          boardId: board?.id ?? null,
          status: 'saved',
          tagIds
        })
        await attach('application', a.id)
        return { type: 'application', id: a.id, title: a.title, warning }
      }
      // The popup sends no picture for these three; one from another client is kept as an attachment.
      case 'snippet': {
        const sn = await api.snippets.create(snippetFrom(input, tagIds))
        await attach('snippet', sn.id)
        return { type: 'snippet', id: sn.id, title: sn.title, warning }
      }
      case 'note': {
        const n = await api.notes.create(noteFrom(input, tagIds))
        await attach('note', n.id)
        return { type: 'note', id: n.id, title: n.title, warning }
      }
      case 'problem': {
        const f = await api.problems.create(problemFrom(input, tagIds))
        await attach('problem', f.id)
        return { type: 'problem', id: f.id, title: f.title, warning }
      }
    }
  }
}

export {
  captureIssue,
  sourceLine,
  snippetFrom,
  noteFrom,
  problemFrom,
  parseLibraryPage,
  libraryFrom
} from './capture-convert'
export type { LibraryPage } from './capture-convert'
export { bundledExtensionDir } from './capture-http'
export type { ExtensionFolderInfo, CaptureServerOptions } from './capture-http'
