/** Dashboard, updates and quick add. */

import { z } from 'zod'
import type { EntityType } from '../../entity-types'
import type { EntitySummary } from '../common'
import type { DueCard } from '../boards'
import type { CalendarItem } from '../calendar'
import type { ActiveTimer } from '../time'
import type { Word } from '../english'
import type { Bookmark } from '../bookmarks'
import type { Idea } from '../ideas'
import type { PinnedEntity } from './records'

/* ───────────── Dashboard ───────────── */

/**
 * Collections counted beside the entity types (`DashboardData.counts`) that are not entities of their own: goals,
 * withdrawals, interview stages, résumés, tags, the trash and `money` (every payment, income, expense, regular payment,
 * withdrawal, living limit and credit purchase: the finance pages). A page whose collection counts 0 shows its empty
 * state at once instead of a skeleton (docs/design-system.md §11).
 */
export const COLLECTION_KEYS = [
  'goal',
  'withdrawal',
  'stage',
  'resume',
  'tag',
  'trash',
  'money'
] as const
export type CollectionKey = (typeof COLLECTION_KEYS)[number]
export type CountKey = EntityType | CollectionKey

export interface DashboardData {
  today: {
    /** Due today and not missed. */
    cards: DueCard[]
    /** Missed deadlines (`isOverdue`), today's passed ones among them: the longest-missed first, at most 20. */
    overdue: DueCard[]
    /** How many deadlines are missed in all (`overdue` may hold fewer). */
    overdueTotal: number
    agenda: CalendarItem[]
  }
  pinned: PinnedEntity[]
  recent: EntitySummary[]
  inboxIdeas: Idea[]
  reading: Bookmark[]
  english: { due: number; total: number; wordOfDay: Word | null }
  timer: ActiveTimer | null
  weekMinutes: number
  /** Live records per type, and the size of each other collection (CollectionKey). */
  counts: Partial<Record<CountKey, number>>
  /** Items completed per day for the last 14 days (cards + checklist runs). */
  activity: { day: string; count: number }[]
}

/* ───────────── Updates ───────────── */

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'none' }
  | { state: 'downloading'; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string }
  | { state: 'disabled'; reason: string }

/* ───────────── Quick add ───────────── */

export const QUICK_ADD_TARGETS = [
  'idea',
  'card',
  'claude',
  'snippet',
  'bookmark',
  'word',
  'event'
] as const

export type QuickAddTarget = (typeof QUICK_ADD_TARGETS)[number]

export const quickAddSchema = z.object({
  target: z.enum(QUICK_ADD_TARGETS),
  text: z.string().trim().min(1).max(5000),
  /** Optional second line: description / translation / url. */
  extra: z.string().max(5000).default('')
})

export type QuickAddInput = z.input<typeof quickAddSchema>
