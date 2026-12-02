/** Columns every top-level entity has. */

import { integer, text } from 'drizzle-orm/sqlite-core'

export const base = {
  id: text().primaryKey(),
  createdAt: integer().notNull(),
  updatedAt: integer().notNull(),
  deletedAt: integer()
}
