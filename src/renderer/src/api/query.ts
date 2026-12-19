import {
  keepPreviousData,
  MutationCache,
  QueryCache,
  QueryClient,
  useMutation,
  useQuery,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult
} from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import type { ApiNamespace } from '@shared/api'
import type { EntityRef } from '@shared/domain/common'
import type { EntityType } from '@shared/entity-types'
import type { CountKey } from '@shared/domain/system'
import { ApiError, call, type ArgOf, type MethodOf, type ResultOf } from './client'
import { useUi } from '@/stores/ui-store'
import { reportError } from './errors'
import { flushAllAutosaves, isAutosaving, noteAutosaveSent } from '@/hooks/form/use-autosave'
import { editSignal } from '../lib/form/edit-session'

/** main's NotFoundError: the record asked for by id no longer exists (deleted or in the trash). */
export const isRecordGone = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'NOT_FOUND'

/**
 * A failed read used to look like an empty list («Нічого немає»). Now every failed query says so once,
 * with «Повторити» (refetches everything that failed), and lands in the log — no per-page code needed.
 */
const queryCache = new QueryCache({
  onError: (error, query) => {
    // A read of a record that is gone (deleted from its own open pane, trashed in another window): its history,
    // links or totals by id fail with NOT_FOUND on every refetch until the pane closes. Not a failure to load —
    // the record's own `get` turns null and the screen says «не знайдено». main has logged it already.
    if (isRecordGone(error)) return
    reportError(error, `query:${String(query.queryKey[0])}.${String(query.queryKey[1])}`)
    // A query that shows its own error next to the control (the model list in Settings → ШІ) opts out with
    // `meta: { inlineError: true }`: a toast over it only repeated the same words.
    if (query.meta?.inlineError) return
    // useInPlaceApi: the screen says it where the data would be. With data already on screen (a failed refetch)
    // that message is not shown, so the toast stays.
    if (query.meta?.inPlaceError && query.state.data === undefined) return
    toast.error('Не вдалося завантажити дані', {
      id: 'query-error',
      // 12 s, paused while hovered: long enough to reach «Повторити». A toast that stayed until closed piled up
      // under later ones and needed sonner's corner ✕, which doesn't fit the design.
      duration: 12_000,
      description: error instanceof Error ? error.message : String(error),
      action: {
        label: 'Повторити',
        onClick: () =>
          void queryClient.refetchQueries({
            type: 'active',
            predicate: (q) => q.state.status === 'error'
          })
      }
    })
  }
})

/**
 * Mutations started by an autosave field. Only their failures stop «Зберегти»: a failed tag or link created
 * a second earlier is not an unsaved edit. The cache's onMutate runs synchronously inside mutate().
 * Every settled mutation tells the record being edited to check whether it now differs from its snapshot
 * (edit-session.ts): that is how a status Select or a tag enables «Зберегти» without code in the module.
 */
const autosaves = new WeakSet<object>()
const mutationCache = new MutationCache({
  onMutate: (_variables, mutation) => {
    if (!isAutosaving()) return
    autosaves.add(mutation)
    noteAutosaveSent()
  },
  onSettled: () => editSignal.saved()
})

/** Resolves once no mutation is running (a just-started one counts: mutate() registers it synchronously). */
export function mutationsSettled(): Promise<void> {
  if (queryClient.isMutating() === 0) return Promise.resolve()
  const cache = queryClient.getMutationCache()
  return new Promise<void>((resolve) => {
    const unsubscribe = cache.subscribe(() => {
      if (queryClient.isMutating() > 0) return
      unsubscribe()
      resolve()
    })
  })
}

export const queryClient = new QueryClient({
  queryCache,
  mutationCache,
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: false,
      refetchOnWindowFocus: false
    },
    mutations: { retry: false }
  }
})

/**
 * Saves every pending autosave and waits until all mutations are really done. A mutation reaches IPC a
 * microtask after mutate(), so revert/changed sent right after a plain flush ran before the last save.
 */
