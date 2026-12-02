/** Tags, links, pins and attachments: polymorphic on (entity_type, entity_id). */

import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core'

/* ───────────── Cross-cutting ───────────── */

export const tags = sqliteTable(
  'tags',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    color: text(),
    createdAt: integer().notNull()
  },
  (t) => [uniqueIndex('tags_name_unique').on(t.name)]
)

export const entityTags = sqliteTable(
  'entity_tags',
  {
    entityType: text().notNull(),
    entityId: text().notNull(),
    tagId: text()
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' })
  },
  (t) => [
    primaryKey({ columns: [t.entityType, t.entityId, t.tagId] }),
    index('entity_tags_tag_idx').on(t.tagId)
  ]
)

export const entityLinks = sqliteTable(
  'entity_links',
  {
    id: text().primaryKey(),
    fromType: text().notNull(),
    fromId: text().notNull(),
    toType: text().notNull(),
    toId: text().notNull(),
    createdAt: integer().notNull()
  },
  (t) => [
    uniqueIndex('entity_links_unique').on(t.fromType, t.fromId, t.toType, t.toId),
    index('entity_links_to_idx').on(t.toType, t.toId)
  ]
)

export const pins = sqliteTable(
  'pins',
  {
    entityType: text().notNull(),
    entityId: text().notNull(),
    kind: text().$type<'pin' | 'favorite'>().notNull(),
    position: real().notNull().default(0),
    createdAt: integer().notNull()
  },
  (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.kind] })]
)

export const attachments = sqliteTable(
  'attachments',
  {
    id: text().primaryKey(),
    entityType: text().notNull(),
    entityId: text().notNull(),
    path: text().notNull(),
    originalName: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    createdAt: integer().notNull()
  },
  (t) => [index('attachments_entity_idx').on(t.entityType, t.entityId)]
)
