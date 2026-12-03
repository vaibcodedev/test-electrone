/** Time records of the app-wide timer: polymorphic on (entity_type, entity_id), like tags and links. */

import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * One row per stretch of work on a record (a card, a CRM project…). No FK: the owner may be in any table; a record
 * in the trash keeps its hours (they come back with «Відновити»), a purge clears them (TrashService).
 * `ended_at` null — the running timer (one at most, TimerService). `source`: timer / manual / crm (copied from
 * the old `time_entries` by migration 0022).
 */
export const timeRecords = sqliteTable(
  'time_records',
  {
    id: text().primaryKey(),
    entityType: text().notNull(),
    entityId: text().notNull(),
    description: text().notNull().default(''),
    startedAt: integer().notNull(),
    endedAt: integer(),
    minutes: integer().notNull().default(0),
    billable: integer({ mode: 'boolean' }).notNull().default(true),
    source: text().notNull().default('timer'),
    createdAt: integer().notNull()
  },
  (t) => [
    index('time_records_entity_idx').on(t.entityType, t.entityId),
    index('time_records_started_idx').on(t.startedAt)
  ]
)
