import {
  IMPORT_DEFS,
  importRunSchema,
  type ImportKind,
  type ImportResult
} from '@shared/domain/import'
import type { TagInput } from '@shared/domain/system'
import type { DbContext } from '../db/client'
import { UserError } from '../core/util'

/** What an import needs of the tag service: find a tag by name (any case) or create it. */
export interface ImportTags {
  create(input: TagInput): { id: string }
}

/** Per run: tag names of an item → tag ids (existing ones matched case-insensitively, missing ones created). */
export interface ImportContext {
  tagIds(names: readonly string[]): string[]
}

/** Creates records from an already validated payload (the shape of IMPORT_DEFS[kind].schema output). */
export type ImportHandler = (data: unknown, ctx: ImportContext) => Promise<ImportResult>

/**
 * Bulk import from JSON. Modules register one handler per kind (Open/Closed — no switch here).
 * The whole payload is validated first with the kind's shared schema, and the records are written inside one
 * savepoint: if a module rejects item 300, items 1–299 are rolled back too — all or nothing (tags created for
 * them as well).
 */
export class ImportService {
  private readonly handlers = new Map<ImportKind, ImportHandler>()

  constructor(
    private readonly ctx: DbContext,
    private readonly tags: ImportTags
  ) {}

  register(kind: ImportKind, handler: ImportHandler): void {
    this.handlers.set(kind, handler)
  }

  async run(args: unknown): Promise<ImportResult> {
    const { kind, payload } = importRunSchema.parse(args)
    const handler = this.handlers.get(kind)
    if (!handler) throw new UserError(`Імпорт «${IMPORT_DEFS[kind].label}» поки не підтримується`)
    const data = IMPORT_DEFS[kind].schema.parse(payload)
    // Module creates are synchronous under the hood (better-sqlite3); their own transactions nest as savepoints.
    const db = this.ctx.sqlite
    db.exec('SAVEPOINT vault_import')
    try {
      const result = await this.ctx.inBulk(() => handler(data, this.context()))
      db.exec('RELEASE vault_import')
      return result
    } catch (e) {
      db.exec('ROLLBACK TO vault_import')
      db.exec('RELEASE vault_import')
      throw e
    }
  }

  /** One per run: a name met again (in any case) is not looked up twice. */
  private context(): ImportContext {
    const known = new Map<string, string>()
    const idOf = (name: string): string => {
      const key = name.toLocaleLowerCase()
      let id = known.get(key)
      if (!id) {
        id = this.tags.create({ name }).id
        known.set(key, id)
      }
      return id
    }
    return { tagIds: (names) => [...new Set(names.map(idOf))] }
  }
}

/** An item as the import schemas give it: tag names next to the module's own fields. */
type Tagged = { tags?: readonly string[] }

/** `tags` (names) → `tagIds`, the field every module's create takes. */
function resolveTags<T>(item: T & Tagged, ctx: ImportContext): T {
  const { tags, ...rest } = item
  return (tags?.length ? { ...rest, tagIds: ctx.tagIds(tags) } : rest) as T
}

/**
 * Handler for array kinds: creates each item through the module's own `create` (same validation as the UI).
 * `duplicate` (made once per run) says an item is already in Vault — it is skipped and counted (its tags are not
 * created). It may remember what it let through, so a repeat inside the file is skipped as well.
 */
export function createEach<T>(
  create: (input: T) => Promise<{ id: string }>,
  duplicate?: () => (item: T) => boolean
): ImportHandler {
  return async (data, ctx) => {
    const items = data as (T & Tagged)[]
    const isDuplicate = duplicate?.()
    let firstId: string | undefined
    let created = 0
    for (const item of items) {
      if (isDuplicate?.(item)) continue
      const record = await create(resolveTags(item, ctx))
      firstId ??= record.id
      created++
    }
    const skipped = items.length - created
    return { created, firstId, ...(skipped ? { skipped } : {}) }
  }
}
