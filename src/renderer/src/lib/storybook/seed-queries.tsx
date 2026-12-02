import type { ReactElement } from 'react'
import type { Decorator } from '@storybook/react-vite'
import { SeedQueries, type QuerySeed } from './seed'

/** Story decorator seeding the TanStack cache: `seeded([[['ns', 'method', null], data]])`. */
export function seeded(entries: QuerySeed[]): Decorator {
  return function Seeded(Story): ReactElement {
    return (
      <SeedQueries entries={entries}>
        <Story />
      </SeedQueries>
    )
  }
}

/** Fixed clock for fixtures: stories must look the same on every run. */
export const T0 = new Date(2026, 10, 25, 12, 0).getTime()
export const DAY = 24 * 60 * 60 * 1000
