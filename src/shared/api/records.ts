/** Cross-cutting record features: tags, links, mentions, pins, search, revisions, trash, files. */

import type { EntityRef, EntitySummary, PageQuery, Tag, TagWithUsage } from '../domain/common'
import type { EntityType } from '../entity-types'
import type { ClipboardImage, FileSource } from '../domain/designs'
import type {
  Attachment,
  ImpactItem,
  LinkedEntity,
  LinkInput,
  PinKind,
  PinnedEntity,
  RecentQuery,
  SearchHit,
  SearchQuery,
  TagInput,
  TrashItem
} from '../domain/system'
import type { Mention, ResolvedLink } from '../domain/mentions'

export interface TagsApi {
  /** Every tag; `usage` counts live records of all types, or of `type` alone (a section's filter). */
  list(arg?: { type?: EntityType }): Promise<TagWithUsage[]>
  create(input: TagInput): Promise<Tag>
  update(args: { id: string; patch: Partial<TagInput> }): Promise<Tag>
  remove(id: string): Promise<void>
  /** One tag off one live record (`on: false`) or back on it (`on: true`); its other tags stay. */
  setOn(args: { tagId: string; ref: EntityRef; on: boolean }): Promise<void>
  /** Live entities carrying the tag, recently changed first; pass `{ tagId, limit, offset }` to page. */
  entities(args: string | ({ tagId: string } & PageQuery)): Promise<EntitySummary[]>
}

export interface LinksApi {
  list(ref: EntityRef): Promise<LinkedEntity[]>
  create(input: LinkInput): Promise<void>
  remove(linkId: string): Promise<void>
}

/** Record links typed with «[[» in Markdown fields (separate from the manual «Зв’язки» of LinksApi). */
export interface MentionsApi {
  /** «Згадки»: live records whose text links to this one, recently changed first, with the words around it. */
  list(ref: EntityRef): Promise<Mention[]>
  /** Current title and state of the records a text links to (links are resolved by id when they render). */
  resolve(refs: EntityRef[]): Promise<ResolvedLink[]>
}

export interface PinsApi {
  list(kind?: PinKind): Promise<PinnedEntity[]>
  /** Live records with the mark, type + id only (★ marks in lists, the «Обране» chip). */
  refs(kind: PinKind): Promise<EntityRef[]>
  /** Returns the new state. */
  toggle(args: { ref: EntityRef; kind: PinKind }): Promise<boolean>
  state(ref: EntityRef): Promise<Record<PinKind, boolean>>
  reorder(args: { kind: PinKind; refs: EntityRef[] }): Promise<void>
}

export interface SearchApi {
  query(query: SearchQuery): Promise<SearchHit[]>
  /** A number is the limit; `{ limit, types }` narrows to those entity types on the server. */
  recent(args?: RecentQuery): Promise<EntitySummary[]>
}

/** A record's own row + tags at the moment editing started (see RevisionService). */
export interface RecordSnapshot {
  row: Record<string, unknown>
  tagIds: string[]
  /** Child rows edited with the record (checklist items): rolled back by «Скасувати» too. */
  children?: unknown
}

/** «Скасувати» in the view/edit mode. */
export interface RecordsApi {
  snapshot(ref: EntityRef): Promise<RecordSnapshot>
  changed(args: { ref: EntityRef; snapshot: RecordSnapshot }): Promise<boolean>
  revert(args: { ref: EntityRef; snapshot: RecordSnapshot }): Promise<void>
  /**
   * «Зберегти» on a record created a moment ago: keep it even under the default title and empty, so neither
   * leaving the page nor the next «+ Створити» treats it as an empty draft.
   */
  keep(ref: EntityRef): Promise<void>
}

export interface TrashApi {
  list(args?: PageQuery): Promise<TrashItem[]>
  count(): Promise<number>
  /**
   * What deleting the record takes along or leaves without it (counts only; descriptor `deleteImpact`, plus its time and
   * files). Without `ref` — what «Очистити кошик» takes along with everything in the trash.
   */
  impact(ref?: EntityRef): Promise<ImpactItem[]>
  restore(ref: EntityRef): Promise<void>
  purge(ref: EntityRef): Promise<void>
  empty(): Promise<number>
  /**
   * Deletes the record for good if it's still an empty draft; true when it was discarded. `openedAt` — when the
   * editor that leaves it opened it: a draft handed out again by «+ Створити» after that is kept.
   */
  discardDraft(ref: EntityRef & { openedAt?: number }): Promise<boolean>
  /** «Скасувати» on a just-created record: delete it for good (records from the last day only). */
  discardNew(ref: EntityRef): Promise<boolean>
}

export interface FilesApi {
  list(ref: EntityRef): Promise<Attachment[]>
  add(args: { ref: EntityRef; source: FileSource }): Promise<Attachment>
  remove(id: string): Promise<void>
  open(id: string): Promise<void>
  reveal(id: string): Promise<void>
  /** Opens a stored file (relative path under <data>/files) in its default app. */
  openPath(path: string): Promise<void>
  /** Shows a stored file selected in Explorer (Finder); a plain error when the file is gone. */
  revealPath(path: string): Promise<void>
  /** Puts a stored picture (relative path under <data>/files) on the clipboard as PNG. */
  copyImage(path: string): Promise<void>
  /** True if the system clipboard currently holds an image. */
  clipboardHasImage(): Promise<boolean>
  /** The clipboard's image for a preview («З буфера» asks before adding); null when there is none. */
  clipboardImage(): Promise<ClipboardImage | null>
}
