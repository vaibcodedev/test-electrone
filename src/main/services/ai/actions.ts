/**
 * The chat's action vocabulary in main: what each action's card says (label, title, short facts resolved here —
 * board and column, the date) and how «Застосувати» runs it. Records are created through the modules' public
 * API (their own zod schemas, search index, revisions and trash work as for a record made by hand); edits go
 * through the registry (AiRecordWriter). The fields and limits live in shared/domain/ai-actions.ts; a new action
 * = an entry there and one in DEFS here, the chat service has no per-action code.
 */

import type { Api, RecordSnapshot } from '@shared/api'
import type { EntityRef } from '@shared/domain/common'
import {
  AI_ACTIONS,
  EDIT_ACTIONS,
  parseLocalWhen,
  type AiAction,
  type AiActionType
} from '@shared/domain/ai-actions'
import type { AiActionPreview } from '@shared/domain/ai-chat'
import { ENTITY_META } from '@shared/entity-types'
import { MAX } from '@shared/domain/limits'
import { UserError } from '../../core/util'
import type { AiRecordWriter } from './record-writer'
import { DEFS } from './actions-defs'
import { editTarget, type ActionDef } from './actions-kit'

export { parseLocalWhen }

/** The module APIs the actions create records with. */
export type AiActionApi = Pick<
  Api,
  | 'ideas'
  | 'notes'
  | 'snippets'
  | 'cards'
  | 'boards'
  | 'events'
  | 'checklists'
  | 'bookmarks'
  | 'english'
  | 'claude'
  | 'problems'
  | 'libraries'
  | 'jobs'
  | 'templates'
  | 'redflags'
  | 'cases'
  | 'components'
>

/** Live, not archived boards, most recently used first, and their columns in order. */
export interface AiBoardsLookup {
  list(): { id: string; title: string }[]
  columns(boardId: string): { id: string; title: string }[]
}

export interface AiActionDeps {
  api: AiActionApi
  boards: AiBoardsLookup
  records: AiRecordWriter
}

export interface Prepared {
  preview: AiActionPreview
  /** Why «Застосувати» can't run now, in Ukrainian; null — it can. */
  problem: string | null
}

export interface Applied {
  ref: EntityRef
  title: string
  kind: 'create' | 'edit'
  /** Edits: the record as it was, for «Скасувати». */
  before: RecordSnapshot | null
}

/** «Створити: чек-лист», «Додати текст: Нотатка «План»» — what the card does, for its label. */
function labelOf(type: AiActionType, where: string): string {
  if (type === 'append_text') return `Додати текст: ${where}`
  if (type === 'add_tags') return `Додати мітки: ${where}`
  return `Створити: ${ENTITY_META[AI_ACTIONS[type].entity].label.toLocaleLowerCase('uk')}`
}

/** The title an action shows: its title field, or the record it changes. */
function titleOf(action: AiAction, targetTitle: string): string {
  if (EDIT_ACTIONS.has(action.type)) return targetTitle
  const v = (action as Record<string, unknown>)[AI_ACTIONS[action.type].titleKey]
  return typeof v === 'string' ? v : ''
}

/** Runs the vocabulary above; `target` is the record the person had open as the context of the request. */
export class AiActionRunner {
  constructor(private readonly deps: AiActionDeps) {}

  private def(a: AiAction): ActionDef<AiActionType> {
    return DEFS[a.type] as unknown as ActionDef<AiActionType>
  }

  prepare(action: AiAction, target: EntityRef | null): Prepared {
    const ctx = { deps: this.deps, target }
    const edit = EDIT_ACTIONS.has(action.type)
    const t = edit ? editTarget(ctx, action.type === 'append_text') : null
    const live = t && 'ref' in t ? t : null
    const out = this.def(action).prepare?.(action as never, ctx) ?? {}
    const where = live ? `${ENTITY_META[live.ref.type].label} «${live.title}»` : ''
    return {
      preview: {
        label: labelOf(action.type, where),
        type: edit ? (target?.type ?? 'note') : AI_ACTIONS[action.type].entity,
        title: titleOf(action, live?.title ?? '').slice(0, MAX.title),
        fields: (out.fields ?? []).slice(0, 8),
        target: live?.ref ?? null
      },
      problem: out.problem ?? null
    }
  }

  async apply(action: AiAction, target: EntityRef | null): Promise<Applied> {
    const done = await this.def(action).apply(action as never, { deps: this.deps, target })
    // A new record under a default title («Нова нотатка») with no text is not an empty draft to clean up.
    if (done.kind === 'create') this.deps.records.keep(done.ref)
    return done
  }

  /** «Скасувати» in the toast: a new record goes for good, an edited one is rolled back. */
  undo(done: Applied): void {
    if (done.kind === 'create') {
      if (!this.deps.records.discardNew(done.ref))
        throw new UserError('Запис уже змінено або видалено — приберіть його вручну')
      return
    }
    if (done.before) this.deps.records.revert(done.ref, done.before)
  }
}
