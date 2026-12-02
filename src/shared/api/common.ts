/** Shared building blocks of the namespace interfaces. */

import type { PageQuery } from '../domain/common'

/** Standard CRUD surface shared by most modules (Interface Segregation: modules add their own extras). */
export interface CrudApi<TEntity, TInput, TPatch, TQuery = void> {
  /** Supports paging: pass { limit, offset } together with filters. */
  list(query?: TQuery & PageQuery): Promise<TEntity[]>
  get(id: string): Promise<TEntity | null>
  create(input: TInput): Promise<TEntity>
  update(args: { id: string; patch: TPatch }): Promise<TEntity>
  /** Soft delete → goes to trash for 30 days. */
  remove(id: string): Promise<void>
}

/** Live records per value of one column, under the page's search and tag (chip counters). */
export type ChipCounts<K extends string> = Partial<Record<K, number>>
