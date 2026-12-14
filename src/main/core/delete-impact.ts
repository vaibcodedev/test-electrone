import { and, inArray, type SQL } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { ImpactKind } from '@shared/domain/system'
import type { Orm } from '../db/client'

/** One kind of rows a delete takes along (or leaves without the record: `detach`), by their ids. */
export interface ImpactPart {
  kind: ImpactKind
  ids: string[]
  detach?: true
}

/**
 * Ids of the rows of `table` whose `owner` column is one of `owners` (and `where`, when given). Chunks of 500:
 * SQLite caps the number of bound variables in one statement (an «Очистити кошик» of thousands of records).
 */
export function idsOwnedBy(
  orm: Orm,
  table: SQLiteTable & { id: SQLiteColumn },
  owner: SQLiteColumn,
  owners: string[],
  where?: SQL
): string[] {
  const out: string[] = []
  for (let i = 0; i < owners.length; i += 500) {
    const rows = orm
      .select({ id: table.id })
      .from(table)
      .where(and(inArray(owner, owners.slice(i, i + 500)), where))
      .all() as { id: string }[]
    for (const r of rows) out.push(r.id)
  }
  return out
}

/** The parts that have rows, in the order given. */
export function impactParts(...parts: (ImpactPart | false | null | undefined)[]): ImpactPart[] {
  return parts.filter((p): p is ImpactPart => !!p && p.ids.length > 0)
}
