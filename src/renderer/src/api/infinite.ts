import {
  useInfiniteQuery,
  type InfiniteData,
  type UseInfiniteQueryResult
} from '@tanstack/react-query'
import { useMemo } from 'react'
import type { ApiNamespace } from '@shared/api'
import { call, type ArgOf, type MethodOf, type ResultOf } from './client'

export type ItemOf<N extends ApiNamespace, M extends MethodOf<N>> =
  ResultOf<N, M> extends (infer I)[] ? I : never

/** What `useInfiniteApi` returns: the query state plus the flattened rows and paging flags. */
export type InfiniteApiResult<
  N extends ApiNamespace,
  M extends MethodOf<N>
> = UseInfiniteQueryResult<InfiniteData<unknown[]>, Error> & {
  items: ItemOf<N, M>[]
  hasMore: boolean
  loadingMore: boolean
  showEmpty: boolean
  loadMore: () => void
}

/** `pageSize` — rows a page; `empty` — the base is known to be empty (useBaseEmpty): no first-page skeleton. */
export interface InfiniteOptions {
  pageSize?: number
  empty?: boolean
}

/** The first page of a list over an empty base, before the real one arrives. */
const EMPTY_PAGES: InfiniteData<unknown[]> = { pages: [[]], pageParams: [0] }

/**
 * Infinite (paged) list bound to an API list method that accepts { limit, offset }.
 * Pair with <VirtualList hasMore loadingMore onLoadMore …/>. Filters go in `query`; the last argument is the page
 * size or InfiniteOptions.
 */
export function useInfiniteApi<N extends ApiNamespace, M extends MethodOf<N>>(
  ns: N,
  method: M,
  query: Record<string, unknown> = {},
  options: number | InfiniteOptions = {}
): InfiniteApiResult<N, M> {
  const { pageSize = 100, empty = false } =
    typeof options === 'number' ? { pageSize: options } : options
  const result = useInfiniteQuery({
    queryKey: [ns, method, 'infinite', query, pageSize],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      call(ns, method, { ...query, limit: pageSize, offset: pageParam } as ArgOf<N, M>) as Promise<
        unknown[]
      >,
    getNextPageParam: (lastPage: unknown[], pages) =>
      lastPage.length === pageSize ? pages.length * pageSize : undefined,
    // Switching a filter/search keeps the current rows until the new ones arrive: no empty-state flash.
    // Safe here (lists, not editors). Over an empty base the first load starts empty: the empty state, no stubs.
    placeholderData: (prev: InfiniteData<unknown[]> | undefined) =>
      prev ?? (empty ? EMPTY_PAGES : undefined)
  })
  type Item = ItemOf<N, M>
  // Stable between renders: effects and memos keyed on list.items rerun only when the data changes.
  const items = useMemo(() => (result.data?.pages.flat() ?? []) as Item[], [result.data])
  return {
    ...result,
    items,
    hasMore: !!result.hasNextPage,
    loadingMore: result.isFetchingNextPage,
    /**
     * The list may show its EmptyState / NoResults. Not while the first page loads, not while a placeholder
     * (keepPreviousData: right after «Скинути фільтри» the old empty page flashed the empty-base state) and not
     * after a failed load: «Сніпетів поки немає» + «Додати» then invited duplicates (the error toast says it). Over a
     * base known to be empty — at once.
     */
    showEmpty:
      !result.isLoading &&
      !result.isError &&
      (!result.isPlaceholderData || (empty && !items.length)),
    loadMore: () => void result.fetchNextPage()
  }
}
