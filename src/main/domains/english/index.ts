/** English vocabulary and grammar rules with spaced repetition (scheduler: core/srs, daily goal: english-session). */

import { asc, eq, gt, isNull } from 'drizzle-orm'
import type { EnglishApi } from '@shared/api'
import { pageSchema } from '@shared/domain/common'
import {
  reviewInputSchema,
  wordImportSchema,
  wordInputSchema,
  wordListQuerySchema,
  wordPatchSchema
} from '@shared/domain/english'
import { termKey } from '@shared/english-import'
import { z } from 'zod'
import { wordReviews, words } from '../../db/schema'
import { newId, now } from '../../core/util'
import { schedule } from '../../core/srs'
import { idArg, splitTags, updateArgs } from '../context'
import { ADDED_ORDER, stageWhere } from './model'
import { EnglishStore } from './store'

export class EnglishModule extends EnglishStore {
  /**
   * JSON import: true for a term already in the dictionary or met earlier in the same file (one checker per run,
   * the same comparison as «Імпорт слів»).
   */
  duplicateTerms(): (w: { term: string }) => boolean {
    const known = this.knownTerms()
    return (w) => {
      const key = termKey(w.term)
      if (known.has(key)) return true
      known.add(key)
      return false
    }
  }

  /** Keys (termKey) of the live dictionary. */
  private knownTerms(): Set<string> {
    return new Set(
      this.db
        .select({ term: words.term })
        .from(words)
        .where(isNull(words.deletedAt))
        .all()
        .map((r) => termKey(r.term))
    )
  }

  api(): EnglishApi {
    const repo = this.repo
    return {
      list: async (query) => {
        const q = wordListQuerySchema.parse(query ?? {})
        const page = pageSchema.parse(query ?? {})
        return repo.listFavoritesFirst(
          [
            q.kind ? eq(words.kind, q.kind) : undefined,
            q.stage ? stageWhere(q.stage) : undefined,
            repo.hasTag(q.tagId),
            repo.onlyFavorites(q.favorite),
            repo.matches(q.search, [words.term, words.translation, words.example, words.context])
          ],
          undefined,
          page.limit,
          page.offset
        )
      },
      get: async (id) => repo.get(idArg.parse(id)),
      create: async (input) => {
        const [data, tagIds] = splitTags(wordInputSchema.parse(input))
        return this.insertNew(data, tagIds)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(wordPatchSchema).parse(args)
        const [data, tagIds] = splitTags(patch)
        return repo.patch(id, data, tagIds)
      },
      remove: async (id) => repo.softDelete(idArg.parse(id)),
      queue: async (limit) => {
        const n = z.number().int().min(1).max(2000).optional().parse(limit)
        const list = this.session().list
        return n ? list.slice(0, n) : list
      },
      moreNew: async (limit) => {
        const n = z.number().int().min(1).max(500).optional().parse(limit) ?? 5
        return this.listTrainable([isNull(words.lastReviewedAt)], ADDED_ORDER, n)
      },
      practiceExtra: async (limit) => {
        const n = z.number().int().min(1).max(500).optional().parse(limit) ?? 10
        return this.listTrainable([gt(words.dueAt, now())], [asc(words.ease), asc(words.dueAt)], n)
      },
      review: async (args) => {
        const { id, grade, extra } = reviewInputSchema.parse(args)
        const row = repo.rowOrThrow(id)
        const at = now()
        this.db.insert(wordReviews).values({ id: newId(), wordId: id, grade, reviewedAt: at }).run()
        // Extra practice: remembering doesn't push the next review further; forgetting still counts as a lapse.
        if (extra && grade > 0)
          this.db.update(words).set({ lastReviewedAt: at }).where(eq(words.id, id)).run()
        else
          this.db
            .update(words)
            .set(schedule(row, grade, at))
            .where(eq(words.id, id))
            .run()
        return repo.getOrThrow(id)
      },
      stats: async () => this.stats(),
      importWords: async (input) => {
        const { rows, dryRun } = wordImportSchema.parse(input)
        const known = this.knownTerms()
        const fresh: z.output<typeof wordInputSchema>[] = []
        let duplicates = 0
        let invalid = 0
        for (const r of rows) {
          const parsed = wordInputSchema.safeParse(r)
          if (!parsed.success) {
            invalid++
            continue
          }
          const key = termKey(parsed.data.term)
          if (known.has(key)) {
            duplicates++
            continue
          }
          known.add(key)
          fresh.push(parsed.data)
        }
        if (!dryRun && fresh.length)
          this.m.db.tx(() => {
            for (const w of fresh) this.insertNew(splitTags(w)[0])
          })
        return { added: fresh.length, duplicates, invalid }
      }
    }
  }
}
