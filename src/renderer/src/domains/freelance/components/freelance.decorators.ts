import { createElement, useState, type ReactElement, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Decorator } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'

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

/** Reads the mock bridge answers with `null`, but the components expect these lists. */
const EMPTY_LISTS: SeedEntry[] = [
  [['pins', 'refs', 'favorite'], []],
  [['pins', 'refs', 'pin'], []],
  [['templates', 'situations'], []],
  [['proposals', 'niches'], []]
]

/** Fills the TanStack cache before the story renders (the component then loads "from main"). */
export function seed(entries: SeedEntry[]): Decorator {
  const all = [...EMPTY_LISTS, ...entries]
  return function WithSeed(Story): ReactElement {
    return createElement(Seed, { entries: all }, createElement(Story))
  }
}

function Mode({ editing, children }: { editing: boolean; children?: ReactNode }): ReactElement {
  const props = { mode: { editing, setEditing: () => undefined }, children }
  return createElement(RecordMode, props)
}

/** The record around a component: view (`false`) or edit (`true`) mode. */
export function inRecord(editing: boolean): Decorator {
  return function InRecord(Story): ReactElement {
    return createElement(Mode, { editing }, createElement(Story))
  }
}