export async function flushAndSettle(): Promise<{ failed: number }> {
  const started = Date.now()
  flushAllAutosaves()
  const cache = queryClient.getMutationCache()
  await mutationsSettled()
  // Saves the server rejected since the flush (too long, out of range…): the caller must not report success.
  const failed = cache
    .getAll()
    .filter(
      (m) => autosaves.has(m) && m.state.status === 'error' && m.state.submittedAt >= started - 2000
    ).length
  return { failed }
}

/** The latest autosave was rejected by main (too long, out of range): an `auto` record must not say «Збережено». */
export function lastAutosaveFailed(): boolean {
  let last: { status: string; at: number } | null = null
  for (const m of queryClient.getMutationCache().getAll()) {
    if (!autosaves.has(m)) continue
    const at = m.state.submittedAt
    if (!last || at >= last.at) last = { status: m.state.status, at }
  }
  return last?.status === 'error'
}

let invalidateTimer: ReturnType<typeof setTimeout> | null = null

/**
 * IPC to a local SQLite is cheap, so after any write we simply refetch every *active* query.
 * This keeps cross-module views (dashboard, links, pins, search, calendar) correct without
 * hand-maintained dependency graphs. Debounced so bursts collapse into one refetch.
 */
export function invalidateAll(): void {
  if (invalidateTimer) clearTimeout(invalidateTimer)
  invalidateTimer = setTimeout(() => {
    void queryClient.invalidateQueries()
  }, 40)
}

/**
 * For queries keyed by a period (month, week, date range): keep showing the previous period until the
 * next one arrives, so cards don't collapse and jump on every switch. Do NOT use for record editors —
 * an editor could briefly receive another record's data and autosave it.
 */
export const KEEP_PERIOD = { placeholderData: keepPreviousData } as const

/** useQuery bound to an API method: `useApi('ideas', 'list', { status })`. */
export function useApi<N extends ApiNamespace, M extends MethodOf<N>>(
  ns: N,
  method: M,
  arg?: ArgOf<N, M>,
  options?: Omit<UseQueryOptions<ResultOf<N, M>>, 'queryKey' | 'queryFn'>
): UseQueryResult<ResultOf<N, M>> {
  return useQuery<ResultOf<N, M>>({
    queryKey: [ns, method, arg ?? null],
    queryFn: () => call(ns, method, arg),
    ...options
  })
}

/** One collection or several (a page showing more than one is empty when all of them are). */
export type BaseKeys = CountKey | readonly CountKey[]

/**
 * The collections are known to be empty: the dashboard (loaded with the window — the menu shows its counts) counts 0
 * in each. Such a page opens on its empty state at once instead of a skeleton that would only give way to it
 * (docs/design-system.md §11). False while the counts are unknown. Never refetches on its own: the menu keeps it
 * fresh, and every write refetches it.
 */
export function useBaseEmpty(keys: BaseKeys | undefined): boolean {
  const { data } = useApi('app', 'dashboard', undefined, { refetchOnMount: false })
  if (!keys || !data) return false
  const list: readonly CountKey[] = typeof keys === 'string' ? [keys] : keys
  return list.length > 0 && list.every((k) => data.counts[k] === 0)
}

/** No rows to wait for: an empty list at once (`placeholderData`), the real answer replaces it when it comes. */
const NONE = { placeholderData: [] as never[] }
const LOAD = {}

/**
 * Options of a list query (`useApi`, `useInPlaceApi`) over a base known to be empty (useBaseEmpty): it starts as
 * `[]`, so the page draws its empty state instead of a skeleton while the query runs.
 */
export const emptyBaseOptions = (empty: boolean): { placeholderData?: never[] } =>
  empty ? NONE : LOAD

