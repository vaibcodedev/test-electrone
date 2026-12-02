import type { ReactElement, ReactNode } from 'react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FavoriteMark } from './favorite-mark'

const ENTITY = { type: 'idea', id: 'i1' } as const

function Seed({
  entries,
  children
}: {
  entries: [unknown[], unknown][]
  children: ReactNode
}): ReactElement {
  const client = useQueryClient()
  useState(() => entries.forEach(([key, data]) => client.setQueryData(key, data)))
  return <>{children}</>
}

const meta = {
  title: 'Common/Record/FavoriteMark',
  component: FavoriteMark,
  args: { entity: ENTITY }
} satisfies Meta<typeof FavoriteMark>

export default meta
type Story = StoryObj<typeof meta>

/** The star shows only for a record in «Обране»; here it is seeded into the query cache. */
export const InFavorites: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['pins', 'refs', 'favorite'], [ENTITY]]]}>
      <div className="flex items-center gap-1.5 text-body">
        <span>Ідея про редизайн</span>
        <FavoriteMark {...args} />
      </div>
    </Seed>
  )
}
export const OnInk: Story = {
  render: (args): ReactElement => (
    <Seed entries={[[['pins', 'refs', 'favorite'], [ENTITY]]]}>
      <div className="flex items-center gap-1.5 rounded-2xl bg-ink px-4 py-3 text-body text-ink-foreground">
        <span>Ідея про редизайн</span>
        <FavoriteMark {...args} onInk />
      </div>
    </Seed>
  )
}
/** Not a favourite: nothing is drawn. */
export const NotFavorite: Story = {}
