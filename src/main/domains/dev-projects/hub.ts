import { and, eq, inArray, or, sql } from 'drizzle-orm'
import type { EntityType } from '@shared/entity-types'
import type { EntityRef } from '@shared/domain/common'
import type { LinkSuggestion, ProjectRelated, RelatedRecord } from '@shared/domain/dev-hub'
import { findWikiLinks, refKey, replaceWikiLinks } from '@shared/wikilinks'
import { entityLinks, entityTags, tags } from '../../db/schema'
import type { AnyRow } from '../../core/registry'
import { searchWords } from '../../core/util'
import type { ModuleContext } from '../context'

/** Index hits looked at per project: far more than ever mention one, and a bound for a name like «app». */
const CANDIDATES = 300
/** Suggestions shown at once. */
const SHOWN = 50
/** Records with the project's tag listed on its page. */
const TAGGED = 200
/** A shorter name («UI», «db») is in too many texts to mean the project. */
const MIN_NAME_LETTERS = 3

const SELF: EntityType = 'devProject'

/** The name as whole words, any case, whatever separates them («test-all-electrone» = «test all electrone»). */
export function namePattern(name: string): RegExp | null {
  const words = searchWords(name)
  if (words.join('').length < MIN_NAME_LETTERS) return null
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${escaped.join('[\\s\\p{P}\\p{S}]+')}(?![\\p{L}\\p{N}])`,
    'iu'
  )
}

/**
 * The project as the centre of its work: what is tied to it (ordinary «Зв’язки» plus the records with its tag) and
 * what only mentions its name. Nothing here links on its own: suggestions wait for «Зв’язати».
 */
export class ProjectHub {
  constructor(private readonly m: ModuleContext) {}

  private ref(id: string): EntityRef {
    return { type: SELF, id }
  }

  /** The tag named like the project, any case (`ulower`: Cyrillic too). */
  private tagOf(name: string): { id: string; name: string } | null {
    return (
      this.m.db.orm
        .select({ id: tags.id, name: tags.name })
        .from(tags)
        .where(sql`ulower(${tags.name}) = ulower(${name.trim()})`)
        .get() ?? null
    )
  }

  /** What is tied already, as `type:id` keys: link rows and the tag's rows only, no summaries (cheaper than related). */
  private tiedKeys(project: { id: string; name: string }): Set<string> {
    const keys = new Set<string>()
    const links = this.m.db.orm
      .select()
      .from(entityLinks)
      .where(
        or(
          and(eq(entityLinks.fromType, SELF), eq(entityLinks.fromId, project.id)),
          and(eq(entityLinks.toType, SELF), eq(entityLinks.toId, project.id))
        )
      )
      .all()
    for (const l of links)
      keys.add(
        l.fromType === SELF && l.fromId === project.id
          ? `${l.toType}:${l.toId}`
          : `${l.fromType}:${l.fromId}`
      )
    const tag = this.tagOf(project.name)
    if (tag)
      for (const t of this.m.db.orm
        .select()
        .from(entityTags)
        .where(eq(entityTags.tagId, tag.id))
        .all())
        keys.add(`${t.entityType}:${t.entityId}`)
    return keys
  }

  related(project: { id: string; name: string }): ProjectRelated {
    const tag = this.tagOf(project.name)
    const byKey = new Map<string, RelatedRecord>()
    for (const l of this.m.links.list(this.ref(project.id)))
      byKey.set(refKey(l), {
        type: l.type,
        id: l.id,
        title: l.title,
        subtitle: l.subtitle,
        updatedAt: l.updatedAt,
        linkId: l.linkId,
        viaTag: false
      })
    if (tag)
      for (const s of this.m.repo.tags.entities(tag.id, { limit: TAGGED })) {
        if (s.type === SELF) continue
        const known = byKey.get(refKey(s))
        byKey.set(
          refKey(s),
          known ? { ...known, viaTag: true } : { ...s, linkId: null, viaTag: true }
        )
      }
    const items = [...byKey.values()].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    return { tag, items }
  }

  /**
   * Records whose title or text names the project and that are not tied to it yet. The search index finds the
   * candidates (a phrase query, no table scan); their own text is then checked for the name as whole words, with
   * record links read as their labels, so `vault:` in a link to another record is no mention of «Vault».
   */
  suggest(project: { id: string; name: string }): LinkSuggestion[] {
    const pattern = namePattern(project.name)
    if (!pattern) return []
    const phrase = `{title body} : "${searchWords(project.name).join(' ').replace(/"/g, '""')}"`
    const hits = this.m.db.sqlite
      .prepare(
        // Newest index rows first: with more hits than CANDIDATES, fresh mentions are the ones looked at.
        'SELECT entity_type AS type, entity_id AS id FROM search_index WHERE search_index MATCH ? ORDER BY rowid DESC LIMIT ?'
      )
      .all(phrase, CANDIDATES) as EntityRef[]
    if (!hits.length) return []
    const tied = this.tiedKeys(project)
    const byType = new Map<EntityType, string[]>()
    for (const h of hits) {
      if (h.type === SELF || tied.has(refKey(h))) continue
      byType.set(h.type, [...(byType.get(h.type) ?? []), h.id])
    }
    const self = this.ref(project.id)
    const found: EntityRef[] = []
    for (const [type, ids] of byType) {
      const d = this.m.registry.all().find((x) => x.type === type)
      if (!d) continue
      const rows = this.m.db.orm
        .select()
        .from(d.table)
        .where(and(inArray(d.table.id, ids), this.m.registry.live(d)))
        .all() as AnyRow[]
      for (const row of rows) {
        const doc = d.searchDoc(row)
        // A «[[» link to the project is already in its «Згадки».
        if (findWikiLinks(doc.body).some((l) => refKey(l.ref) === refKey(self))) continue
        const text = `${doc.title}\n${replaceWikiLinks(doc.body, (l) => l.label)}`
        if (pattern.test(text)) found.push({ type, id: row.id })
      }
    }
    return this.m.registry
      .summarize(found)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, SHOWN)
  }

  /** «Зв’язати всі»: one transaction; a record gone meanwhile is skipped. How many links were added. */
  linkMany(projectId: string, refs: EntityRef[]): number {
    const self = this.ref(projectId)
    return this.m.db.tx(() => {
      const linked = new Set(this.m.links.list(self).map(refKey))
      const alive = new Map<EntityType, Set<string>>()
      let added = 0
      for (const r of refs) {
        if (r.type === SELF || linked.has(refKey(r))) continue
        if (!alive.has(r.type))
          alive.set(
            r.type,
            this.m.registry.liveIds(
              r.type,
              refs.filter((x) => x.type === r.type).map((x) => x.id)
            )
          )
        if (!alive.get(r.type)!.has(r.id)) continue
        this.m.links.create({ fromType: SELF, fromId: projectId, toType: r.type, toId: r.id })
        linked.add(refKey(r))
        added++
      }
      return added
    })
  }
}