/**
 * useApi for what a screen can't do without (the record of a page, pane or sheet): its failure is shown in place
 * with «Повторити» (LoadError, RecordLoadError) instead of «не знайдено» or a blank. A missing record is `null`,
 * not a failure. Check `failed` before `isLoading`: it stays true while the retry runs, so nothing blinks.
 */
export function useInPlaceApi<N extends ApiNamespace, M extends MethodOf<N>>(
  ns: N,
  method: M,
  arg?: ArgOf<N, M>,
  options?: Omit<UseQueryOptions<ResultOf<N, M>>, 'queryKey' | 'queryFn' | 'meta'>
): UseQueryResult<ResultOf<N, M>> & { failed: boolean; retry: () => void } {
  const query = useApi(ns, method, arg, { ...options, meta: { inPlaceError: true } })
  const failed =
    query.data === undefined && (query.isError || (query.isFetching && query.errorUpdateCount > 0))
  // One function for the query's life (`refetch` is bound to its observer): a header kept in useMemo may hold it.
  const { refetch } = query
  const retry = useCallback((): void => void refetch(), [refetch])
  return { ...query, failed, retry }
}

/** «<Що> переміщено в кошик» with «Скасувати»: a missed click on the trash comes back right in the toast. */
export function toastTrashed(message: string, entity: EntityRef): void {
  const ref = { type: entity.type, id: entity.id }
  toast.success(message, {
    action: {
      label: 'Скасувати',
      onClick: () =>
        void call('trash', 'restore', ref).then(invalidateAll, (e: unknown) => {
          toast.error('Не вдалося повернути запис. Відновіть його на сторінці «Кошик».')
          reportError(e, 'trash-toast:restore')
        })
    }
  })
}

/** useMutation bound to an API method. Errors are toasted; success refreshes active queries. */
export function useApiMutation<N extends ApiNamespace, M extends MethodOf<N>>(
  ns: N,
  method: M,
  options?: Omit<UseMutationOptions<ResultOf<N, M>, Error, ArgOf<N, M>>, 'mutationFn'> & {
    successMessage?: string
    silent?: boolean
    /**
     * false — the record is complete already (a title typed into a quick field and Enter): it opens for reading,
     * not in «Редагувати» with «Зберегти / Скасувати», which made it look unsaved.
     */
    openInEdit?: boolean
    /** A `remove` into the trash: `successMessage` gets «Скасувати» restoring this type's record (toastTrashed). */
    trashUndo?: EntityType
  }
): UseMutationResult<ResultOf<N, M>, Error, ArgOf<N, M>> {
  const { trashUndo, ...opts } = options ?? {}
  const { successMessage, silent, onSuccess, onError, openInEdit = true, ...rest } = opts
  return useMutation<ResultOf<N, M>, Error, ArgOf<N, M>>({
    mutationFn: (arg) => {
      // Pending edits of the open editor go first (IPC keeps order), so the new record is the newest one.
      if (String(method).startsWith('create')) flushAllAutosaves()
      return call(ns, method, arg)
    },
    onSuccess: (...args) => {
      invalidateAll()
      if (method === 'remove') useUi.getState().bumpTrash()
      const created = args[0] as { id?: unknown } | null
      if (
        openInEdit &&
        String(method).startsWith('create') &&
        created &&
        typeof created.id === 'string'
      )
        useUi.getState().markCreated(created.id)
      if (successMessage && trashUndo && typeof args[1] === 'string')
        toastTrashed(successMessage, { type: trashUndo, id: args[1] })
      else if (successMessage) toast.success(successMessage)
      return onSuccess?.(...args)
    },
    onError: (error, ...args) => {
      // Longer than Sonner's 4 s: an error has to be read to the end.
      if (!silent) toast.error(error.message, { duration: 8000 })
      return onError?.(error, ...args)
    },
    ...rest
  })
}

// Paged lists live in ./infinite; imported from here like every other query hook.
export {
  useInfiniteApi,
  type InfiniteApiResult,
  type InfiniteOptions,
  type ItemOf
} from './infinite'
