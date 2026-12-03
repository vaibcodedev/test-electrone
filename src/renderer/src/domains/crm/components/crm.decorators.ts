import { createElement, useState, type ReactElement, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Decorator } from '@storybook/react-vite'

/** Query-cache entries a story needs: `[[ns, method, arg], data]`. */
export type SeedEntry = [readonly [string, string, unknown?], unknown]

function Seed({ entries, children }: { entries: SeedEntry[]; children?: ReactNode }): ReactElement {
  const client = useQueryClient()
  useState(() =>
    entries.forEach(([[ns, method, arg], data]) =>
      client.setQueryData([ns, method, arg ?? null], data)
    )
  )
  return createElement('div', { className: 'contents' }, children)
}

/** Fills the TanStack cache before the story renders (the component then loads "from main"). */
export function seed(entries: SeedEntry[]): Decorator {
  return function WithSeed(Story): ReactElement {
    return createElement(Seed, { entries }, createElement(Story))
  }
}

export { inRecord } from '@/lib/storybook/in-record'
