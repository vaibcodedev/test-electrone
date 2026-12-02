import { createElement, useState, type ReactElement, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Decorator } from '@storybook/react-vite'

/** One cached answer: the query key is `[ns, method, arg ?? null]`, as `useApi` builds it. */
export type SeedEntry = [key: unknown[], data: unknown]

function Seed({ entries, children }: { entries: SeedEntry[]; children?: ReactNode }): ReactElement {
  const client = useQueryClient()
  useState(() => entries.forEach(([key, data]) => client.setQueryData(key, data)))
  return createElement('div', { className: 'contents' }, children)
}

/** Story decorator: fills the query cache before the first render, so a component that loads data shows it. */
export function withSeed(entries: SeedEntry[]): Decorator {
  return function Seeded(Story): ReactElement {
    return createElement(Seed, { entries }, createElement(Story))
  }
}
