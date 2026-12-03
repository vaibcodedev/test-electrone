import { createElement, useState, type ReactElement, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Decorator } from '@storybook/react-vite'

/**
 * `[ns, method, arg]` → what `useApi(ns, method, arg)` should answer (see api/query.ts). A key without the
 * argument (`['pins', 'refs']`) is the same as one with `null`, as `useApi` builds it.
 */
export type QuerySeed = [key: readonly unknown[], data: unknown]

function Seed({ entries, children }: { entries: QuerySeed[]; children?: ReactNode }): ReactElement {
  const client = useQueryClient()
  useState(() =>
    entries.forEach(([key, data]) =>
      client.setQueryData(key.length === 2 ? [...key, null] : key, data)
    )
  )
  return createElement('div', { className: 'contents' }, children)
}

/** Story decorator filling the fresh per-story query cache before the first render: `seeded([[['ns', 'method', null], data]])`. */
export function seeded(entries: QuerySeed[]): Decorator {
  return function Seeded(Story): ReactElement {
    return createElement(Seed, { entries }, createElement(Story))
  }
}
